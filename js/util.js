'use strict';
// ===== Tiện ích chung =====
const G = (typeof window !== 'undefined' ? (window.G = window.G || {}) : (globalThis.G = globalThis.G || {}));
G.TILE = 16; G.VW = 480; G.VH = 270;
G.MAP_W = 360; G.MAP_H = 300;
G.TIME_SCALE = 0.5; // phút game / giây thật

G.hash2 = function (x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
};
G.mulberry32 = function (a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
G.money = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
G.fmtTime = m => {
  m = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mi = Math.floor(m % 60);
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
};
G.pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
G.isNight = t => { const m = ((t % 1440) + 1440) % 1440; return m >= 19 * 60 || m < 5 * 60; };

// Font pixel 3x5 cho biển hiệu (chỉ chữ in hoa không dấu + số)
G.FONT35 = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111',
  '9': '111101111001110', '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000', '+': '000010111010000',
  ':': '000010000010000', '&': '010101010101011', "'": '010010000000000'
};
G.pixText = function (ctx, text, x, y, color, scale) {
  scale = scale || 1;
  ctx.fillStyle = color;
  text = String(text).toUpperCase();
  for (let i = 0; i < text.length; i++) {
    const g = G.FONT35[text[i]] || G.FONT35[' '];
    for (let p = 0; p < 15; p++) if (g[p] === '1') ctx.fillRect(x + (i * 4 + (p % 3)) * scale, y + Math.floor(p / 3) * scale, scale, scale);
  }
};
G.pixTextW = (text, scale) => String(text).length * 4 * (scale || 1) - (scale || 1);
