'use strict';
// ===== Vòng lặp game chính =====
(function () {
  const TS = G.TILE, T = G.T;
  const SAVE_KEY = 'trutahathanh_v1';

  const game = G.game = {
    mode: 'title', time: 17 * 60 + 20, day: 1, realT: 0,
    world: null, minimap: null, player: null, camX: 0, camY: 0,
    interior: null, stack: [], ride: null, movie: null,
    worldGhosts: [], questIdx: 0, accepted: false, questsDone: [], questSpawned: false, questSpawnT: 0,
    keys: {}, prompt: null, labels: [], placeName: '', lastDistrict: '', waveFlag: 0, waitInfo: null,
    basket: [], hasSave: false, deadT: 0, spawnT: 0, questDist: null, questArrow: null,
    closedCrossings: [], trainNearCrossing: false, saveT: 0,

    get ghosts() { return this.mode === 'interior' ? this.interior.ghosts : this.worldGhosts; },
    activeQuest() { return this.accepted && this.questIdx < G.QUESTS.length ? G.QUESTS[this.questIdx] : null; },
    get questReady() { return !this.accepted; },
    questTargetTile(q) {
      if (q.target.type === 'world') return [q.target.x, q.target.y];
      if (q.mapX) return [q.mapX, q.mapY];
      return null;
    },
    toast(s, d) { G.ui.toast(s, d); },
    minuteOfDay() { return ((this.time % 1440) + 1440) % 1440; }
  };

  // ===== Khởi tạo =====
  function init() {
    const cv = document.getElementById('game');
    game.ctx = cv.getContext('2d');
    game.ctx.imageSmoothingEnabled = false;
    G.ui.init(document.getElementById('ui'));
    game.light = document.createElement('canvas'); game.light.width = G.VW; game.light.height = G.VH;
    game.lctx = game.light.getContext('2d');
    resize(); window.addEventListener('resize', resize);
    const t0 = performance.now();
    game.world = G.buildWorld();
    G.transit.init();
    placeTransitObjects();
    for (const o of game.world.objects) if (o.kind === 'stall') o.look = G.randomLook(G.mulberry32(o.seed));
    // rào chắn đường tàu
    makeBarriers();
    game.minimap = G.buildMinimap(game.world);
    console.log('Thế giới sinh trong', Math.round(performance.now() - t0), 'ms;', game.world.structures.length, 'công trình');
    if (G.WORLD_WARN && G.WORLD_WARN.length) console.warn(G.WORLD_WARN);
    newPlayer();
    try { game.hasSave = !!localStorage.getItem(SAVE_KEY); } catch (e) { game.hasSave = false; }
    bindInput();
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try { update(dt); render(dt); } catch (e) { console.error(e); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function resize() {
    const s = Math.max(1, Math.floor(Math.min(window.innerWidth / G.VW, window.innerHeight / G.VH)));
    const sc = Math.min(window.innerWidth / G.VW, window.innerHeight / G.VH) >= 1 ? s : Math.min(window.innerWidth / G.VW, window.innerHeight / G.VH);
    const cv = document.getElementById('game');
    cv.style.width = G.VW * sc + 'px'; cv.style.height = G.VH * sc + 'px';
    G.ui.resize(sc);
    game.scale = sc;
  }

  function newPlayer() {
    const home = G.LANDMARKS.find(l => l.id === 'home');
    game.player = { x: (home.x + 2) * TS + 8, y: (home.y + home.h) * TS + 12, dir: 0, anim: 0, hp: 100, maxHp: 100, mp: 100, maxMp: 100, money: 300000,
      inv: { banhmi: 2, gaomuoi: 2, nuoc: 1 }, tickets: { metro: 0, train: 0, cinema: null, dayPass: -1 }, misc: 0, merit: 0, kills: 0, cd: 0, bellCd: 0, iframe: 0, sitting: false };
  }

  function placeTransitObjects() {
    const w = game.world, objs = w.objects;
    for (const line of G.transit.metro) line.stops.forEach((s, i) => {
      const tx = Math.floor(s.x / TS), ty = Math.floor(s.y / TS);
      const pos = G.nearestWalkable(w, tx, ty + 1, 6, [T.WALK, T.PLAZA, T.GRASS, T.LANE]);
      if (pos) objs.push({ kind: 'metro', x: pos[0], y: pos[1], line, stopIdx: i, color: line.color });
    });
    for (const line of G.transit.bus) line.stops.forEach((s, i) => {
      if (line.loop && i === line.stops.length - 1) return;
      const tx = Math.floor(s.x / TS), ty = Math.floor(s.y / TS);
      const ex = objs.find(o => o.kind === 'busstop' && Math.abs(o.sx - tx) <= 2 && Math.abs(o.sy - ty) <= 2);
      if (ex) { ex.lines.push({ line, stopIdx: i }); return; }
      const pos = G.nearestWalkable(w, tx, ty, 5, [T.WALK, T.PLAZA]);
      if (pos) objs.push({ kind: 'busstop', x: pos[0], y: pos[1], sx: tx, sy: ty, lines: [{ line, stopIdx: i }], name: s.name });
    });
  }

  function makeBarriers() {
    const w = game.world;
    const done = new Set();
    game.barriers = [];
    for (const [x, y] of w.crossings) {
      const key = x + ',' + y; if (done.has(key)) continue;
      // tìm các ô đường hai bên đường ray
      const isRoadAt = (xx, yy) => w.get(xx, yy) === T.ROAD;
      if (isRoadAt(x, y - 1) && !isRoadAt(x - 1, y)) { game.barriers.push({ kind: 'barrier', x: x - 1, y: y - 1, len: 18, dx: 1, cx: x, cy: y }); }
      if (isRoadAt(x - 1, y) || isRoadAt(x + 1, y)) {
        if (!isRoadAt(x, y - 1) && w.get(x, y - 1) !== T.RAILX) game.barriers.push({ kind: 'barrier', x: x - 2, y: y - 1, len: 34, dx: 1, cx: x, cy: y, hz: true });
      }
      done.add(key);
    }
    // rào chắn hai đầu phố đường tàu
    const ts = G.TRAIN_STREET;
    game.barriers.push({ kind: 'barrier', x: 185, y: ts.y0, len: 40, dx: 1, cx: 187, cy: ts.y0, street: true });
    game.barriers.push({ kind: 'barrier', x: 185, y: ts.y1 + 1, len: 40, dx: 1, cx: 187, cy: ts.y1, street: true });
  }

  // ===== Lưu / tải =====
  function save() {
    const p = game.player;
    let pos = { x: p.x, y: p.y };
    if (game.mode === 'interior' && game.stack.length) pos = game.stack[0].ret;
    else if (game.mode === 'interior' && game.interior.ret) pos = game.interior.ret;
    const data = { p: { hp: p.hp, mp: p.mp, money: p.money, inv: p.inv, tickets: p.tickets, merit: p.merit, kills: p.kills, misc: p.misc }, pos, time: game.time, day: game.day, questIdx: game.questIdx, accepted: game.accepted, questsDone: game.questsDone };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { }
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!d) return false;
      Object.assign(game.player, d.p);
      game.player.x = d.pos.x; game.player.y = d.pos.y;
      game.time = d.time; game.day = d.day; game.questIdx = d.questIdx; game.accepted = d.accepted; game.questsDone = d.questsDone || [];
      return true;
    } catch (e) { return false; }
  }
  G.saveGame = save;

  // ===== Nhập liệu =====
  function bindInput() {
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      G.audio.init();
      if (game.keys[k]) { game.keys[k] = true; return; }
      game.keys[k] = true;
      onKey(k);
    });
    window.addEventListener('keyup', e => { game.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { game.keys = {}; });
    const ui = document.getElementById('ui');
    const toGame = e => { const r = ui.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * G.VW, (e.clientY - r.top) / r.height * G.VH]; };
    ui.addEventListener('mousedown', e => {
      G.audio.init();
      const [x, y] = toGame(e);
      if (game.mode === 'title') { onKey('enter'); return; }
      if (G.ui.click(x, y)) return;
      if (game.mode === 'world' || game.mode === 'interior') onKey('j');
    });
    ui.addEventListener('mousemove', e => { const [x, y] = toGame(e); G.ui.hoverAt(x, y); });
    // điều khiển cảm ứng đơn giản
    setupTouch();
  }

  function setupTouch() {
    const pad = document.getElementById('touch');
    if (!pad) return;
    if (!('ontouchstart' in window)) { pad.style.display = 'none'; return; }
    pad.querySelectorAll('[data-k]').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('touchstart', e => { e.preventDefault(); G.audio.init(); game.keys[k] = true; onKey(k); });
      b.addEventListener('touchend', e => { e.preventDefault(); game.keys[k] = false; });
    });
  }

  function onKey(k) {
    if (game.mode === 'title') {
      if (k === 'enter' || k === ' ' || k === 'e') {
        if (game.hasSave && load()) { game.mode = 'world'; game.toast('Chào mừng trở lại, thầy pháp!'); }
        else startNew();
      } else if (k === 'n') { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } startNew(); }
      return;
    }
    if (game.mode === 'dead') return;
    if (k === 'p') { const m = G.audio.toggle(); game.toast(m ? 'Đã tắt âm thanh' : 'Đã bật âm thanh'); return; }
    if (G.ui.key(k)) return;
    if (k === 'm') { G.ui.st.overlay = 'map'; return; }
    if (k === 'i' || k === 'tab') { G.ui.st.overlay = 'journal'; return; }
    if (k === 'escape') { openPauseMenu(); return; }
    if (game.mode === 'ride') { if (k === 'e') requestAlight(); return; }
    if (game.movie) { if (k === 'e' || k === 'escape') { game.movie = null; game.player.sitting = false; game.toast('Bạn đứng dậy.'); } return; }
    if (k === '1') quickUse('hp');
    if (k === '2') quickUse('mp');
    if (k === 'j' || k === ' ') G.combat.throwBua(game);
    if (k === 'k') G.combat.ringBell(game);
    if (k === 'l') G.combat.throwSalt(game);
    if (k === 'q' && game.mode === 'world') wave();
    if (k === 'e' || k === 'enter') interact();
  }

  function startNew() {
    newPlayer(); game.time = 17 * 60 + 20; game.day = 1; game.questIdx = 0; game.accepted = false; game.questsDone = [];
    game.mode = 'world';
    G.ui.openDialog('Hà Nội, một chiều cuối thu', [
      'Bạn là cháu nội của Ông Ba - thầy pháp có tiếng nhất phố Hàng Mã.',
      'Dạo gần đây âm khí trỗi dậy khắp Hà Nội: Hồ Gươm, Hồ Tây, ga tàu, bệnh viện... đâu đâu cũng có chuyện lạ.',
      'Hãy vào nhà (cửa ngay phía trên) gặp Ông Ba để nhận việc. Nhấn E để tương tác.'
    ]);
  }

  function openPauseMenu() {
    G.ui.openMenu({ title: 'TẠM DỪNG', items: [
      { label: 'Tiếp tục', action: () => { } },
      { label: 'Bản đồ', action: () => { G.ui.st.overlay = 'map'; } },
      { label: 'Túi đồ & nhật ký', action: () => { G.ui.st.overlay = 'journal'; } },
      { label: 'Lưu hành trình', action: () => { save(); game.toast('Đã lưu!'); } },
      { label: (G.audio.muted ? 'Bật' : 'Tắt') + ' âm thanh', action: () => G.audio.toggle() },
      { label: 'Về màn hình chính', action: () => { save(); game.mode = 'title'; game.hasSave = true; } }
    ] });
  }

  function quickUse(kind) {
    const p = game.player;
    const order = kind === 'hp' ? ['pho', 'mitom', 'banhmi', 'banh', 'sua', 'tradam'] : ['nhang', 'nuoc', 'sua'];
    for (const id of order) if (p.inv[id] > 0) { useItem(id); return; }
    game.toast(kind === 'hp' ? 'Không có đồ ăn!' : 'Không có đồ uống hồi linh lực!');
  }
  function useItem(id) {
    const p = game.player, it = G.ITEMS[id];
    if (!it || !(p.inv[id] > 0) || id === 'gaomuoi') return;
    p.inv[id]--;
    if (it.hp) p.hp = Math.min(p.maxHp, p.hp + it.hp);
    if (it.mp) p.mp = Math.min(p.maxMp, p.mp + it.mp);
    game.toast('Dùng ' + it.name + (it.hp ? ' (+' + it.hp + ' máu)' : '') + (it.mp ? ' (+' + it.mp + ' linh lực)' : ''));
    G.audio.sfx.coin();
  }
  G.useItem = useItem;

  function buy(name, price, fn) {
    const p = game.player;
    if (p.money < price) { game.toast('Không đủ tiền! Cần ' + G.money(price)); G.audio.sfx.deny(); return false; }
    p.money -= price; G.audio.sfx.coin();
    if (fn) fn();
    game.toast('Đã mua ' + name + ' (-' + G.money(price) + ')');
    return true;
  }
  function addItem(id, n) { const p = game.player; p.inv[id] = (p.inv[id] || 0) + (n || 1); }

  // ===== Người chơi bị thương =====
  game.hurtPlayer = function (n) {
    const p = game.player;
    if (p.iframe > 0 || game.mode === 'dead') return;
    p.hp -= n; p.iframe = 0.7;
    G.combat.text(p.x, p.y - 24, '-' + n, '#ff6a6a');
    G.audio.sfx.hurt();
    game.shake = 0.25;
    if (p.hp <= 0) { p.hp = 0; game.mode = 'dead'; game.deadT = 3.5; game.movie = null; }
  };

  game.onGhostKilled = function (g) {
    game.player.kills = (game.player.kills || 0) + 1;
    const q = game.activeQuest();
    if (q && g.quest === q.id) {
      const left = game.ghosts.filter(x => x.quest === q.id && !x.dead).length;
      if (g.boss) game.toast('Đã diệt ' + g.def.name + '!');
      if (left === 0) completeQuest(q);
    }
  };

  function completeQuest(q) {
    const p = game.player;
    game.questsDone.push(q.id);
    p.money += q.reward;
    p.merit += 100;
    game.questIdx++; game.questSpawned = false;
    G.audio.sfx.chime();
    const next = game.activeQuest();
    const lines = ['Vụ án "' + q.title + '" đã được giải quyết! Thưởng ' + G.money(q.reward) + ', +100 công đức.'];
    if (next) lines.push('📱 Ông Ba gọi: "Giỏi lắm cháu! Có tin mới: ' + next.desc + '"');
    else lines.push('📱 Ông Ba gọi: "Cháu đã hóa giải oan hồn Hỏa Lò. Âm khí Hà Nội đã tan. Từ nay cháu là thầy pháp của cả Hà Thành!"', 'HẾT - Cảm ơn bạn đã chơi! Bạn vẫn có thể dạo chơi Hà Nội và trừ ma về đêm.');
    G.ui.openDialog('Hoàn thành vụ án', lines);
    save();
  }

  // ===== Tương tác =====
  function frontPoint() {
    const p = game.player;
    return [p.x + [0, -1, 1, 0][p.dir] * 12, p.y - 4 + [1, 0, 0, -1][p.dir] * 12];
  }

  function findWorldInteract() {
    const p = game.player, w = game.world;
    const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
    // NPC
    for (const n of G.npcs.list) if (G.dist(n.x, n.y, p.x, p.y) < 18) return { type: 'npc', n, label: 'Nói chuyện' };
    // đồ vật
    let best = null, bd = 26;
    for (const o of w.objects) {
      if (o.kind !== 'stall' && o.kind !== 'metro' && o.kind !== 'busstop') continue;
      const d = G.dist(o.x * TS + 8, o.y * TS + 8, p.x, p.y - 4);
      const lim = o.kind === 'busstop' ? 40 : 26;
      if (d < lim && d < bd + (o.kind === 'busstop' ? 14 : 0)) { bd = d; best = o; }
    }
    if (best) {
      if (best.kind === 'stall') return { type: 'stall', o: best, label: best.stall.name };
      if (best.kind === 'metro') return { type: 'metro', o: best, label: 'Lên ga ' + best.line.stops[best.stopIdx].name + ' (Metro ' + best.line.short + ')' };
      if (best.kind === 'busstop') return { type: 'busstop', o: best, label: 'Trạm buýt ' + best.name + ' - tuyến ' + best.lines.map(l => l.line.short).join(', ') };
    }
    // cửa công trình (đứng ngay dưới mặt tiền)
    for (const dy of [1, 0]) {
      const id = w.structId[w.idx(ptx, pty - dy)] ?? -1;
      if (id >= 0 && (dy === 1 || true)) {
        const s = w.structures[id];
        if (pty - dy !== s.y + s.h - 1) continue;
        if (s.lm) {
          if (s.enter) return { type: 'enter', s, label: 'Vào ' + s.lm.name };
          return { type: 'info', s, label: 'Xem: ' + s.lm.name };
        }
        if (s.enter === 'store' && Math.abs(ptx - s.door.x) <= 1) return { type: 'enter', s, label: 'Vào cửa hàng tiện lợi' };
      }
    }
    return null;
  }

  function findInteriorInteract() {
    const p = game.player, inst = game.interior;
    const [fx, fy] = frontPoint();
    let best = null, bd = 1e9;
    if (inst.kind === 'metro' || inst.kind === 'trainstation') {
      const row = Math.floor(p.y / TS);
      const K = inst.objs.find(o => o.kind === 'tp' && o.ch === 'K');
      const nearK = K && G.dist(K.x * TS + 8, K.y * TS + 8, p.x, p.y - 4) < 16;
      if (row >= 3 && row <= 6 && !nearK) return { type: 'platform', d: row <= 4 ? 0 : 1, label: 'Chờ tàu ' + (row <= 4 ? 'hướng ' + inst.params.line.stops[inst.params.line.stops.length - 1].name : 'hướng ' + inst.params.line.stops[0].name) };
    }
    for (const o of inst.objs) {
      if (['rail', 'table', 'cushion', 'bench', 'poster'].includes(o.kind)) continue;
      const x0 = o.x * TS - 5, y0 = o.y * TS - 5, x1 = (o.x + o.w) * TS + 5, y1 = (o.y + o.h) * TS + 5;
      const inside = fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1;
      const cx = G.clamp(p.x, o.x * TS, (o.x + o.w) * TS), cy = G.clamp(p.y - 4, o.y * TS, (o.y + o.h) * TS);
      const d = G.dist(cx, cy, p.x, p.y - 4);
      const lim = o.kind === 'seat' ? 9 : (o.kind === 'tp' || o.kind === 'exit' || o.kind === 'portal' || o.kind === 'escalator') ? 18 : 14;
      if ((inside || d < lim) && d < bd) { bd = d; best = o; }
    }
    if (!best) {
      // mép sân ga
      if (inst.kind === 'metro' || inst.kind === 'trainstation') {
        const row = Math.floor(p.y / TS);
        if (row === 3 || row === 4 || row === 6 || row === 5) return { type: 'platform', d: row <= 4 ? 0 : 1, label: 'Chờ tàu / lên tàu' };
      }
      return null;
    }
    return { type: 'obj', o: best, label: objLabel(best) };
  }

  function objLabel(o) {
    switch (o.kind) {
      case 'npc': return { ongba: 'Nói chuyện với Ông Ba', cashier: 'Nói chuyện', usher: 'Nhân viên soát vé' }[o.npc];
      case 'shelf': return o.sec >= 0 ? 'Kệ ' + G.MART_SECTIONS[o.sec].name.toLowerCase() : 'Xem kệ hàng';
      case 'seat': return 'Ngồi xem phim';
      case 'gate': return o.label;
      default: return o.label || o.kind;
    }
  }

  function interact() {
    if (game.mode === 'world') {
      const it = findWorldInteract();
      if (!it) return;
      if (it.type === 'npc') { it.n.talk = 3; it.n.dir = 0; G.ui.openDialog('Người đi đường', it.n.line); }
      else if (it.type === 'stall') stallMenu(it.o);
      else if (it.type === 'metro') enterMetro(it.o.line, it.o.stopIdx, { x: game.player.x, y: game.player.y });
      else if (it.type === 'busstop') busInfo(it.o);
      else if (it.type === 'info') G.ui.openDialog(it.s.lm.name, it.s.lm.info);
      else if (it.type === 'enter') enterStructure(it.s);
    } else if (game.mode === 'interior') {
      const it = findInteriorInteract();
      if (!it) return;
      if (it.type === 'platform') platformAct(it.d);
      else interiorAct(it.o);
    }
  }

  function stallMenu(o) {
    const st = o.stall;
    G.ui.openMenu({ title: st.name, desc: 'Ghế nhựa vỉa hè - ngồi xuống làm một bát nhé!', items: [
      ...st.menu.map(([id, price]) => ({ label: (st.label && id === 'pho' ? st.label : G.ITEMS[id].name) + ' - ' + G.ITEMS[id].desc, sub: G.money(price), action: () => buy(G.ITEMS[id].name, price, () => { const it = G.ITEMS[id]; const p = game.player; p.hp = Math.min(p.maxHp, p.hp + (it.hp || 0)); p.mp = Math.min(p.maxMp, p.mp + (it.mp || 0)); }) })),
      { label: 'Mua mang đi (cho vào túi)', sub: G.money(st.menu[0][1]), action: () => buy(G.ITEMS[st.menu[0][0]].name, st.menu[0][1], () => addItem(st.menu[0][0])) },
      { label: 'Thôi', action: () => { } }
    ] });
  }

  function busInfo(o) {
    const t = game.time;
    const items = o.lines.map(({ line, stopIdx }) => {
      const nx = [];
      for (let d = 0; d < line.dirs.length; d++) { const n = G.transit.nextAt(line, d, stopIdx, game.minuteOfDay()); if (n) nx.push((line.dirs.length > 1 ? (d === 0 ? '→ ' + line.stops[line.stops.length - 1].name : '→ ' + line.stops[0].name) : '') + ': ' + Math.max(0, Math.round(n.arr - game.minuteOfDay())) + ' phút'); }
      return { label: 'Tuyến ' + line.short, sub: nx.join(' · ') || 'Hết chuyến', disabled: false, action: () => { } };
    });
    items.push({ label: '✋ Vẫy xe (Q)', action: () => wave() });
    G.ui.openMenu({ title: 'TRẠM XE BUÝT - ' + o.name.toUpperCase(), desc: 'Vé lượt 8.000đ. Đứng gần trạm, vẫy tay khi xe tới.', items, width: 300 });
  }

  function wave() {
    const p = game.player;
    const near = game.world.objects.find(o => o.kind === 'busstop' && G.dist(o.x * TS + 8, o.y * TS + 8, p.x, p.y) < 60);
    if (!near) { game.toast('Phải đứng ở trạm xe buýt mới vẫy xe được.'); return; }
    game.waveFlag = 40; game.waveStop = near;
    game.toast('Bạn vẫy tay chờ xe buýt...');
  }

  function enterStructure(s) {
    const L = s.lm;
    const ret = { x: game.player.x, y: game.player.y };
    if (s.enter === 'store') return pushInterior(G.buildInterior('store'), ret);
    switch (L.interior) {
      case 'mall': return pushInterior(G.buildInterior('mall', { mall: L.mallName, seed: s.seed % 10 }), ret);
      case 'temple': return pushInterior(G.buildInterior('temple', { name: L.name }), ret);
      case 'trainstation': {
        const line = G.transit.train;
        const idx = line.stops.findIndex(x => x.name === L.station);
        return pushInterior(G.buildInterior('trainstation', { station: L.station, line, stopIdx: idx }), ret);
      }
      default: return pushInterior(G.buildInterior(L.interior, {}), ret);
    }
  }

  function enterMetro(line, stopIdx, ret, onPlatformDir) {
    const t = game.minuteOfDay();
    const q = game.activeQuest();
    const questHere = q && q.target.kind === 'metro' && q.target.station === line.stops[stopIdx].name;
    if (onPlatformDir === undefined && (t < line.first - 20 || t > line.last + line.dirs[0].total + 5) && !questHere) {
      game.toast('Ga đã đóng cửa. Metro chạy từ ' + G.fmtTime(line.first) + ' đến ' + G.fmtTime(line.last) + '.'); G.audio.sfx.deny(); return;
    }
    const inst = G.buildInterior('metro', { station: line.stops[stopIdx].name, line, stopIdx });
    pushInterior(inst, ret);
    if (onPlatformDir !== undefined) { game.player.x = 16 * 16; game.player.y = (onPlatformDir === 0 ? 4 : 5) * TS + 10; }
  }

  function pushInterior(inst, ret) {
    if (game.mode === 'interior') game.stack.push({ inst: game.interior, px: game.player.x, py: game.player.y, ret: game.interior.ret });
    else game.stack = [];
    inst.ret = ret || (game.interior && game.interior.ret);
    game.interior = inst;
    game.mode = 'interior';
    game.player.x = inst.spawn.x; game.player.y = inst.spawn.y; game.player.dir = 3;
    game.movie = null;
    G.combat.reset();
    G.audio.sfx.door();
    game.toast(inst.name);
    if (inst.kind !== 'theater' && inst.kind !== 'hospital_b') save();
  }

  function popInterior() {
    const q = game.activeQuest();
    if (q && game.interior.ghosts.some(g => g.quest === q.id && !g.dead)) game.questSpawned = false;
    G.combat.reset();
    if (game.stack.length) {
      const s = game.stack.pop();
      game.interior = s.inst; game.player.x = s.px; game.player.y = s.py + 4;
      game.toast(s.inst.name);
    } else {
      game.mode = 'world';
      const r = game.interior.ret;
      game.interior = null;
      game.player.x = r.x; game.player.y = r.y; game.player.dir = 0;
    }
    game.movie = null;
    G.audio.sfx.door();
  }

  function shopMenu(kind) {
    const p = game.player;
    const mk = (id, price) => ({ label: G.ITEMS[id].name + ' - ' + G.ITEMS[id].desc, sub: G.money(price), action: () => buy(G.ITEMS[id].name, price, () => addItem(id)) });
    let m;
    switch (kind) {
      case 'store': m = { title: 'CỬA HÀNG TIỆN LỢI', items: [mk('banhmi', 22000), mk('mitom', 8000), mk('nuoc', 14000), mk('sua', 9000), mk('gaomuoi', 18000), mk('nhang', 12000)] }; break;
      case 'food': m = { title: 'KHU ẨM THỰC', items: [
        { label: 'Phở bò (ăn tại chỗ, hồi đầy máu)', sub: G.money(65000), action: () => buy('Phở bò', 65000, () => (p.hp = p.maxHp)) },
        { label: 'Cơm rang dưa bò (+60 máu)', sub: G.money(55000), action: () => buy('Cơm rang', 55000, () => (p.hp = Math.min(p.maxHp, p.hp + 60))) },
        { label: 'Trà sữa trân châu (+30 linh lực)', sub: G.money(45000), action: () => buy('Trà sữa', 45000, () => (p.mp = Math.min(p.maxMp, p.mp + 30))) },
        mk('banhmi', 30000)] }; break;
      case 'popcorn': m = { title: 'BẮP RANG & NƯỚC', items: [
        { label: 'Combo bắp + nước (+30 máu, +20 linh lực)', sub: G.money(79000), action: () => buy('Combo bắp nước', 79000, () => { p.hp = Math.min(p.maxHp, p.hp + 30); p.mp = Math.min(p.maxMp, p.mp + 20); }) },
        mk('nuoc', 25000)] }; break;
      case 'cinema': m = { title: 'MUA VÉ XEM PHIM', desc: 'Suất chiếu liên tục tại Phòng 3', items: G.FILMS.map((f, i) => ({ label: f.name + ' (' + f.genre + ')', sub: G.money(f.price), action: () => buy('vé "' + f.name + '"', f.price, () => (p.tickets.cinema = { film: i })) })) }; break;
      case 'trainticket': {
        const inst = game.interior;
        m = { title: 'BÁN VÉ TÀU - ' + inst.params.station.toUpperCase(), desc: 'Tuyến Ga Hà Nội - Long Biên - Gia Lâm', items: [
          { label: 'Vé tàu SE (1 lượt, ghế ngồi mềm)', sub: G.money(45000), action: () => buy('vé tàu', 45000, () => (p.tickets.train = (p.tickets.train || 0) + 1)) },
          { label: 'Xem giờ tàu', action: () => trainTimetable() }] };
        break;
      }
      case 'clinic': m = { title: 'BỆNH VIỆN BẠCH MAI', items: [{ label: 'Khám & điều trị (hồi đầy máu)', sub: G.money(100000), action: () => buy('dịch vụ khám', 100000, () => (p.hp = p.maxHp)) }] }; break;
      case 'pharmacy': m = { title: 'NHÀ THUỐC', items: [{ label: 'Thuốc bổ hoạt huyết (+40 linh lực)', sub: G.money(35000), action: () => buy('thuốc bổ', 35000, () => addItem('nuoc')) }, mk('sua', 12000)] }; break;
    }
    if (m) { m.items.push({ label: 'Thôi', action: () => { } }); m.width = 300; G.ui.openMenu(m); }
  }

  function trainTimetable() {
    const line = G.transit.train, t = game.minuteOfDay();
    const lines = [];
    for (let d = 0; d < 2; d++) {
      const n = G.transit.nextAt(line, d, game.interior.params.stopIdx, t);
      if (n) lines.push((d === 0 ? 'Hướng Gia Lâm' : 'Hướng Ga Hà Nội') + ': tàu ' + G.transit.trainName(n.n) + ' vào ga lúc ' + G.fmtTime(n.arr) + ', chạy lúc ' + G.fmtTime(n.leave));
    }
    G.ui.openDialog('Bảng giờ tàu', lines.length ? lines : ['Hôm nay đã hết tàu.']);
  }

  function interiorAct(o) {
    const p = game.player, inst = game.interior;
    switch (o.kind) {
      case 'exit':
        if (inst.kind === 'winmart' && game.basket.length) { G.audio.sfx.alarm(); game.toast('BÍP BÍP! Quý khách chưa thanh toán. Hàng đã được thu lại.'); game.basket = []; }
        if (inst.kind === 'theater') game.movie = null;
        popInterior(); break;
      case 'portal': case 'escalator':
        if (o.to === 'hospital' && inst.kind === 'hospital_b') { popInterior(); break; }
        if (o.to === 'hospital_b' && !G.isNight(game.time)) { G.ui.openDialog('Bảo vệ', 'Tầng hầm B2 đang sửa chữa, ban ngày không ai được xuống đâu cháu. Mà... tối đến cũng đừng xuống.'); if (!(game.activeQuest() && game.activeQuest().id === 'c6')) break; }
        if (o.to === 'theater' && !p.tickets.cinema) { game.toast('Bạn cần vé xem phim.'); break; }
        pushInterior(G.buildInterior(o.to, inst.params), inst.ret); break;
      case 'tp': {
        const tgt = inst.objs.find(x => x.ch === o.to);
        if (tgt) { p.x = tgt.x * TS + 8 + (o.to === 'K' ? 40 : 0); p.y = tgt.y * TS + (o.to === 'K' ? 12 : 30); G.audio.sfx.step(); }
        break;
      }
      case 'npc':
        if (o.npc === 'ongba') talkOngBa();
        else if (o.npc === 'usher') G.ui.openDialog('Nhân viên soát vé', p.tickets.cinema ? 'Mời anh/chị đưa vé tại cửa soát vé bên cạnh, phòng chiếu số 3 ạ.' : 'Anh/chị vui lòng mua vé ở quầy bán vé trước nhé.');
        else G.ui.openDialog('Nhân viên', inst.kind === 'winmart' ? 'WinMart xin chào! Lấy hàng ở kệ rồi ra quầy thu ngân thanh toán nhé.' : 'Em chào anh/chị ạ!');
        break;
      case 'altar':
        if (inst.kind === 'temple') G.ui.openMenu({ title: inst.name.toUpperCase(), desc: 'Thành tâm thắp nén hương', items: [
          { label: 'Thắp hương (hồi đầy linh lực + lưu game)', sub: G.money(10000), action: () => buy('hương', 10000, () => { p.mp = p.maxMp; p.hp = Math.min(p.maxHp, p.hp + 20); save(); game.toast('Linh lực tràn đầy. Đã lưu hành trình.'); }) },
          { label: 'Xin quẻ', sub: G.money(5000), action: () => buy('quẻ', 5000, () => G.ui.openDialog('Quẻ thẻ', G.pick(['Thượng cát: đêm nay trừ tà thuận lợi, ma quỷ tránh xa.', 'Trung bình: nên mang theo gạo muối khi qua cầu.', 'Hạ: đừng đi một mình qua nghĩa trang Văn Điển lúc nửa đêm.', 'Đại cát: tiền vào như nước sông Hồng.'], Math.random()))) },
          { label: 'Thôi', action: () => { } }] });
        else G.ui.openMenu({ title: 'BÀN THỜ TỔ TIÊN', items: [{ label: 'Thắp hương (hồi linh lực, lưu game)', action: () => { p.mp = p.maxMp; save(); game.toast('Đã thắp hương. Hành trình đã được lưu.'); } }, { label: 'Thôi', action: () => { } }] });
        break;
      case 'bed':
        G.ui.openMenu({ title: 'NGỦ', items: [
          { label: 'Ngủ đến 06:00 sáng', action: () => sleepUntil(6 * 60) },
          { label: 'Ngủ đến 19:00 tối', action: () => sleepUntil(19 * 60) },
          { label: 'Chợp mắt 1 tiếng', action: () => sleepUntil((game.minuteOfDay() + 60) % 1440) },
          { label: 'Thôi', action: () => { } }] });
        break;
      case 'counter': shopMenu(o.shop); break;
      case 'tvm':
        G.ui.openMenu({ title: 'MÁY BÁN VÉ - ' + inst.params.line.name.toUpperCase(), items: [
          { label: 'Vé lượt (đi mọi ga)', sub: G.money(15000), action: () => buy('vé lượt', 15000, () => (p.tickets.metro++)) },
          { label: 'Vé ngày (không giới hạn đến 24:00)', sub: G.money(40000), action: () => buy('vé ngày', 40000, () => (p.tickets.dayPass = game.day)) },
          { label: 'Thôi', action: () => { } }] });
        break;
      case 'gate': {
        const gy = o.y * TS;
        const below = p.y > gy + 8;
        if (!below) { p.y = gy + TS + 14; o.flash = 0.5; G.audio.sfx.beep(); break; }
        if (inst.kind === 'trainstation') {
          if (p.tickets.train > 0) { p.tickets.train--; G.audio.sfx.beep(); o.flash = 0.5; p.y = gy - 6; game.toast('Mời quý khách lên sân ga.'); }
          else { G.audio.sfx.deny(); game.toast('Cần vé tàu - mua tại quầy bán vé.'); }
        } else {
          if (p.tickets.dayPass === game.day) { G.audio.sfx.beep(); o.flash = 0.5; p.y = gy - 6; }
          else if (p.tickets.metro > 0) { p.tickets.metro--; G.audio.sfx.beep(); o.flash = 0.5; p.y = gy - 6; game.toast('Bíp! Vé hợp lệ.'); }
          else { G.audio.sfx.deny(); game.toast('Cổng không mở - vui lòng mua vé ở máy bán vé tự động.'); }
        }
        break;
      }
      case 'cgate': {
        const below = p.y > o.y * TS + 8;
        if (!below) { p.y = o.y * TS + TS + 14; break; }
        if (p.tickets.cinema) { G.audio.sfx.beep(); p.y = o.y * TS - 6; game.toast('Mời vào phòng chiếu số 3 - phim "' + G.FILMS[p.tickets.cinema.film].name + '"'); }
        else { G.audio.sfx.deny(); G.ui.openDialog('Nhân viên soát vé', 'Anh/chị chưa có vé ạ. Mời mua vé tại quầy.'); }
        break;
      }
      case 'seat':
        if (!p.tickets.cinema) { game.toast('Bạn chưa có vé.'); break; }
        game.movie = { film: p.tickets.cinema.film, t: 0 };
        p.sitting = true; p.x = o.x * TS + 8; p.y = o.y * TS + 12; p.dir = 3;
        game.toast('Đèn tắt... phim bắt đầu! (E để đứng dậy)');
        break;
      case 'shelf':
        if (o.sec < 0) { G.ui.openDialog('Kệ hàng', 'Mì gói, bánh kẹo, nước ngọt... Ra quầy thanh toán để mua nhé.'); break; }
        martShelf(G.MART_SECTIONS[o.sec]); break;
      case 'cashier': martPay(); break;
      case 'shopfront': game.toast((o.sign || 'Cửa hàng') + ' - đang giảm giá 30%! (chỉ ngắm thôi)'); break;
      case 'plaque': G.ui.openDialog('Bảng thuyết minh', o.text); break;
      case 'fridge': game.toast('Tủ mát đầy nước ngọt và sữa chua.'); break;
      case 'shelfdeco': G.ui.openDialog('Kệ vàng mã', 'Đèn lồng, ngựa giấy, quần áo giấy... nghề gia truyền nhà Ông Ba.'); break;
      case 'bed2': game.toast('Chiếc giường bệnh hoen gỉ... lạnh toát.'); break;
      case 'trolley': game.toast('Xe đẩy tự lăn nhẹ dù không có ai...'); break;
      case 'cell': game.toast('Phòng giam tối om. Có tiếng xích sắt khẽ va...'); break;
      case 'screen': game.toast('Màn chiếu lớn.'); break;
    }
  }

  function martShelf(sec) {
    const items = sec.items.map(([id, price]) => {
      const name = G.ITEMS[id] ? G.ITEMS[id].name : id;
      return { label: 'Lấy ' + name + (G.ITEMS[id] ? ' (' + G.ITEMS[id].desc + ')' : ''), sub: G.money(price), action: () => { game.basket.push({ id, name, price }); game.toast('Đã bỏ ' + name + ' vào giỏ (' + game.basket.length + ' món)'); G.audio.sfx.select(); } };
    });
    items.push({ label: 'Đóng', action: () => { } });
    G.ui.openMenu({ title: 'KỆ ' + sec.name, desc: 'Giỏ hàng: ' + game.basket.length + ' món · ' + G.money(game.basket.reduce((a, b) => a + b.price, 0)), items, width: 280 });
  }
  function martPay() {
    const total = game.basket.reduce((a, b) => a + b.price, 0);
    if (!game.basket.length) { G.ui.openDialog('Thu ngân', 'Giỏ hàng của anh/chị đang trống ạ. Mời chọn hàng ở các kệ.'); return; }
    G.ui.openMenu({ title: 'QUẦY THU NGÂN', desc: game.basket.map(b => b.name).join(', ').slice(0, 70), items: [
      { label: 'Thanh toán ' + game.basket.length + ' món', sub: G.money(total), action: () => {
        if (game.player.money < total) { game.toast('Không đủ tiền!'); G.audio.sfx.deny(); return; }
        game.player.money -= total;
        for (const b of game.basket) { if (G.ITEMS[b.id]) addItem(b.id); else game.player.misc++; }
        game.basket = []; G.audio.sfx.coin(); game.toast('Cảm ơn quý khách! (-' + G.money(total) + ')');
      } },
      { label: 'Bỏ lại hết hàng', action: () => { game.basket = []; } },
      { label: 'Thôi', action: () => { } }] });
  }

  function sleepUntil(m) {
    const cur = game.minuteOfDay();
    let d = m - cur; if (d <= 0) d += 1440;
    game.time += d;
    if (Math.floor(game.time / 1440) + 1 !== game.day) game.day = Math.floor(game.time / 1440) + 1;
    game.player.hp = game.player.maxHp; game.player.mp = game.player.maxMp;
    game.worldGhosts = [];
    save();
    game.toast('Bạn đã ngủ dậy lúc ' + G.fmtTime(game.time) + '. Đã lưu.');
  }

  function talkOngBa() {
    const p = game.player;
    if (!game.accepted) {
      G.ui.openDialog('Ông Ba', [
        'Cháu về rồi à. Ông có chuyện quan trọng phải nói.',
        'Mấy tháng nay âm khí khắp Hà Nội dâng cao bất thường. Oan hồn từ khắp nơi đang thức giấc.',
        'Ông già rồi, không đi được nữa. Cháu phải thay ông đi trừ tà.',
        'Bùa chú cháu dùng bằng linh lực (phím J). Chuông đồng (K) đẩy lùi ma quỷ. Gạo muối (L) tạo vòng trừ tà.',
        'Linh lực tự hồi dần. Thắp hương ở đền chùa hoặc bàn thờ nhà mình để hồi đầy.',
        'Đi lại thì cứ metro, xe buýt, tàu hỏa mà đi - Hà Nội rộng lắm. Bấm M xem bản đồ.',
        'Vụ đầu tiên: ' + G.QUESTS[0].desc + ' Cầm thêm ít gạo muối và bánh mì này.'
      ], () => { game.accepted = true; addItem('gaomuoi', 3); addItem('banhmi', 2); game.toast('Nhận vụ án: ' + G.QUESTS[0].title); save(); });
      return;
    }
    const q = game.activeQuest();
    if (!q) { G.ui.openDialog('Ông Ba', ['Cháu đã làm rạng danh nhà mình. Đêm Hà Nội giờ yên bình rồi.', 'Thỉnh thoảng vẫn có hồn ma lang thang, cháu cứ đi dạo trừ tà nhé.']); return; }
    const gift = game.lastGiftDay !== game.day;
    G.ui.openDialog('Ông Ba', ['Vụ hiện tại: ' + q.title + '. ' + q.desc, 'Địa điểm: ' + q.where + '.' + (gift ? ' Ông cho thêm 2 túi gạo muối, đi cẩn thận nhé.' : ' Đi cẩn thận nhé cháu.')], () => {
      if (gift) { addItem('gaomuoi', 2); game.lastGiftDay = game.day; }
      p.mp = p.maxMp;
    });
  }

  function platformAct(d) {
    const inst = game.interior;
    const line = inst.params.line;
    const t = game.minuteOfDay();
    const n = G.transit.nextAt(line, d, inst.params.stopIdx, t);
    if (!n) { game.toast('Tàu không phục vụ hướng này từ ga ' + inst.params.station + '.'); return; }
    if (t >= n.arr && t <= n.leave) board(line, d, n);
    else { game.waitBoard = { d }; game.toast('Đang chờ tàu... (giữ T để tua nhanh)'); }
  }

  function board(line, d, n) {
    game.ride = { line, d, dep: n.dep, boardK: n.k, alightReq: false, n: n.n };
    game.mode = 'ride'; game.waitBoard = null;
    G.combat.reset();
    if (line.kind === 'metro') { G.audio.sfx.chime(); game.toast('Đã lên tàu ' + line.name + '. Nhấn E để xuống ở ga tiếp theo.'); }
    else if (line.kind === 'train') { G.audio.sfx.trainHorn(); game.toast('Tàu ' + G.transit.trainName(n.n) + ' chuyển bánh! Nhấn E để xuống ở ga tiếp theo.'); }
    else { G.audio.sfx.horn(); game.toast('Đã lên xe buýt ' + line.short + ' (-8.000đ). Nhấn E bấm chuông xuống xe.'); }
  }

  function requestAlight() {
    const r = game.ride;
    r.alightReq = !r.alightReq;
    const nx = G.transitNextStopName(r, game.time);
    if (r.alightReq) { game.toast(r.line.kind === 'bus' ? '🔔 Đã bấm chuông - xuống ở trạm ' + (nx ? nx.name : '') : 'Sẽ xuống ở ga ' + (nx ? nx.name : '')); G.audio.sfx.beep(); }
    else game.toast('Đã hủy yêu cầu xuống.');
  }

  function alight(st) {
    const r = game.ride, line = r.line;
    const stopIdx = line.dirs[r.d].st[st.dwell].i;
    const stop = line.stops[stopIdx];
    game.ride = null;
    if (line.kind === 'metro') {
      const ent = game.world.objects.find(o => o.kind === 'metro' && o.line === line && o.stopIdx === stopIdx);
      game.mode = 'world'; game.interior = null; game.stack = [];
      const ret = ent ? { x: ent.x * TS + 8, y: ent.y * TS + 14 } : { x: stop.x, y: stop.y + 20 };
      game.player.x = ret.x; game.player.y = ret.y;
      enterMetro(line, stopIdx, ret, r.d);
      game.toast('Ga ' + stop.name + ' - mời quý khách xuống tàu.');
    } else if (line.kind === 'train') {
      const L = G.LANDMARKS.find(l => l.station === stop.name);
      const s = L.struct;
      const ret = { x: (s.x + s.w / 2) * TS, y: (s.y + s.h) * TS + 10 };
      game.mode = 'world'; game.interior = null; game.stack = [];
      game.player.x = ret.x; game.player.y = ret.y;
      pushInterior(G.buildInterior('trainstation', { station: stop.name, line, stopIdx }), ret);
      game.player.x = 16 * 16; game.player.y = (r.d === 0 ? 4 : 5) * TS + 10;
      game.toast(stop.name + ' - tàu đã vào ga.');
    } else {
      const bs = game.world.objects.find(o => o.kind === 'busstop' && o.lines.some(l => l.line === line && l.stopIdx === stopIdx));
      game.mode = 'world';
      game.player.x = bs ? bs.x * TS + 8 : stop.x; game.player.y = bs ? bs.y * TS + 12 : stop.y;
      // tránh đứng giữa đường
      const tt = game.world.get(Math.floor(game.player.x / TS), Math.floor(game.player.y / TS));
      if (G.SOLID[tt]) { const pos = G.nearestWalkable(game.world, Math.floor(game.player.x / TS), Math.floor(game.player.y / TS), 4); if (pos) { game.player.x = pos[0] * TS + 8; game.player.y = pos[1] * TS + 12; } }
      game.toast('Xuống xe tại trạm ' + stop.name);
      G.audio.sfx.door();
    }
  }

  // ===== Cập nhật =====
  function update(dt) {
    game.realT += dt;
    if (game.mode === 'title') return;
    const p = game.player;
    if (game.mode === 'dead') {
      game.deadT -= dt;
      if (game.deadT <= 0) {
        game.mode = 'world'; game.interior = null; game.stack = []; game.ride = null;
        newPlayerPos();
        p.hp = p.maxHp; p.mp = p.maxMp; p.money = Math.floor(p.money * 0.8);
        let d = 7 * 60 - game.minuteOfDay(); if (d <= 0) d += 1440; game.time += d; game.day = Math.floor(game.time / 1440) + 1;
        game.worldGhosts = []; game.questSpawned = false; G.combat.reset();
        G.ui.openDialog('Tỉnh lại', 'Bạn được người qua đường đưa về nhà Ông Ba. Mất 20% tiền thuốc men. Trời đã sáng.');
      }
      return;
    }
    const modal = G.ui.modal;
    // thời gian
    let ts = G.TIME_SCALE;
    const threat = game.ghosts.some(g => !g.dead && G.dist(g.x, g.y, p.x, p.y) < 260);
    if (game.keys['t'] && !modal && !threat) ts *= (game.mode === 'ride' || game.waitBoard || game.waveFlag > 0) ? 10 : 40;
    if (!modal) game.time += dt * ts;
    game.day = Math.floor(game.time / 1440) + 1;
    G.transit.update(game.minuteOfDay());
    G.audio.music(dt, G.isNight(game.time));
    game.prompt = null; game.waitInfo = null; game.questArrow = null; game.questDist = null;
    if (modal) return;

    p.cd -= dt; p.bellCd -= dt; p.iframe -= dt;
    p.mp = Math.min(p.maxMp, p.mp + dt * 3.2);
    if (game.shake > 0) game.shake -= dt;

    if (game.mode === 'ride') return updateRide(dt);

    // di chuyển
    if (!p.sitting) {
      let mx = 0, my = 0;
      const K = game.keys;
      if (K['a'] || K['arrowleft']) mx -= 1; if (K['d'] || K['arrowright']) mx += 1;
      if (K['w'] || K['arrowup']) my -= 1; if (K['s'] || K['arrowdown']) my += 1;
      if (mx || my) {
        const run = K['shift'] ? 1.75 : 1;
        const sp = 78 * run * dt / (mx && my ? 1.414 : 1);
        if (Math.abs(mx) > 0 && !my) p.dir = mx < 0 ? 1 : 2; else if (my) p.dir = my < 0 ? 3 : 0;
        if (mx && my) p.dir = Math.abs(mx) >= 1 ? (mx < 0 ? 1 : 2) : p.dir;
        const solid = game.mode === 'world' ? worldSolid : (x, y) => G.interiorSolid(game.interior, x, y);
        G.moveEntity(p, mx * sp, my * sp, solid);
        p.anim += dt * (run > 1 ? 12 : 8);
      } else p.anim = 0;
    }
    game.mode === 'world' ? updateWorld(dt) : updateInterior(dt);
    G.combat.update(game, dt, game.mode === 'world' ? (x, y) => false : (x, y) => G.interiorSolid(game.interior, x, y));
    updateQuest(dt);
    game.saveT += dt;
    if (game.saveT > 45) { game.saveT = 0; save(); }
  }

  function newPlayerPos() {
    const home = G.LANDMARKS.find(l => l.id === 'home');
    game.player.x = (home.x + 2) * TS + 8; game.player.y = (home.y + home.h) * TS + 12;
  }

  function worldSolid(x, y) {
    const t = game.world.get(Math.floor(x / TS), Math.floor(y / TS));
    if (G.SOLID[t]) return true;
    // rào chắn hạ thì không qua đường ray
    if ((t === T.RAILX || t === T.RAIL) && game.trainNearCrossing) {
      const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
      if (G.transit.trainNear(tx * TS + 8, ty * TS + 8, 70)) return true;
    }
    return false;
  }

  function updateWorld(dt) {
    const p = game.player, w = game.world;
    G.npcs.update(game, dt);
    G.traffic.update(game, dt);
    // rào chắn
    game.trainNearCrossing = false; game.closedCrossings = [];
    for (const b of game.barriers) {
      b.closed = G.transit.trainNear(b.cx * TS + 8, b.cy * TS + 8, b.street ? 26 * TS : 14 * TS);
      if (b.closed) { game.trainNearCrossing = true; game.closedCrossings.push([b.cx, b.cy]); }
    }
    game.trainStreetBusy = G.transit.trainNear(187 * TS, 160 * TS, 22 * TS);
    if (game.trainStreetBusy && !game._tsWarn && G.dist(p.x, p.y, 187 * TS, 160 * TS) < 300) { game._tsWarn = true; G.audio.sfx.trainHorn(); game.toast('Tàu sắp tới! Rào chắn phố đường tàu đang hạ...'); }
    if (!game.trainStreetBusy) game._tsWarn = false;
    // tàu đâm
    if (G.transit.trainNear(p.x, p.y - 4, 14) && p.iframe <= 0) { game.hurtPlayer(25); p.x += 24; }
    // khu vực
    const d = G.districtAt(w, Math.floor(p.x / TS), Math.floor(p.y / TS));
    game.placeName = d;
    if (d !== game.lastDistrict) { if (game.lastDistrict) game.toast('— ' + d + ' —', 1.8); game.lastDistrict = d; }
    // vẫy xe buýt
    if (game.waveFlag > 0) {
      game.waveFlag -= dt;
      const bs = game.waveStop;
      if (G.dist(bs.x * TS + 8, bs.y * TS + 8, p.x, p.y) > 70) { game.waveFlag = 0; }
      else {
        const t = game.minuteOfDay();
        for (const { line, stopIdx } of bs.lines) for (const st of G.transit.activeTrips(line, t)) {
          if (st.dwell >= 0 && line.dirs[st.d].st[st.dwell].i === stopIdx && !st.end) {
            if (p.money < 8000) { game.toast('Không đủ 8.000đ tiền vé xe buýt!'); game.waveFlag = 0; break; }
            p.money -= 8000; game.waveFlag = 0;
            board(line, st.d, { dep: st.dep, k: st.dwell, n: st.n });
            return;
          }
        }
        // thông tin chờ
        const nx = [];
        for (const { line, stopIdx } of bs.lines) for (let dd = 0; dd < line.dirs.length; dd++) { const n = G.transit.nextAt(line, dd, stopIdx, t); if (n) nx.push(line.short + ': ' + Math.max(0, Math.ceil(n.arr - t)) + "'"); }
        game.waitInfo = 'Xe sắp tới  ' + nx.slice(0, 4).join('   ');
      }
    }
    // sinh ma ban đêm
    const night = G.isNight(game.time);
    if (night) {
      game.spawnT -= dt;
      const max = 5 + game.questIdx;
      if (game.spawnT <= 0 && game.worldGhosts.filter(g => !g.quest).length < max) {
        game.spawnT = 2.5 + Math.random() * 2;
        const a = Math.random() * 7, r = 200 + Math.random() * 50;
        const gx = p.x + Math.cos(a) * r, gy = p.y + Math.sin(a) * r * 0.7;
        const tx = Math.floor(gx / TS), ty = Math.floor(gy / TS);
        const t = w.get(tx, ty);
        let type;
        const cemetery = tx >= 192 && tx <= 232 && ty >= 268 && ty <= 296;
        if (t === T.WATER) type = 'mada';
        else if (cemetery) type = Math.random() < 0.6 ? 'nhaptrang' : 'aotrang';
        else { const r2 = Math.random(); type = r2 < 0.35 ? 'matroi' : r2 < 0.65 ? 'aotrang' : r2 < 0.85 ? 'malai' : 'nhaptrang'; }
        game.worldGhosts.push(G.makeGhost(type, gx, gy));
      }
    } else for (const g of game.worldGhosts) if (!g.quest) g.fading = true;
    // gợi ý tương tác
    const it = findWorldInteract();
    if (it) game.prompt = '[E] ' + it.label + (it.type === 'busstop' ? '   [Q] Vẫy xe' : '');
    // nhãn địa danh
    game.labels = [];
    for (const L of G.LANDMARKS) {
      const cx = (L.x + L.w / 2) * TS, cy = L.y * TS;
      if (Math.abs(cx - p.x) < 260 && Math.abs(cy - p.y) < 180) game.labels.push({ x: cx - game.camX, y: cy - game.camY - 8, text: L.name });
    }
    for (const o of w.objects) if (o.kind === 'metro' && G.dist(o.x * TS, o.y * TS, p.x, p.y) < 160) game.labels.push({ x: o.x * TS + 8 - game.camX, y: o.y * TS - 16 - game.camY, text: 'Ga ' + o.line.stops[o.stopIdx].name, color: '#c8ffd0' });
  }

  function updateInterior(dt) {
    const inst = game.interior, p = game.player;
    game.placeName = inst.name.split(' - ')[0];
    for (const o of inst.objs) if (o.flash > 0) o.flash -= dt;
    const it = findInteriorInteract();
    if (it && !game.movie) game.prompt = '[E] ' + it.label;
    if (game.movie) { game.movie.t += dt; game.prompt = '[E] Đứng dậy'; }
    // ga tàu
    if (inst.kind === 'metro' || inst.kind === 'trainstation') {
      const line = inst.params.line, t = game.minuteOfDay();
      const info = [];
      inst.trains = [];
      for (let d = 0; d < line.dirs.length; d++) {
        const n = G.transit.nextAt(line, d, inst.params.stopIdx, t);
        const endName = d === 0 ? line.stops[line.stops.length - 1].name : line.stops[0].name;
        if (!n) { info.push('Hướng ' + endName + ': không phục vụ'); continue; }
        const mins = Math.max(0, n.arr - t);
        info.push('Hướng ' + endName + ': ' + (mins < 0.05 ? 'tàu đang vào ga' : Math.ceil(mins) + ' phút'));
        if (t >= n.arr - 0.5 && t <= n.leave + 0.5) {
          let off = 0;
          if (t < n.arr) off = ((n.arr - t) / 0.5) ** 2 * 600 * (d === 0 ? -1 : 1);
          else if (t > n.leave) off = ((t - n.leave) / 0.5) ** 2 * 600 * (d === 0 ? 1 : -1);
          inst.trains.push({ d, off, open: t >= n.arr && t <= n.leave, n });
          if (t >= n.arr && t <= n.leave && game.waitBoard && game.waitBoard.d === d) {
            const row = Math.floor(p.y / TS);
            if ((d === 0 && row >= 3 && row <= 4) || (d === 1 && row >= 5 && row <= 6)) { board(line, d, n); return; }
          }
          if (t >= n.arr && t <= n.leave && !G.ui.modal) {
            const row = Math.floor(p.y / TS);
            if ((d === 0 && row === 3) || (d === 1 && row === 6)) { board(line, d, n); return; }
          }
          if (!inst._chimed && t >= n.arr && t < n.arr + 0.1) { inst._chimed = true; line.kind === 'metro' ? G.audio.sfx.chime() : G.audio.sfx.trainHorn(); }
        }
      }
      if (inst.trains.length === 0) inst._chimed = false;
      const row = Math.floor(p.y / TS);
      if (row <= 8) game.waitInfo = info.join('   |   ');
    }
    // ma xó trong hầm / Hỏa Lò về đêm
    if ((inst.themeName === 'basement' || inst.themeName === 'prison') && G.isNight(game.time)) {
      game.spawnT -= dt;
      if (game.spawnT <= 0 && inst.ghosts.filter(g => !g.quest).length < 3) {
        game.spawnT = 5;
        inst.ghosts.push(G.makeGhost('maxo', 40 + Math.random() * (inst.w * TS - 80), 40 + Math.random() * (inst.h * TS - 80)));
      }
    }
  }

  function questTimeOk(q) {
    const m = game.minuteOfDay();
    if (q.night) return G.isNight(game.time);
    if (q.after) return m >= q.after || m < 5 * 60;
    return true;
  }

  function updateQuest(dt) {
    const q = game.activeQuest(); if (!q) return;
    const p = game.player;
    // mũi tên chỉ hướng (ngoài thế giới)
    if (game.mode === 'world') {
      const tg = game.questTargetTile(q);
      if (tg) {
        const dx = tg[0] * TS - p.x, dy = tg[1] * TS - p.y, d = Math.hypot(dx, dy);
        game.questDist = Math.round(d / TS * 25);
        if (d > 140) game.questArrow = Math.atan2(dy, dx);
      }
    }
    if (game.questSpawned) {
      if (game.mode === 'world' && q.target.type === 'world' && G.dist(p.x, p.y, q.target.x * TS, q.target.y * TS) > 45 * TS) {
        game.worldGhosts = game.worldGhosts.filter(g => g.quest !== q.id); game.questSpawned = false;
      }
      return;
    }
    let here = false;
    if (q.target.type === 'world' && game.mode === 'world') here = G.dist(p.x / TS, p.y / TS, q.target.x, q.target.y) < q.target.r;
    if (q.target.type === 'interior' && game.mode === 'interior') {
      const inst = game.interior;
      if (inst.kind === q.target.kind) {
        here = true;
        if (q.target.mall && inst.params.mall !== q.target.mall) here = false;
        if (q.target.station && inst.params.station !== q.target.station) here = false;
        if (inst.kind === 'theater' && !(game.movie && game.movie.t > 6)) here = false;
      }
    }
    if (!here) { game.questSpawnT = 0; return; }
    if (!questTimeOk(q)) {
      game.questSpawnT += dt;
      if (game.questSpawnT > 0.1 && !game._qWarned) { game._qWarned = true; game.toast(q.night ? 'Nơi này chỉ có chuyện lạ sau 19:00. Giữ T để chờ.' : 'Hãy quay lại sau ' + G.fmtTime(q.after) + '. Giữ T để chờ.', 3.5); }
      return;
    }
    game._qWarned = false;
    // xuất hiện!
    game.questSpawned = true;
    const arr = game.ghosts;
    let cx, cy;
    if (game.mode === 'world') { cx = q.target.x * TS; cy = q.target.y * TS; }
    else { cx = game.interior.w * TS / 2; cy = game.interior.h * TS / 2; }
    if (game.mode === 'interior' && game.interior.kind === 'theater') { cy = 3 * TS; }
    for (const [type, n] of q.spawn) for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, r = GTYPEboss(type) ? 0 : 40 + Math.random() * 50;
      arr.push(G.makeGhost(type, cx + Math.cos(a) * r + (GTYPEboss(type) ? 0 : 0), cy + Math.sin(a) * r * 0.6, q.id));
    }
    game.movie = game.movie ? null : null; game.player.sitting = false;
    G.audio.sfx.boss();
    game.shake = 0.6;
    G.ui.toast('⚠ Âm khí dày đặc! ' + q.title + ' ⚠', 3.5);
  }
  function GTYPEboss(t) { return t.startsWith('boss'); }

  function updateRide(dt) {
    const r = game.ride, p = game.player;
    const t = game.minuteOfDay();
    const st = G.transit.tripState(r.line, r.d, r.dep, t);
    if (!st) { if (r.last) { r.last.dwell = r.line.dirs[r.d].st.length - 1; alight(r.last); } else { game.mode = 'world'; game.ride = null; } return; }
    r.last = st;
    p.x = st.x; p.y = st.y;
    game.placeName = r.line.kind === 'train' ? 'Tàu ' + G.transit.trainName(r.n) : r.line.kind === 'bus' ? 'Xe buýt ' + r.line.short : 'Metro ' + r.line.short;
    if (st.dwell >= 0 && st.dwell !== r.lastDwell) {
      r.lastDwell = st.dwell;
      if (st.dwell !== r.boardK) {
        if (r.line.kind === 'metro') G.audio.sfx.chime(); else if (r.line.kind === 'train') G.audio.sfx.trainHorn(); else G.audio.sfx.door();
      }
    }
    if (st.dwell < 0) r.lastDwell = -1;
    if (st.dwell >= 0 && st.dwell !== r.boardK && (r.alightReq || st.dwell === r.line.dirs[r.d].st.length - 1)) { alight(st); return; }
    const nx = G.transitNextStopName(r, game.time);
    game.prompt = r.alightReq ? '🔔 Sẽ xuống ở: ' + (nx ? nx.name : '') + '   [E] Hủy' : '[E] ' + (r.line.kind === 'bus' ? 'Bấm chuông xuống ở trạm tiếp theo' : 'Xuống ở ga tiếp theo') + '   [T] Tua nhanh';
  }

  // ===== Vẽ =====
  function render(dt) {
    const ctx = game.ctx;
    G.ui.clear();
    if (game.mode === 'title') { renderTitle(ctx); G.ui.drawTitle(game, game.realT); return; }
    let labels = [];
    if (game.mode === 'ride') labels = renderRide(ctx);
    else if (game.mode === 'interior') renderInterior(ctx);
    else renderWorld(ctx);
    if (game.mode === 'dead') { ctx.fillStyle = 'rgba(80,0,0,0.6)'; ctx.fillRect(0, 0, G.VW, G.VH); }
    // UI
    if (game.mode === 'world') G.ui.drawLabels(game, game.labels);
    if (game.mode === 'ride') { G.ui.drawLabels(game, labels); drawRideHUD(); }
    // chữ nổi chiến đấu
    for (const q of G.combat.texts) G.ui.text(q.x - game.camX, q.y - game.camY, q.s, 7, q.c, 'center');
    G.ui.drawHUD(game);
    if (game.mode === 'dead') G.ui.text(G.VW / 2, G.VH / 2, 'Bạn đã bị âm khí quật ngã...', 12, '#ff8a8a', 'center');
    if (G.ui.st.overlay === 'map') G.ui.drawMap(game);
    if (G.ui.st.overlay === 'journal') G.ui.drawJournal(game);
    G.ui.drawDialog(dt);
    G.ui.drawMenu();
    G.ui.drawToasts(dt);
  }

  function renderTitle(ctx) {
    // nền hoàng hôn Hồ Gươm
    const W = G.VW, H = G.VH;
    const tm = 17.6 * 60 + Math.sin(game.realT * 0.1) * 30;
    G.drawSky(ctx, tm, game.realT * 30, W, H);
    G.skyline(ctx, game.realT * 20, 0.3, 190, 30, 90, 3, tm, ['#7a6a8a', '#8a7a9a', '#6a5a7a'], W, { unit: 20, windows: true, wcol: 'rgba(255,220,160,0.5)' });
    ctx.fillStyle = '#3a6a5a'; ctx.fillRect(0, 190, W, H - 190);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(255,200,150,0.35)'; ctx.fillRect(((G.hash2(i, 1, 1) * W - game.realT * 8 * (1 + i % 3)) % W + W) % W, 195 + G.hash2(i, 2, 2) * 70, 10, 1); }
    // Tháp Rùa
    ctx.save(); ctx.translate(W / 2 - 32, 150); ctx.scale(2, 2); G.LM_DRAW.thaprua(ctx, 0, 0); ctx.restore();
    // cầu Thê Húc
    ctx.fillStyle = '#c4302a'; ctx.fillRect(W - 170, 182, 170, 5); for (let x = W - 170; x < W; x += 10) ctx.fillRect(x, 176, 2, 14);
    ctx.fillStyle = '#e04a3a'; ctx.fillRect(W - 170, 176, 170, 2);
    ctx.fillStyle = 'rgba(10,8,30,0.35)'; ctx.fillRect(0, 0, W, H);
  }

  function camFollow(tx, ty, mw, mh) {
    let cx = tx - G.VW / 2, cy = ty - G.VH / 2;
    cx = mw <= G.VW ? (mw - G.VW) / 2 : G.clamp(cx, 0, mw - G.VW);
    cy = mh <= G.VH ? (mh - G.VH) / 2 : G.clamp(cy, 0, mh - G.VH);
    if (game.shake > 0) { cx += (Math.random() - 0.5) * 6; cy += (Math.random() - 0.5) * 6; }
    game.camX = cx; game.camY = cy;
  }

  function renderWorld(ctx) {
    const p = game.player, w = game.world;
    camFollow(p.x, p.y - 8, w.W * TS, w.H * TS);
    const cx = Math.round(game.camX), cy = Math.round(game.camY);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.VW, G.VH);
    G.drawWorldChunks(ctx, w, cx, cy);
    const t = game.realT;
    // lấp lánh mặt nước
    for (let i = 0; i < 30; i++) {
      const x = cx + Math.floor(G.hash2(i, Math.floor(t * 2), 1) * G.VW), y = cy + Math.floor(G.hash2(i, Math.floor(t * 2), 2) * G.VH);
      if (w.get(Math.floor(x / TS), Math.floor(y / TS)) === T.WATER) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x - cx, y - cy, 3, 1); }
    }
    const list = [];
    const inV = (x, y, m) => x > cx - m && x < cx + G.VW + m && y > cy - m && y < cy + G.VH + m;
    for (const o of w.objects) {
      const X = o.x * TS, Y = o.y * TS;
      if (!inV(X, Y, 80)) continue;
      const state = o.kind === 'cafe' ? { trainNear: game.trainStreetBusy } : null;
      list.push({ y: Y + (o.kind === 'stall' ? 14 : o.kind === 'flag' ? 12 : 8), draw: () => G.drawObject(ctx, o, X - cx, Y - cy, t, state) });
    }
    for (const b of game.barriers) {
      const X = b.x * TS + 8, Y = b.y * TS + 8;
      if (!inV(X, Y, 60)) continue;
      list.push({ y: Y + 4, draw: () => G.drawObject(ctx, b, X - cx, Y - cy, t, { closed: b.closed }) });
    }
    G.drawTransitGround(ctx, cx, cy, game.minuteOfDay(), list);
    for (const n of G.npcs.list) if (inV(n.x, n.y, 20)) {
      // dân phố đường tàu né khi tàu tới
      list.push({ y: n.y, draw: () => G.drawPerson(ctx, n.x - cx, n.y - cy, n.dir < 0 ? 0 : n.dir, n.dir < 0 ? 0 : Math.floor(n.anim), n.look, null) });
    }
    for (const m of G.traffic.list) if (inV(m.x, m.y, 30)) list.push({ y: m.y + 2, draw: () => m.car ? drawCar(ctx, m, cx, cy) : G.drawMoto(ctx, { ...m, x: m.x - cx, y: m.y - cy }) });
    if (p.iframe <= 0 || Math.floor(t * 20) % 2) list.push({ y: p.y, draw: () => G.drawPerson(ctx, p.x - cx, p.y - cy, p.dir, Math.floor(p.anim), G.PLAYER_LOOK, { lantern: G.darkness(game.time) > 0.2 }) });
    for (const g of game.worldGhosts) if (inV(g.x, g.y, 40)) list.push({ y: g.y + 4, draw: () => G.drawGhost(ctx, { ...g, x: g.x - cx, y: g.y - cy }, t) });
    list.sort((a, b) => a.y - b.y);
    for (const e of list) e.draw();
    G.drawTransitElevated(ctx, cx, cy, game.minuteOfDay());
    drawNhatTan(ctx, cx, cy, t);
    ctx.save(); G.combat.draw(ctx, cx, cy, t); ctx.restore();
    drawLighting(ctx, cx, cy, false);
  }

  function drawCar(ctx, m, cx, cy) {
    const x = Math.round(m.x - cx), y = Math.round(m.y - cy);
    const hz = m.dir === 1 || m.dir === 2;
    const w = hz ? 26 : 14, h = hz ? 13 : 24;
    G.px(ctx, 'rgba(0,0,0,0.3)', x - w / 2 + 1, y - h + 3, w, h);
    G.px(ctx, m.color === '#e8e8e8' ? '#f0f0f0' : m.color, x - w / 2, y - h, w, h);
    G.px(ctx, '#2a3a4a', x - w / 2 + (hz ? 6 : 2), y - h + (hz ? 2 : 6), hz ? 14 : 10, hz ? 9 : 12);
    G.px(ctx, 'rgba(255,255,255,0.3)', x - w / 2 + (hz ? 7 : 3), y - h + (hz ? 3 : 7), hz ? 4 : 3, 2);
  }

  function drawNhatTan(ctx, cx, cy, t) {
    const y = 22 * TS + 8;
    if (y < cy - 120 || y > cy + G.VH + 40) return;
    const night = G.darkness(game.time) > 0.3;
    const cols = ['#ff4a4a', '#ffd84a', '#4aff8a', '#4ad8ff', '#d84aff'];
    for (let i = 0; i < 5; i++) {
      const x = (262 + i * 4) * TS + 8 - cx;
      if (x < -80 || x > G.VW + 80) continue;
      ctx.strokeStyle = night ? cols[(i + Math.floor(t * 2)) % 5] : 'rgba(240,240,240,0.9)'; ctx.lineWidth = 1;
      for (let k = -3; k <= 3; k++) { if (!k) continue; ctx.beginPath(); ctx.moveTo(x, y - cy - 60); ctx.lineTo(x + k * 9, y - cy); ctx.stroke(); }
      G.px(ctx, '#e8e8ec', x - 3, y - cy - 70, 6, 72); G.px(ctx, '#b8b8c0', x + 1, y - cy - 70, 2, 72);
      G.px(ctx, '#f8f8ff', x - 2, y - cy - 74, 4, 4);
    }
  }

  function drawLighting(ctx, cx, cy, interior) {
    let d = G.darkness(game.time);
    if (interior) { d = game.interior.theme.dark + (['prison', 'basement'].includes(game.interior.themeName) ? d * 0.5 : 0); if (game.movie) d = 0.7; }
    if (d <= 0.01) return;
    const L = game.lctx;
    L.globalCompositeOperation = 'source-over';
    L.clearRect(0, 0, G.VW, G.VH);
    L.fillStyle = 'rgba(8,10,36,' + Math.min(0.9, d) + ')'; L.fillRect(0, 0, G.VW, G.VH);
    L.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const g = L.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + (a || 1) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); L.fillStyle = g; L.fillRect(x - r, y - r, r * 2, r * 2); };
    const p = game.player;
    hole(p.x - cx, p.y - 10 - cy, interior ? 70 : 64);
    let glows = [];
    if (!interior) {
      for (const [x, y] of game.world.lamps) { const X = x * TS + 8 - cx, Y = y * TS + 4 - cy; if (X > -40 && X < G.VW + 40 && Y > -40 && Y < G.VH + 40) { hole(X, Y, 36, 0.85); glows.push([X, Y, 18, 'rgba(255,200,110,0.18)']); } }
      for (const L2 of G.LANDMARKS) if (L2.light) { const X = (L2.x + L2.w / 2) * TS - cx, Y = (L2.y + L2.h / 2) * TS - cy; if (X > -120 && X < G.VW + 120 && Y > -120 && Y < G.VH + 120) { hole(X, Y, 70, 0.95); glows.push([X, Y, 40, L2.light === '#ffd890' ? 'rgba(255,210,120,0.35)' : 'rgba(150,200,255,0.15)']); } }
      for (const o of game.world.objects) if (o.kind === 'stall' || o.kind === 'metro') { const X = o.x * TS + 8 - cx, Y = o.y * TS + 8 - cy; if (X > -30 && X < G.VW + 30 && Y > -30 && Y < G.VH + 30) hole(X, Y, 30, 0.8); }
      for (const m of G.traffic.list) { const X = m.x - cx + [0, -14, 14, 0][m.dir], Y = m.y - cy + [10, -6, -6, -18][m.dir]; if (X > -20 && X < G.VW + 20 && Y > -20 && Y < G.VH + 20) hole(X, Y, 18, 0.7); }
      for (const g of game.worldGhosts) hole(g.x - cx, g.y - 10 - cy, 16, 0.4);
      for (const s of G.combat.shots) hole(s.x - cx, s.y - cy, 14, 0.8);
      // cửa sổ sáng đèn
      const w = game.world;
      const tx0 = Math.floor(cx / TS), ty0 = Math.floor(cy / TS);
      for (let ty = ty0; ty < ty0 + 18; ty++) for (let tx = tx0; tx < tx0 + 31; tx++) {
        const id = w.structId[w.idx(tx, ty)];
        if (id < 0 || id === undefined) continue;
        const s = w.structures[id];
        if (ty === s.y + s.h - 1 && G.hash2(tx, ty, 99) < 0.45) hole(tx * TS + 8 - cx, ty * TS + 6 - cy, 12, 0.6);
      }
    } else {
      const inst = game.interior;
      if (inst.themeName !== 'basement' && inst.themeName !== 'prison' && !game.movie) for (let y = 1; y < inst.h; y += 4) for (let x = 2; x < inst.w; x += 5) hole(x * TS - cx, y * TS - cy, 48, 0.7);
      if (game.movie || inst.kind === 'theater') { const sc = inst.objs.find(o => o.kind === 'screen'); if (sc) hole((sc.x + sc.w / 2) * TS - cx, (sc.y + 1) * TS - cy, 160, 0.85); }
      for (const g of inst.ghosts) hole(g.x - cx, g.y - 10 - cy, 20, 0.5);
    }
    ctx.drawImage(game.light, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c] of glows) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.globalCompositeOperation = 'source-over';
  }

  function renderInterior(ctx) {
    const inst = game.interior, p = game.player;
    camFollow(p.x, p.y - 8, inst.w * TS, inst.h * TS);
    const cx = Math.round(game.camX), cy = Math.round(game.camY);
    ctx.fillStyle = '#0a0810'; ctx.fillRect(0, 0, G.VW, G.VH);
    const t = game.realT;
    const list = G.drawInterior(ctx, inst, cx, cy, t, game);
    // tàu trong ga
    if (inst.trains) for (const tr of inst.trains) drawStationTrain(ctx, inst, tr, cx, cy);
    if (!p.sitting || true) list.push({ y: p.y, draw: () => G.drawPerson(ctx, p.x - cx, p.y - cy, p.dir, Math.floor(p.anim), G.PLAYER_LOOK, null) });
    // khách trong rạp / hành khách chờ tàu (trang trí)
    if (inst.kind === 'theater') for (const o of inst.objs) if (o.kind === 'seat' && G.hash2(o.x, o.y, 4) < 0.25 && !(Math.abs(o.x * TS + 8 - p.x) < 4 && Math.abs(o.y * TS + 12 - p.y) < 4)) { const L = G.randomLook(G.mulberry32(o.x * 9 + o.y)); list.push({ y: o.y * TS + 12, draw: () => G.drawPerson(ctx, o.x * TS + 8 - cx, o.y * TS + 12 - cy, 3, 0, L, null) }); }
    for (const g of inst.ghosts) list.push({ y: g.y + 4, draw: () => G.drawGhost(ctx, { ...g, x: g.x - cx, y: g.y - cy }, t) });
    list.sort((a, b) => a.y - b.y);
    for (const e of list) e.draw();
    G.combat.draw(ctx, cx, cy, t);
    drawLighting(ctx, cx, cy, true);
  }

  function drawStationTrain(ctx, inst, tr, cx, cy) {
    const line = inst.params.line;
    const y = (tr.d === 0 ? 1 : 7) * TS - cy;
    const metro = line.kind === 'metro';
    const carW = metro ? 92 : 104, n = metro ? 5 : 5;
    const x0 = 8 + tr.off - cx;
    for (let i = 0; i < n; i++) {
      const x = Math.round(x0 + i * (carW + 4));
      G.px(ctx, metro ? '#f0f0f4' : '#2a3a7a', x, y + 2, carW, 28);
      G.px(ctx, metro ? line.color : '#e8e8e8', x, y + 20, carW, 3);
      G.px(ctx, metro ? line.color2 || '#fff' : '#f8d020', x, y + 23, carW, 1);
      for (let k = 6; k < carW - 8; k += 14) G.px(ctx, '#2a3a4a', x + k, y + 7, 10, 9);
      const dc = tr.open ? '#ffe8a0' : (metro ? '#c8c8d0' : '#1a2a5a');
      G.px(ctx, dc, x + carW / 2 - 8, y + 6, 6, 22); G.px(ctx, dc, x + carW / 2 + 2, y + 6, 6, 22);
      G.px(ctx, 'rgba(0,0,0,0.2)', x, y + 28, carW, 2);
    }
    if (!metro) G.pixText(ctx, G.transit.trainName(tr.n.n), Math.round(x0 + 10), y + 25, '#fff');
  }

  function renderRide(ctx) {
    const res = G.drawPOV(ctx, game.world, game.ride, game.minuteOfDay(), game.realT);
    game.camX = 0; game.camY = 0;
    return res.labels || [];
  }

  function drawRideHUD() {
    const r = game.ride; if (!r) return;
    const nx = G.transitNextStopName(r, game.time);
    const st = r.last;
    let s;
    if (st && st.dwell >= 0) s = (r.line.kind === 'bus' ? 'Trạm: ' : 'Ga: ') + r.line.stops[r.line.dirs[r.d].st[st.dwell].i].name;
    else s = (r.line.kind === 'bus' ? 'Trạm tiếp theo: ' : 'Ga tiếp theo: ') + (nx ? nx.name : '');
    const led = r.line.kind === 'train' ? 'Tàu ' + G.transit.trainName(r.n) + ' · ' + s : (r.line.kind === 'bus' ? 'HanoBus ' + r.line.short + ' · ' : 'Metro ' + r.line.short + ' · ') + s;
    G.ui.text(G.VW / 2, r.line.kind === 'bus' ? 8.5 : r.line.kind === 'train' ? 13 : 12, led, 7, '#ff9a2a', 'center', false);
  }

  window.addEventListener('load', init);
})();
