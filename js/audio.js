'use strict';
// ===== Âm thanh tổng hợp bằng WebAudio =====
G.audio = (function () {
  let ac = null, master = null, muted = false;
  function init() {
    if (ac) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination); } catch (e) { ac = null; }
  }
  function tone(freq, dur, type, vol, slide, delay) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
    g.gain.setValueAtTime(vol || 0.2, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, hp) {
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(); s.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    const g = ac.createGain(); g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  const sfx = {
    throw: () => { noise(0.12, 0.15, 2000); tone(600, 0.1, 'triangle', 0.1, 2); },
    hit: () => { tone(220, 0.12, 'square', 0.15, 0.5); noise(0.08, 0.1, 400); },
    kill: () => { tone(880, 0.1, 'triangle', 0.15); tone(1320, 0.2, 'triangle', 0.12, 1, 0.08); },
    bell: () => { tone(1046, 1.2, 'sine', 0.25); tone(1568, 0.8, 'sine', 0.1); tone(523, 1.4, 'sine', 0.08); },
    hurt: () => { tone(160, 0.25, 'sawtooth', 0.18, 0.6); },
    coin: () => { tone(988, 0.08, 'square', 0.1); tone(1319, 0.15, 'square', 0.1, 1, 0.07); },
    beep: () => { tone(1200, 0.08, 'square', 0.1); },
    deny: () => { tone(200, 0.15, 'square', 0.15); tone(160, 0.2, 'square', 0.15, 1, 0.15); },
    chime: () => { tone(659, 0.35, 'sine', 0.2); tone(523, 0.35, 'sine', 0.2, 1, 0.35); tone(392, 0.6, 'sine', 0.2, 1, 0.7); },
    horn: () => { tone(330, 0.35, 'sawtooth', 0.12); tone(415, 0.35, 'sawtooth', 0.1); },
    trainHorn: () => { tone(220, 0.9, 'sawtooth', 0.12); tone(277, 0.9, 'sawtooth', 0.1); },
    salt: () => { noise(0.4, 0.12, 3000); },
    door: () => { tone(300, 0.08, 'triangle', 0.12); tone(450, 0.1, 'triangle', 0.1, 1, 0.06); },
    alarm: () => { for (let i = 0; i < 4; i++) { tone(1400, 0.12, 'square', 0.12, 1, i * 0.25); tone(900, 0.12, 'square', 0.12, 1, i * 0.25 + 0.12); } },
    boss: () => { tone(110, 1.2, 'sawtooth', 0.15, 0.5); tone(116, 1.2, 'sawtooth', 0.12, 0.5); },
    select: () => tone(700, 0.05, 'square', 0.08),
    step: () => noise(0.03, 0.03, 1500)
  };
  // nhạc nền đơn giản: ngũ cung
  let musicT = 0, musicOn = true;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  function music(dt, night) {
    if (!ac || muted || !musicOn) return;
    musicT -= dt;
    if (musicT > 0) return;
    musicT = night ? 0.9 : 0.55;
    const base = night ? 196 : 261.6;
    const n = PENTA[Math.floor(Math.random() * PENTA.length)];
    if (Math.random() < (night ? 0.5 : 0.65)) tone(base * Math.pow(2, n / 12), night ? 1.4 : 0.5, night ? 'sine' : 'triangle', night ? 0.05 : 0.04, night ? 0.97 : 1);
    if (Math.random() < 0.2) tone(base / 2 * Math.pow(2, PENTA[Math.floor(Math.random() * 4)] / 12), 1.2, 'sine', 0.05);
  }
  return { init, sfx, music, toggle() { muted = !muted; return muted; }, get muted() { return muted; } };
})();
