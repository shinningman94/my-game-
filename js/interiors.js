'use strict';
// ===== Nội thất: trung tâm thương mại, siêu thị, rạp phim, ga tàu, đền chùa... =====
(function () {
  const TS = G.TILE;
  const IT = G.IT = { VOID: 0, FLOOR: 1, FLOOR2: 2, FLOOR3: 3, WALL: 4, HOLE: 5, TRACK: 6, EDGE: 7, WOOD: 8, DARK: 9, CARPET: 10 };
  const ISOLID = new Uint8Array(16); [IT.VOID, IT.WALL, IT.HOLE, IT.TRACK].forEach(t => (ISOLID[t] = 1));
  G.ISOLID = ISOLID;

  const THEMES = {
    home: { f1: '#a07850', f2: '#8a6040', f3: '#c8a070', wall: '#e8d8b0', wallTop: '#6a4a30', dark: 0 },
    store: { f1: '#e8e8e8', f2: '#d8d8d8', f3: '#f0f0f0', wall: '#f4f4f4', wallTop: '#3a9a4a', dark: 0 },
    mall: { f1: '#e8e2d8', f2: '#d8d0c4', f3: '#f4f0e8', wall: '#f0ece6', wallTop: '#9a9088', dark: 0 },
    winmart: { f1: '#eceae4', f2: '#dcdad4', f3: '#f6f4ee', wall: '#f8f8f8', wallTop: '#c8282a', dark: 0 },
    cinema: { f1: '#3a2a4a', f2: '#2a1e38', f3: '#5a2a3a', wall: '#2a2236', wallTop: '#1a1424', dark: 0.15 },
    theater: { f1: '#2a1e2a', f2: '#1e161e', f3: '#5a1a1e', wall: '#1a141a', wallTop: '#0e0a0e', dark: 0.45 },
    metro: { f1: '#d8d8dc', f2: '#c8c8cc', f3: '#e8e8ec', wall: '#e0e0e4', wallTop: '#5a5a62', dark: 0 },
    train: { f1: '#c8bca4', f2: '#b8ac94', f3: '#d8ccb4', wall: '#f0e0b0', wallTop: '#8a5a3a', dark: 0 },
    temple: { f1: '#a8503a', f2: '#8e402e', f3: '#c86a50', wall: '#f0d070', wallTop: '#8a2a1a', dark: 0.1 },
    hospital: { f1: '#e0ecec', f2: '#d0dcdc', f3: '#f0f8f8', wall: '#f4f8f8', wallTop: '#3a8a8a', dark: 0 },
    basement: { f1: '#4a5050', f2: '#3e4444', f3: '#5a6060', wall: '#5a6262', wallTop: '#2a3030', dark: 0.7 },
    prison: { f1: '#7a7060', f2: '#6a6050', f3: '#8a8070', wall: '#c8b080', wallTop: '#4a3a2a', dark: 0.35 }
  };

  function parse(map, legend) {
    const h = map.length, w = Math.max(...map.map(r => r.length));
    const tiles = new Uint8Array(w * h);
    const objs = [];
    const base = { '#': IT.WALL, '.': IT.FLOOR, ',': IT.FLOOR2, ':': IT.FLOOR3, '~': IT.HOLE, '=': IT.TRACK, '_': IT.EDGE, 'w': IT.WOOD, 'd': IT.DARK, 'c': IT.CARPET, ' ': IT.VOID };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = map[y][x] || ' ';
      if (base[ch] !== undefined) { tiles[y * w + x] = base[ch]; continue; }
      const L = legend[ch];
      tiles[y * w + x] = L && L.floor !== undefined ? L.floor : IT.FLOOR;
      if (L) objs.push(Object.assign({ x, y, w: 1, h: 1 }, L, { ch }));
    }
    return { w, h, tiles, objs };
  }

  // gộp các ô cùng loại liền kề thành 1 vật thể (kệ, quầy)
  function mergeObjs(objs, kinds) {
    const out = [], used = new Set();
    for (const o of objs) {
      if (used.has(o)) continue;
      if (!kinds.includes(o.kind)) { out.push(o); continue; }
      let w = 1;
      while (true) { const n = objs.find(p => p.ch === o.ch && p.y === o.y && p.x === o.x + w && !used.has(p)); if (!n) break; used.add(n); w++; }
      let h = 1;
      while (true) {
        const row = [];
        for (let k = 0; k < w; k++) { const n = objs.find(p => p.ch === o.ch && p.y === o.y + h && p.x === o.x + k && !used.has(p)); if (n) row.push(n); }
        if (row.length !== w) break;
        row.forEach(n => used.add(n)); h++;
      }
      used.add(o);
      out.push(Object.assign({}, o, { w, h }));
    }
    return out;
  }

  const B = {};
  B.home = () => parse([
    '################',
    '#AAA......BB...#',
    '#.........BB...#',
    '#.SSS..........#',
    '#..........P...#',
    '#....N.........#',
    '#.....,,,,.....#',
    '#.....,,,,.....#',
    '#######EE#######'
  ], {
    A: { kind: 'altar', solid: true, label: 'Bàn thờ tổ tiên' }, B: { kind: 'bed', solid: true, label: 'Giường' },
    S: { kind: 'shelfdeco', solid: true, label: 'Kệ vàng mã' }, P: { kind: 'plant', solid: true },
    N: { kind: 'npc', npc: 'ongba', solid: true, label: 'Ông Ba' }, E: { kind: 'exit', label: 'Ra phố Hàng Mã' }
  });

  B.store = () => parse([
    '##############',
    '#FFFF..SSSSS.#',
    '#............#',
    '#.SSSS..SSSS.#',
    '#............#',
    '#.SSSS..CC.N.#',
    '#.......CC...#',
    '######EE######'
  ], {
    F: { kind: 'fridge', solid: true, label: 'Tủ mát' }, S: { kind: 'shelf', solid: true, sec: -1 },
    C: { kind: 'counter', solid: true, shop: 'store', label: 'Quầy thanh toán' }, N: { kind: 'npc', npc: 'cashier', solid: true },
    E: { kind: 'exit', label: 'Ra đường' }
  });

  B.temple = () => parse([
    '################',
    '#....AAAAAA....#',
    '#..P........P..#',
    '#..............#',
    '#..ss......ss..#',
    '#.....cccc.....#',
    '#P....cccc....P#',
    '#######EE#######'
  ], {
    A: { kind: 'altar', solid: true, temple: true, label: 'Hương án' }, P: { kind: 'plant', solid: true, red: true },
    s: { kind: 'cushion', solid: false }, E: { kind: 'exit', label: 'Ra ngoài' }
  });

  B.mall = (p) => {
    const W = 40, H = 26, rows = [];
    for (let y = 0; y < H; y++) {
      let r = '';
      for (let x = 0; x < W; x++) {
        let c = ':';
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = '#';
        else if (y === 1 && x % 7 >= 1 && x % 7 <= 5 && x > 2 && x < W - 3) c = 'Q';
        else if (x >= 13 && x <= 26 && y >= 8 && y <= 15) c = (x === 13 || x === 26 || y === 8 || y === 15) ? 'R' : '~';
        else if (y >= 8 && y <= 15 && (x === 11 || x === 28)) c = 'K';
        else if (x === 1 && y >= 10 && y <= 13) c = '1';
        else if (x >= 32 && x <= 37 && y === 19) c = 'C';
        else if ((x === 3 || x === 36) && (y === 4 || y === 20)) c = 'P';
        else if (y >= 21 && y <= 22 && x >= 30 && x <= 37 && x % 2 === 0) c = 'b';
        if (y === H - 1 && x >= 19 && x <= 20) c = 'E';
        r += c;
      }
      rows.push(r);
    }
    const g = parse(rows, {
      Q: { kind: 'shopfront', solid: true }, R: { kind: 'rail', solid: true, floor: IT.HOLE }, K: { kind: 'escalator', solid: false, label: 'Thang cuốn lên Tầng 5 - Rạp chiếu phim', to: 'cinema' },
      '1': { kind: 'portal', label: 'Vào siêu thị WinMart', to: 'winmart', sign: 'WINMART' }, C: { kind: 'counter', solid: true, shop: 'food', label: 'Khu ẩm thực' },
      P: { kind: 'plant', solid: true }, b: { kind: 'table', solid: true }, E: { kind: 'exit', label: 'Ra ngoài' }
    });
    g.objs = mergeObjs(g.objs, ['shopfront', 'counter', 'escalator', 'portal']);
    const names = ['THOI TRANG', 'NHA SACH', 'DIEN THOAI', 'MY PHAM', 'CAFE', 'GIAY DEP', 'DONG HO', 'DO CHOI', 'THE THAO', 'KINH MAT'];
    let k = 0; for (const o of g.objs) if (o.kind === 'shopfront') { o.sign = names[(k + (p.seed || 0)) % names.length]; o.color = ['#c8282a', '#2a58b8', '#e8a020', '#2a8a4a', '#8a3ac8'][(k + (p.seed || 0)) % 5]; k++; }
    return g;
  };

  B.winmart = () => {
    const W = 44, H = 30, rows = [];
    for (let y = 0; y < H; y++) {
      let r = '';
      for (let x = 0; x < W; x++) {
        let c = '.';
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = '#';
        else if (y === 1 && x > 1 && x < W - 2) c = 'F';
        else if (y >= 4 && y <= 21 && x >= 3 && x <= 40 && (x - 3) % 5 >= 1 && (x - 3) % 5 <= 2 && y !== 12 && y !== 13) c = 'S';
        else if (y === 25 && x >= 8 && x <= 35 && (x - 8) % 7 <= 2) c = 'C';
        else if (y === 26 && x >= 8 && x <= 35 && (x - 8) % 7 === 3) c = 'N';
        if (y === H - 1 && x >= 2 && x <= 3) c = 'E';
        r += c;
      }
      rows.push(r);
    }
    const g = parse(rows, {
      F: { kind: 'fridge', solid: true }, S: { kind: 'shelf', solid: true }, C: { kind: 'cashier', solid: true, label: 'Quầy thu ngân' },
      N: { kind: 'npc', npc: 'cashier', solid: true }, E: { kind: 'exit', label: 'Về sảnh trung tâm thương mại' }
    });
    for (const o of g.objs) if (o.kind === 'shelf') o.sec = Math.floor((o.x - 3) / 5) % G.MART_SECTIONS.length;
    g.objs = mergeObjs(g.objs, ['fridge', 'cashier']);
    return g;
  };

  B.cinema = () => {
    const g = parse([
      '##############################',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,D,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#######################G######',
      '#.pppp....pppp...............#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,CCCC,,,,,,,,,,,,,,,,,,MMM,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,s,s,s,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#############KK###############'
    ], {
      p: { kind: 'poster', solid: true }, C: { kind: 'counter', solid: true, shop: 'cinema', label: 'Quầy bán vé' },
      M: { kind: 'counter', solid: true, shop: 'popcorn', label: 'Bắp rang & nước' }, s: { kind: 'bench', solid: true },
      G: { kind: 'cgate', solid: true, label: 'Soát vé' }, D: { kind: 'portal', to: 'theater', label: 'Phòng chiếu số 3', sign: 'PHONG 3' },
      K: { kind: 'exit', label: 'Thang cuốn xuống sảnh' }
    });
    g.objs = mergeObjs(g.objs, ['poster', 'counter', 'exit']);
    g.objs.push({ kind: 'npc', npc: 'usher', x: 24, y: 5, w: 1, h: 1, solid: true });
    return g;
  };

  B.theater = () => {
    const rows = ['##########################', '#ZZZZZZZZZZZZZZZZZZZZZZZZ#', '#........................#'];
    for (let i = 0; i < 7; i++) rows.push(i % 2 === 0 ? '#..ssssssssss..ssssss....#' : '#........................#');
    rows.push('#........................#', '#########EE###############');
    const g = parse(rows, { Z: { kind: 'screen', solid: true }, s: { kind: 'seat', solid: false, floor: IT.CARPET }, E: { kind: 'exit', label: 'Ra sảnh rạp' } });
    g.objs = mergeObjs(g.objs, ['screen', 'exit']);
    return g;
  };

  B.station = (p) => {
    const train = p.kind === 'trainstation';
    const g = parse([
      '################################',
      '================================',
      '================================',
      '________________________________',
      '#..............K...............#',
      '#..............................#',
      '________________________________',
      '================================',
      '================================',
      '################################',
      '#' + (train ? 'CCC.............k...........ss#' : 'T.T.............k............T#'),
      '#..............................#',
      '#' + (train ? '.ss..ss.........................' : '...............................').slice(0, 30) + '#',
      '#####GGG##########GGG###########',
      '#..............................#',
      '###########EE###################'
    ], {
      K: { kind: 'tp', to: 'k', label: train ? 'Cầu thang xuống sảnh ga' : 'Thang cuốn xuống tầng soát vé' },
      k: { kind: 'tp', to: 'K', label: train ? 'Lối ra sân ga' : 'Thang cuốn lên sân ga' },
      T: { kind: 'tvm', solid: true, label: 'Máy bán vé tự động' }, C: { kind: 'counter', solid: true, shop: 'trainticket', label: 'Quầy bán vé tàu' },
      s: { kind: 'bench', solid: true }, G: { kind: 'gate', solid: true, label: train ? 'Cửa soát vé' : 'Cổng soát vé' },
      E: { kind: 'exit', label: 'Ra phố' }
    });
    g.objs = mergeObjs(g.objs, ['counter', 'exit', 'bench']);
    return g;
  };

  B.hospital = () => parse([
    '##############################',
    '#CCCCC....PPP......pppp......#',
    '#............................#',
    '#..ss.ss.ss......ss.ss.ss....#',
    '#............................#',
    '#..ss.ss.ss......ss.ss.ss..k.#',
    '#............................#',
    '#P..........................P#',
    '#############EE###############'
  ], {
    C: { kind: 'counter', solid: true, shop: 'clinic', label: 'Quầy tiếp đón - khám bệnh' }, P: { kind: 'plant', solid: true },
    p: { kind: 'counter', solid: true, shop: 'pharmacy', label: 'Nhà thuốc' }, s: { kind: 'bench', solid: true },
    k: { kind: 'portal', to: 'hospital_b', label: 'Cầu thang xuống tầng hầm B2', sign: 'B2' }, E: { kind: 'exit', label: 'Ra cổng số 1' }
  });

  B.hospital_b = () => parse([
    '##############################',
    '#dddddddddddddddddddddddddddd#',
    '#dBdBdBdddddddddddddddBdBdBdd#',
    '#dddddddd##########dddddddddd#',
    '#dddddddd#dddddddd#ddddddtddd#',
    '#ddtddddd#dddddddd#dddddddddd#',
    '#dddddddd####dd####dddddddddd#',
    '#dddddddddddddddddddddddddddd#',
    '#dBdBdddddddddddddddddddBdBdd#',
    '#dddddddddddddkdddddddddddddd#',
    '##############################'
  ], { B: { kind: 'bed2', solid: true }, t: { kind: 'trolley', solid: true }, k: { kind: 'portal', to: 'hospital', label: 'Cầu thang lên sảnh', sign: 'UP' } });

  B.prison = () => parse([
    '##############################',
    '#XXXX.XXXX.XXXX.XXXX.XXXX....#',
    '#............................#',
    '#..........................I.#',
    '#....I..........I............#',
    '#............................#',
    '#XXXX.XXXX.XXXX.XXXX.XXXX....#',
    '#............................#',
    '#.I..........................#',
    '#############EE###############'
  ], {
    X: { kind: 'cell', solid: true }, I: { kind: 'plaque', solid: true }, E: { kind: 'exit', label: 'Ra phố Hỏa Lò' }
  });

  const PLAQUES = [
    'Nhà tù Hỏa Lò được thực dân Pháp xây dựng năm 1896, gọi là "Maison Centrale".',
    'Nơi đây từng giam giữ nhiều chiến sĩ cách mạng Việt Nam trong thời kỳ thuộc địa.',
    'Ngày nay phần còn lại của nhà tù là di tích lịch sử, mở cửa cho khách tham quan.',
    'Tương truyền về đêm, hành lang khu biệt giam vang lên tiếng xiềng xích...'
  ];

  G.buildInterior = function (kind, params) {
    params = params || {};
    let g, theme, name;
    switch (kind) {
      case 'home': g = B.home(); theme = 'home'; name = 'Nhà Ông Ba - Hàng Mã'; break;
      case 'store': g = B.store(); theme = 'store'; name = 'Cửa hàng tiện lợi'; break;
      case 'temple': g = B.temple(); theme = 'temple'; name = params.name || 'Đền'; break;
      case 'mall': g = B.mall(params); theme = 'mall'; name = (params.mall || 'Vincom') + ' - Sảnh thông tầng'; break;
      case 'winmart': g = B.winmart(); theme = 'winmart'; name = 'Siêu thị WinMart - ' + (params.mall || ''); break;
      case 'cinema': g = B.cinema(); theme = 'cinema'; name = 'Rạp chiếu phim - ' + (params.mall || ''); break;
      case 'theater': g = B.theater(); theme = 'theater'; name = 'Phòng chiếu số 3'; break;
      case 'metro': g = B.station({ kind: 'metro' }); theme = 'metro'; name = 'Ga ' + params.station + ' - ' + params.line.name; break;
      case 'trainstation': g = B.station({ kind: 'trainstation' }); theme = 'train'; name = params.station; break;
      case 'hospital': g = B.hospital(); theme = 'hospital'; name = 'Bệnh viện Bạch Mai - Sảnh tiếp đón'; break;
      case 'hospital_b': g = B.hospital_b(); theme = 'basement'; name = 'Tầng hầm B2 (bỏ hoang)'; break;
      case 'prison': g = B.prison(); theme = 'prison'; name = 'Di tích Nhà tù Hỏa Lò'; break;
    }
    let pi = 0;
    for (const o of g.objs) if (o.kind === 'plaque') o.text = PLAQUES[pi++ % PLAQUES.length];
    const inst = Object.assign(g, { kind, params, theme: THEMES[theme], themeName: theme, name, ghosts: [], spawned: false });
    // vị trí xuất hiện: trên ô cửa ra
    const ex = g.objs.find(o => o.kind === 'exit') || g.objs.find(o => o.kind === 'portal');
    if (ex) {
      const up = ex.y > 0 && !ISOLID[g.tiles[(ex.y - 1) * g.w + ex.x]];
      inst.spawn = { x: (ex.x + ex.w / 2) * TS, y: (up ? ex.y - 0.3 : ex.y + 1.7) * TS };
    } else inst.spawn = { x: g.w * 8, y: g.h * 8 };
    inst.cache = null;
    return inst;
  };

  G.interiorSolid = function (inst, x, y) {
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (tx < 0 || ty < 0 || tx >= inst.w || ty >= inst.h) return true;
    if (ISOLID[inst.tiles[ty * inst.w + tx]]) return true;
    for (const o of inst.objs) if (o.solid && !o.open && tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h) return true;
    return false;
  };

  function px(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(x, y, w || 1, h || 1); }

  function renderStatic(inst) {
    const c = document.createElement('canvas');
    c.width = inst.w * TS; c.height = inst.h * TS;
    const ctx = c.getContext('2d');
    const th = inst.theme;
    for (let y = 0; y < inst.h; y++) for (let x = 0; x < inst.w; x++) {
      const t = inst.tiles[y * inst.w + x], X = x * TS, Y = y * TS;
      switch (t) {
        case IT.FLOOR: case IT.FLOOR3: case IT.EDGE:
          px(ctx, t === IT.FLOOR3 ? th.f3 : th.f1, X, Y, TS, TS);
          px(ctx, th.f2, X, Y, TS, 1); px(ctx, th.f2, X, Y, 1, TS);
          if (t === IT.FLOOR3 && (x + y) % 2) px(ctx, 'rgba(255,255,255,0.25)', X + 2, Y + 2, 4, 1);
          if (t === IT.EDGE) { px(ctx, '#e8d020', X, Y + (inst.tiles[(y - 1) * inst.w + x] === IT.TRACK ? 0 : 12), TS, 4); for (let i = 0; i < 4; i++) px(ctx, '#c8b010', X + i * 4 + 1, Y + (inst.tiles[(y - 1) * inst.w + x] === IT.TRACK ? 1 : 13), 2, 2); }
          break;
        case IT.FLOOR2: px(ctx, th.f2, X, Y, TS, TS); if ((x + y) % 2) px(ctx, th.f1, X + 4, Y + 4, 8, 8); break;
        case IT.CARPET: px(ctx, '#6a1a22', X, Y, TS, TS); px(ctx, '#7a2228', X, Y, TS, 2); break;
        case IT.WOOD: px(ctx, '#9a6a40', X, Y, TS, TS); px(ctx, '#7a5030', X, Y + 7, TS, 1); break;
        case IT.DARK: px(ctx, th.f1, X, Y, TS, TS); px(ctx, th.f2, X, Y, TS, 1); if (G.hash2(x, y, 5) < 0.15) px(ctx, '#2a2020', X + 4, Y + 6, 5, 3); break;
        case IT.TRACK:
          px(ctx, '#4a4440', X, Y, TS, TS);
          for (let i = 0; i < 4; i++) px(ctx, '#6a5040', X + i * 4 + 1, Y + 1, 2, 14);
          px(ctx, '#b8b8c0', X, Y + 3 + (y % 2) * 0, TS, 1); px(ctx, '#b8b8c0', X, Y + 12, TS, 1);
          break;
        case IT.HOLE: {
          // nhìn xuống tầng dưới qua khoảng thông tầng
          px(ctx, '#7a7470', X, Y, TS, TS);
          px(ctx, '#8a847c', X, Y, TS, 1);
          if (G.hash2(x, y, 9) < 0.2) { px(ctx, '#5a5048', X + 4, Y + 6, 3, 5); px(ctx, '#a89070', X + 4, Y + 4, 3, 2); }
          if (G.hash2(x, y, 10) < 0.1) px(ctx, '#3a8a3a', X + 8, Y + 8, 4, 4);
          break;
        }
        case IT.WALL: {
          const below = y + 1 < inst.h ? inst.tiles[(y + 1) * inst.w + x] : IT.WALL;
          px(ctx, th.wallTop, X, Y, TS, TS);
          if (below !== IT.WALL && below !== IT.VOID) { px(ctx, th.wall, X, Y + 4, TS, 12); px(ctx, 'rgba(0,0,0,0.15)', X, Y + 14, TS, 2); }
          break;
        }
        default: px(ctx, '#000', X, Y, TS, TS);
      }
    }
    // biển hiệu tĩnh
    if (inst.kind === 'theater') { }
    inst.cache = c;
  }

  G.drawInterior = function (ctx, inst, camX, camY, t, game) {
    if (!inst.cache) renderStatic(inst);
    ctx.drawImage(inst.cache, -Math.round(camX), -Math.round(camY));
    const list = [];
    for (const o of inst.objs) {
      const X = o.x * TS - Math.round(camX), Y = o.y * TS - Math.round(camY);
      if (X > G.VW + 64 || Y > G.VH + 64 || X + o.w * TS < -64 || Y + o.h * TS < -64) continue;
      list.push({ y: (o.y + o.h) * TS - (o.kind === 'npc' ? 2 : 8), draw: () => drawObj(ctx, inst, o, X, Y, t, game) });
    }
    return list;
  };

  function drawObj(ctx, inst, o, X, Y, t, game) {
    const W = o.w * TS, H = o.h * TS;
    switch (o.kind) {
      case 'altar':
        px(ctx, '#6a2a1a', X, Y + 2, W, H - 2); px(ctx, '#8a3a22', X, Y + 2, W, 3);
        px(ctx, '#e8c050', X + 2, Y + 6, W - 4, 2);
        for (let i = 0; i < Math.max(1, o.w * 2); i++) {
          const cx = X + 6 + i * 8; if (cx > X + W - 4) break;
          px(ctx, i % 3 === 0 ? '#c8a040' : '#d84a2a', cx, Y - 2, 4, 5);
        }
        px(ctx, '#8a6a3a', X + W / 2 - 3, Y - 4, 6, 6);
        for (let i = 0; i < 3; i++) px(ctx, '#d84a2a', X + W / 2 - 2 + i * 2, Y - 10, 1, 6);
        for (let i = 0; i < 3; i++) px(ctx, 'rgba(220,220,220,0.5)', X + W / 2 - 2 + i * 2 + Math.round(Math.sin(t * 2 + i)), Y - 16 - ((t * 6 + i * 3) % 8), 1, 2);
        if (inst.kind === 'temple') { px(ctx, '#f0d050', X + W / 2 - 10, Y - 20, 20, 8); px(ctx, '#c82a1a', X + W / 2 - 8, Y - 18, 16, 4); }
        break;
      case 'bed': px(ctx, '#7a5030', X, Y, W, H); px(ctx, '#e8e0d0', X + 2, Y + 2, W - 4, H - 6); px(ctx, '#f8f8f8', X + 3, Y + 3, W - 6, 6); px(ctx, '#c84a4a', X + 2, Y + 14, W - 4, H - 18); break;
      case 'shelfdeco':
        px(ctx, '#6a4a30', X, Y, W, H); for (let i = 0; i < o.w * 3; i++) px(ctx, ['#e83a2a', '#f8c020', '#e85a9a', '#3aa0e8', '#f0e0a0'][i % 5], X + 2 + i * 5, Y + 2 + (i % 2) * 6, 4, 5);
        break;
      case 'plant':
        px(ctx, o.red ? '#8a3a1a' : '#8a6a4a', X + 4, Y + 8, 8, 8); px(ctx, '#2f7a3a', X + 1, Y - 2, 14, 10); px(ctx, '#3f9a4a', X + 4, Y - 4, 6, 6);
        if (o.red) px(ctx, '#f0c040', X + 6, Y - 1, 3, 3);
        break;
      case 'npc': {
        const looks = { ongba: G.ONGBA_LOOK, cashier: { skin: '#f0c8a0', shirt: inst.kind === 'store' ? '#e85a20' : '#c8282a', pants: '#2a2a3a', hair: '#1a1410', long: true },
          usher: { skin: '#f0c8a0', shirt: '#1a1a2a', pants: '#1a1a2a', hair: '#1a1410' } };
        G.drawPerson(ctx, X + 8, Y + 14, 0, 0, looks[o.npc] || looks.cashier, null);
        if (o.npc === 'ongba' && game && game.questReady) { px(ctx, '#f8d020', X + 6, Y - 18 + Math.sin(t * 5) * 2, 4, 7); px(ctx, '#f8d020', X + 6, Y - 9 + Math.sin(t * 5) * 2, 4, 2); }
        break;
      }
      case 'fridge':
        px(ctx, '#d8dce0', X, Y, W, H); px(ctx, '#9ac8e8', X + 1, Y + 2, W - 2, H - 4);
        for (let i = 0; i < o.w * 4; i++) px(ctx, ['#e83a2a', '#3aa04a', '#f0c020', '#3a6ad8', '#ffffff'][i % 5], X + 2 + i * 4, Y + 4 + (i % 3) * 3, 3, 3);
        break;
      case 'shelf': {
        const sec = o.sec >= 0 ? G.MART_SECTIONS[o.sec] : null;
        px(ctx, '#8a8a92', X, Y, W, H); px(ctx, '#b8b8c0', X + 1, Y + 1, W - 2, H - 2);
        const c = sec ? sec.color : '#e88a3a';
        for (let i = 0; i < 6; i++) px(ctx, G.hash2(o.x, o.y, i) < 0.3 ? '#f0f0f0' : c, X + 2 + (i % 3) * 4, Y + 2 + Math.floor(i / 3) * 6, 3, 5);
        if (sec && o.y % 6 === 4 && (o.x - 3) % 5 === 1) { px(ctx, sec.color, X - 2, Y - 8, 26, 7); G.pixText(ctx, sec.name.slice(0, 6), X, Y - 7, '#000'); }
        break;
      }
      case 'counter': case 'cashier': {
        px(ctx, '#6a4a3a', X, Y + 2, W, H - 2); px(ctx, '#e8e0d0', X, Y + 2, W, 4);
        if (o.kind === 'cashier' || o.shop === 'store') { px(ctx, '#2a2a2a', X + 4, Y - 2, 7, 5); px(ctx, '#5ad0ff', X + 5, Y - 1, 5, 3); }
        if (o.shop === 'popcorn') { px(ctx, '#f8f0c0', X + 6, Y - 6, 8, 8); px(ctx, '#e82a2a', X + 6, Y - 2, 8, 4); }
        if (o.shop === 'cinema') { px(ctx, '#1a1a2a', X, Y - 14, W, 10); G.pixText(ctx, 'BAN VE', X + 4, Y - 11, '#f8d020'); }
        if (o.shop === 'trainticket') { px(ctx, '#2a5ab0', X, Y - 12, W, 9); G.pixText(ctx, 'BAN VE', X + 12, Y - 10, '#fff'); }
        if (o.shop === 'food') { px(ctx, '#e85a20', X, Y - 12, W, 9); G.pixText(ctx, 'AM THUC', X + W / 2 - 13, Y - 10, '#fff'); }
        if (o.shop === 'clinic') { px(ctx, '#3a8a8a', X, Y - 12, W, 9); G.pixText(ctx, 'TIEP DON', X + W / 2 - 15, Y - 10, '#fff'); }
        if (o.shop === 'pharmacy') { px(ctx, '#3aa04a', X, Y - 12, W, 9); G.pixText(ctx, 'NHA THUOC', X + 4, Y - 10, '#fff'); }
        if (o.kind === 'cashier') G.drawPerson(ctx, X + W - 8, Y + 2, 0, 0, { skin: '#f0c8a0', shirt: '#c8282a', pants: '#333', hair: '#1a1410', long: true }, null);
        break;
      }
      case 'shopfront':
        px(ctx, '#3a4048', X, Y, W, H); px(ctx, '#9ad0e8', X + 2, Y + 6, W - 4, H - 6);
        px(ctx, o.color || '#c8282a', X, Y, W, 6); G.pixText(ctx, o.sign || '', X + 3, Y, '#fff');
        for (let i = 0; i < o.w; i++) px(ctx, ['#e85a9a', '#3a6ad8', '#f0c020'][i % 3], X + 5 + i * 16, Y + 9, 6, 6);
        break;
      case 'rail': px(ctx, '#c8ccd0', X, Y + 6, W, 3); px(ctx, '#9aa0a8', X + 6, Y + 6, 3, 8); break;
      case 'escalator':
        px(ctx, '#5a5a62', X, Y, W, H); px(ctx, '#3a3a40', X + 3, Y, W - 6, H);
        for (let i = 0; i < o.h * 4; i++) px(ctx, '#6a6a72', X + 3, Y + ((i * 4 + Math.floor(t * 8)) % (H)), W - 6, 1);
        px(ctx, '#2a2a30', X, Y, 2, H); px(ctx, '#2a2a30', X + W - 2, Y, 2, H);
        break;
      case 'portal': case 'tp':
        if (o.kind === 'tp') { px(ctx, '#6a6a72', X - 8, Y, 32, 16); for (let i = 0; i < 4; i++) px(ctx, '#8a8a92', X - 8, Y + i * 4 + ((Math.floor(t * 6)) % 4), 32, 1); px(ctx, '#2a2a30', X - 10, Y - 2, 2, 20); px(ctx, '#2a2a30', X + 24, Y - 2, 2, 20); break; }
        px(ctx, '#3a3a40', X, Y, W, H); px(ctx, '#7ab8d8', X + 2, Y + 2, W - 4, H - 4);
        if (o.sign) { const tw = G.pixTextW(o.sign); px(ctx, o.to === 'winmart' ? '#c8282a' : '#2a2a2a', X + W / 2 - tw / 2 - 2, Y - 9, tw + 4, 8); G.pixText(ctx, o.sign, X + W / 2 - tw / 2, Y - 8, '#fff'); }
        break;
      case 'table': px(ctx, '#e8e4dc', X + 2, Y + 2, 12, 10); px(ctx, '#c8282a', X - 2, Y + 4, 3, 5); px(ctx, '#c8282a', X + 15, Y + 4, 3, 5); break;
      case 'exit':
        px(ctx, '#2a3a2a', X, Y + 8, W, 8);
        px(ctx, '#2aa04a', X + W / 2 - 10, Y - 4, 20, 8); G.pixText(ctx, 'EXIT', X + W / 2 - 7, Y - 3, '#fff');
        break;
      case 'poster':
        px(ctx, '#1a1a1a', X, Y, W, H); for (let i = 0; i < o.w; i++) { const c = ['#c83a3a', '#3a6ac8', '#e8a020', '#5a3a8a'][(i + o.x) % 4]; px(ctx, c, X + i * 16 + 2, Y + 1, 12, 14); px(ctx, '#fff', X + i * 16 + 4, Y + 10, 8, 1); }
        break;
      case 'bench': px(ctx, '#5a5a62', X, Y + 6, W, 8); px(ctx, '#7a7a82', X, Y + 6, W, 2); break;
      case 'cgate': px(ctx, '#c8a040', X, Y + 4, W, 10); px(ctx, '#e8c860', X, Y + 4, W, 2); break;
      case 'gate': {
        for (let i = 0; i < o.w || i < 1; i++) {
          px(ctx, '#3a3a42', X + i * 16, Y + 2, 4, 14); px(ctx, '#3a3a42', X + i * 16 + 12, Y + 2, 4, 14);
          px(ctx, o.flash > 0 ? '#3ae05a' : '#e83a3a', X + i * 16 + 1, Y + 3, 2, 2);
          if (!(o.flash > 0)) px(ctx, '#e8e8f0', X + i * 16 + 4, Y + 8, 8, 2);
        }
        break;
      }
      case 'tvm': px(ctx, '#3a5a8a', X + 1, Y - 6, 14, 22); px(ctx, '#8ad0ff', X + 3, Y - 4, 10, 7); px(ctx, '#f0d020', X + 5, Y + 6, 6, 2); break;
      case 'screen': {
        // màn hình chiếu
        px(ctx, '#e8e8f0', X, Y, W, H);
        const mv = game && game.movie;
        if (mv) { G.drawMovieFrame(ctx, X + 2, Y + 2, W - 4, H - 4, mv.film, mv.t); }
        else px(ctx, '#c8c8d0', X + 2, Y + 2, W - 4, H - 4);
        break;
      }
      case 'seat': px(ctx, '#a82a32', X + 2, Y + 4, 12, 10); px(ctx, '#c83a42', X + 2, Y + 2, 12, 4); break;
      case 'cushion': px(ctx, '#c8a040', X + 3, Y + 4, 10, 8); px(ctx, '#e8c050', X + 4, Y + 5, 8, 2); break;
      case 'bed2': px(ctx, '#8a9a9a', X, Y + 2, W, H - 2); px(ctx, '#c8d0d0', X + 2, Y + 3, W - 4, H - 6); px(ctx, '#5a6a6a', X + 1, Y + H - 3, 2, 3); px(ctx, '#5a6a6a', X + W - 3, Y + H - 3, 2, 3); break;
      case 'trolley': px(ctx, '#a8b0b0', X + 1, Y + 4, 14, 8); px(ctx, '#3a3a3a', X + 2, Y + 12, 2, 2); px(ctx, '#3a3a3a', X + 12, Y + 12, 2, 2); break;
      case 'cell': px(ctx, '#2a2420', X, Y, W, H); for (let i = 0; i < o.w * 4; i++) px(ctx, '#5a5a5a', X + 1 + i * 4, Y, 2, H); px(ctx, '#6a6a6a', X, Y, W, 2); px(ctx, '#6a6a6a', X, Y + H - 2, W, 2); break;
      case 'plaque': px(ctx, '#3a2a1a', X + 2, Y - 4, 12, 16); px(ctx, '#e8d8a8', X + 3, Y - 3, 10, 10); px(ctx, '#3a2a1a', X + 7, Y + 12, 2, 4); break;
    }
  }

  // Phim pixel ngắn chiếu trên màn
  G.drawMovieFrame = function (ctx, X, Y, W, H, film, t) {
    const sc = Math.floor(t / 4) % 4;
    const p = (t % 4) / 4;
    ctx.save(); ctx.beginPath(); ctx.rect(X, Y, W, H); ctx.clip();
    if (film === 0) { // kinh dị
      px(ctx, '#0a0a14', X, Y, W, H);
      if (sc === 0) { px(ctx, '#1a1a2a', X, Y + H * 0.6, W, H); px(ctx, '#e8e8d0', X + W * 0.8, Y + 3, 6, 6); }
      if (sc === 1) { G.drawGhost(ctx, { x: X + W * (0.2 + p * 0.6), y: Y + H - 4, type: 'aotrang', seed: 1, hp: 1, maxHp: 1 }, t); }
      if (sc === 2) { px(ctx, '#3a0a0a', X, Y, W, H); G.pixText(ctx, 'AAA!', X + W / 2 - 7, Y + H / 2 - 2, '#fff'); }
      if (sc === 3) { px(ctx, '#e8d8a0', X + W / 2 - 6, Y + H / 2 - 6, 12, 12); G.pixText(ctx, 'BUA', X + W / 2 - 5, Y + H / 2 - 2, '#c82a2a'); }
    } else if (film === 1) { // tình cảm
      px(ctx, '#2a3a6a', X, Y, W, H); px(ctx, '#4a8a70', X, Y + H * 0.6, W, H);
      px(ctx, '#f0e0a0', X + W * 0.5 - 2, Y + H * 0.5, 4, 5);
      G.drawPerson(ctx, X + W * 0.3 + p * 10, Y + H * 0.6, 2, Math.floor(t * 4), { skin: '#f0c8a0', shirt: '#f0f0f0', pants: '#f0f0f0', hair: '#1a1010', long: true }, null);
      G.drawPerson(ctx, X + W * 0.7 - p * 10, Y + H * 0.6, 1, Math.floor(t * 4), { skin: '#f0c8a0', shirt: '#3a6ad8', pants: '#2a2a3a', hair: '#1a1010' }, null);
      if (sc >= 2) px(ctx, '#ff5a8a', X + W / 2 - 2, Y + 4, 4, 3);
    } else { // hài
      px(ctx, '#7ab8e8', X, Y, W, H); px(ctx, '#46464e', X, Y + H * 0.65, W, H);
      G.drawMoto(ctx, { x: X + ((p * W * 1.4) % (W + 20)) - 10, y: Y + H * 0.85, dir: 2, color: '#e8c020', helmet: '#3aa04a', look: { shirt: '#3aa04a', pants: '#333', skin: '#f0c8a0' }, load: sc % 2 ? '#e8a060' : null });
    }
    ctx.restore();
  };
})();
