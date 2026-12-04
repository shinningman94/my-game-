'use strict';
// ===== Sprite pixel vẽ thủ tục =====
(function () {
  function px(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w || 1, h || 1); }
  G.px = px;

  const SKINS = ['#f0c8a0', '#e0b088', '#d0a078', '#f4d0b0'];
  const SHIRTS = ['#e84a3a', '#3a7ad8', '#f0f0f0', '#3aa05a', '#f0c030', '#8a4ad0', '#e88aa0', '#2a2a2a', '#f08a30', '#5ac8d0'];
  const PANTS = ['#2a3a5a', '#3a3a3a', '#5a4a3a', '#1a2a4a', '#6a6a6a', '#e8e0d0'];
  const HAIR = ['#1a1410', '#2a1e14', '#3a2a1a', '#d8d8d8'];
  G.randomLook = function (r) {
    const hatR = r();
    return {
      skin: G.pick(SKINS, r()), shirt: G.pick(SHIRTS, r()), pants: G.pick(PANTS, r()), hair: G.pick(HAIR, r()),
      hat: hatR < 0.12 ? 'nonla' : hatR < 0.22 ? 'cap' : hatR < 0.3 ? 'helmet' : null,
      long: r() < 0.45, old: r() < 0.12, bag: r() < 0.2 ? G.pick(['#c84a2a', '#2a5a9a', '#e8c040'], r()) : null
    };
  };

  // Vẽ người: (x,y) = điểm chân giữa; dir 0 xuống,1 trái,2 phải,3 lên
  G.drawPerson = function (ctx, x, y, dir, frame, L, opts) {
    x = Math.round(x); y = Math.round(y);
    const step = (frame | 0) % 4;
    const legA = step === 1 ? -1 : step === 3 ? 1 : 0;
    px(ctx, 'rgba(0,0,0,0.25)', x - 4, y - 1, 9, 2);
    // chân
    if (dir === 1 || dir === 2) {
      px(ctx, L.pants, x - 2 + legA, y - 5, 2, 5); px(ctx, L.pants, x + 0 - legA, y - 5, 2, 5);
      px(ctx, '#222', x - 2 + legA, y - 1, 2, 1); px(ctx, '#222', x - legA, y - 1, 2, 1);
    } else {
      px(ctx, L.pants, x - 3, y - 5 - (legA > 0 ? 1 : 0), 2, 5); px(ctx, L.pants, x + 1, y - 5 - (legA < 0 ? 1 : 0), 2, 5);
      px(ctx, '#222', x - 3, y - 1, 2, 1); px(ctx, '#222', x + 1, y - 1, 2, 1);
    }
    // thân
    const by = y - 11;
    if (L.robe) { px(ctx, L.shirt, x - 4, by, 8, 9); px(ctx, L.robe, x - 4, by + 6, 8, 3); }
    else px(ctx, L.shirt, x - 4, by, 8, 7);
    px(ctx, 'rgba(0,0,0,0.15)', x + 2, by, 2, 7);
    // tay
    const arm = step === 1 ? 1 : step === 3 ? -1 : 0;
    if (dir === 0 || dir === 3) { px(ctx, L.shirt, x - 5, by + 1 + arm, 1, 5); px(ctx, L.shirt, x + 4, by + 1 - arm, 1, 5); px(ctx, L.skin, x - 5, by + 6 + arm, 1, 1); px(ctx, L.skin, x + 4, by + 6 - arm, 1, 1); }
    else px(ctx, L.shirt, x - 1 + arm, by + 1, 2, 5);
    if (L.scarf) px(ctx, L.scarf, x - 4, by, 8, 2);
    if (L.bag && dir !== 0) px(ctx, L.bag, dir === 1 ? x + 2 : dir === 2 ? x - 4 : x - 3, by + 1, 3, 5);
    // đầu
    const hy = by - 7;
    px(ctx, L.skin, x - 3, hy, 7, 7);
    px(ctx, L.old ? '#d8d8d8' : L.hair, x - 3, hy, 7, 2);
    if (dir === 3) px(ctx, L.old ? '#d8d8d8' : L.hair, x - 3, hy, 7, 6);
    else if (dir === 1) { px(ctx, L.hair, x + 1, hy, 3, 5); px(ctx, '#222', x - 2, hy + 3, 1, 1); }
    else if (dir === 2) { px(ctx, L.hair, x - 3, hy, 3, 5); px(ctx, '#222', x + 2, hy + 3, 1, 1); }
    else { px(ctx, '#222', x - 2, hy + 3, 1, 1); px(ctx, '#222', x + 2, hy + 3, 1, 1); px(ctx, L.hair, x - 3, hy + 2, 1, 2); px(ctx, L.hair, x + 3, hy + 2, 1, 2); }
    if (L.long && dir !== 0) px(ctx, L.hair, x - 3, hy + 5, 7, 3);
    if (L.hat === 'nonla') { px(ctx, '#e8d8a0', x - 6, hy, 13, 2); px(ctx, '#f0e4b8', x - 4, hy - 2, 9, 2); px(ctx, '#f8f0d0', x - 2, hy - 3, 5, 1); }
    else if (L.hat === 'cap') { px(ctx, L.shirt === '#e84a3a' ? '#2a2a2a' : '#e84a3a', x - 3, hy - 1, 7, 2); px(ctx, '#aa3a2a', dir === 1 ? x - 5 : x + 2, hy, 3, 1); }
    else if (L.hat === 'helmet') { px(ctx, '#e8e8e8', x - 4, hy - 1, 9, 4); px(ctx, '#c83a2a', x - 4, hy + 1, 9, 1); }
    if (opts && opts.lantern) { px(ctx, '#7a5a2a', x + 5, by - 1, 1, 4); px(ctx, '#f8c040', x + 4, by + 3, 3, 4); px(ctx, '#fff0a0', x + 5, by + 4, 1, 2); }
  };

  G.PLAYER_LOOK = { skin: '#f0c8a0', shirt: '#2a2a3a', pants: '#1a1a24', hair: '#141010', hat: null, long: false, scarf: '#c8282a', bag: '#8a5a2a', robe: '#3a2a4a' };
  G.ONGBA_LOOK = { skin: '#e8c098', shirt: '#6a3a2a', pants: '#3a2a20', hair: '#e0e0e0', old: true, hat: null, robe: '#4a2a1a' };

  // ===== Ma quỷ =====
  G.drawGhost = function (ctx, g, t) {
    const x = Math.round(g.x), y = Math.round(g.y);
    const bob = Math.sin(t * 3 + g.seed) * 2;
    const a = g.alpha === undefined ? 1 : g.alpha;
    ctx.save(); ctx.globalAlpha = a * (g.hurt > 0 ? 0.5 + 0.5 * Math.sin(t * 40) : 1);
    const sc = g.scale || 1;
    ctx.translate(x, y); ctx.scale(sc, sc);
    const Y = -6 + bob;
    px(ctx, 'rgba(0,0,0,0.2)', -5, 4 - bob * 0, 10, 2);
    switch (g.type) {
      case 'matroi': case 'boss_malai_minion': {
        const f = Math.sin(t * 12 + g.seed);
        px(ctx, '#3ae0c8', -4, Y - 2, 8, 7); px(ctx, '#8afff0', -3, Y - 4 + f, 6, 4); px(ctx, '#e0fff8', -2, Y - 6 + f, 3, 3);
        px(ctx, '#1a4a4a', -2, Y, 1, 2); px(ctx, '#1a4a4a', 1, Y, 1, 2);
        break;
      }
      case 'aotrang': case 'boss_ga': {
        const red = g.type === 'boss_ga';
        px(ctx, red ? '#f0e8f0' : '#f4f4f8', -5, Y - 8, 10, 16);
        for (let i = -5; i < 5; i += 2) px(ctx, '#f4f4f8', i, Y + 8 + ((i + Math.floor(t * 6)) & 1), 2, 2);
        px(ctx, '#dcdce8', 2, Y - 8, 3, 16);
        px(ctx, '#0e0a0a', -4, Y - 17, 8, 10); px(ctx, '#0e0a0a', -5, Y - 12, 10, 8);
        px(ctx, '#e8e0e0', -2, Y - 14, 4, 4);
        px(ctx, red ? '#ff2020' : '#c02020', -1, Y - 13, 1, 1);
        px(ctx, '#f0e8e8', -7, Y - 6, 2, 6); px(ctx, '#f0e8e8', 5, Y - 6, 2, 6);
        break;
      }
      case 'mada': case 'boss_thuyquai': {
        const c1 = '#2a5a5a', c2 = '#3a7a6a';
        px(ctx, c1, -5, Y - 8, 10, 14); px(ctx, c2, -4, Y - 7, 3, 12);
        px(ctx, '#0a1a1a', -5, Y - 16, 10, 9); px(ctx, '#0a1a1a', -6, Y - 10, 2, 12); px(ctx, '#0a1a1a', 4, Y - 10, 2, 12);
        px(ctx, '#b8f0e0', -2, Y - 12, 1, 1); px(ctx, '#b8f0e0', 1, Y - 12, 1, 1);
        px(ctx, c1, -8, Y - 4, 3, 2); px(ctx, c1, 5, Y - 4, 3, 2); px(ctx, '#5a9a8a', -9, Y - 3, 2, 3); px(ctx, '#5a9a8a', 7, Y - 3, 2, 3);
        for (let i = 0; i < 3; i++) px(ctx, '#6ac0e0', -4 + i * 4, Y + 6 + ((Math.floor(t * 5) + i) % 3), 1, 2);
        break;
      }
      case 'malai': case 'boss_malai': {
        // đầu bay với đuôi phát sáng
        for (let i = 1; i < 6; i++) { const tx = -Math.cos(g.ang || 0) * i * 3, ty = -Math.sin(g.ang || 0) * i * 3 + Math.sin(t * 8 + i) * 1.5; px(ctx, i % 2 ? '#e84a7a' : '#f0a040', tx - 1, Y - 6 + ty, 3 - (i > 3 ? 1 : 0), 2); }
        px(ctx, '#e8d0b0', -4, Y - 12, 8, 8); px(ctx, '#1a1010', -4, Y - 13, 8, 3); px(ctx, '#1a1010', -5, Y - 11, 2, 6); px(ctx, '#1a1010', 3, Y - 11, 2, 6);
        px(ctx, '#ff3030', -2, Y - 9, 1, 1); px(ctx, '#ff3030', 1, Y - 9, 1, 1); px(ctx, '#6a1010', -1, Y - 7, 3, 1);
        break;
      }
      case 'nhaptrang': case 'boss_duongtau': case 'boss_hoalo': {
        const hop = Math.abs(Math.sin(t * 5 + g.seed)) * 4;
        const isB = g.type !== 'nhaptrang';
        const cloth = g.type === 'boss_hoalo' ? '#4a4a4a' : g.type === 'boss_duongtau' ? '#2a3a6a' : '#d8d4c8';
        ctx.translate(0, -hop);
        px(ctx, cloth, -5, Y - 8, 10, 14); px(ctx, 'rgba(0,0,0,0.2)', 2, Y - 8, 3, 14);
        if (g.type === 'boss_hoalo') for (let i = 0; i < 4; i++) px(ctx, '#e8e8e8', -5, Y - 6 + i * 3, 10, 1);
        px(ctx, cloth, -10, Y - 6, 5, 3); px(ctx, cloth, 5, Y - 6, 5, 3);
        px(ctx, '#a8b8a0', -11, Y - 6, 2, 2); px(ctx, '#a8b8a0', 9, Y - 6, 2, 2);
        px(ctx, '#a8b8a0', -4, Y - 15, 8, 7); px(ctx, '#2a2a2a', -2, Y - 12, 1, 1); px(ctx, '#2a2a2a', 1, Y - 12, 1, 1);
        if (g.type === 'boss_duongtau') { px(ctx, '#1a2a4a', -5, Y - 18, 10, 4); px(ctx, '#e8c040', -1, Y - 17, 2, 2); }
        else px(ctx, '#2a2a2a', -4, Y - 16, 8, 2);
        if (isB) { px(ctx, '#ff2a2a', -2, Y - 12, 1, 1); px(ctx, '#ff2a2a', 1, Y - 12, 1, 1); }
        px(ctx, '#f0e060', -2, Y - 11, 4, 5); px(ctx, '#c82a2a', -1, Y - 10, 2, 3);
        break;
      }
      case 'maxo': {
        px(ctx, '#3a2a4a', -4, Y - 6, 8, 8); px(ctx, '#5a3a6a', -3, Y - 5, 3, 6);
        px(ctx, '#ffe040', -2, Y - 4, 1, 2); px(ctx, '#ffe040', 1, Y - 4, 1, 2);
        px(ctx, '#3a2a4a', -5, Y + 2, 2, 3); px(ctx, '#3a2a4a', 3, Y + 2, 2, 3);
        break;
      }
      case 'boss_rap': case 'boss_benhvien': {
        const c = g.type === 'boss_rap' ? '#1a1a2a' : '#e8f0f0';
        const c2 = g.type === 'boss_rap' ? '#3a3a5a' : '#a8c8c8';
        px(ctx, c, -6, Y - 10, 12, 18); px(ctx, c2, 2, Y - 10, 4, 18);
        for (let i = -6; i < 6; i += 3) px(ctx, c, i, Y + 8 + ((i + Math.floor(t * 6)) & 1) * 2, 2, 3);
        px(ctx, '#0a0a0a', -5, Y - 20, 10, 11);
        if (g.type === 'boss_benhvien') { px(ctx, '#ffffff', -5, Y - 21, 10, 3); px(ctx, '#e83a3a', -1, Y - 21, 2, 2); px(ctx, '#d8e8e8', -3, Y - 14, 6, 3); }
        px(ctx, '#ff2020', -3, Y - 16, 2, 2); px(ctx, '#ff2020', 2, Y - 16, 2, 2);
        px(ctx, c, -9, Y - 8, 3, 8); px(ctx, c, 6, Y - 8, 3, 8);
        break;
      }
    }
    ctx.restore();
    // thanh máu
    if (g.boss || g.hp < g.maxHp) {
      const w = g.boss ? 30 : 14;
      px(ctx, '#200', x - w / 2, y - (g.boss ? 44 : 28), w, 2);
      px(ctx, g.boss ? '#e83a3a' : '#c8e83a', x - w / 2, y - (g.boss ? 44 : 28), w * Math.max(0, g.hp / g.maxHp), 2);
    }
  };

  // ===== Xe máy =====
  G.drawMoto = function (ctx, m) {
    const x = Math.round(m.x), y = Math.round(m.y);
    const L = m.look;
    px(ctx, 'rgba(0,0,0,0.25)', x - 8, y - 1, 16, 3);
    if (m.dir === 1 || m.dir === 2) {
      const f = m.dir === 2 ? 1 : -1;
      px(ctx, '#1a1a1a', x - 7, y - 4, 4, 4); px(ctx, '#1a1a1a', x + 3, y - 4, 4, 4);
      px(ctx, '#888', x - 6, y - 3, 2, 2); px(ctx, '#888', x + 4, y - 3, 2, 2);
      px(ctx, m.color, x - 6, y - 8, 12, 4); px(ctx, '#333', x - 2, y - 5, 4, 2);
      px(ctx, '#ccc', x + f * 5, y - 10, 2, 3); px(ctx, '#ffe080', x + f * 7, y - 8, 1, 2);
      // người lái
      px(ctx, L.shirt, x - 3, y - 15, 6, 7); px(ctx, L.pants, x - 2, y - 9, 5, 3);
      px(ctx, L.skin, x - 2, y - 20, 5, 5); px(ctx, m.helmet, x - 3, y - 21, 7, 4);
      if (m.passenger) { px(ctx, m.passenger, x - 6 * f - 2, y - 14, 5, 6); px(ctx, '#e8e8e8', x - 6 * f - 2, y - 19, 5, 4); }
      if (m.load) { px(ctx, m.load, x - 8 * f - 4, y - 14, 8, 6); }
    } else {
      px(ctx, '#1a1a1a', x - 1, y - 2, 3, 3); px(ctx, '#1a1a1a', x - 1, y - 14, 3, 3);
      px(ctx, m.color, x - 3, y - 12, 7, 9);
      px(ctx, L.shirt, x - 3, y - 15, 7, 6); px(ctx, m.helmet, x - 2, y - 20, 5, 5);
      if (m.dir === 0) px(ctx, '#ffe080', x, y - 1, 1, 1); else px(ctx, '#e83a2a', x, y - 1, 1, 1);
    }
  };

  // ===== Xe buýt (top-down) =====
  G.drawBus = function (ctx, x, y, ang, num) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang);
    px(ctx, 'rgba(0,0,0,0.3)', -38, -10, 78, 22);
    px(ctx, '#e8c020', -40, -12, 80, 24);
    px(ctx, '#c82a20', -40, -12, 80, 4); px(ctx, '#c82a20', -40, 8, 80, 4);
    px(ctx, '#f4f0e0', -34, -8, 64, 16);
    px(ctx, '#c8c4b8', -26, -6, 10, 6); px(ctx, '#c8c4b8', 0, -6, 10, 6);
    px(ctx, '#2a3a4a', 34, -10, 5, 20); px(ctx, '#fff8a0', 39, -10, 1, 3); px(ctx, '#fff8a0', 39, 7, 1, 3);
    ctx.rotate(Math.abs(ang) > Math.PI / 2 ? Math.PI : 0);
    G.pixText(ctx, num, -4, -2, '#c82a20');
    ctx.restore();
  };

  // ===== Đoàn tàu (vẽ theo các điểm trên đường ray) =====
  G.drawCar = function (ctx, x, y, ang, len, wid, body, stripe, roof, isHead) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang);
    px(ctx, 'rgba(0,0,0,0.3)', -len / 2 + 2, -wid / 2 + 3, len, wid);
    px(ctx, body, -len / 2, -wid / 2, len, wid);
    px(ctx, roof, -len / 2 + 2, -wid / 2 + 2, len - 4, wid - 4);
    px(ctx, stripe, -len / 2, -wid / 2, len, 2); px(ctx, stripe, -len / 2, wid / 2 - 2, len, 2);
    for (let i = -len / 2 + 6; i < len / 2 - 6; i += 10) px(ctx, 'rgba(0,0,0,0.2)', i, -2, 5, 4);
    if (isHead) { px(ctx, '#2a3a4a', len / 2 - 4, -wid / 2 + 2, 4, wid - 4); px(ctx, '#fff8a0', len / 2, -wid / 2 + 2, 1, 2); px(ctx, '#fff8a0', len / 2, wid / 2 - 4, 1, 2); }
    ctx.restore();
  };

  // ===== Đồ vật thế giới =====
  G.drawObject = function (ctx, o, x, y, t, state) {
    switch (o.kind) {
      case 'stall': {
        const k = o.stall.kind;
        // ghế nhựa đỏ xanh + bàn thấp
        px(ctx, '#d83a2a', x + 1, y + 10, 4, 4); px(ctx, '#3a6ad8', x + 11, y + 10, 4, 4);
        px(ctx, '#d83a2a', x + 11, y + 1, 4, 4);
        px(ctx, '#e8e0c8', x + 4, y + 4, 8, 6); px(ctx, '#b8a888', x + 4, y + 9, 8, 1);
        if (k === 'pho' || k === 'buncha') {
          px(ctx, '#6a6a6a', x - 2, y + 2, 6, 6); px(ctx, '#9a9a9a', x - 1, y + 2, 4, 1);
          for (let i = 0; i < 3; i++) px(ctx, 'rgba(255,255,255,0.5)', x - 1 + i * 2, y - 2 - ((t * 8 + i * 3) % 6), 1, 2);
          if (k === 'buncha') px(ctx, '#e86a2a', x - 1, y + 3, 4, 2);
        } else if (k === 'tradam') { px(ctx, '#f0e080', x + 6, y + 5, 2, 3); px(ctx, '#f0e080', x + 9, y + 5, 2, 3); px(ctx, '#3a9a4a', x - 1, y + 3, 4, 5); }
        else { px(ctx, '#e8b860', x - 3, y + 2, 7, 3); px(ctx, '#7a4a2a', x - 3, y + 5, 7, 4); px(ctx, '#2a5ab8', x - 4, y - 4, 9, 2); }
        if (k !== 'banhmi') G.drawPerson(ctx, x - 2, y + 14, 0, 0, o.look, null);
        else G.drawPerson(ctx, x + 2, y + 1, 0, 0, o.look, null);
        break;
      }
      case 'busstop': {
        px(ctx, '#555', x + 7, y - 14, 2, 26);
        px(ctx, '#2a6ad8', x + 2, y - 18, 12, 8); G.pixText(ctx, 'BUS', x + 3, y - 17, '#fff');
        px(ctx, '#e8c020', x + 2, y - 10, 12, 2);
        px(ctx, '#3a8a4a', x - 6, y + 4, 26, 2); px(ctx, '#888', x - 6, y + 6, 26, 3);
        break;
      }
      case 'metro': {
        px(ctx, '#5a5a62', x, y + 2, 16, 12); px(ctx, '#8a8a92', x + 1, y + 3, 14, 3);
        for (let i = 0; i < 4; i++) px(ctx, '#3a3a40', x + 2, y + 6 + i * 2, 12, 1);
        px(ctx, o.color || '#4fb05a', x + 3, y - 10, 10, 10); G.pixText(ctx, 'M', x + 7, y - 7, '#fff');
        px(ctx, '#444', x + 7, y, 2, 3);
        break;
      }
      case 'flag': {
        px(ctx, '#ddd', x + 7, y - 40, 2, 52); px(ctx, '#aaa', x + 4, y + 10, 8, 3);
        const wv = Math.sin(t * 4);
        px(ctx, '#d82a20', x + 9, y - 40 + (wv > 0 ? 1 : 0), 16, 10); px(ctx, '#f8d820', x + 15, y - 37, 3, 3);
        break;
      }
      case 'cafe': {
        // ghế nhựa thấp hai bên đường tàu
        if (state && state.trainNear) { px(ctx, '#d83a2a', x + (o.side < 0 ? 0 : 12), y + 4, 4, 4); break; }
        px(ctx, '#d83a2a', x + (o.side < 0 ? 8 : 2), y + 4, 4, 4); px(ctx, '#3a6ad8', x + (o.side < 0 ? 8 : 2), y + 10, 4, 4);
        px(ctx, '#7a5a3a', x + (o.side < 0 ? 12 : 0), y + 6, 4, 5); px(ctx, '#f0f0f0', x + (o.side < 0 ? 13 : 1), y + 6, 1, 2);
        break;
      }
      case 'gate1': {
        px(ctx, '#e8c870', x, y - 20, 4, 24); px(ctx, '#e8c870', x + 60, y - 20, 4, 24);
        px(ctx, '#b84a30', x - 2, y - 26, 68, 7); px(ctx, '#ffffff', x + 10, y - 25, 44, 5);
        G.pixText(ctx, 'CONG SO 1', x + 15, y - 25, '#c82a2a');
        break;
      }
      case 'sign': {
        const w = G.pixTextW(o.text) + 6;
        px(ctx, '#555', x + 2, y - 4, 2, 14); px(ctx, '#555', x + w - 4, y - 4, 2, 14);
        px(ctx, '#2a5a3a', x, y - 12, w, 9); G.pixText(ctx, o.text, x + 3, y - 10, '#fff');
        break;
      }
      case 'barrier': {
        const closed = state && state.closed;
        px(ctx, '#333', x + 1, y - 8, 2, 12);
        px(ctx, closed && Math.floor(t * 4) % 2 ? '#ff2a2a' : '#5a1a1a', x, y - 10, 4, 3);
        if (closed) for (let i = 0; i < o.len; i += 4) px(ctx, (i / 4) % 2 ? '#fff' : '#e82a2a', x + (o.dx > 0 ? 3 + i : -i - 1), y - 4, 4, 2);
        else px(ctx, '#e82a2a', x + 1, y - 28, 2, 20);
        break;
      }
    }
  };
})();
