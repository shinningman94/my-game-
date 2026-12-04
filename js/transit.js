'use strict';
// ===== Giao thông công cộng: lịch chạy, vị trí xe, góc nhìn POV =====
(function () {
  const TS = G.TILE;
  const smooth = x => x * x * (3 - 2 * x);

  function buildLine(cfg, kind) {
    const pts = cfg.path.map(p => ({ x: p[0] * TS + 8, y: p[1] * TS + 8, name: p[2] || null }));
    if (cfg.loop) pts.push({ x: pts[0].x, y: pts[0].y, name: pts[0].name });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const L = cum[cum.length - 1];
    const stops = [];
    pts.forEach((p, i) => { if (p.name) stops.push({ name: p.name, s: cum[i], x: p.x, y: p.y }); });
    const line = Object.assign({}, cfg, { kind, pts, cum, L, stops });
    line.dirs = [];
    const ndir = cfg.loop ? 1 : 2;
    for (let d = 0; d < ndir; d++) {
      const st = d === 0 ? stops.map((s, i) => ({ i, u: s.s })) : stops.slice().reverse().map((s, k) => ({ i: stops.length - 1 - k, u: L - s.s }));
      const arrive = [0], depart = [cfg.dwell];
      for (let k = 1; k < st.length; k++) {
        arrive.push(depart[k - 1] + (st[k].u - st[k - 1].u) / cfg.speed);
        depart.push(arrive[k] + cfg.dwell);
      }
      line.dirs.push({ st, arrive, depart, total: arrive[arrive.length - 1] });
    }
    return line;
  }

  function pointAt(line, s) {
    s = G.clamp(s, 0, line.L);
    const c = line.cum;
    let i = 1;
    while (i < c.length - 1 && c[i] < s) i++;
    const a = line.pts[i - 1], b = line.pts[i];
    const f = (c[i] - c[i - 1]) > 0 ? (s - c[i - 1]) / (c[i] - c[i - 1]) : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  // Trạng thái chuyến xuất phát lúc dep, ở hướng d, thời điểm t (phút)
  function tripState(line, d, dep, t) {
    const D = line.dirs[d];
    const e = t - dep;
    if (e < 0 || e > D.total + line.dwell) return null;
    let u, dwell = -1, speed = 0;
    for (let k = 0; k < D.st.length; k++) {
      if (e >= D.arrive[k] && e <= D.depart[k]) { u = D.st[k].u; dwell = k; break; }
      if (k < D.st.length - 1 && e > D.depart[k] && e < D.arrive[k + 1]) {
        const span = D.arrive[k + 1] - D.depart[k];
        const f = (e - D.depart[k]) / span;
        u = D.st[k].u + (D.st[k + 1].u - D.st[k].u) * smooth(f);
        speed = (D.st[k + 1].u - D.st[k].u) / span * 6 * f * (1 - f) * 1;
        break;
      }
    }
    if (u === undefined) { u = D.st[D.st.length - 1].u; dwell = D.st.length - 1; }
    const s = d === 0 ? u : line.L - u;
    const p = pointAt(line, s);
    if (d === 1) p.ang += Math.PI;
    return { u, s, x: p.x, y: p.y, ang: p.ang, dwell, speed, d, dep, end: e >= D.total };
  }

  function activeTrips(line, t) {
    const out = [];
    for (let d = 0; d < line.dirs.length; d++) {
      const D = line.dirs[d];
      const n0 = Math.max(0, Math.ceil((t - D.total - line.dwell - line.first) / line.headway));
      for (let n = n0; ; n++) {
        const dep = line.first + n * line.headway;
        if (dep > t || dep > line.last) break;
        const st = tripState(line, d, dep, t);
        if (st) { st.n = n; out.push(st); }
      }
    }
    return out;
  }

  // Chuyến tiếp theo tới trạm (chỉ số trong danh sách stops gốc)
  function nextAt(line, d, stopIdx, t) {
    const D = line.dirs[d];
    const k = D.st.findIndex(s => s.i === stopIdx);
    if (k < 0 || (k === D.st.length - 1 && !line.loop)) return null; // trạm cuối hướng này
    const n0 = Math.max(0, Math.ceil((t - D.depart[k] - line.first) / line.headway));
    const dep = line.first + n0 * line.headway;
    if (dep > line.last) return null;
    return { dep, arr: dep + D.arrive[k], leave: dep + D.depart[k], k, n: n0 };
  }

  G.transit = {
    lines: [], metro: [], bus: [], train: null,
    init() {
      this.metro = G.METRO.map(c => buildLine(c, 'metro'));
      this.bus = G.BUS.map(c => buildLine(c, 'bus'));
      this.train = buildLine(G.TRAINS, 'train');
      this.lines = [...this.metro, ...this.bus, this.train];
    },
    tripState, activeTrips, nextAt, pointAt,
    trainName(n) { return G.TRAINS.names[n % G.TRAINS.names.length]; },
    // Tàu hỏa có gần điểm (px) không
    trainNear(x, y, r) {
      for (const st of this._trainCache || []) if (Math.hypot(st.x - x, st.y - y) < r) return true;
      return false;
    },
    update(t) {
      this._t = t;
      this._trainCache = activeTrips(this.train, t);
    }
  };

  // ===== Vẽ trên bản đồ =====
  G.drawTransitGround = function (ctx, camX, camY, t, list) {
    const tr = G.transit;
    const inView = (x, y, m) => x > camX - m && y > camY - m && x < camX + G.VW + m && y < camY + G.VH + m;
    // tàu hỏa
    for (const st of tr._trainCache) {
      const line = tr.train;
      const dirSign = st.d === 0 ? 1 : -1;
      for (let c = 0; c < 7; c++) {
        const s = st.s - dirSign * c * 34;
        if (s < 0 || s > line.L) continue;
        const p = pointAt(line, s);
        if (!inView(p.x, p.y, 40)) continue;
        const ang = p.ang + (st.d === 1 ? Math.PI : 0);
        list.push({ y: p.y + 6, draw: () => G.drawCar(ctx, p.x - camX, p.y - camY, ang, 32, 12, c === 0 ? '#2a5ab0' : '#2a3a7a', c === 0 ? '#f8d020' : '#e8e8e8', c === 0 ? '#3a6ac8' : '#8a8a90', c === 0) });
      }
    }
    // xe buýt
    for (const line of tr.bus) for (const st of activeTrips(line, t)) {
      if (!inView(st.x, st.y, 50)) continue;
      // lệch sang làn phải
      const ox = Math.cos(st.ang + Math.PI / 2) * 10, oy = Math.sin(st.ang + Math.PI / 2) * 10;
      const bx = st.x + ox, by = st.y + oy;
      list.push({ y: by + 10, draw: () => G.drawBus(ctx, bx - camX, by - camY, st.ang, line.short) });
    }
  };

  G.drawTransitElevated = function (ctx, camX, camY, t) {
    const tr = G.transit;
    for (const line of tr.metro) {
      // đường ray trên cao
      ctx.save(); ctx.translate(-Math.round(camX), -Math.round(camY));
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 12;
      ctx.beginPath(); line.pts.forEach((p, i) => i ? ctx.lineTo(p.x + 4, p.y + 8) : ctx.moveTo(p.x + 4, p.y + 8)); ctx.stroke();
      ctx.strokeStyle = '#8c8c94'; ctx.lineWidth = 11;
      ctx.beginPath(); line.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - 6) : ctx.moveTo(p.x, p.y - 6)); ctx.stroke();
      ctx.strokeStyle = '#b4b4bc'; ctx.lineWidth = 7;
      ctx.beginPath(); line.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - 6) : ctx.moveTo(p.x, p.y - 6)); ctx.stroke();
      // ga trên cao
      for (const st of line.stops) {
        const p = pointAt(line, st.s);
        if (p.x < camX - 60 || p.x > camX + G.VW + 60 || p.y < camY - 60 || p.y > camY + G.VH + 60) continue;
        ctx.save(); ctx.translate(p.x, p.y - 6); ctx.rotate(p.ang);
        ctx.fillStyle = '#6a6a72'; ctx.fillRect(-30, -12, 60, 24);
        ctx.fillStyle = '#d8d8dc'; ctx.fillRect(-28, -10, 56, 20);
        ctx.fillStyle = line.color; ctx.fillRect(-28, -10, 56, 3); ctx.fillRect(-28, 7, 56, 3);
        ctx.restore();
      }
      ctx.restore();
      // đoàn tàu
      for (const st of activeTrips(line, t)) {
        const dirSign = st.d === 0 ? 1 : -1;
        for (let c = 0; c < (line.id === 'm2a' ? 4 : 4); c++) {
          const s = st.s - dirSign * c * 22;
          if (s < 0 || s > line.L) continue;
          const p = pointAt(line, s);
          if (p.x < camX - 40 || p.x > camX + G.VW + 40 || p.y < camY - 40 || p.y > camY + G.VH + 40) continue;
          G.drawCar(ctx, p.x - camX, p.y - 6 - camY, p.ang + (st.d ? Math.PI : 0), 21, 9, '#f0f0f4', line.color, '#d8d8e0', c === 0);
        }
      }
    }
  };

  // ===== Góc nhìn POV khi đi xe =====
  function skyColors(min) {
    const h = ((min % 1440) + 1440) % 1440 / 60;
    const K = [
      [0, '#0a0e24', '#1a2040'], [4.5, '#0e1430', '#2a2a4a'], [5.5, '#4a4a7a', '#f0a080'], [6.5, '#6a9ad8', '#f8d0a0'],
      [8, '#3a7ad8', '#a8d0f0'], [16, '#3a7ad8', '#b8d8f0'], [17.3, '#7a7ab8', '#f8b080'], [18.2, '#5a4a8a', '#f08a6a'],
      [19, '#1e2250', '#5a3a6a'], [20, '#0a0e24', '#1a2040'], [24, '#0a0e24', '#1a2040']
    ];
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= h) i++;
    const a = K[i], b = K[i + 1], f = (h - a[0]) / (b[0] - a[0]);
    return [mix(a[1], b[1], f), mix(a[2], b[2], f)];
  }
  function mix(c1, c2, f) {
    const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const A = p(c1), B = p(c2);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',') + ')';
  }
  G.skyColors = skyColors; G.mixColor = mix;

  function darkness(min) {
    const h = ((min % 1440) + 1440) % 1440 / 60;
    if (h >= 20 || h < 4.5) return 0.62;
    if (h >= 18) return (h - 18) / 2 * 0.62;
    if (h < 6.5) return (6.5 - h) / 2 * 0.62;
    return 0;
  }
  G.darkness = darkness;

  function drawSky(ctx, time, scroll, W, H) {
    const [top, bot] = skyColors(time);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const dk = darkness(time);
    if (dk > 0.3) for (let i = 0; i < 60; i++) { ctx.fillStyle = 'rgba(255,255,240,' + (0.3 + G.hash2(i, 1, 2) * 0.6) + ')'; ctx.fillRect(Math.floor(G.hash2(i, 2, 3) * W), Math.floor(G.hash2(i, 3, 4) * H * 0.6), 1, 1); }
    // mây
    ctx.fillStyle = dk > 0.3 ? 'rgba(60,60,90,0.35)' : 'rgba(255,250,245,0.55)';
    for (let i = 0; i < 7; i++) {
      const cx = ((G.hash2(i, 5, 6) * 900 - scroll * 0.03 - time * 2) % 900 + 900) % 900 - 200;
      const cy = 14 + G.hash2(i, 7, 8) * 50;
      const w = 50 + G.hash2(i, 9, 1) * 80;
      ctx.fillRect(Math.round(cx), Math.round(cy), Math.round(w), 6); ctx.fillRect(Math.round(cx + 10), Math.round(cy - 4), Math.round(w * 0.6), 5); ctx.fillRect(Math.round(cx + 20), Math.round(cy + 6), Math.round(w * 0.5), 3);
    }
    // mặt trời / trăng
    const h = ((time % 1440) + 1440) % 1440 / 60;
    if (h > 5.5 && h < 19) {
      const f = (h - 5.5) / 13.5;
      const sx = 40 + f * (W - 80), sy = 110 - Math.sin(f * Math.PI) * 90;
      ctx.fillStyle = h < 7 || h > 17 ? 'rgba(255,200,140,0.9)' : 'rgba(255,250,220,0.9)';
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fill();
    } else { ctx.fillStyle = '#f0f0d8'; ctx.beginPath(); ctx.arc(W - 80, 30, 7, 0, 7); ctx.fill(); ctx.fillStyle = skyColors(time)[0]; ctx.beginPath(); ctx.arc(W - 76, 28, 6, 0, 7); ctx.fill(); }
  }
  G.drawSky = drawSky;

  // dải nhà phố cuộn
  function skyline(ctx, scroll, factor, baseY, minH, maxH, seed, time, palette, W, opts) {
    const off = scroll * factor;
    const night = darkness(time) > 0.3;
    const unit = opts && opts.unit || 22;
    const i0 = Math.floor(off / unit) - 1;
    for (let i = i0; i < i0 + Math.ceil(W / unit) + 3; i++) {
      const r = G.hash2(i, seed, 77);
      if (opts && opts.gapP && r < opts.gapP) continue;
      const w = unit + Math.floor(G.hash2(i, seed, 78) * unit * 0.8);
      const h = minH + Math.floor(G.hash2(i, seed, 79) * (maxH - minH));
      const x = Math.round(i * unit - off);
      const col = palette[Math.floor(G.hash2(i, seed, 80) * palette.length)];
      ctx.fillStyle = col; ctx.fillRect(x, baseY - h, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + w - 3, baseY - h, 3, h);
      if (opts && opts.windows) {
        for (let yy = baseY - h + 4; yy < baseY - 4; yy += opts.wy || 6)
          for (let xx = x + 3; xx < x + w - 4; xx += opts.wx || 5) {
            const lit = night ? G.hash2(xx + i * 7, yy, seed) < 0.55 : false;
            ctx.fillStyle = lit ? '#ffd890' : opts.wcol || 'rgba(40,50,70,0.45)';
            ctx.fillRect(xx, yy, 2, 3);
          }
      }
      if (opts && opts.signs && G.hash2(i, seed, 81) < 0.6) {
        ctx.fillStyle = ['#c8282a', '#2a58b8', '#e8b020', '#2a8a4a'][Math.floor(G.hash2(i, seed, 82) * 4)];
        ctx.fillRect(x + 2, baseY - 14, w - 4, 6);
      }
      if (opts && opts.tank && G.hash2(i, seed, 83) < 0.5) { ctx.fillStyle = '#d8dce0'; ctx.fillRect(x + 4, baseY - h - 4, 6, 4); }
    }
  }
  G.skyline = skyline;

  function tileAtPx(world, x, y) { return world.get(Math.floor(x / TS), Math.floor(y / TS)); }

  // ride: {line, d, dep}; returns {labels: [...], state}
  G.drawPOV = function (ctx, world, ride, time, realT) {
    const W = G.VW, H = G.VH;
    const line = ride.line;
    const st = tripState(line, ride.d, ride.dep, time) || ride.last;
    if (!st) return { labels: [] };
    ride.last = st;
    const scroll = st.u * 1.0;
    const T = G.T;
    const tile = tileAtPx(world, st.x, st.y);
    const onWater = tile === T.BRIDGE || tile === T.RAILBRIDGE || tile === T.WATER;
    const ts = G.TRAIN_STREET;
    const tx = st.x / TS, ty = st.y / TS;
    const inTrainStreet = line.kind === 'train' && tx >= ts.x0 && tx <= ts.x1 && ty >= ts.y0 - 2 && ty <= ts.y1 + 2;
    const kind = line.kind;
    const horizon = kind === 'metro' ? 150 : 165;
    const night = darkness(time);
    drawSky(ctx, time, scroll, W, H);

    const labels = [];
    // địa danh lân cận
    const fx = Math.cos(st.ang), fy = Math.sin(st.ang);
    const near = [];
    for (const L of G.LANDMARKS) {
      const lx = (L.x + L.w / 2) * TS, ly = (L.y + L.h / 2) * TS;
      const dx = lx - st.x, dy = ly - st.y;
      const along = dx * fx + dy * fy, side = -dx * fy + dy * fx;
      if (Math.abs(along) < 520 && Math.abs(side) < 900) near.push({ L, along, side });
    }
    near.sort((a, b) => Math.abs(b.side) - Math.abs(a.side));

    // xa: dãy nhà mờ
    const haze = night > 0.3 ? ['#2a2e4a', '#30345a', '#262a44'] : ['#9aaac0', '#a8b4c8', '#8ea0b8', '#b0b8c8'];
    skyline(ctx, scroll, 0.15, horizon - 10, 20, 70, 11, time, haze, W, { unit: 18, windows: true, wcol: 'rgba(80,90,120,0.3)', wx: 4, wy: 5 });
    // địa danh (vẽ mặt tiền thu nhỏ)
    for (const n of near) {
      const sc = G.clamp(1.1 - Math.abs(n.side) / 1000, 0.35, 1);
      const L = n.L;
      const w = L.w * TS * sc, h = L.h * TS * sc * 1.2;
      const x = W / 2 + n.along * 0.6 - w / 2;
      if (x > W || x + w < 0) continue;
      const by = horizon - 4 + (1 - sc) * -10;
      ctx.save(); ctx.translate(Math.round(x), Math.round(by - h)); ctx.scale(sc, sc * 1.2);
      ctx.globalAlpha = 0.6 + sc * 0.4;
      try { (G.LM_DRAW[L.draw] || G.LM_DRAW.generic)(ctx, 0, 0, L.w * TS, L.h * TS, L.struct, G.mulberry32(1)); } catch (e) { }
      ctx.restore();
      if (sc > 0.45) labels.push({ x: x + w / 2, y: by - h - 6, text: L.name });
    }
    if (onWater) {
      // sông Hồng
      const wy = kind === 'metro' ? horizon - 30 : horizon - 25;
      ctx.fillStyle = night > 0.3 ? '#3a2a24' : '#b07048'; ctx.fillRect(0, wy, W, H - wy);
      for (let i = 0; i < 40; i++) {
        const x = ((G.hash2(i, 1, 9) * W * 2 - scroll * (0.3 + G.hash2(i, 2, 9) * 0.5)) % W + W) % W;
        ctx.fillStyle = night > 0.3 ? 'rgba(255,220,150,0.25)' : 'rgba(255,220,180,0.35)';
        ctx.fillRect(Math.round(x), Math.round(wy + 6 + G.hash2(i, 3, 9) * (H - wy - 10)), 8 + Math.floor(G.hash2(i, 4, 9) * 14), 1);
      }
      ctx.fillStyle = night > 0.3 ? '#2a3a2a' : '#7aa858'; ctx.fillRect(0, wy - 3, W, 3);
      if (kind === 'train') {
        // giàn thép cầu Long Biên
        const off = scroll * 1.6;
        ctx.strokeStyle = '#3a2e2a'; ctx.lineWidth = 3;
        for (let i = Math.floor(off / 60) - 1; i < Math.floor(off / 60) + 10; i++) {
          const x = i * 60 - off;
          ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x + 60, 175); ctx.moveTo(x + 60, 40); ctx.lineTo(x, 175); ctx.stroke();
          ctx.fillStyle = '#2a2220'; ctx.fillRect(x - 3, 30, 6, 160);
        }
        ctx.fillStyle = '#2a2220'; ctx.fillRect(0, 30, W, 8); ctx.fillRect(0, 172, W, 6);
        labels.push({ x: W / 2, y: 60, text: 'Cầu Long Biên - Sông Hồng', big: true });
      } else {
        // lan can cầu
        const off = scroll * 1.5;
        ctx.fillStyle = '#9a9aa2';
        for (let i = Math.floor(off / 24) - 1; i < Math.floor(off / 24) + 22; i++) ctx.fillRect(Math.round(i * 24 - off), horizon + 10, 3, 30);
        ctx.fillRect(0, horizon + 10, W, 3);
      }
    } else if (inTrainStreet) {
      // phố cà phê đường tàu: nhà sát hai bên
      skyline(ctx, scroll, 1.8, H - 40, 120, 170, 51, time, ['#f0d890', '#f2b8b0', '#a8dcc8', '#f4f0e4', '#f0c890'], W, { unit: 40, windows: true, signs: true, wx: 9, wy: 14, wcol: '#2e6a4a' });
      const off = scroll * 1.8;
      for (let i = Math.floor(off / 30); i < Math.floor(off / 30) + 18; i++) {
        const x = Math.round(i * 30 - off);
        ctx.fillStyle = '#d83a2a'; ctx.fillRect(x, H - 48, 8, 8); ctx.fillStyle = '#3a6ad8'; ctx.fillRect(x + 14, H - 48, 8, 8);
        if (G.hash2(i, 3, 3) < 0.5) G.drawPerson(ctx, x + 10, H - 40, 0, 0, G.randomLook(G.mulberry32(i)), null);
      }
      labels.push({ x: W / 2, y: 30, text: 'Phố Cà phê Đường tàu - rào chắn đã hạ', big: true });
    } else {
      // tầm trung: nhà phố
      const midBase = kind === 'metro' ? horizon + 30 : horizon + 10;
      skyline(ctx, scroll, 0.5, midBase, kind === 'metro' ? 40 : 50, kind === 'metro' ? 110 : 120, 21, time,
        night > 0.3 ? ['#4a4250', '#504858', '#3e3848', '#58505a'] : ['#f0d890', '#f2b8b0', '#a8dcc8', '#f4f0e4', '#a8c8e8', '#f0c890', '#e8e4d8'], W,
        { unit: 26, windows: true, signs: kind !== 'metro', tank: true, wx: 6, wy: 9, wcol: 'rgba(40,70,60,0.6)' });
      if (kind !== 'metro') {
        // vỉa hè + cây + cột đèn gần
        ctx.fillStyle = night > 0.3 ? '#3a3236' : '#b8806a'; ctx.fillRect(0, midBase, W, 16);
        const off = scroll * 1.3;
        for (let i = Math.floor(off / 70) - 1; i < Math.floor(off / 70) + 9; i++) {
          const x = Math.round(i * 70 - off);
          if (G.hash2(i, 4, 4) < 0.6) {
            const pal = G.hash2(i, 5, 5) < 0.25 ? '#e0482a' : G.hash2(i, 5, 6) < 0.25 ? '#a46ad0' : '#3f8a3a';
            ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x + 18, midBase - 40, 4, 48);
            ctx.fillStyle = '#2f6e2f'; ctx.beginPath(); ctx.arc(x + 20, midBase - 48, 22, 0, 7); ctx.fill();
            ctx.fillStyle = pal; for (let k = 0; k < 8; k++) ctx.fillRect(x + 4 + Math.floor(G.hash2(i, k, 7) * 30), midBase - 66 + Math.floor(G.hash2(i, k, 8) * 30), 4, 4);
          } else {
            ctx.fillStyle = '#4a5a4a'; ctx.fillRect(x + 30, midBase - 60, 3, 70); ctx.fillRect(x + 30, midBase - 60, 14, 3);
            ctx.fillStyle = night > 0.3 ? '#ffe8a0' : '#ccc'; ctx.fillRect(x + 40, midBase - 58, 5, 3);
          }
        }
        // đường + xe máy
        ctx.fillStyle = night > 0.3 ? '#22222a' : '#46464e'; ctx.fillRect(0, midBase + 16, W, H - midBase - 16);
        for (let i = 0; i < 6; i++) {
          const x = ((G.hash2(i, 1, 1) * W * 3 - scroll * (0.8 + G.hash2(i, 2, 2) * 0.6) + realT * 40 * (i % 2 ? 1 : -1)) % (W + 40) + W + 40) % (W + 40) - 20;
          G.drawMoto(ctx, { x, y: midBase + 30 + (i % 2) * 6, dir: i % 2 ? 2 : 1, color: G.pick(['#c83a2a', '#2a2a2a', '#e8e8e8', '#3a6ad8'], G.hash2(i, 9, 9)), helmet: G.pick(['#e8e8e8', '#e8c020', '#c83a2a'], G.hash2(i, 8, 8)), look: G.randomLook(G.mulberry32(i + 5)) });
        }
      } else {
        // dầm cầu cạn metro
        ctx.fillStyle = '#a0a0a8'; ctx.fillRect(0, midBase - 4, W, 10); ctx.fillStyle = '#c8c8d0'; ctx.fillRect(0, midBase - 4, W, 2);
        const off = scroll * 1.6;
        ctx.fillStyle = '#8a8a92';
        for (let i = Math.floor(off / 40) - 1; i < Math.floor(off / 40) + 14; i++) ctx.fillRect(Math.round(i * 40 - off), midBase - 20, 2, 18);
        ctx.fillRect(0, midBase - 20, W, 1);
      }
    }
    // sân ga khi dừng
    if (st.dwell >= 0) {
      const name = line.stops[line.dirs[ride.d].st[st.dwell].i].name;
      if (kind === 'metro' || kind === 'train') {
        ctx.fillStyle = '#c8c4b8'; ctx.fillRect(0, horizon - 10, W, 60);
        ctx.fillStyle = '#e8d020'; ctx.fillRect(0, horizon + 46, W, 4);
        ctx.fillStyle = kind === 'metro' ? line.color : '#2a5ab0'; ctx.fillRect(140, horizon - 4, 200, 16);
        for (let i = 0; i < 8; i++) G.drawPerson(ctx, 30 + i * 58 + (i % 3) * 7, horizon + 40, 0, 0, G.randomLook(G.mulberry32(i * 3 + Math.floor(st.dep))), null);
        labels.push({ x: W / 2, y: horizon + 4, text: (kind === 'metro' ? 'Ga ' : '') + name, sign: true });
      }
    }
    // tối dần
    if (night > 0) { ctx.fillStyle = 'rgba(10,12,40,' + night * 0.55 + ')'; ctx.fillRect(0, 0, W, H); }

    drawCabin(ctx, line, st, time, realT, ride);
    return { labels, state: st };
  };

  function drawCabin(ctx, line, st, time, realT, ride) {
    const W = G.VW, H = G.VH, px = G.px;
    const night = darkness(time);
    const sway = Math.sin(realT * 2) * (st.speed > 0.1 ? 2 : 0.3);
    if (line.kind === 'metro') {
      // khung khoang tàu
      px(ctx, '#e8e8ee', 0, 0, W, 34); px(ctx, '#d0d0d8', 0, 30, W, 4);
      px(ctx, '#e8e8ee', 0, 150, W, H - 150);
      for (let i = 0; i < 4; i++) { const x = i * 160 - 40; px(ctx, '#d8d8e0', x, 34, 40, 116); px(ctx, '#c0c0c8', x + 36, 34, 4, 116); }
      px(ctx, '#b8b8c0', 0, 146, W, 6);
      // ghế dài
      px(ctx, line.color, 0, 190, W, 26); px(ctx, 'rgba(0,0,0,0.2)', 0, 210, W, 6);
      for (let x = 0; x < W; x += 48) px(ctx, 'rgba(255,255,255,0.15)', x, 190, 2, 26);
      px(ctx, '#9a9aa4', 0, 216, W, H - 216);
      // cột vịn và tay nắm
      px(ctx, '#c8c8d0', 0, 22, W, 3);
      for (let x = 24; x < W; x += 40) { const sx = x + sway; px(ctx, '#aaa', sx, 25, 1, 10); px(ctx, '#f0f0f0', sx - 3, 35, 7, 7); px(ctx, '#e8e8ee', sx - 2, 36, 5, 5); }
      // hành khách
      for (let i = 0; i < 6; i++) {
        const x = 40 + i * 80 + (G.hash2(i, ride.dep, 3) * 20 | 0);
        if (G.hash2(i, ride.dep, 4) < 0.35) continue;
        const L = G.randomLook(G.mulberry32(i + ride.dep * 7));
        px(ctx, L.pants, x - 4, 200, 10, 6); px(ctx, L.pants, x - 4, 206, 4, 16); px(ctx, L.pants, x + 2, 206, 4, 16);
        px(ctx, L.shirt, x - 6, 172, 14, 22); px(ctx, L.skin, x - 4, 156, 10, 12); px(ctx, L.hair, x - 4, 154, 10, 5);
        if (G.hash2(i, ride.dep, 5) < 0.6) { px(ctx, '#222', x - 1, 182, 5, 7); px(ctx, '#8ad0ff', x, 183, 3, 5); }
      }
      // bảng LED
      px(ctx, '#111', W / 2 - 110, 4, 220, 16);
    } else if (line.kind === 'bus') {
      px(ctx, '#f0ece0', 0, 0, W, 30); px(ctx, '#d8d0c0', 0, 26, W, 4);
      px(ctx, '#f0ece0', 0, 168, W, H - 168);
      for (let i = 0; i < 5; i++) { const x = i * 120 - 10; px(ctx, '#e0d8c8', x, 30, 18, 138); }
      px(ctx, '#2a2a2a', 0, 164, W, 6);
      // tay vịn vàng
      px(ctx, '#f0c020', 0, 14, W, 5); px(ctx, '#c89a10', 0, 18, W, 1);
      for (let x = 60; x < W; x += 120) { px(ctx, '#f0c020', x, 18, 5, H - 18); px(ctx, '#c89a10', x + 4, 18, 1, H - 18); }
      for (let x = 30; x < W; x += 34) { const sx = x + sway; px(ctx, '#888', sx, 19, 1, 8); px(ctx, '#f0c020', sx - 3, 27, 7, 6); px(ctx, '#f0ece0', sx - 1, 29, 3, 2); }
      // ghế
      for (let x = 10; x < W; x += 90) { px(ctx, '#c82a20', x, 200, 60, 20); px(ctx, '#a82018', x, 176, 60, 26); px(ctx, '#e04a3a', x + 2, 178, 56, 3); }
      px(ctx, '#6a6a6a', 0, 226, W, H - 226);
      px(ctx, '#111', W / 2 - 110, 3, 220, 11);
    } else {
      // tàu hỏa: khoang ngồi mềm
      px(ctx, '#e8dcc0', 0, 0, W, 40); px(ctx, '#7a5a3a', 0, 36, W, 4);
      px(ctx, '#e8dcc0', 0, 178, W, H - 178); px(ctx, '#7a5a3a', 0, 176, W, 4);
      for (let i = 0; i < 3; i++) {
        const x = i * 200 - 60;
        px(ctx, '#e8dcc0', x, 40, 60, 136);
        px(ctx, '#3a6a9a', x + 60, 40, 14, 136); px(ctx, '#3a6a9a', x - 14, 40, 14, 136); // rèm
        for (let y = 44; y < 176; y += 8) { px(ctx, '#2a5a8a', x + 62, y, 10, 1); px(ctx, '#2a5a8a', x - 12, y, 10, 1); }
      }
      px(ctx, '#7a5a3a', 180, 190, 120, 6); px(ctx, '#5a3a2a', 236, 196, 8, 40);
      px(ctx, '#e8e8e8', 200, 184, 8, 6); px(ctx, '#a8d0f0', 260, 182, 6, 8);
      px(ctx, '#2a6a4a', 0, 200, 150, 50); px(ctx, '#2a6a4a', 330, 200, 150, 50);
      px(ctx, '#3a8a5a', 0, 200, 150, 4); px(ctx, '#3a8a5a', 330, 200, 150, 4);
      px(ctx, '#5a4a3a', 0, 250, W, 20);
      px(ctx, '#111', W / 2 - 110, 6, 220, 14);
    }
    if (night > 0.3) { ctx.fillStyle = 'rgba(255,240,200,0.05)'; ctx.fillRect(0, 0, W, H); }
  }

  G.transitNextStopName = function (ride, time) {
    const line = ride.line, D = line.dirs[ride.d];
    const st = ride.last;
    if (!st) return '';
    let k = st.dwell >= 0 ? st.dwell + 1 : 0;
    if (st.dwell < 0) { for (let i = 0; i < D.st.length; i++) if (D.st[i].u > st.u) { k = i; break; } }
    if (k >= D.st.length) return null;
    return { name: line.stops[D.st[k].i].name, k, stopIdx: D.st[k].i };
  };
})();
