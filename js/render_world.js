'use strict';
// ===== Vẽ thế giới: ô đất, công trình, địa danh (cache theo chunk) =====
(function () {
  const TS = G.TILE, T = G.T;
  const CH = 32; // ô / chunk
  const cache = new Map();
  const H2 = G.hash2;

  function px(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(x, y, w || 1, h || 1); }

  const TREE_COLORS = [
    ['#2f6e2f', '#3f8a3a', '#255a26'],   // sấu, bàng
    ['#2f6e2f', '#3f8a3a', '#255a26'],
    ['#2f6e2f', '#3f8a3a', '#255a26'],
    ['#3a7a32', '#e0482a', '#2a5e28'],   // phượng đỏ
    ['#3a7a32', '#a46ad0', '#2a5e28']    // bằng lăng tím
  ];

  function drawTile(ctx, w, x, y, ox, oy) {
    const t = w.get(x, y);
    const X = ox, Y = oy;
    const h = H2(x, y, 1);
    switch (t) {
      case T.GRASS: case T.TREE: case T.TOMB: case T.FLOWER: {
        px(ctx, '#5a9a48', X, Y, TS, TS);
        for (let i = 0; i < 4; i++) px(ctx, i & 1 ? '#4c8a3c' : '#6aaa58', X + Math.floor(H2(x, y, i + 10) * 15), Y + Math.floor(H2(x, y, i + 20) * 15));
        if (t === T.FLOWER) {
          px(ctx, '#4a7a30', X + 2, Y + 2, 12, 12);
          for (let i = 0; i < 9; i++) px(ctx, ['#f0d040', '#e05a7a', '#ffffff', '#f08030'][i % 4], X + 3 + Math.floor(H2(x, y, i + 40) * 10), Y + 3 + Math.floor(H2(x, y, i + 50) * 10), 2, 2);
        }
        if (t === T.TOMB) {
          px(ctx, '#7a7a7a', X + 3, Y + 4, 10, 9); px(ctx, '#a8a8a0', X + 4, Y + 3, 8, 8); px(ctx, '#d8d8d0', X + 5, Y + 4, 6, 2);
          px(ctx, '#888', X + 7, Y + 6, 2, 4); px(ctx, '#c84', X + 3, Y + 12, 2, 2); px(ctx, '#e33', X + 11, Y + 12, 1, 2);
        }
        if (t === T.TREE) {
          const pal = TREE_COLORS[Math.floor(H2(x, y, 2) * TREE_COLORS.length)];
          px(ctx, 'rgba(0,0,0,0.25)', X + 2, Y + 11, 13, 4);
          px(ctx, '#6a4a2a', X + 7, Y + 9, 2, 5);
          ctx.fillStyle = pal[2]; ctx.beginPath(); ctx.arc(X + 8, Y + 7, 7, 0, 7); ctx.fill();
          ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.arc(X + 7.5, Y + 6.5, 6, 0, 7); ctx.fill();
          for (let i = 0; i < 6; i++) px(ctx, pal[1], X + 3 + Math.floor(H2(x, y, i + 60) * 9), Y + 2 + Math.floor(H2(x, y, i + 70) * 8), 2, 2);
        }
        break;
      }
      case T.FIELD: {
        px(ctx, '#86c060', X, Y, TS, TS);
        for (let r = 0; r < 4; r++) px(ctx, '#6ea84c', X, Y + r * 4 + 1, TS, 1);
        if (h < 0.3) px(ctx, '#9ad0c8', X + 2, Y + 6, 7, 1);
        if (x % 6 === 0) px(ctx, '#a08a5a', X, Y, 1, TS);
        break;
      }
      case T.ROAD: case T.RAILX: {
        px(ctx, '#46464e', X, Y, TS, TS);
        for (let i = 0; i < 5; i++) px(ctx, '#4e4e57', X + Math.floor(H2(x, y, i + 80) * 15), Y + Math.floor(H2(x, y, i + 90) * 15));
        // vạch kẻ: đường nằm ngang/ dọc
        const L = w.get(x - 1, y), Rr = w.get(x + 1, y), U = w.get(x, y - 1), D = w.get(x, y + 1);
        const isR = v => v === T.ROAD || v === T.BRIDGE || v === T.RAILX;
        if (isR(U) && isR(D) && !isR(L) === false && isR(L) && isR(Rr)) { /* giao lộ */ }
        else if (isR(L) && isR(Rr) && isR(U) && isR(D)) { if ((x & 1) === 0) px(ctx, '#d8d8c8', X + 4, Y + 7, 8, 2); }
        else if (isR(U) && isR(D) && !isR(L) && !isR(Rr)) { }
        if (isR(L) && isR(Rr) && isR(U) && isR(D) && !isR(w.get(x, y - 2)) && isR(w.get(x, y + 2)) === false) { }
        if (h < 0.025) { px(ctx, '#2e2e34', X + 5, Y + 5, 6, 6); px(ctx, '#5a5a62', X + 6, Y + 6, 4, 4); }
        if (t === T.RAILX) drawRails(ctx, w, x, y, X, Y, true);
        break;
      }
      case T.LANE: {
        px(ctx, '#64625e', X, Y, TS, TS);
        for (let i = 0; i < 4; i++) px(ctx, '#6e6c66', X + Math.floor(H2(x, y, i + 80) * 15), Y + Math.floor(H2(x, y, i + 90) * 15), 2, 1);
        break;
      }
      case T.WALK: {
        const red = w.level(x, y) >= 3 || H2(x >> 3, y >> 3, 4) < 0.5;
        px(ctx, red ? '#b8806a' : '#b0aca2', X, Y, TS, TS);
        ctx.fillStyle = red ? '#9e6a56' : '#98948a';
        ctx.fillRect(X, Y + 7, TS, 1); ctx.fillRect(X, Y + 15, TS, 1);
        ctx.fillRect(X + ((y & 1) ? 3 : 11), Y, 1, 7); ctx.fillRect(X + ((y & 1) ? 11 : 3), Y + 8, 1, 7);
        break;
      }
      case T.PLAZA: {
        px(ctx, '#d4ccb4', X, Y, TS, TS);
        ctx.fillStyle = '#c2b9a0'; ctx.fillRect(X, Y, TS, 1); ctx.fillRect(X, Y, 1, TS); ctx.fillRect(X + 8, Y + 8, 8, 1); ctx.fillRect(X + 8, Y + 8, 1, 8);
        break;
      }
      case T.SAND: {
        px(ctx, '#cdb47e', X, Y, TS, TS);
        for (let i = 0; i < 5; i++) px(ctx, i & 1 ? '#b89e68' : '#dcc694', X + Math.floor(H2(x, y, i + 30) * 15), Y + Math.floor(H2(x, y, i + 35) * 15));
        break;
      }
      case T.WATER: case T.BLD: {
        const k = w.wkind[w.idx(x, y)];
        const pal = k === 1 ? ['#a8643e', '#b8744c', '#965632'] : k === 3 ? ['#4a8a70', '#5ea484', '#3e7a62'] : ['#3a7cb4', '#5296cc', '#2e6aa0'];
        px(ctx, pal[0], X, Y, TS, TS);
        for (let i = 0; i < 3; i++) px(ctx, pal[1], X + Math.floor(H2(x, y, i + 3) * 10), Y + Math.floor(H2(x, y, i + 7) * 15), 5, 1);
        // bờ
        if (w.get(x, y - 1) !== T.WATER && w.get(x, y - 1) !== T.BLD) px(ctx, pal[2], X, Y, TS, 2);
        break;
      }
      case T.RAIL: {
        px(ctx, '#8a7c6c', X, Y, TS, TS);
        for (let i = 0; i < 8; i++) px(ctx, i & 1 ? '#76685a' : '#9c8e7e', X + Math.floor(H2(x, y, i + 40) * 15), Y + Math.floor(H2(x, y, i + 45) * 15));
        drawRails(ctx, w, x, y, X, Y, false);
        break;
      }
      case T.RAILBRIDGE: {
        const k = w.wkind[w.idx(x, y)];
        px(ctx, k === 1 ? '#a8643e' : '#3a7cb4', X, Y, TS, TS);
        px(ctx, '#4a3a2e', X, Y + 2, TS, 12);
        drawRails(ctx, w, x, y, X, Y, false);
        break;
      }
      case T.BRIDGE: {
        const k = w.wkind[w.idx(x, y)];
        px(ctx, k === 1 ? '#a8643e' : '#3a7cb4', X, Y, TS, TS);
        px(ctx, '#7c7c84', X, Y, TS, TS);
        const up = w.get(x, y - 1), dn = w.get(x, y + 1);
        if (up === T.WATER) { px(ctx, '#b0b0b8', X, Y, TS, 2); px(ctx, '#55555c', X + (x % 2) * 8, Y + 2, 2, 1); }
        if (dn === T.WATER) { px(ctx, '#b0b0b8', X, Y + 14, TS, 2); }
        const lf = w.get(x - 1, y), rt = w.get(x + 1, y);
        if (lf === T.WATER) px(ctx, '#b0b0b8', X, Y, 2, TS);
        if (rt === T.WATER) px(ctx, '#b0b0b8', X + 14, Y, 2, TS);
        break;
      }
      case T.REDBRIDGE: {
        px(ctx, '#4a8a70', X, Y, TS, TS);
        px(ctx, '#c4302a', X, Y + 3, TS, 10);
        for (let i = 0; i < 4; i++) px(ctx, '#9a221e', X + i * 4, Y + 3, 1, 10);
        px(ctx, '#e04a3a', X, Y + 2, TS, 2); px(ctx, '#e04a3a', X, Y + 12, TS, 2);
        px(ctx, '#7a1a16', X + 2, Y + 1, 2, 2); px(ctx, '#7a1a16', X + 10, Y + 1, 2, 2);
        break;
      }
    }
  }

  function drawRails(ctx, w, x, y, X, Y, overRoad) {
    const isR = v => v === T.RAIL || v === T.RAILX || v === T.RAILBRIDGE;
    const hz = isR(w.get(x - 1, y)) || isR(w.get(x + 1, y));
    const vt = isR(w.get(x, y - 1)) || isR(w.get(x, y + 1));
    const sleeper = overRoad ? '#5a5048' : '#6a4a32';
    if (vt || !hz) {
      for (let i = 0; i < 4; i++) px(ctx, sleeper, X + 2, Y + i * 4 + 1, 12, 2);
      px(ctx, '#c8c8d0', X + 4, Y, 1, TS); px(ctx, '#c8c8d0', X + 11, Y, 1, TS);
    }
    if (hz) {
      for (let i = 0; i < 4; i++) px(ctx, sleeper, X + i * 4 + 1, Y + 2, 2, 12);
      px(ctx, '#c8c8d0', X, Y + 4, TS, 1); px(ctx, '#c8c8d0', X, Y + 11, TS, 1);
    }
  }

  // ===== Công trình =====
  const FACADE = ['#f0d890', '#f2b8b0', '#a8dcc8', '#f4f0e4', '#a8c8e8', '#f0c890', '#d8e8a0', '#e8a890', '#c8b8e8', '#f8e8c0'];
  const SIGNS = ['#c8282a', '#2a58b8', '#e8b020', '#2a8a4a', '#e85a20', '#7a2a8a'];
  const SIGNWORDS = ['PHO', 'CAFE', 'BUN CHA', 'TAP HOA', 'SUA XE', 'KARAOKE', 'NHA NGHI', 'BANH MI', 'THUOC', 'VANG MA', 'BIA HOI', 'LAU', 'IN AN', 'GAS', 'CO DIEN', 'SON', 'THOI TRANG', 'VANG BAC', 'CHE', 'NEM', 'HAI SAN', 'XOI'];

  function drawStructure(ctx, s, ox, oy) {
    const X = s.x * TS - ox, Y = s.y * TS - oy, Wp = s.w * TS, Hp = s.h * TS;
    const r = G.mulberry32(s.seed | 0);
    switch (s.style) {
      case 'tube': case 'store': return drawTube(ctx, s, X, Y, Wp, Hp, r);
      case 'villa': return drawVilla(ctx, X, Y, Wp, Hp, r);
      case 'apt': return drawApt(ctx, X, Y, Wp, Hp, r);
      case 'tower': return drawTower(ctx, X, Y, Wp, Hp, r);
      case 'rural': return drawRural(ctx, X, Y, Wp, Hp, r);
      case 'fountain': return drawFountain(ctx, X, Y, Wp, Hp);
      case 'lm': return (LM[s.draw] || LM.generic)(ctx, X, Y, Wp, Hp, s, r);
    }
  }

  function roofFlat(ctx, X, Y, w, h, r, base) {
    px(ctx, base || '#b8b2a8', X, Y, w, h);
    px(ctx, '#cfc9be', X, Y, w, 1); px(ctx, '#9a948a', X, Y + h - 1, w, 1);
    px(ctx, '#a29c92', X, Y, 1, h); px(ctx, '#a29c92', X + w - 1, Y, 1, h);
    if (w >= 10 && h >= 8 && r() < 0.8) { // bồn nước inox
      const tx = X + 2 + Math.floor(r() * (w - 9)), ty = Y + 2 + Math.floor(r() * Math.max(1, h - 8));
      px(ctx, '#8a8a90', tx, ty + 1, 7, 5); px(ctx, '#e0e4e8', tx + 1, ty, 5, 5); px(ctx, '#ffffff', tx + 2, ty + 1, 2, 2);
    }
    if (r() < 0.3 && w > 6) px(ctx, '#4a8a3a', X + w - 5, Y + 2, 3, 3); // chậu cây
    if (r() < 0.25 && w > 6 && h > 6) { px(ctx, '#d0d0d8', X + 2, Y + h - 5, 4, 1); px(ctx, '#d0d0d8', X + 3, Y + h - 6, 2, 1); }
  }

  function windows(ctx, X, Y, w, h, cols, wc, frame, r, bal) {
    const cw = Math.max(5, Math.floor(w / cols));
    for (let cx = X + 2; cx + 4 <= X + w - 1; cx += cw) {
      px(ctx, frame, cx - 1, Y - 1, 5, 6);
      px(ctx, wc, cx, Y, 3, 4);
      if (bal) px(ctx, '#3a3a3a', cx - 1, Y + 4, 5, 1);
    }
  }

  function drawTube(ctx, s, X, Y, Wp, Hp, r) {
    const fh = Math.min(28, Hp - 10);
    const roofH = Hp - fh;
    // chia mặt tiền thành các nhà ống 1-2 ô
    let cx = 0;
    while (cx < Wp) {
      const sw = Math.min(Wp - cx, r() < 0.6 ? 16 : 24);
      const col = FACADE[Math.floor(r() * FACADE.length)];
      const rh = roofH - Math.floor(r() * 4);
      if (r() < 0.35) { // mái ngói đỏ
        px(ctx, '#a8503a', X + cx, Y + (roofH - rh), sw, rh);
        for (let yy = 2; yy < rh; yy += 3) px(ctx, '#8e402e', X + cx, Y + (roofH - rh) + yy, sw, 1);
        px(ctx, '#c86a50', X + cx, Y + (roofH - rh), sw, 1);
      } else roofFlat(ctx, X + cx, Y + (roofH - rh), sw, rh, r, ['#b8b2a8', '#a8a49c', '#c4bcae'][Math.floor(r() * 3)]);
      if (rh < roofH) px(ctx, '#7a7670', X + cx, Y, sw, roofH - rh);
      // mặt tiền
      const fy = Y + roofH;
      px(ctx, col, X + cx, fy, sw, fh);
      px(ctx, 'rgba(0,0,0,0.12)', X + cx + sw - 1, fy, 1, fh);
      px(ctx, 'rgba(255,255,255,0.25)', X + cx, fy, sw, 1);
      const floors = Math.max(1, Math.floor((fh - 12) / 8));
      for (let f = 0; f < floors; f++) {
        const wy = fy + 3 + f * 8;
        const green = r() < 0.5;
        px(ctx, green ? '#2e6a4a' : '#6a4a3a', X + cx + 3, wy, sw - 6, 5);
        px(ctx, '#8ab8d0', X + cx + 4, wy + 1, sw - 8, 3);
        if (r() < 0.6) px(ctx, '#3a3a3a', X + cx + 2, wy + 5, sw - 4, 1);
        if (r() < 0.25) px(ctx, '#e04a3a', X + cx + 3, wy - 1, 2, 1);
      }
      // tầng trệt: biển hiệu + cửa
      const gy = fy + fh - 11;
      if (s.style === 'store') {
        px(ctx, '#e8e8e8', X + cx, gy, sw, 11);
        px(ctx, '#d84a20', X + cx, gy, sw, 4); px(ctx, '#3aa03a', X + cx, gy + 4, sw, 1);
        G.pixText(ctx, 'MART', X + cx + Math.max(1, (sw - 15) >> 1), gy - 0, '#ffffff');
        px(ctx, '#9ad8f0', X + cx + 2, gy + 5, sw - 4, 6); px(ctx, '#ffffff', X + cx + (sw >> 1) - 1, gy + 5, 2, 6);
      } else {
        const sc = SIGNS[Math.floor(r() * SIGNS.length)];
        px(ctx, sc, X + cx + 1, gy, sw - 2, 5);
        const word = SIGNWORDS[Math.floor(r() * SIGNWORDS.length)];
        const tw = G.pixTextW(word);
        if (tw <= sw - 3) G.pixText(ctx, word, X + cx + ((sw - tw) >> 1), gy, sc === '#e8b020' ? '#c8282a' : '#ffffff');
        else px(ctx, '#ffffff', X + cx + 3, gy + 2, sw - 6, 1);
        if (r() < 0.5) { px(ctx, '#8a8a8a', X + cx + 1, gy + 5, sw - 2, 6); for (let yy = gy + 6; yy < gy + 11; yy += 2) px(ctx, '#6a6a6a', X + cx + 1, yy, sw - 2, 1); }
        else { px(ctx, '#3a3028', X + cx + 2, gy + 5, sw - 4, 6); px(ctx, '#f0d080', X + cx + 3, gy + 6, sw - 6, 2); }
      }
      cx += sw;
    }
  }

  function drawVilla(ctx, X, Y, Wp, Hp, r) {
    const fh = Math.min(26, Hp - 12), roofH = Hp - fh;
    px(ctx, '#b4583e', X, Y, Wp, roofH); for (let yy = 2; yy < roofH; yy += 3) px(ctx, '#984632', X, Y + yy, Wp, 1);
    px(ctx, '#d07a5a', X + 2, Y + 1, Wp - 4, 1);
    px(ctx, '#7a3a2a', X + (Wp >> 1) - 1, Y, 2, roofH);
    const fy = Y + roofH;
    px(ctx, '#ecc860', X, fy, Wp, fh); px(ctx, '#f8e0a0', X, fy, Wp, 2);
    for (let cx = X + 3; cx + 5 < X + Wp; cx += 9) {
      px(ctx, '#2a6a3a', cx, fy + 4, 6, 7); px(ctx, '#3e8a50', cx + 1, fy + 5, 1, 5); px(ctx, '#3e8a50', cx + 4, fy + 5, 1, 5);
      if (fh > 20) { px(ctx, '#2a6a3a', cx, fy + 14, 6, 8); px(ctx, '#ffffff', cx, fy + 13, 6, 1); }
    }
  }

  function drawApt(ctx, X, Y, Wp, Hp, r) {
    const fh = Hp - 16;
    roofFlat(ctx, X, Y, Wp, 16, r, '#a0a0a4');
    const col = ['#e8e4d8', '#d8d4c8', '#f0e0c0', '#e0c8b8', '#c8d4dc'][Math.floor(r() * 5)];
    px(ctx, col, X, Y + 16, Wp, fh);
    px(ctx, 'rgba(0,0,0,0.1)', X + Wp - 2, Y + 16, 2, fh);
    for (let fy = Y + 19; fy < Y + Hp - 6; fy += 6)
      for (let cx = X + 3; cx + 4 < X + Wp - 1; cx += 6) {
        px(ctx, '#4a5a6a', cx, fy, 4, 3);
        if (r() < 0.25) px(ctx, '#f0f0f0', cx + 4, fy + 1, 1, 2);
        if (r() < 0.15) px(ctx, '#e04a5a', cx, fy + 3, 4, 1);
      }
    px(ctx, '#5a5a62', X + (Wp >> 1) - 3, Y + Hp - 6, 6, 6);
  }

  function drawTower(ctx, X, Y, Wp, Hp, r) {
    const roofH = 12;
    px(ctx, '#7a8a96', X, Y, Wp, roofH); px(ctx, '#9aaab6', X + 1, Y + 1, Wp - 2, roofH - 2);
    if (r() < 0.5) { ctx.strokeStyle = '#e8e8e8'; ctx.strokeRect(X + (Wp >> 1) - 4.5, Y + 1.5, 9, 8); G.pixText(ctx, 'H', X + (Wp >> 1) - 1, Y + 3, '#e8e8e8'); }
    const glass = ['#4a7ab0', '#3a8a9a', '#5a6a90', '#3a6a8a'][Math.floor(r() * 4)];
    const g = ctx.createLinearGradient(X, 0, X + Wp, 0);
    g.addColorStop(0, glass); g.addColorStop(0.5, '#9ac8e8'); g.addColorStop(1, glass);
    ctx.fillStyle = g; ctx.fillRect(X, Y + roofH, Wp, Hp - roofH);
    for (let yy = Y + roofH + 3; yy < Y + Hp - 4; yy += 4) px(ctx, 'rgba(20,30,50,0.35)', X, yy, Wp, 1);
    for (let xx = X + 4; xx < X + Wp; xx += 6) px(ctx, 'rgba(20,30,50,0.25)', xx, Y + roofH, 1, Hp - roofH);
    px(ctx, '#2a2a30', X + (Wp >> 1) - 4, Y + Hp - 6, 8, 6);
  }

  function drawRural(ctx, X, Y, Wp, Hp, r) {
    px(ctx, '#a8503a', X + 1, Y + 1, Wp - 2, 14); for (let yy = 3; yy < 14; yy += 3) px(ctx, '#8e402e', X + 1, Y + yy, Wp - 2, 1);
    px(ctx, '#e8dcc0', X + 2, Y + 15, Wp - 4, Hp - 16);
    px(ctx, '#6a4a2a', X + (Wp >> 1) - 2, Y + Hp - 8, 4, 7);
  }

  function drawFountain(ctx, X, Y, Wp, Hp) {
    ctx.fillStyle = '#b8b0a0'; ctx.beginPath(); ctx.arc(X + 16, Y + 16, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a9ad0'; ctx.beginPath(); ctx.arc(X + 16, Y + 16, 12, 0, 7); ctx.fill();
    // hoa sen
    ctx.fillStyle = '#f0a0c0';
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(X + 16 + Math.cos(a) * 5, Y + 16 + Math.sin(a) * 5, 4, 2, a, 0, 7); ctx.fill(); }
    px(ctx, '#f8e070', X + 14, Y + 14, 4, 4);
  }

  // ===== Hàm vẽ địa danh =====
  function roofCurve(ctx, X, Y, w, h, col, dark) {
    // mái đình cong
    px(ctx, col, X + 2, Y + 2, w - 4, h - 2);
    for (let yy = Y + 4; yy < Y + h; yy += 3) px(ctx, dark, X + 2, yy, w - 4, 1);
    px(ctx, dark, X, Y, 3, 3); px(ctx, dark, X + w - 3, Y, 3, 3);
    px(ctx, '#e8c050', X + 2, Y + 1, w - 4, 1);
  }
  function columns(ctx, X, Y, w, h, n, col, shade) {
    for (let i = 0; i < n; i++) { const cx = X + Math.floor((i + 0.5) * w / n) - 1; px(ctx, col, cx, Y, 3, h); px(ctx, shade, cx + 2, Y, 1, h); }
  }
  function arches(ctx, X, Y, w, n, col, h) {
    for (let i = 0; i < n; i++) { const cx = X + Math.floor((i + 0.5) * w / n) - 3; px(ctx, col, cx, Y + 3, 6, h - 3); px(ctx, col, cx + 1, Y + 1, 4, 2); }
  }

  const LM = {
    generic(ctx, X, Y, W, H) { px(ctx, '#ccc', X, Y, W, H); },
    thaprua(ctx, X, Y) {
      px(ctx, '#4a8a3a', X + 2, Y + 18, 28, 12); px(ctx, '#3a7030', X + 4, Y + 26, 24, 4);
      px(ctx, '#d8c8a0', X + 9, Y + 10, 14, 14); px(ctx, '#bca878', X + 9, Y + 22, 14, 2);
      px(ctx, '#3a3020', X + 11, Y + 15, 3, 6); px(ctx, '#3a3020', X + 18, Y + 15, 3, 6);
      px(ctx, '#e8dcb8', X + 11, Y + 4, 10, 7); px(ctx, '#3a3020', X + 14, Y + 6, 4, 4);
      px(ctx, '#8a5a3a', X + 8, Y + 9, 16, 2); px(ctx, '#8a5a3a', X + 10, Y + 3, 12, 2);
      px(ctx, '#e8dcb8', X + 13, Y, 6, 3); px(ctx, '#c8a040', X + 15, Y - 2, 2, 2);
    },
    temple(ctx, X, Y, W, H) {
      roofCurve(ctx, X, Y, W, 22, '#b84a30', '#8a3020');
      px(ctx, '#e8c860', X + 2, Y + 22, W - 4, H - 22);
      columns(ctx, X + 2, Y + 22, W - 4, H - 22, 5, '#b82a20', '#8a1a14');
      px(ctx, '#5a2a1a', X + (W >> 1) - 4, Y + H - 12, 8, 12);
      px(ctx, '#f0d050', X + (W >> 1) - 6, Y + 20, 12, 3);
    },
    thapbut(ctx, X, Y) {
      px(ctx, '#9a9488', X + 3, Y + 22, 10, 10); px(ctx, '#b8b2a4', X + 5, Y + 6, 6, 18); px(ctx, '#a8a294', X + 9, Y + 6, 2, 18);
      px(ctx, '#d0caba', X + 6, Y + 2, 4, 5); px(ctx, '#3a3a3a', X + 7, Y - 2, 2, 4);
      px(ctx, '#7a7468', X + 6, Y + 12, 4, 6);
    },
    hamcamap(ctx, X, Y, W, H) {
      px(ctx, '#9a9a9e', X, Y, W, 22); px(ctx, '#c8c8c8', X + 3, Y + 2, W - 6, 18);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.strokeRect(X + 10.5, Y + 4.5, W - 21, 12);
      G.pixText(ctx, 'LAIKA CAFE', X + 18, Y + 8, '#f0e060');
      // mặt tiền bo tròn nhiều tầng
      px(ctx, '#ece6d8', X, Y + 22, W, H - 22);
      for (let f = 0; f < 4; f++) {
        const fy = Y + 25 + f * 12;
        px(ctx, '#3a3a3a', X + 2, fy + 8, W - 4, 1);
        for (let cx = X + 4; cx < X + W - 6; cx += 8) { px(ctx, '#7aa8c8', cx, fy, 6, 7); px(ctx, '#f8e0a0', cx + 2, fy + 1, 1, 1); }
      }
      px(ctx, '#d83a2a', X + 30, Y + 36, 40, 5); G.pixText(ctx, 'CHA CA', X + 38, Y + 36, '#ffffff');
      px(ctx, '#2a7a3a', X + 20, Y + 61, 30, 5); G.pixText(ctx, 'CONG CAFE', X + 18, Y + 61, '#f8f0d0');
      px(ctx, '#2a3a4a', X + 4, Y + H - 10, W - 8, 10);
      for (let cx = X + 6; cx < X + W - 6; cx += 10) px(ctx, '#9ac8e0', cx, Y + H - 9, 7, 8);
    },
    statue(ctx, X, Y, W, H) {
      px(ctx, '#a8a49a', X, Y + 26, W, H - 26); px(ctx, '#c8c4ba', X + 2, Y + 28, W - 4, 2);
      px(ctx, '#2a2a2e', X + 16, Y + 18, 16, 14); G.pixText(ctx, 'LY', X + 20, Y + 22, '#e8c060');
      px(ctx, '#4a3a2a', X + 19, Y + 4, 10, 16); px(ctx, '#3a2e22', X + 18, Y + 10, 12, 8);
      px(ctx, '#5a4a3a', X + 21, Y - 2, 6, 6); px(ctx, '#2a2218', X + 20, Y - 4, 8, 2);
      px(ctx, '#8a7a5a', X + 29, Y + 6, 2, 8);
      px(ctx, '#e04a2a', X + 4, Y + 30, 3, 3); px(ctx, '#e04a2a', X + 41, Y + 30, 3, 3);
    },
    buudien(ctx, X, Y, W, H) {
      px(ctx, '#8a8070', X, Y, W, 18); px(ctx, '#a89c88', X + 2, Y + 2, W - 4, 14);
      px(ctx, '#f0e0b0', X, Y + 18, W, H - 18); px(ctx, '#fff3cc', X, Y + 18, W, 2);
      px(ctx, '#f0e0b0', X + (W >> 1) - 8, Y + 4, 16, 16);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 11, 5, 0, 7); ctx.fill();
      px(ctx, '#222', X + (W >> 1), Y + 8, 1, 4); px(ctx, '#222', X + (W >> 1), Y + 11, 3, 1);
      for (let cx = X + 4; cx < X + W - 4; cx += 8) { px(ctx, '#3a4a5a', cx, Y + 26, 5, 9); px(ctx, '#3a4a5a', cx, Y + 42, 5, 9); }
      G.pixText(ctx, 'BUU DIEN', X + (W >> 1) - 15, Y + 20, '#a83020');
      px(ctx, '#5a3a2a', X + (W >> 1) - 5, Y + H - 12, 10, 12);
    },
    nganhang(ctx, X, Y, W, H) {
      px(ctx, '#9a968e', X, Y, W, 16);
      ctx.fillStyle = '#e8e4dc'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 18, 12, Math.PI, 0); ctx.fill();
      px(ctx, '#c8c4b8', X + (W >> 1) - 12, Y + 14, 24, 4);
      px(ctx, '#d83a2a', X + (W >> 1), Y - 2, 4, 3); px(ctx, '#444', X + (W >> 1) - 1, Y - 2, 1, 10);
      px(ctx, '#d0ccc2', X, Y + 18, W, H - 18);
      for (let cx = X + 3; cx < X + W - 4; cx += 8) { px(ctx, '#4a4a50', cx, Y + 24, 5, 10); px(ctx, '#4a4a50', cx, Y + 40, 5, 10); px(ctx, '#e8e4dc', cx + 6, Y + 18, 1, H - 18); }
      px(ctx, '#e4e0d6', X + (W >> 1) - 12, Y + 18, 24, H - 18);
      px(ctx, '#4a4a50', X + (W >> 1) - 7, Y + H - 18, 5, 18); px(ctx, '#4a4a50', X + (W >> 1) + 2, Y + H - 18, 5, 18);
      for (let i = 0; i < 4; i++) px(ctx, '#c82a2a', X + 10 + i * 6 + (i > 1 ? 40 : 0), Y + H - 14, 2, 6);
    },
    nhahat(ctx, X, Y, W, H) {
      px(ctx, '#5a6a7a', X, Y, W, 24); px(ctx, '#6a7a8a', X + 2, Y + 2, W - 4, 20);
      ctx.fillStyle = '#7a8a9a'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 14, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e8e4dc'; ctx.beginPath(); ctx.arc(X + 14, Y + 14, 6, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(X + W - 14, Y + 14, 6, Math.PI, 0); ctx.fill();
      px(ctx, '#c8a040', X + (W >> 1) - 1, Y, 2, 4); px(ctx, '#d83a2a', X + (W >> 1), Y - 4, 4, 3);
      px(ctx, '#f0cc70', X, Y + 24, W, H - 24); px(ctx, '#f8e0a0', X, Y + 24, W, 2);
      columns(ctx, X + 30, Y + 26, W - 60, H - 30, 6, '#f8f4ea', '#d8d0c0');
      arches(ctx, X + 2, Y + 30, 26, 3, '#4a5a6a', H - 34); arches(ctx, X + W - 28, Y + 30, 26, 3, '#4a5a6a', H - 34);
      G.pixText(ctx, 'NHA HAT LON', X + (W >> 1) - 21, Y + 26, '#8a3a20');
    },
    baotang(ctx, X, Y, W, H) {
      px(ctx, '#9a6a4a', X, Y, W, 18);
      ctx.fillStyle = '#b07a52'; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; ctx.lineTo(X + (W >> 1) + Math.cos(a) * 14, Y + 16 + Math.sin(a) * 12); } ctx.fill();
      px(ctx, '#d8a868', X + (W >> 1) - 3, Y + 6, 6, 6);
      px(ctx, '#e8b878', X, Y + 26, W, H - 26);
      columns(ctx, X + 8, Y + 30, W - 16, H - 34, 6, '#f0d0a0', '#c89868');
      px(ctx, '#5a3a2a', X + (W >> 1) - 5, Y + H - 12, 10, 12);
    },
    nhatho(ctx, X, Y, W, H) {
      px(ctx, '#6a6a6e', X + 16, Y, W - 32, 30); // mái giữa
      px(ctx, '#7a7a7e', X, Y + 6, 16, H - 6); px(ctx, '#7a7a7e', X + W - 16, Y + 6, 16, H - 6);
      px(ctx, '#8e8e90', X + 1, Y + 8, 14, H - 8); px(ctx, '#8e8e90', X + W - 15, Y + 8, 14, H - 8);
      px(ctx, '#9a9a96', X + 16, Y + 30, W - 32, H - 30);
      for (let i = 0; i < 2; i++) {
        const tx = i ? X + W - 15 : X + 1;
        for (let yy = Y + 14; yy < Y + H - 14; yy += 12) { px(ctx, '#3a3a40', tx + 3, yy, 3, 9); px(ctx, '#3a3a40', tx + 8, yy, 3, 9); px(ctx, '#3a3a40', tx + 4, yy - 1, 1, 1); }
        px(ctx, '#aaaaa8', tx, Y + 6, 14, 2);
      }
      ctx.fillStyle = '#c84a4a'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 44, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a6ac8'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 44, 3, 0, 7); ctx.fill();
      px(ctx, '#e8e8e8', X + (W >> 1) - 1, Y + 20, 2, 9); px(ctx, '#e8e8e8', X + (W >> 1) - 3, Y + 23, 6, 2);
      ctx.fillStyle = '#7a3a2a'; ctx.beginPath(); ctx.moveTo(X + (W >> 1) - 6, Y + H); ctx.lineTo(X + (W >> 1) - 6, Y + H - 14); ctx.lineTo(X + (W >> 1), Y + H - 22); ctx.lineTo(X + (W >> 1) + 6, Y + H - 14); ctx.lineTo(X + (W >> 1) + 6, Y + H); ctx.fill();
      px(ctx, '#7a3a2a', X + 4, Y + H - 12, 7, 12); px(ctx, '#7a3a2a', X + W - 11, Y + H - 12, 7, 12);
    },
    hoalo(ctx, X, Y, W, H) {
      px(ctx, '#8a7a5a', X, Y, W, 20); px(ctx, '#6a6a6a', X, Y, W, 2);
      for (let cx = X; cx < X + W; cx += 4) px(ctx, '#3a3a3a', cx, Y + 1, 1, 2);
      px(ctx, '#e0c070', X, Y + 20, W, H - 20); px(ctx, '#c8a050', X, Y + 20, W, 2);
      px(ctx, '#d0b060', X + (W >> 1) - 18, Y + 14, 36, H - 14);
      G.pixText(ctx, 'MAISON', X + (W >> 1) - 11, Y + 24, '#5a3a20');
      G.pixText(ctx, 'CENTRALE', X + (W >> 1) - 15, Y + 31, '#5a3a20');
      px(ctx, '#3a2a1a', X + (W >> 1) - 7, Y + H - 16, 14, 16); px(ctx, '#5a4a3a', X + (W >> 1) - 1, Y + H - 16, 2, 16);
      for (let cx = X + 4; cx < X + 22; cx += 7) px(ctx, '#4a3a2a', cx, Y + 46, 3, 8);
      for (let cx = X + W - 22; cx < X + W - 4; cx += 7) px(ctx, '#4a3a2a', cx, Y + 46, 3, 8);
    },
    ganoi(ctx, X, Y, W, H) {
      px(ctx, '#8a8a8a', X, Y + 8, W, 20); px(ctx, '#a0a0a0', X + 2, Y + 10, W - 4, 16);
      px(ctx, '#f0e8d0', X, Y + 28, W, H - 28);
      px(ctx, '#f4ecd8', X + (W >> 1) - 20, Y, 40, H);
      px(ctx, '#b0a890', X + (W >> 1) - 20, Y, 40, 6);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 16, 6, 0, 7); ctx.fill();
      px(ctx, '#222', X + (W >> 1), Y + 12, 1, 5); px(ctx, '#222', X + (W >> 1), Y + 16, 4, 1);
      px(ctx, '#c82a2a', X + (W >> 1) - 18, Y + 28, 36, 7); G.pixText(ctx, 'GA HA NOI', X + (W >> 1) - 17, Y + 29, '#ffe060');
      for (let cx = X + 4; cx < X + W - 4; cx += 9) if (Math.abs(cx - (X + W / 2)) > 22) { px(ctx, '#4a5a6a', cx, Y + 34, 6, 10); px(ctx, '#4a5a6a', cx, Y + 50, 6, 10); }
      px(ctx, '#3a4a5a', X + (W >> 1) - 12, Y + H - 18, 24, 18); px(ctx, '#9ac8e0', X + (W >> 1) - 10, Y + H - 16, 20, 14);
    },
    smallstation(ctx, X, Y, W, H) {
      px(ctx, '#a8503a', X, Y, W, 20); for (let yy = Y + 3; yy < Y + 20; yy += 3) px(ctx, '#8e402e', X, yy, W, 1);
      px(ctx, '#f0d080', X, Y + 20, W, H - 20); px(ctx, '#fff0b0', X, Y + 20, W, 2);
      for (let cx = X + 4; cx < X + W - 4; cx += 10) px(ctx, '#2a6a4a', cx, Y + 26, 6, 10);
      px(ctx, '#c82a2a', X + (W >> 1) - 10, Y + 21, 20, 5); G.pixText(ctx, 'GA', X + (W >> 1) - 3, Y + 21, '#fff');
      px(ctx, '#5a3a2a', X + (W >> 1) - 5, Y + H - 14, 10, 14);
    },
    lang(ctx, X, Y, W, H) {
      px(ctx, '#4a4a50', X + 6, Y, W - 12, 10); px(ctx, '#6a6a70', X + 10, Y + 2, W - 20, 6);
      px(ctx, '#8a8a8e', X + 2, Y + 10, W - 4, 12); px(ctx, '#7a2a2a', X + 2, Y + 20, W - 4, 2);
      px(ctx, '#a8a8a8', X, Y + 22, W, H - 22);
      columns(ctx, X + 10, Y + 24, W - 20, H - 40, 10, '#c8c8c8', '#8a8a8a');
      px(ctx, '#2a2a2e', X + (W >> 1) - 18, Y + 24, 36, 6);
      G.pixText(ctx, 'HO CHI MINH', X + (W >> 1) - 21, Y + 25, '#c83a2a');
      px(ctx, '#8a8a8e', X - 0, Y + H - 16, W, 16); for (let yy = Y + H - 14; yy < Y + H; yy += 3) px(ctx, '#9e9ea2', X, yy, W, 1);
    },
    doanmon(ctx, X, Y, W, H) {
      // lầu trên cửa
      roofCurve(ctx, X + 30, Y, W - 60, 12, '#b04a30', '#7a3020');
      px(ctx, '#8a2a22', X + 32, Y + 12, W - 64, 10);
      for (let cx = X + 34; cx < X + W - 34; cx += 5) px(ctx, '#c83a2a', cx, Y + 12, 2, 10);
      // tường thành
      px(ctx, '#6a4a3a', X, Y + 22, W, H - 22);
      for (let yy = Y + 24; yy < Y + H; yy += 4) for (let cx = X + ((yy >> 2) & 1) * 3; cx < X + W; cx += 6) px(ctx, '#5a3e30', cx, yy, 5, 3);
      for (let cx = X; cx < X + W; cx += 6) px(ctx, '#7a5a48', cx, Y + 20, 4, 3);
      for (let i = 0; i < 5; i++) { const cx = X + 10 + i * ((W - 28) / 4); px(ctx, '#1a1614', cx, Y + H - 16, 9, 16); px(ctx, '#1a1614', cx + 1, Y + H - 18, 7, 2); }
    },
    cotco(ctx, X, Y, W, H) {
      px(ctx, '#8a7a6a', X, Y + 40, W, 24); px(ctx, '#7a6a5a', X + 4, Y + 30, W - 8, 12);
      px(ctx, '#a89a88', X + 16, Y + 6, 16, 36); px(ctx, '#8a7c6a', X + 28, Y + 6, 4, 36);
      for (let yy = Y + 10; yy < Y + 40; yy += 8) px(ctx, '#3a3028', X + 22, yy, 4, 3);
      px(ctx, '#6a5e50', X + 14, Y + 4, 20, 3);
      px(ctx, '#444', X + 24, Y - 14, 1, 20); px(ctx, '#d82a20', X + 25, Y - 14, 12, 8); px(ctx, '#f8d820', X + 30, Y - 11, 2, 2);
    },
    motcot(ctx, X, Y) {
      px(ctx, '#8a8070', X + 14, Y + 18, 4, 14);
      px(ctx, '#e8c860', X + 7, Y + 8, 18, 10);
      roofCurve(ctx, X + 4, Y, 24, 10, '#b04a30', '#7a3020');
      px(ctx, '#b82a20', X + 8, Y + 10, 2, 8); px(ctx, '#b82a20', X + 22, Y + 10, 2, 8);
    },
    vanmieu(ctx, X, Y, W, H) {
      px(ctx, '#e8dcc0', X, Y + 20, W, H - 20); px(ctx, '#b0a080', X, Y + 20, W, 2);
      roofCurve(ctx, X + 4, Y + 10, W - 8, 12, '#b84a30', '#8a3020');
      roofCurve(ctx, X + 30, Y, W - 60, 12, '#b84a30', '#8a3020');
      px(ctx, '#e8dcc0', X + 32, Y + 12, W - 64, 10);
      ctx.fillStyle = '#5a3a2a'; ctx.beginPath(); ctx.arc(X + (W >> 1), Y + 17, 3, 0, 7); ctx.fill();
      for (let i = 0; i < 3; i++) { const cx = X + 20 + i * ((W - 50) / 2); px(ctx, '#5a3a2a', cx, Y + H - 14, 10, 14); }
      G.pixText(ctx, 'VAN MIEU', X + (W >> 1) - 15, Y + 26, '#8a2a1a');
    },
    botnuoc(ctx, X, Y, W, H) {
      ctx.fillStyle = '#c8c4bc'; ctx.beginPath(); ctx.ellipse(X + W / 2, Y + 10, W / 2 - 1, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e0dcd4'; ctx.beginPath(); ctx.ellipse(X + W / 2, Y + 9, W / 2 - 4, 5, 0, 0, 7); ctx.fill();
      px(ctx, '#d0ccc4', X + 1, Y + 10, W - 2, H - 10); px(ctx, '#b0aca4', X + W - 8, Y + 10, 7, H - 10);
      for (let i = 0; i < 5; i++) { px(ctx, '#a8a49c', X + 4 + i * 9, Y + 30, 6, 16); px(ctx, '#e8e4dc', X + 5 + i * 9, Y + 28, 4, 2); }
      for (let i = 0; i < 4; i++) px(ctx, '#3a3a3a', X + 8 + i * 10, Y + 16, 2, 5);
      px(ctx, '#a8a49c', X + 1, Y + 26, W - 2, 1);
    },
    home(ctx, X, Y, W, H, s, r) {
      px(ctx, '#a8503a', X, Y, W, 26); for (let yy = Y + 3; yy < Y + 26; yy += 3) px(ctx, '#8e402e', X, yy, W, 1);
      px(ctx, '#f0d890', X, Y + 26, W, H - 26);
      px(ctx, '#2e6a4a', X + 6, Y + 30, 10, 8); px(ctx, '#2e6a4a', X + W - 16, Y + 30, 10, 8);
      px(ctx, '#c8282a', X + 2, Y + 40, W - 4, 7); G.pixText(ctx, 'VANG MA ONG BA', X + 5, Y + 41, '#ffe060');
      px(ctx, '#3a2a1a', X + 6, Y + 48, W - 12, 16);
      // đèn lồng giấy treo
      const lc = ['#e83a2a', '#f8c020', '#e85a9a', '#3aa0e8', '#f08020'];
      for (let i = 0; i < 6; i++) { px(ctx, '#333', X + 6 + i * 9, Y + 47, 1, 2); ctx.fillStyle = lc[i % 5]; ctx.beginPath(); ctx.ellipse(X + 6.5 + i * 9, Y + 52, 3, 3.5, 0, 0, 7); ctx.fill(); }
      px(ctx, '#f0e0a0', X + 22, Y + 56, 20, 8);
    },
    tranquoc(ctx, X, Y, W, H) {
      // bảo tháp 11 tầng
      const cx = X + 16;
      for (let i = 0; i < 11; i++) {
        const ww = 18 - i, yy = Y + 52 - i * 5;
        px(ctx, '#b0482e', cx - (ww >> 1), yy, ww, 5); px(ctx, '#d8683e', cx - (ww >> 1), yy, ww, 1);
        px(ctx, '#3a2018', cx - 1, yy + 2, 2, 2);
      }
      px(ctx, '#e8c060', cx - 2, Y - 6, 4, 6);
      // chùa
      roofCurve(ctx, X + 30, Y + 22, 34, 14, '#b84a30', '#8a3020');
      px(ctx, '#f0d070', X + 32, Y + 36, 30, H - 36);
      columns(ctx, X + 32, Y + 36, 30, H - 36, 4, '#b82a20', '#8a1a14');
    },
    lotte(ctx, X, Y, W, H) {
      px(ctx, '#2a3a5a', X, Y, W, 14); px(ctx, '#3a5a8a', X + 2, Y + 2, W - 4, 10);
      ctx.fillStyle = '#4a6a9a'; ctx.beginPath(); ctx.moveTo(X + 6, Y + 14); ctx.quadraticCurveTo(X + W / 2, Y - 10, X + W - 6, Y + 14); ctx.fill();
      const g = ctx.createLinearGradient(X, 0, X + W, 0);
      g.addColorStop(0, '#22324e'); g.addColorStop(0.45, '#6a90c0'); g.addColorStop(1, '#1a2a44');
      ctx.fillStyle = g; ctx.fillRect(X + 4, Y + 14, W - 8, H - 14);
      for (let yy = Y + 18; yy < Y + H - 10; yy += 3) px(ctx, 'rgba(10,20,40,0.45)', X + 4, yy, W - 8, 1);
      for (let xx = X + 6; xx < X + W - 4; xx += 4) px(ctx, 'rgba(160,200,255,0.25)', xx, Y + 14, 1, H - 24);
      px(ctx, '#d8d0c0', X, Y + H - 16, W, 16); px(ctx, '#e8302a', X + 18, Y + H - 14, 60, 6);
      G.pixText(ctx, 'LOTTE', X + 38, Y + H - 14, '#ffffff');
    },
    metropolis(ctx, X, Y, W, H) {
      for (let i = 0; i < 2; i++) {
        const tx = X + 6 + i * 52, tw = 46;
        px(ctx, '#7a8890', tx, Y, tw, 10); px(ctx, '#9aa8b0', tx + 2, Y + 2, tw - 4, 6);
        const g = ctx.createLinearGradient(tx, 0, tx + tw, 0); g.addColorStop(0, '#3a5a6a'); g.addColorStop(0.5, '#a8c8d8'); g.addColorStop(1, '#3a5a6a');
        ctx.fillStyle = g; ctx.fillRect(tx, Y + 10, tw, H - 40);
        for (let yy = Y + 13; yy < Y + H - 30; yy += 4) px(ctx, 'rgba(20,40,50,0.35)', tx, yy, tw, 1);
      }
      px(ctx, '#e8e4dc', X, Y + H - 30, W, 30); px(ctx, '#c8c4bc', X, Y + H - 30, W, 3);
      px(ctx, '#c8282a', X + 30, Y + H - 26, 52, 7); G.pixText(ctx, 'VINCOM', X + 45, Y + H - 25, '#fff');
      px(ctx, '#3a4a5a', X + W / 2 - 14, Y + H - 14, 28, 14); px(ctx, '#9ac8e0', X + W / 2 - 12, Y + H - 12, 24, 12);
    },
    vincom(ctx, X, Y, W, H, s) {
      px(ctx, '#a8a4a0', X, Y, W, 24); px(ctx, '#c4c0ba', X + 3, Y + 3, W - 6, 18);
      for (let i = 0; i < 3; i++) px(ctx, '#8a8884', X + 10 + i * 30, Y + 8, 14, 8);
      px(ctx, '#f0ece4', X, Y + 24, W, H - 24); px(ctx, '#ffffff', X, Y + 24, W, 2);
      px(ctx, '#4a7ab0', X + 4, Y + 30, W - 8, 10);
      for (let cx = X + 6; cx < X + W - 6; cx += 8) px(ctx, '#2a4a6a', cx, Y + 30, 1, 10);
      const name = s.lm.id === 'tttmlb' ? 'TTTM LONG BIEN' : 'VINCOM';
      const tw = G.pixTextW(name, 2);
      px(ctx, '#c8282a', X + (W - tw) / 2 - 3, Y + 42, tw + 6, 13);
      G.pixText(ctx, name, X + (W - tw) / 2, Y + 44, '#ffffff', 2);
      px(ctx, '#3a4a5a', X + W / 2 - 16, Y + H - 16, 32, 16); px(ctx, '#9ad0e8', X + W / 2 - 14, Y + H - 14, 28, 14); px(ctx, '#fff', X + W / 2, Y + H - 14, 1, 14);
      if (s.lm.id === 'vincom_bt') { px(ctx, '#e8b020', X + 4, Y + 58, 30, 7); G.pixText(ctx, 'CINEMA', X + 7, Y + 59, '#2a2a2a'); }
    },
    keangnam(ctx, X, Y, W, H) {
      for (let i = 0; i < 2; i++) {
        const tx = X + 4 + i * 46, tw = 38;
        ctx.fillStyle = '#5a7a9a'; ctx.beginPath(); ctx.ellipse(tx + tw / 2, Y + 8, tw / 2, 7, 0, 0, 7); ctx.fill();
        const g = ctx.createLinearGradient(tx, 0, tx + tw, 0); g.addColorStop(0, '#2a4a6a'); g.addColorStop(0.5, '#8ab8e0'); g.addColorStop(1, '#2a4a6a');
        ctx.fillStyle = g; ctx.fillRect(tx, Y + 8, tw, H - 30);
        for (let yy = Y + 10; yy < Y + H - 22; yy += 3) px(ctx, 'rgba(10,20,40,0.4)', tx, yy, tw, 1);
      }
      px(ctx, '#d8d8dc', X, Y + H - 22, W, 22); G.pixText(ctx, 'LANDMARK 72', X + 26, Y + H - 16, '#2a4a8a');
    },
    royal(ctx, X, Y, W, H) {
      px(ctx, '#9a8a7a', X, Y, W, 22);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = '#d8c8a0'; ctx.beginPath(); ctx.arc(X + 30 + i * 50, Y + 16, 9, Math.PI, 0); ctx.fill(); px(ctx, '#c8a040', X + 29 + i * 50, Y + 4, 2, 4); }
      px(ctx, '#f0e4c8', X, Y + 22, W, H - 22); px(ctx, '#d8c8a8', X, Y + 22, W, 3);
      columns(ctx, X + 6, Y + 26, W - 12, H - 30, 14, '#fff8e8', '#d8c8a8');
      px(ctx, '#7a5a3a', X + W / 2 - 40, Y + 30, 80, 9); G.pixText(ctx, 'ROYAL CITY', X + W / 2 - 19, Y + 32, '#f8e0a0');
      px(ctx, '#3a4a5a', X + W / 2 - 16, Y + H - 16, 32, 16); px(ctx, '#9ad0e8', X + W / 2 - 14, Y + H - 14, 28, 14);
    },
    times(ctx, X, Y, W, H) {
      px(ctx, '#e0dcd4', X, Y, W, H);
      for (let i = 0; i < 4; i++) {
        const tx = X + 4 + i * 39, tw = 32;
        px(ctx, '#8a8a8e', tx, Y + 2, tw, 10);
        px(ctx, '#ece8e0', tx, Y + 12, tw, H - 44);
        for (let yy = Y + 15; yy < Y + H - 34; yy += 5) for (let xx = tx + 2; xx < tx + tw - 3; xx += 5) px(ctx, '#5a6a7a', xx, yy, 3, 3);
        G.pixText(ctx, 'T' + (i + 1), tx + 12, Y + 5, '#fff');
      }
      px(ctx, '#d8d0c0', X, Y + H - 32, W, 32); px(ctx, '#c8282a', X + W / 2 - 30, Y + H - 28, 60, 7); G.pixText(ctx, 'TIMES CITY', X + W / 2 - 19, Y + H - 27, '#fff');
      px(ctx, '#3a4a5a', X + W / 2 - 16, Y + H - 16, 32, 16); px(ctx, '#9ad0e8', X + W / 2 - 14, Y + H - 14, 28, 14);
    },
    bachmai(ctx, X, Y, W, H) {
      px(ctx, '#a84a3a', X, Y, W, 18); px(ctx, '#3a8a8a', X + 20, Y + 2, 40, 8); px(ctx, '#3a8a8a', X + W - 60, Y + 2, 40, 8);
      px(ctx, '#e8c870', X, Y + 18, W, H - 18); px(ctx, '#f8e0a0', X, Y + 18, W, 2);
      for (let f = 0; f < 3; f++) for (let cx = X + 4; cx < X + W - 4; cx += 7) { px(ctx, '#2e5a4a', cx, Y + 23 + f * 11, 4, 7); px(ctx, '#2e5a4a', cx + 1, Y + 22 + f * 11, 2, 1); }
      px(ctx, '#ffffff', X + W / 2 - 34, Y + 56, 68, 9); G.pixText(ctx, 'BV BACH MAI', X + W / 2 - 21, Y + 58, '#c82a2a');
      px(ctx, '#e83a3a', X + W / 2 - 42, Y + 56, 7, 9); px(ctx, '#fff', X + W / 2 - 39, Y + 57, 1, 7); px(ctx, '#fff', X + W / 2 - 41, Y + 60, 5, 1);
      px(ctx, '#3a4a5a', X + W / 2 - 10, Y + H - 12, 20, 12); px(ctx, '#9ad0e8', X + W / 2 - 8, Y + H - 10, 16, 10);
    },
    bachkhoa(ctx, X, Y, W, H) {
      px(ctx, '#8a8070', X, Y, W, 20); px(ctx, '#d83a2a', X + W / 2 + 10, Y - 8, 8, 5); px(ctx, '#444', X + W / 2 + 9, Y - 8, 1, 12);
      px(ctx, '#f4f0e6', X, Y + 20, W, H - 20);
      for (let f = 0; f < 4; f++) for (let cx = X + 3; cx < X + W - 4; cx += 8) px(ctx, '#2a2a30', cx, Y + 24 + f * 8, 5, 4);
      px(ctx, '#e8e4da', X, Y + 23 + 4 * 8, W, 2);
      px(ctx, '#c8282a', X + W / 2 - 50, Y + 12, 100, 7); G.pixText(ctx, 'DAI HOC BACH KHOA HA NOI', X + W / 2 - 47, Y + 13, '#ffe060');
      px(ctx, '#5a3a2a', X + W / 2 - 8, Y + H - 14, 16, 14);
    },
    benxe(ctx, X, Y, W, H) {
      px(ctx, '#2a6ab0', X, Y, W, 24); px(ctx, '#3a8ad0', X + 4, Y + 3, W - 8, 4);
      px(ctx, '#e8e4dc', X, Y + 24, W, H - 24);
      px(ctx, '#2a4a8a', X + W / 2 - 50, Y + 28, 100, 8); G.pixText(ctx, 'BEN XE NUOC NGAM', X + W / 2 - 31, Y + 30, '#fff');
      for (let i = 0; i < 4; i++) { px(ctx, '#e8e8e8', X + 10 + i * 40, Y + 44, 30, 16); px(ctx, '#2a6ab0', X + 10 + i * 40, Y + 50, 30, 3); px(ctx, '#7ab0d0', X + 12 + i * 40, Y + 45, 26, 4); }
      px(ctx, '#3a4a5a', X + W / 2 - 10, Y + H - 12, 20, 12);
    }
  };
  G.LM_DRAW = LM;

  function renderChunk(world, cx, cy) {
    const c = document.createElement('canvas');
    c.width = c.height = CH * TS;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const ox = cx * CH * TS, oy = cy * CH * TS;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const tx = cx * CH + x, ty = cy * CH + y;
      if (tx >= world.W || ty >= world.H) continue;
      drawTile(ctx, world, tx, ty, x * TS, y * TS);
    }
    // công trình giao với chunk
    const seen = new Set();
    for (let y = -16; y < CH + 2; y++) for (let x = -12; x < CH + 2; x++) {
      const tx = cx * CH + x, ty = cy * CH + y;
      if (!world.inb(tx, ty)) continue;
      const id = world.structId[world.idx(tx, ty)];
      if (id >= 0 && !seen.has(id)) {
        seen.add(id);
        const s = world.structures[id];
        if (s.x * TS - ox > CH * TS || s.y * TS - oy > CH * TS || (s.x + s.w) * TS - ox < 0 || (s.y + s.h) * TS - oy < 0) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, CH * TS, CH * TS); ctx.clip();
        drawStructure(ctx, s, ox, oy);
        ctx.restore();
      }
    }
    return c;
  }

  G.drawWorldChunks = function (ctx, world, camX, camY) {
    const size = CH * TS;
    const c0 = Math.floor(camX / size), c1 = Math.floor((camX + G.VW) / size);
    const r0 = Math.floor(camY / size), r1 = Math.floor((camY + G.VH) / size);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= world.W || cy * CH >= world.H) continue;
      const key = cx + ',' + cy;
      let c = cache.get(key);
      if (!c) {
        c = renderChunk(world, cx, cy);
        cache.set(key, c);
        if (cache.size > 14) cache.delete(cache.keys().next().value);
      } else { cache.delete(key); cache.set(key, c); }
      ctx.drawImage(c, cx * size - Math.round(camX), cy * size - Math.round(camY));
    }
  };
  G.clearChunkCache = () => cache.clear();

  // ===== Bản đồ nhỏ =====
  G.buildMinimap = function (world) {
    const c = document.createElement('canvas'); c.width = world.W; c.height = world.H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(world.W, world.H);
    const col = {
      [T.GRASS]: [90, 154, 72], [T.ROAD]: [70, 70, 78], [T.WALK]: [176, 150, 130], [T.WATER]: [58, 124, 180], [T.BLD]: [200, 190, 175],
      [T.TREE]: [47, 110, 47], [T.RAIL]: [120, 90, 70], [T.BRIDGE]: [130, 130, 136], [T.PLAZA]: [212, 204, 180], [T.SAND]: [205, 180, 126],
      [T.FIELD]: [134, 192, 96], [T.RAILX]: [120, 90, 70], [T.RAILBRIDGE]: [90, 60, 40], [T.REDBRIDGE]: [200, 50, 40], [T.LANE]: [110, 108, 104],
      [T.TOMB]: [150, 150, 150], [T.FLOWER]: [200, 120, 140]
    };
    for (let i = 0; i < world.W * world.H; i++) {
      let t = world.grid[i];
      let cc = col[t] || [0, 0, 0];
      if (t === T.WATER) { const k = world.wkind[i]; cc = k === 1 ? [168, 100, 62] : k === 3 ? [74, 138, 112] : [58, 124, 180]; }
      if (t === T.BLD) { const s = world.structures[world.structId[i]]; if (s && s.style === 'lm') cc = [240, 200, 80]; else if (s && s.style === 'store') cc = [80, 200, 90]; }
      img.data[i * 4] = cc[0]; img.data[i * 4 + 1] = cc[1]; img.data[i * 4 + 2] = cc[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  };
})();
