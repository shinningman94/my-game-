'use strict';
// ===== Sinh bản đồ thế giới =====
const T = G.T = {
  GRASS: 0, ROAD: 1, WALK: 2, WATER: 3, BLD: 4, TREE: 5, RAIL: 6, BRIDGE: 7, PLAZA: 8, SAND: 9,
  FIELD: 10, RAILX: 11, RAILBRIDGE: 12, REDBRIDGE: 13, LANE: 14, TOMB: 15, FLOWER: 16
};
G.SOLID = new Uint8Array(32);
[T.WATER, T.BLD, T.TREE].forEach(t => (G.SOLID[t] = 1));

G.buildWorld = function () {
  const W = G.MAP_W, H = G.MAP_H;
  const grid = new Uint8Array(W * H);
  const wkind = new Uint8Array(W * H);   // 1 sông, 2 hồ xanh lam, 3 hồ xanh lục
  const reserved = new Uint8Array(W * H);
  const major = new Uint8Array(W * H);   // ô thuộc đường lớn
  const structId = new Int16Array(W * H).fill(-1);
  const structures = [];
  const objects = [];
  const lamps = [];
  const crossings = [];
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const get = (x, y) => (inb(x, y) ? grid[idx(x, y)] : T.BLD);
  const set = (x, y, t) => { if (inb(x, y)) grid[idx(x, y)] = t; };
  const R = G.RIVER;
  const bankW = y => R.cx(y) - R.hw(y);
  const bankE = y => R.cx(y) + R.hw(y);

  function level(x, y) {
    if (x > bankE(y) + 1) {
      if (x < 346 && y > 84 && y < 232) return (x < 334 && y > 96 && y < 214) ? 2 : 1;
      if (y < 30 && x > 300) return 1;
      return 0;
    }
    if (x >= bankW(y) - 1) return 1;
    if (x >= 188 && x <= 256 && y >= 96 && y <= 200) return 3;
    if (y < 10) return 0;
    if (x < 30 && y < 34) return 0;
    if (y > 240 && x < 26) return 0;
    if (y > 286 && x > 232) return 0;
    if (y > 230 && x < 60) return 1;
    return 2;
  }

  // 1. nền
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) grid[idx(x, y)] = level(x, y) === 0 ? T.FIELD : T.GRASS;

  // 2. nước
  for (let y = 0; y < H; y++) {
    const a = bankW(y), b = bankE(y);
    for (let x = Math.floor(a); x <= Math.ceil(b); x++) if (inb(x, y) && x >= a && x <= b) { set(x, y, T.WATER); wkind[idx(x, y)] = 1; }
    for (let k = 1; k <= 2; k++) {
      const xa = Math.floor(a) - k, xb = Math.ceil(b) + k;
      if (inb(xa, y) && get(xa, y) !== T.WATER) set(xa, y, T.SAND);
      if (inb(xb, y) && get(xb, y) !== T.WATER) set(xb, y, T.SAND);
    }
  }
  // Bãi giữa sông Hồng
  for (let y = 98; y <= 114; y++) {
    const c = Math.round(R.cx(y)); const hw = y < 101 || y > 111 ? 1 : 2;
    for (let x = c - hw; x <= c + hw - 1; x++) set(x, y, (G.hash2(x, y, 7) < 0.3 ? T.TREE : T.SAND));
  }
  for (const L of G.LAKES) {
    for (let y = Math.floor(L.cy - L.ry - 2); y <= L.cy + L.ry + 2; y++)
      for (let x = Math.floor(L.cx - L.rx - 2); x <= L.cx + L.rx + 2; x++) {
        const dx = (x - L.cx) / L.rx, dy = (y - L.cy) / L.ry;
        const ang = Math.atan2(dy, dx);
        if (dx * dx + dy * dy < 1 + L.wobble * Math.sin(ang * 3 + L.cx)) { set(x, y, T.WATER); wkind[idx(x, y)] = L.kind; }
      }
  }

  // 3. đường
  function stamp(points, w, fn) {
    const o = Math.floor(w / 2);
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3) + 1;
      for (let s = 0; s <= n; s++) {
        const cx = Math.round(x0 + (x1 - x0) * s / n), cy = Math.round(y0 + (y1 - y0) * s / n);
        for (let dy = -o; dy < w - o; dy++) for (let dx = -o; dx < w - o; dx++) if (inb(cx + dx, cy + dy)) fn(cx + dx, cy + dy);
      }
    }
  }
  const roadFn = (x, y) => {
    const t = get(x, y);
    if (t === T.WATER || t === T.BRIDGE) set(x, y, T.BRIDGE);
    else if (t === T.RAIL || t === T.RAILX) set(x, y, T.RAILX);
    else if (t !== T.RAILBRIDGE) set(x, y, T.ROAD);
    major[idx(x, y)] = 1;
  };
  // đê hai bên sông
  const dikeW = [], dikeE = [];
  for (let y = 0; y < H; y += 2) { dikeW.push([Math.round(bankW(y) - 5), y]); dikeE.push([Math.round(bankE(y) + 5), y]); }
  dikeW.push([Math.round(bankW(H - 1) - 5), H - 1]); dikeE.push([Math.round(bankE(H - 1) + 5), H - 1]);
  G.DIKES = [['Đê Hữu Hồng (Trần Quang Khải)', dikeW], ['Đê Tả Hồng', dikeE]];
  stamp(dikeW, 3, roadFn); stamp(dikeE, 3, roadFn);
  for (const [, w, pts] of G.ROADS) stamp(pts, w, roadFn);

  // 4. vỉa hè
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = get(x, y);
    if (t !== T.GRASS && t !== T.FIELD && t !== T.SAND) continue;
    let near = false;
    for (let d = 0; d < 4 && !near; d++) {
      const nx = x + [1, -1, 0, 0][d], ny = y + [0, 0, 1, -1][d];
      if (inb(nx, ny) && major[idx(nx, ny)] && get(nx, ny) === T.ROAD) near = true;
    }
    if (near) set(x, y, T.WALK);
  }

  // 5. đường sắt
  const railFn = (x, y) => {
    const t = get(x, y);
    if (t === T.WATER || t === T.BRIDGE) set(x, y, T.RAILBRIDGE);
    else if (t === T.ROAD) { set(x, y, T.RAILX); crossings.push([x, y]); }
    else if (t !== T.RAILX) set(x, y, T.RAIL);
    reserved[idx(x, y)] = 1;
  };
  stamp(G.RAIL, 1, railFn);
  // cầu Long Biên: làn đi bộ hai bên
  for (let x = 240; x < 296; x++) for (const y of [120, 122]) {
    const t = get(x, y);
    if (t === T.WATER) set(x, y, T.BRIDGE);
    else if (t === T.SAND || t === T.GRASS) set(x, y, T.WALK);
    reserved[idx(x, y)] = 1;
  }

  const fillRect = (x0, y0, w, h, t, res = true) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { if (!inb(x, y)) continue; set(x, y, t); if (res) reserved[idx(x, y)] = 1; }
  };
  const reserve = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inb(x, y)) reserved[idx(x, y)] = 1; };

  // 6. khu đặc biệt
  // Hồ Gươm: dải đi bộ quanh hồ
  for (let y = 136; y <= 168; y++) for (let x = 204; x <= 224; x++) {
    const t = get(x, y);
    if (t === T.WATER || t === T.ROAD) continue;
    let nearW = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (get(x + dx, y + dy) === T.WATER) nearW = true;
    const h = G.hash2(x, y, 3);
    set(x, y, nearW ? T.WALK : (h < 0.22 ? T.TREE : h < 0.32 ? T.FLOWER : T.WALK));
    reserved[idx(x, y)] = 1;
  }
  // đảo Ngọc Sơn + cầu Thê Húc
  fillRect(211, 140, 5, 6, T.PLAZA);
  set(211, 145, T.TREE); set(215, 140, T.TREE); set(211, 141, T.TREE);
  for (let x = 216; x <= 220; x++) { set(x, 144, T.REDBRIDGE); reserved[idx(x, 144)] = 1; }
  for (let y = 143; y <= 145; y++) { set(221, y, T.PLAZA); set(222, y + 1, T.PLAZA); }
  // Quảng trường Ba Đình
  for (let y = 96; y <= 112; y++) for (let x = 157; x <= 175; x++) {
    const inner = x >= 158 && x <= 174 && y >= 98 && y <= 110 && y !== 104;
    const g = inner && (x - 157) % 3 !== 0 && (y - 97) % 4 !== 0;
    set(x, y, g ? T.GRASS : T.PLAZA); reserved[idx(x, y)] = 1;
  }
  objects.push({ kind: 'flag', x: 166, y: 104 });
  // Bán đảo Trấn Quốc
  for (let y = 66; y <= 78; y++) for (let x = 167; x <= 175; x++) {
    const edge = x === 167 || x === 175 || y === 66;
    set(x, y, edge && G.hash2(x, y, 9) < 0.5 ? T.TREE : T.PLAZA); reserved[idx(x, y)] = 1;
  }
  // Quảng trường Bạch Mai + đài phun nước hoa sen
  fillRect(188, 219, 14, 5, T.PLAZA);
  objects.push({ kind: 'gate1', x: 192, y: 223 });
  // Nghĩa trang Văn Điển
  for (let y = 268; y <= 296; y++) for (let x = 192; x <= 232; x++) {
    if (get(x, y) === T.ROAD || get(x, y) === T.RAIL) continue;
    const tomb = x % 2 === 0 && y % 2 === 0 && G.hash2(x, y, 11) < 0.8 && y > 269 && x > 193;
    set(x, y, tomb ? T.TOMB : (G.hash2(x, y, 12) < 0.07 ? T.TREE : T.GRASS)); reserved[idx(x, y)] = 1;
  }
  objects.push({ kind: 'sign', x: 196, y: 268, text: 'NGHIA TRANG VAN DIEN' });
  // Phố cà phê đường tàu
  for (let y = 149; y <= 171; y++) {
    for (const x of [186, 188]) { set(x, y, T.WALK); reserved[idx(x, y)] = 1; }
    if (y % 2 === 0) {
      objects.push({ kind: 'cafe', x: 186, y, side: -1 });
      objects.push({ kind: 'cafe', x: 188, y, side: 1 });
    }
  }
  reserve(183, 149, 3, 23); reserve(189, 149, 3, 23);
  G.TRAIN_STREET = { x0: 183, x1: 191, y0: 149, y1: 171 };
  // sân ga
  fillRect(185, 182, 2, 9, T.PLAZA);
  fillRect(214, 119, 13, 2, T.PLAZA);
  fillRect(302, 119, 10, 2, T.PLAZA);

  // 7. công trình
  function addStruct(s) {
    s.id = structures.length;
    structures.push(s);
    for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) {
      if (!inb(x, y)) continue;
      set(x, y, T.BLD); structId[idx(x, y)] = s.id; reserved[idx(x, y)] = 1;
    }
    s.door = { x: s.x + Math.floor(s.w / 2), y: s.y + s.h - 1 };
    return s;
  }
  G.WORLD_WARN = [];
  for (const L of G.LANDMARKS) {
    for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) {
      const t = get(x, y);
      if (t === T.ROAD || t === T.RAIL || t === T.RAILX || t === T.BRIDGE || (t === T.WATER && !L.inWater) || t === T.BLD)
        G.WORLD_WARN.push(L.id + ' đè lên ô ' + t + ' tại ' + x + ',' + y);
    }
    const s = addStruct({ x: L.x, y: L.y, w: L.w, h: L.h, style: 'lm', draw: L.draw, lm: L, enter: L.interior || null, seed: L.x * 31 + L.y });
    if (!L.inWater) {
      // tạo lối trước cửa
      for (let x = L.x; x < L.x + L.w; x++) {
        const y = L.y + L.h, t = get(x, y);
        if (t === T.GRASS || t === T.FIELD || t === T.SAND || t === T.TREE || t === T.FLOWER) set(x, y, T.PLAZA);
        if (inb(x, y)) reserved[idx(x, y)] = 1;
      }
      // biên dự trữ
      for (let y = L.y - 1; y <= L.y + L.h; y++) for (let x = L.x - 1; x <= L.x + L.w; x++)
        if (inb(x, y) && structId[idx(x, y)] < 0) reserved[idx(x, y)] = 1;
    }
    L.struct = s;
  }
  addStruct({ x: 194, y: 220, w: 2, h: 2, style: 'fountain', seed: 1 });
  // nhà dọc phố đường tàu
  for (let y = 149; y + 3 <= 172; y += 3) {
    if (y === 158) continue;
    addStruct({ x: 183, y, w: 3, h: 3, style: 'tube', seed: y * 7 + 1 });
    addStruct({ x: 189, y, w: 3, h: 3, style: 'tube', seed: y * 7 + 2 });
  }

  // 8. ngõ phố (lưới đường nhỏ)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (reserved[i]) continue;
    const t = grid[i];
    if (t !== T.GRASS && t !== T.FIELD) continue;
    const lv = level(x, y);
    const sp = lv === 3 ? 6 : lv === 2 ? 10 : lv === 1 ? 16 : 24;
    const ox = lv === 3 ? 1 : 3, oy = lv === 3 ? 3 : 5;
    const onV = (x + ox) % sp === 0, onH = (y + oy) % sp === 0;
    if (!onV && !onH) continue;
    // bỏ ngẫu nhiên một số đoạn
    const seg = onV ? G.hash2(x, Math.floor(y / sp), 21) : G.hash2(Math.floor(x / sp), y, 22);
    if (lv <= 1 && seg < 0.35) continue;
    if (lv === 2 && seg < 0.12) continue;
    grid[i] = T.LANE;
  }

  // 9. lấp đầy nhà cửa
  const rnd = G.mulberry32(12345);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (reserved[i] || grid[i] !== T.GRASS && grid[i] !== T.FIELD) continue;
    const lv = level(x, y);
    const dens = [0.025, 0.45, 0.85, 0.95][lv];
    if (rnd() > dens) continue;
    let w, h, style;
    if (lv === 3) { w = 2 + Math.floor(rnd() * 3); h = 3 + Math.floor(rnd() * 2); style = rnd() < 0.18 ? 'villa' : 'tube'; }
    else if (lv === 2) {
      const r = rnd();
      if (r < 0.12) { w = 4 + Math.floor(rnd() * 3); h = 5 + Math.floor(rnd() * 4); style = 'apt'; }
      else if (r < 0.17) { w = 3 + Math.floor(rnd() * 3); h = 6 + Math.floor(rnd() * 5); style = 'tower'; }
      else { w = 2 + Math.floor(rnd() * 3); h = 3 + Math.floor(rnd() * 2); style = 'tube'; }
      if (x > 128 && x < 176 && y > 240) { style = 'apt'; w = 4 + Math.floor(rnd() * 2); h = 6 + Math.floor(rnd() * 4); }
      if (x > 312 && y > 56 && y < 100) { style = 'villa'; w = 3; h = 3; }
    } else if (lv === 1) { w = 2 + Math.floor(rnd() * 3); h = 3; style = rnd() < 0.3 ? 'villa' : 'tube'; }
    else { w = 2; h = 2; style = 'rural'; }
    let ok = x + w <= W && y + h <= H;
    for (let yy = y; ok && yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const j = idx(xx, yy);
      if (reserved[j] || (grid[j] !== T.GRASS && grid[j] !== T.FIELD)) { ok = false; break; }
    }
    if (!ok) {
      if (lv >= 2) { w = 2; h = 3; ok = x + w <= W && y + h <= H; style = 'tube';
        for (let yy = y; ok && yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
          const j = idx(xx, yy);
          if (reserved[j] || (grid[j] !== T.GRASS && grid[j] !== T.FIELD)) { ok = false; break; }
        }
      }
      if (!ok) continue;
    }
    const s = addStruct({ x, y, w, h, style, seed: Math.floor(rnd() * 1e9) });
    // cửa hàng tiện lợi
    const below = get(s.door.x, s.door.y + 1);
    if (style === 'tube' && w >= 2 && lv >= 2 && (below === T.WALK || below === T.ROAD || below === T.LANE || below === T.PLAZA) && rnd() < 0.06) {
      s.style = 'store'; s.enter = 'store';
    }
  }
  // 10. cây xanh
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (reserved[i]) continue;
    const h = G.hash2(x, y, 5);
    if (grid[i] === T.GRASS && h < 0.16) grid[i] = T.TREE;
    else if (grid[i] === T.FIELD && h < 0.015) grid[i] = T.TREE;
    else if (grid[i] === T.WALK && h < 0.035 && G.hash2(x, y, 6) < 0.5) {
      // cây trên vỉa hè, không chặn lối vào
      const below = get(x, y - 1);
      if (below !== T.BLD) grid[i] = T.TREE;
    }
  }

  // 11. đèn đường, quán vỉa hè
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = grid[idx(x, y)];
    if (t === T.WALK) {
      let adjRoad = false;
      for (let d = 0; d < 4; d++) { const nx = x + [1, -1, 0, 0][d], ny = y + [0, 0, 1, -1][d]; if (get(nx, ny) === T.ROAD || get(nx, ny) === T.BRIDGE) adjRoad = true; }
      if (adjRoad && (x * 3 + y * 5) % 11 === 0) lamps.push([x, y]);
      const lv = level(x, y);
      if (!reserved[idx(x, y)] && lv >= 2 && G.hash2(x, y, 31) < (lv === 3 ? 0.03 : 0.008)) {
        const st = G.STALLS[Math.floor(G.hash2(x, y, 32) * G.STALLS.length)];
        objects.push({ kind: 'stall', x, y, stall: st, seed: x * 13 + y });
      }
    } else if (t === T.BRIDGE && (x + y) % 6 === 0) lamps.push([x, y]);
    else if (t === T.PLAZA && (x * 7 + y * 3) % 13 === 0) lamps.push([x, y]);
  }

  const W_ = { grid, wkind, reserved, structId, structures, objects, lamps, crossings, W, H, idx, inb, get, level, bankW, bankE, stamp };
  return W_;
};

// Vị trí đi được gần nhất (dùng cho trạm xe, lối lên ga)
G.nearestWalkable = function (world, x, y, maxR, prefer) {
  const ok = t => prefer ? prefer.includes(t) : !G.SOLID[t];
  for (let r = 0; r <= (maxR || 6); r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const t = world.get(x + dx, y + dy);
      if (ok(t)) return [x + dx, y + dy];
    }
  return null;
};

G.districtAt = function (world, x, y) {
  if (x > world.bankE(y) + 1) return y < 60 ? 'Đông Anh' : 'Long Biên';
  if (x >= world.bankW(y)) return 'Sông Hồng';
  if (x >= 192 && x <= 232 && y >= 268 && y <= 296) return 'Nghĩa trang Văn Điển';
  let best = null, bd = 1e9;
  for (const [n, dx, dy] of G.DISTRICTS) { const d = (x - dx) ** 2 + (y - dy) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
};
