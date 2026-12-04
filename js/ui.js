'use strict';
// ===== Giao diện: chữ sắc nét (canvas độ phân giải cao), menu, bản đồ, nhật ký =====
G.ui = (function () {
  let cv, ctx, S = 1;
  const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const st = { menu: null, dialog: null, toasts: [], overlay: null, mapZoom: 1, hover: -1, menuRects: [] };

  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); }
  function resize(scale) {
    const dpr = window.devicePixelRatio || 1;
    S = scale * dpr;
    cv.width = Math.round(G.VW * S); cv.height = Math.round(G.VH * S);
    cv.style.width = G.VW * scale + 'px'; cv.style.height = G.VH * scale + 'px';
  }
  function clear() { ctx.clearRect(0, 0, cv.width, cv.height); }

  function text(x, y, s, size, color, align, outline, weight) {
    ctx.font = (weight || 'bold') + ' ' + Math.round(size * S) + 'px ' + FONT;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    if (outline !== false) { ctx.lineWidth = Math.max(2, size * S * 0.22); ctx.strokeStyle = outline || 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x * S, y * S); }
    ctx.fillStyle = color || '#fff'; ctx.fillText(s, x * S, y * S);
  }
  function measure(s, size, weight) { ctx.font = (weight || 'bold') + ' ' + Math.round(size * S) + 'px ' + FONT; return ctx.measureText(s).width / S; }
  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x * S, y * S, w * S, h * S); }
  function panel(x, y, w, h, title) {
    rect(x, y, w, h, 'rgba(14,12,24,0.88)');
    ctx.strokeStyle = '#c8a050'; ctx.lineWidth = Math.max(1, S * 0.8); ctx.strokeRect(x * S + 0.5, y * S + 0.5, w * S - 1, h * S - 1);
    ctx.strokeStyle = 'rgba(200,160,80,0.35)'; ctx.strokeRect((x + 2) * S, (y + 2) * S, (w - 4) * S, (h - 4) * S);
    if (title) { rect(x + 1, y + 1, w - 2, 14, 'rgba(168,40,30,0.85)'); text(x + w / 2, y + 8.5, title, 8, '#ffe8a0', 'center'); }
  }
  function wrap(s, size, maxW) {
    const words = s.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (measure(t, size, 'normal') > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines;
  }
  function bar(x, y, w, h, v, c, bg) { rect(x, y, w, h, bg || 'rgba(0,0,0,0.6)'); rect(x + 0.5, y + 0.5, (w - 1) * G.clamp(v, 0, 1), h - 1, c); }

  function toast(s, dur) { st.toasts.push({ s, t: dur || 2.6 }); if (st.toasts.length > 4) st.toasts.shift(); }

  function openMenu(m) { m.sel = m.sel || 0; while (m.items[m.sel] && m.items[m.sel].disabled && m.sel < m.items.length - 1) m.sel++; st.menu = m; G.audio.sfx.select(); }
  function closeMenu() { const m = st.menu; st.menu = null; if (m && m.onClose) m.onClose(); }
  function openDialog(name, lines, onDone) { st.dialog = { name, lines: Array.isArray(lines) ? lines : [lines], i: 0, onDone, t: 0 }; }

  function key(k) {
    if (st.dialog) {
      if (k === 'e' || k === 'enter' || k === ' ' || k === 'escape') {
        const d = st.dialog;
        if (d.t < d.lines[d.i].length * 0.6) { d.t = 9999; return true; }
        d.i++; d.t = 0; G.audio.sfx.select();
        if (d.i >= d.lines.length) { st.dialog = null; if (d.onDone) d.onDone(); }
      }
      return true;
    }
    if (st.menu) {
      const m = st.menu;
      if (k === 'w' || k === 'arrowup') { do { m.sel = (m.sel - 1 + m.items.length) % m.items.length; } while (m.items[m.sel].disabled && m.items.some(i => !i.disabled)); G.audio.sfx.select(); }
      else if (k === 's' || k === 'arrowdown') { do { m.sel = (m.sel + 1) % m.items.length; } while (m.items[m.sel].disabled && m.items.some(i => !i.disabled)); G.audio.sfx.select(); }
      else if (k === 'e' || k === 'enter' || k === ' ') activate(m.sel);
      else if (k === 'escape' || k === 'q') closeMenu();
      else if (/^[1-9]$/.test(k) && m.items[+k - 1]) activate(+k - 1);
      return true;
    }
    if (st.overlay) {
      if (k === 'escape' || k === 'm' || k === 'tab' || k === 'i' || k === 'e') { st.overlay = null; return true; }
      if (st.overlay === 'map' && (k === '+' || k === '=')) st.mapZoom = Math.min(3, st.mapZoom + 0.5);
      if (st.overlay === 'map' && k === '-') st.mapZoom = Math.max(1, st.mapZoom - 0.5);
      return true;
    }
    return false;
  }
  function activate(i) {
    const m = st.menu; if (!m) return;
    const it = m.items[i];
    if (!it || it.disabled) { G.audio.sfx.deny(); return; }
    if (!m.keepOpen) st.menu = null;
    it.action && it.action();
  }
  function click(x, y) {
    if (st.dialog) { key('e'); return true; }
    if (st.menu) {
      for (const r of st.menuRects) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { st.menu.sel = r.i; activate(r.i); return true; }
      return true;
    }
    if (st.overlay) { st.overlay = null; return true; }
    return false;
  }
  function hoverAt(x, y) { if (st.menu) for (const r of st.menuRects) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) st.menu.sel = r.i; }

  function drawMenu() {
    const m = st.menu; if (!m) return;
    const w = m.width || 230, ih = 15;
    const h = 22 + m.items.length * ih + (m.desc ? 14 : 0) + 8;
    const x = (G.VW - w) / 2, y = Math.max(8, (G.VH - h) / 2);
    panel(x, y, w, h, m.title);
    let yy = y + 20;
    if (m.desc) { text(x + w / 2, yy + 3, m.desc, 6.5, '#d8d0c0', 'center', false, 'normal'); yy += 14; }
    st.menuRects = [];
    m.items.forEach((it, i) => {
      const sel = i === m.sel;
      if (sel) rect(x + 4, yy - 1, w - 8, ih - 1, 'rgba(200,160,80,0.3)');
      text(x + 10, yy + 6.5, (sel ? '▶ ' : '   ') + it.label, 7.5, it.disabled ? '#777' : sel ? '#ffe8a0' : '#f0f0f0', 'left', false);
      if (it.sub) text(x + w - 10, yy + 6.5, it.sub, 7, it.disabled ? '#666' : '#9adf9a', 'right', false);
      st.menuRects.push({ x: x + 4, y: yy - 1, w: w - 8, h: ih - 1, i });
      yy += ih;
    });
    text(x + w / 2, y + h - 5, 'W/S chọn · E xác nhận · Esc đóng', 5.5, '#998', 'center', false, 'normal');
  }

  function drawDialog(dt) {
    const d = st.dialog; if (!d) return;
    d.t += dt * 40;
    const x = 20, y = G.VH - 66, w = G.VW - 40, h = 58;
    panel(x, y, w, h);
    rect(x + 6, y - 9, measure(d.name, 8) + 12, 14, 'rgba(168,40,30,0.95)');
    text(x + 12, y - 2, d.name, 8, '#ffe8a0');
    const full = d.lines[d.i];
    const shown = full.slice(0, Math.floor(d.t));
    const lines = wrap(shown, 8, w - 20);
    lines.slice(0, 4).forEach((l, i) => text(x + 10, y + 12 + i * 11, l, 8, '#fff', 'left', false, 'normal'));
    if (d.t >= full.length) text(x + w - 10, y + h - 7, '▼ E', 6.5, '#ffe8a0', 'right', false);
  }

  function drawToasts(dt) {
    let y = 44;
    for (let i = st.toasts.length - 1; i >= 0; i--) {
      const q = st.toasts[i]; q.t -= dt;
      if (q.t <= 0) { st.toasts.splice(i, 1); continue; }
    }
    for (const q of st.toasts) {
      const w = measure(q.s, 7.5) + 16;
      ctx.globalAlpha = Math.min(1, q.t * 2);
      rect(G.VW / 2 - w / 2, y - 7, w, 14, 'rgba(10,8,20,0.8)');
      text(G.VW / 2, y, q.s, 7.5, '#ffe8a0', 'center', false);
      ctx.globalAlpha = 1;
      y += 16;
    }
  }

  function drawHUD(game) {
    const p = game.player;
    // khung trạng thái
    rect(4, 4, 112, 34, 'rgba(10,8,20,0.65)');
    text(8, 10, 'Máu', 6.5, '#f8b0a0', 'left', false);
    bar(30, 6.5, 82, 7, p.hp / p.maxHp, '#e84a3a');
    text(71, 10, Math.ceil(p.hp) + '/' + p.maxHp, 5.5, '#fff', 'center', false);
    text(8, 20, 'Linh lực', 6.5, '#a0d0f8', 'left', false);
    bar(42, 16.5, 70, 7, p.mp / p.maxMp, '#4a9af0');
    text(77, 20, Math.floor(p.mp) + '/' + p.maxMp, 5.5, '#fff', 'center', false);
    text(8, 31, G.money(p.money), 7.5, '#8aff8a', 'left', false);
    text(112, 31, '☯ ' + (p.merit || 0), 7, '#ffe080', 'right', false);
    // đồng hồ
    const night = G.isNight(game.time);
    rect(G.VW - 92, 4, 88, 26, 'rgba(10,8,20,0.65)');
    text(G.VW - 48, 12, (night ? '☾ ' : '☀ ') + G.fmtTime(game.time) + ' · Ngày ' + game.day, 8, night ? '#b8c0ff' : '#ffe080', 'center', false);
    text(G.VW - 48, 23, game.placeName || '', 6.5, '#ddd', 'center', false, 'normal');
    // nhiệm vụ
    const q = game.activeQuest();
    if (q) {
      const s = '📜 ' + q.title;
      const w = Math.min(200, measure(s, 6.5) + 10);
      rect(G.VW - w - 4, 33, w, 22, 'rgba(10,8,20,0.6)');
      text(G.VW - 8, 39, s, 6.5, '#ffe8a0', 'right', false);
      text(G.VW - 8, 49, q.where + (game.questDist !== null ? ' · ' + game.questDist + 'm' : ''), 5.8, '#ccc', 'right', false, 'normal');
    }
    // phím tắt
    const inv = p.inv;
    const hint = '[J] Bùa  [K] Chuông  [L] Gạo muối ×' + (inv.gaomuoi || 0) + '  [1] Ăn  [2] Uống  [M] Bản đồ  [I] Túi đồ';
    text(G.VW / 2, G.VH - 5, hint, 5.6, 'rgba(255,255,255,0.75)', 'center', 'rgba(0,0,0,0.7)', 'normal');
    if (game.prompt) {
      const s = game.prompt;
      const w = measure(s, 7.5) + 16;
      rect(G.VW / 2 - w / 2, G.VH - 30, w, 15, 'rgba(10,8,20,0.82)');
      ctx.strokeStyle = '#c8a050'; ctx.lineWidth = S * 0.6; ctx.strokeRect((G.VW / 2 - w / 2) * S, (G.VH - 30) * S, w * S, 15 * S);
      text(G.VW / 2, G.VH - 22.5, s, 7.5, '#fff', 'center', false);
    }
    // mũi tên chỉ hướng nhiệm vụ
    if (game.questArrow) {
      const a = game.questArrow;
      const cx = G.VW / 2 + Math.cos(a) * 110, cy = G.VH / 2 + Math.sin(a) * 105;
      ctx.save(); ctx.translate(cx * S, cy * S); ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,220,100,0.9)'; ctx.strokeStyle = '#000'; ctx.lineWidth = S * 0.5;
      ctx.beginPath(); ctx.moveTo(8 * S, 0); ctx.lineTo(-5 * S, -5 * S); ctx.lineTo(-2 * S, 0); ctx.lineTo(-5 * S, 5 * S); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (game.waveFlag > 0) text(G.VW / 2, G.VH / 2 - 40, '✋ Đang vẫy xe buýt...', 8, '#ffe060', 'center');
    if (game.waitInfo) text(G.VW / 2, 70, game.waitInfo, 7.5, '#9ae8ff', 'center');
  }

  function drawLabels(game, labels) {
    for (const L of labels) {
      if (L.sign) {
        const w = measure(L.text, 8) + 14;
        rect(L.x - w / 2, L.y - 7, w, 14, '#1a3a8a'); rect(L.x - w / 2, L.y + 6, w, 1.5, '#e8d020');
        text(L.x, L.y, L.text, 8, '#fff', 'center', false);
      } else text(L.x, L.y, L.text, L.big ? 9 : 6.5, L.color || '#fff8d0', 'center');
    }
  }

  function drawMap(game) {
    const mm = game.minimap; if (!mm) return;
    const W = G.VW, H = G.VH;
    rect(0, 0, W, H, 'rgba(6,6,16,0.92)');
    const z = st.mapZoom;
    const sc = Math.min((W - 20) / G.MAP_W, (H - 30) / G.MAP_H) * z;
    const p = game.player;
    const ptx = p.x / 16, pty = p.y / 16;
    let ox = W / 2 - G.MAP_W * sc / 2, oy = 18 + (H - 26) / 2 - G.MAP_H * sc / 2;
    if (z > 1) { ox = W / 2 - ptx * sc; oy = H / 2 - pty * sc; }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mm, ox * S, oy * S, G.MAP_W * sc * S, G.MAP_H * sc * S);
    // tuyến metro + buýt
    const drawLine = (line, col, wd, dash) => {
      ctx.strokeStyle = col; ctx.lineWidth = wd * S; ctx.setLineDash(dash ? [3 * S, 2 * S] : []);
      ctx.beginPath(); line.pts.forEach((q, i) => { const X = (ox + q.x / 16 * sc) * S, Y = (oy + q.y / 16 * sc) * S; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
      ctx.setLineDash([]);
    };
    for (const l of G.transit.bus) drawLine(l, 'rgba(240,190,30,0.75)', 1, true);
    drawLine(G.transit.train, '#7a4a2a', 1.5, false);
    for (const l of G.transit.metro) { drawLine(l, l.color, 2, false); for (const s of l.stops) { rect(ox + s.x / 16 * sc - 1.5, oy + s.y / 16 * sc - 1.5, 3, 3, '#fff'); } }
    // địa danh
    for (const L of G.LANDMARKS) {
      const X = ox + (L.x + L.w / 2) * sc, Y = oy + (L.y + L.h / 2) * sc;
      rect(X - 1.5, Y - 1.5, 3, 3, L.interior ? '#ffd040' : '#ff8a40');
      if (z > 1.4 || ['thaprua', 'lang', 'lotte', 'ganoi', 'tranquoc', 'times', 'royal', 'bachmai', 'nuocngam', 'nhatho', 'hoalo', 'keangnam', 'vincom_bt', 'galongbien'].includes(L.id))
        text(X + 3, Y, L.name, z > 1.4 ? 5.5 : 4.6, '#fff', 'left', 'rgba(0,0,0,0.9)', 'normal');
    }
    // tên sông hồ, cầu
    const lab = (x, y, s, c) => text(ox + x * sc, oy + y * sc, s, 5.5, c || '#bfe0ff', 'center', 'rgba(0,0,0,0.8)', 'normal');
    lab(148, 56, 'HỒ TÂY'); lab(270, 70, 'SÔNG HỒNG', '#ffd0b0'); lab(250, 18, 'Cầu Nhật Tân', '#ddd'); lab(250, 117, 'Cầu Long Biên', '#ddd');
    lab(250, 140, 'Cầu Chương Dương', '#ddd'); lab(270, 206, 'Cầu Vĩnh Tuy', '#ddd'); lab(212, 280, 'NT Văn Điển', '#ccc');
    // nhiệm vụ
    const q = game.activeQuest();
    if (q) {
      const tg = game.questTargetTile(q);
      if (tg) { const X = ox + tg[0] * sc, Y = oy + tg[1] * sc; ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 1.5 * S; ctx.beginPath(); ctx.arc(X * S, Y * S, (4 + Math.sin(game.realT * 5)) * S, 0, 7); ctx.stroke(); text(X, Y - 8, '❗ ' + q.title, 6, '#ff8a8a', 'center'); }
    }
    // người chơi
    const X = ox + ptx * sc, Y = oy + pty * sc;
    rect(X - 2, Y - 2, 4, 4, '#fff'); rect(X - 1, Y - 1, 2, 2, '#e82a2a');
    rect(0, 0, W, 16, 'rgba(10,8,20,0.9)');
    text(W / 2, 8, 'BẢN ĐỒ HÀ NỘI', 9, '#ffe8a0', 'center');
    text(6, 8, '+/- phóng to', 5.5, '#aaa', 'left', false, 'normal');
    text(W - 6, 8, '■ Metro  ┅ Buýt  ━ Đường sắt  ● Địa danh', 5.5, '#ccc', 'right', false, 'normal');
  }

  function drawJournal(game) {
    const p = game.player;
    panel(20, 14, G.VW - 40, G.VH - 28, 'TÚI ĐỒ & NHẬT KÝ TRỪ TÀ');
    // túi đồ
    text(32, 38, 'Túi đồ', 8, '#ffe8a0');
    let y = 52;
    const keys = Object.keys(p.inv).filter(k => p.inv[k] > 0);
    if (!keys.length) text(32, y, '(trống)', 7, '#888', 'left', false, 'normal');
    for (const k of keys) { const it = G.ITEMS[k]; text(32, y, '• ' + (it ? it.name : k) + ' × ' + p.inv[k], 7, '#fff', 'left', false, 'normal'); if (it) text(200, y, it.desc, 6, '#aaa', 'right', false, 'normal'); y += 11; }
    y += 6;
    text(32, y, 'Vé', 8, '#ffe8a0'); y += 13;
    const tickets = [];
    if (p.tickets.metro) tickets.push('Vé metro lượt × ' + p.tickets.metro);
    if (p.tickets.train) tickets.push('Vé tàu SE × ' + p.tickets.train);
    if (p.tickets.cinema) tickets.push('Vé xem phim: ' + G.FILMS[p.tickets.cinema.film].name);
    if (!tickets.length) tickets.push('(chưa có vé)');
    for (const s of tickets) { text(32, y, '• ' + s, 7, '#fff', 'left', false, 'normal'); y += 11; }
    // nhật ký
    const x2 = 232;
    text(x2, 38, 'Hồ sơ vụ án', 8, '#ffe8a0');
    y = 52;
    G.QUESTS.forEach((q, i) => {
      const done = game.questsDone.includes(q.id), act = game.activeQuest() === q;
      if (!done && !act) { text(x2, y, (i + 1) + '. ???', 7, '#666', 'left', false, 'normal'); y += 11; return; }
      text(x2, y, (done ? '✔ ' : '▶ ') + (i + 1) + '. ' + q.title, 7, done ? '#8ae08a' : '#ffe080', 'left', false); y += 10;
      if (act) { for (const l of wrap(q.desc, 6, G.VW - x2 - 32).slice(0, 4)) { text(x2 + 8, y, l, 6, '#ddd', 'left', false, 'normal'); y += 9; } y += 2; }
    });
    text(G.VW / 2, G.VH - 20, 'Công đức: ' + (p.merit || 0) + '  ·  Đã trừ: ' + (p.kills || 0) + ' ma quỷ  ·  Esc để đóng', 6.5, '#ccc', 'center', false, 'normal');
  }

  function drawTitle(game, t) {
    const W = G.VW, H = G.VH;
    const k = 0.5 + Math.sin(t * 2) * 0.5;
    text(W / 2, 62, 'TRỪ TÀ HÀ THÀNH', 26, '#ffd070', 'center', '#5a0a0a');
    text(W / 2, 88, 'Thầy pháp đô thị · Hà Nội về đêm', 9, '#f8e8d0', 'center');
    const lines = ['Từ Cầu Nhật Tân - Hồ Tây tới Linh Đàm - Bến xe Nước Ngầm,', 'từ Cầu Giấy - Trần Duy Hưng vượt Sông Hồng sang Long Biên.', 'Đi metro, xe buýt, tàu SE... và trừ ma diệt quỷ khắp thủ đô.'];
    lines.forEach((l, i) => text(W / 2, 112 + i * 11, l, 6.8, '#e8e0d0', 'center', 'rgba(0,0,0,0.8)', 'normal'));
    ctx.globalAlpha = 0.5 + k * 0.5;
    text(W / 2, 168, game.hasSave ? '[Enter] Chơi tiếp    [N] Chơi mới' : '[Enter] Bắt đầu', 10, '#fff', 'center');
    ctx.globalAlpha = 1;
    const ctl = ['WASD/Mũi tên: đi · Shift: chạy · E: tương tác/lên xuống xe · Q: vẫy xe buýt', 'J/Space: phóng bùa · K: rung chuông · L: rắc gạo muối · T (giữ): chờ/tua thời gian', 'M: bản đồ · I: túi đồ & nhật ký · 1/2: ăn/uống nhanh · P: tắt/bật âm thanh'];
    ctl.forEach((l, i) => text(W / 2, 200 + i * 11, l, 6.2, '#c8d0e0', 'center', 'rgba(0,0,0,0.8)', 'normal'));
    text(W / 2, H - 10, 'Pixel art thủ tục · Bản đồ giản lược, vị trí địa danh theo bố cục thực tế', 5.5, '#888', 'center', false, 'normal');
  }

  return {
    init, resize, clear, text, rect, panel, bar, measure, wrap, toast, openMenu, closeMenu, openDialog, key, click, hoverAt,
    drawMenu, drawDialog, drawToasts, drawHUD, drawLabels, drawMap, drawJournal, drawTitle, st,
    get modal() { return !!(st.menu || st.dialog || st.overlay); },
    get scale() { return S; }
  };
})();
