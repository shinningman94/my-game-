'use strict';
// ===== Thực thể: người chơi, người đi đường, xe máy, ma quỷ, bùa chú =====
(function () {
  const TS = G.TILE;

  G.moveEntity = function (e, dx, dy, solid) {
    const hw = 4, hh = 3;
    const blocked = (x, y) => solid(x - hw, y - hh) || solid(x + hw, y - hh) || solid(x - hw, y) || solid(x + hw, y);
    if (dx) { const nx = e.x + dx; if (!blocked(nx, e.y)) e.x = nx; else if (!blocked(nx, e.y - 4) && dy === 0) e.y -= 0.5; else if (!blocked(nx, e.y + 4) && dy === 0) e.y += 0.5; }
    if (dy) { const ny = e.y + dy; if (!blocked(e.x, ny)) e.y = ny; else if (!blocked(e.x - 4, ny) && dx === 0) e.x -= 0.5; else if (!blocked(e.x + 4, ny) && dx === 0) e.x += 0.5; }
  };

  // ===== Người đi đường =====
  G.npcs = {
    list: [],
    update(game, dt) {
      const w = game.world, p = game.player;
      // sinh thêm
      const want = G.isNight(game.time) ? 10 : 26;
      let tries = 0;
      while (this.list.length < want && tries++ < 6) {
        const tx = Math.floor(p.x / TS + (Math.random() - 0.5) * 50), ty = Math.floor(p.y / TS + (Math.random() - 0.5) * 32);
        const t = w.get(tx, ty);
        if (t !== G.T.WALK && t !== G.T.PLAZA && t !== G.T.LANE) continue;
        if (Math.abs(tx * TS - p.x) < 200 && Math.abs(ty * TS - p.y) < 120) continue;
        const r = G.mulberry32((Math.random() * 1e9) | 0);
        this.list.push({ x: tx * TS + 8, y: ty * TS + 10, dir: Math.floor(r() * 4), t: r() * 3, look: G.randomLook(r), anim: 0, speed: 18 + r() * 14, line: G.pick(G.NPC_LINES, r()) });
      }
      for (let i = this.list.length - 1; i >= 0; i--) {
        const n = this.list[i];
        if (Math.abs(n.x - p.x) > 520 || Math.abs(n.y - p.y) > 340) { this.list.splice(i, 1); continue; }
        if (n.talk > 0) { n.talk -= dt; continue; }
        n.t -= dt;
        if (n.t < 0) { n.t = 1 + Math.random() * 4; n.dir = Math.random() < 0.25 ? -1 : Math.floor(Math.random() * 4); }
        if (n.dir < 0) continue;
        const dx = [0, -1, 1, 0][n.dir] * n.speed * dt, dy = [1, 0, 0, -1][n.dir] * n.speed * dt;
        const ox = n.x, oy = n.y;
        G.moveEntity(n, dx, dy, (x, y) => {
          const tt = w.get(Math.floor(x / TS), Math.floor(y / TS));
          return G.SOLID[tt] || tt === G.T.ROAD || tt === G.T.RAIL || tt === G.T.RAILX;
        });
        if (ox === n.x && oy === n.y) n.t = 0;
        n.anim += dt * 6;
      }
    }
  };

  // ===== Xe máy =====
  const MCOL = ['#c83a2a', '#2a2a2a', '#e8e8e8', '#3a6ad8', '#e8c020', '#8a8a8a', '#2a8a4a', '#d85a9a'];
  G.traffic = {
    list: [],
    update(game, dt) {
      const w = game.world, p = game.player, T = G.T;
      const want = G.isNight(game.time) ? 10 : 30;
      let tries = 0;
      const isRoad = t => t === T.ROAD || t === T.BRIDGE || t === T.RAILX;
      while (this.list.length < want && tries++ < 8) {
        const tx = Math.floor(p.x / TS + (Math.random() - 0.5) * 56), ty = Math.floor(p.y / TS + (Math.random() - 0.5) * 36);
        if (!isRoad(w.get(tx, ty))) continue;
        if (Math.abs(tx * TS - p.x) < 220 && Math.abs(ty * TS - p.y) < 130) continue;
        const hz = isRoad(w.get(tx - 1, ty)) && isRoad(w.get(tx + 1, ty));
        const vt = isRoad(w.get(tx, ty - 1)) && isRoad(w.get(tx, ty + 1));
        if (!hz && !vt) continue;
        const r = G.mulberry32((Math.random() * 1e9) | 0);
        let dir = hz && (!vt || r() < 0.5) ? (r() < 0.5 ? 1 : 2) : (r() < 0.5 ? 0 : 3);
        const isCar = r() < 0.08;
        this.list.push({ x: tx * TS + 8, y: ty * TS + 8, dir, speed: 50 + r() * 50, color: G.pick(MCOL, r()), helmet: G.pick(['#e8e8e8', '#e8c020', '#c83a2a', '#3a6ad8', '#2a2a2a'], r()), look: G.randomLook(r),
          passenger: r() < 0.25 ? G.pick(['#e85a9a', '#3aa0e8', '#f0f0f0'], r()) : null, load: r() < 0.08 ? G.pick(['#e8a060', '#5aa04a', '#d8d8d8'], r()) : null, car: isCar, turnT: 0 });
      }
      for (let i = this.list.length - 1; i >= 0; i--) {
        const m = this.list[i];
        if (Math.abs(m.x - p.x) > 560 || Math.abs(m.y - p.y) > 360) { this.list.splice(i, 1); continue; }
        // dừng khi rào chắn đường tàu hạ
        let stop = false;
        if (game.trainNearCrossing) for (const c of game.closedCrossings) if (Math.hypot(c[0] * TS + 8 - m.x, c[1] * TS + 8 - m.y) < 40) {
          const dx = c[0] * TS + 8 - m.x, dy = c[1] * TS + 8 - m.y;
          const ahead = (m.dir === 2 && dx > 0) || (m.dir === 1 && dx < 0) || (m.dir === 0 && dy > 0) || (m.dir === 3 && dy < 0);
          if (ahead) stop = true;
        }
        if (Math.hypot(m.x - p.x, m.y - p.y) < 22) {
          const dx = p.x - m.x, dy = p.y - m.y;
          const ahead = (m.dir === 2 && dx > 0) || (m.dir === 1 && dx < 0) || (m.dir === 0 && dy > 0) || (m.dir === 3 && dy < 0);
          if (ahead) { stop = true; if (!m.honked) { m.honked = 1; if (Math.random() < 0.5) G.audio.sfx.horn(); } }
        } else m.honked = 0;
        if (stop) continue;
        const vx = [0, -1, 1, 0][m.dir], vy = [1, 0, 0, -1][m.dir];
        const nx = m.x + vx * m.speed * dt, ny = m.y + vy * m.speed * dt;
        const ahead = w.get(Math.floor((nx + vx * 8) / TS), Math.floor((ny + vy * 8) / TS));
        m.turnT -= dt;
        if (!isRoad(ahead)) {
          // rẽ
          const opts = [];
          for (let d = 0; d < 4; d++) { if (d === 3 - m.dir) continue; const t = w.get(Math.floor(m.x / TS) + [0, -1, 1, 0][d], Math.floor(m.y / TS) + [1, 0, 0, -1][d]); if (isRoad(t)) opts.push(d); }
          m.dir = opts.length ? G.pick(opts, Math.random()) : 3 - m.dir;
          m.x = Math.floor(m.x / TS) * TS + 8; m.y = Math.floor(m.y / TS) * TS + 8;
          continue;
        }
        m.x = nx; m.y = ny;
      }
    }
  };

  // ===== Ma quỷ =====
  const GTYPES = {
    matroi: { hp: 12, speed: 70, dmg: 6, reward: 8000, name: 'Ma trơi' },
    aotrang: { hp: 30, speed: 38, dmg: 10, reward: 15000, name: 'Hồn ma áo trắng', teleport: true },
    mada: { hp: 40, speed: 48, dmg: 12, reward: 18000, name: 'Ma da' },
    malai: { hp: 20, speed: 95, dmg: 8, reward: 14000, name: 'Ma lai' },
    nhaptrang: { hp: 60, speed: 42, dmg: 14, reward: 25000, name: 'Quỷ nhập tràng' },
    maxo: { hp: 18, speed: 60, dmg: 7, reward: 10000, name: 'Ma xó' },
    boss_rap: { hp: 300, speed: 40, dmg: 16, reward: 0, name: 'Bóng ma rạp chiếu', boss: true, shoot: 2.2, summon: 'maxo', scale: 1.6 },
    boss_ga: { hp: 320, speed: 45, dmg: 16, reward: 0, name: 'Cô gái sân ga', boss: true, shoot: 2.0, teleport: true, scale: 1.6 },
    boss_thuyquai: { hp: 450, speed: 35, dmg: 20, reward: 0, name: 'Thủy quái Hồ Tây', boss: true, shoot: 1.8, summon: 'mada', scale: 2.2 },
    boss_duongtau: { hp: 380, speed: 50, dmg: 18, reward: 0, name: 'Hồn ma đường tàu', boss: true, shoot: 1.6, summon: 'nhaptrang', scale: 1.8 },
    boss_benhvien: { hp: 420, speed: 42, dmg: 18, reward: 0, name: 'Ma bệnh viện', boss: true, shoot: 1.5, summon: 'maxo', scale: 1.8 },
    boss_malai: { hp: 380, speed: 80, dmg: 16, reward: 0, name: 'Ma lai chúa', boss: true, shoot: 1.7, summon: 'matroi', scale: 2 },
    boss_hoalo: { hp: 650, speed: 40, dmg: 22, reward: 0, name: 'Oan hồn Hỏa Lò', boss: true, shoot: 1.2, summon: 'nhaptrang', scale: 2.2 }
  };
  G.GTYPES = GTYPES;

  G.makeGhost = function (type, x, y, questId) {
    const d = GTYPES[type];
    return { type, x, y, hp: d.hp, maxHp: d.hp, def: d, boss: !!d.boss, scale: d.scale || 1, seed: Math.random() * 10, alpha: 0, hitCd: 0, hurt: 0, stun: 0,
      shootT: d.shoot || 0, summonT: 6, tpT: 3 + Math.random() * 3, quest: questId || null, ang: 0 };
  };

  G.combat = {
    shots: [], orbs: [], salts: [], parts: [], texts: [],
    reset() { this.shots = []; this.orbs = []; this.salts = []; this.parts = []; this.texts = []; },
    text(x, y, s, c) { this.texts.push({ x, y, s, c: c || '#fff', t: 1.2 }); },
    burst(x, y, c, n) { for (let i = 0; i < (n || 10); i++) { const a = Math.random() * 7, v = 30 + Math.random() * 60; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.5 + Math.random() * 0.4, c }); } },

    throwBua(game) {
      const p = game.player;
      if (p.mp < 6 || p.cd > 0) { if (p.mp < 6) game.toast('Không đủ linh lực!'); return; }
      p.mp -= 6; p.cd = 0.28;
      let tx, ty, best = 230;
      for (const g of game.ghosts) { const d = G.dist(g.x, g.y - 8, p.x, p.y - 8); if (d < best && g.alpha > 0.3) { best = d; tx = g.x; ty = g.y - 8; } }
      let vx, vy;
      if (tx !== undefined) { const d = Math.max(1, G.dist(tx, ty, p.x, p.y - 8)); vx = (tx - p.x) / d; vy = (ty - (p.y - 8)) / d; }
      else { vx = [0, -1, 1, 0][p.dir]; vy = [1, 0, 0, -1][p.dir]; }
      this.shots.push({ x: p.x, y: p.y - 8, vx: vx * 270, vy: vy * 270, t: 0.9, ang: Math.atan2(vy, vx) });
      G.audio.sfx.throw();
    },
    ringBell(game) {
      const p = game.player;
      if (p.mp < 30 || p.bellCd > 0) { if (p.mp < 30) game.toast('Không đủ linh lực để rung chuông!'); return; }
      p.mp -= 30; p.bellCd = 1.2;
      this.parts.push({ ring: true, x: p.x, y: p.y - 6, r: 4, t: 0.5 });
      for (const g of game.ghosts) {
        const d = G.dist(g.x, g.y, p.x, p.y);
        if (d < 80) { this.damage(game, g, 10); g.stun = g.boss ? 0.8 : 2; const k = (80 - d) / 80 * (g.boss ? 20 : 60); g.x += (g.x - p.x) / Math.max(1, d) * k; g.y += (g.y - p.y) / Math.max(1, d) * k; }
      }
      G.audio.sfx.bell();
    },
    throwSalt(game) {
      const p = game.player;
      if (!(p.inv.gaomuoi > 0)) { game.toast('Hết gạo muối! Mua ở WinMart hoặc cửa hàng tiện lợi.'); return; }
      p.inv.gaomuoi--;
      this.salts.push({ x: p.x, y: p.y - 2, r: 44, t: 7 });
      G.audio.sfx.salt();
    },
    damage(game, g, n) {
      g.hp -= n; g.hurt = 0.2;
      this.text(g.x, g.y - 20, '-' + n, '#ffe060');
      if (g.hp <= 0 && !g.dead) {
        g.dead = true;
        this.burst(g.x, g.y - 8, g.boss ? '#ffe080' : '#c8f0ff', g.boss ? 40 : 14);
        G.audio.sfx.kill();
        const rw = g.def.reward;
        if (rw) { game.player.money += rw; this.text(g.x, g.y - 30, '+' + G.money(rw), '#8aff8a'); }
        game.player.merit = (game.player.merit || 0) + (g.boss ? 50 : 1);
        game.onGhostKilled(g);
      } else G.audio.sfx.hit();
    },

    update(game, dt, solid) {
      const p = game.player;
      // bùa
      for (let i = this.shots.length - 1; i >= 0; i--) {
        const s = this.shots[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
        let hit = false;
        for (const g of game.ghosts) if (!g.dead && g.alpha > 0.3 && G.dist(g.x, g.y - 8 * g.scale, s.x, s.y) < 10 * g.scale) { this.damage(game, g, 10); hit = true; break; }
        if (hit || s.t <= 0 || solid(s.x, s.y + 6)) { this.burst(s.x, s.y, '#f8e080', 5); this.shots.splice(i, 1); }
      }
      // cầu âm khí của boss
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.x += o.vx * dt; o.y += o.vy * dt; o.t -= dt;
        if (G.dist(o.x, o.y, p.x, p.y - 8) < 8 && p.iframe <= 0) { game.hurtPlayer(o.dmg); o.t = 0; }
        if (o.t <= 0) this.orbs.splice(i, 1);
      }
      for (let i = this.salts.length - 1; i >= 0; i--) { const s = this.salts[i]; s.t -= dt; if (s.t <= 0) this.salts.splice(i, 1); }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const q = this.parts[i]; q.t -= dt;
        if (q.ring) q.r += 260 * dt; else { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy *= 0.92; }
        if (q.t <= 0) this.parts.splice(i, 1);
      }
      for (let i = this.texts.length - 1; i >= 0; i--) { const q = this.texts[i]; q.t -= dt; q.y -= 20 * dt; if (q.t <= 0) this.texts.splice(i, 1); }

      // AI ma
      for (let i = game.ghosts.length - 1; i >= 0; i--) {
        const g = game.ghosts[i];
        if (g.dead) { g.alpha -= dt * 2; if (g.alpha <= 0) game.ghosts.splice(i, 1); continue; }
        if (g.fading) { g.alpha -= dt * 0.5; if (g.alpha <= 0) { game.ghosts.splice(i, 1); } continue; }
        g.alpha = Math.min(1, g.alpha + dt * 1.2);
        g.hurt -= dt; g.hitCd -= dt;
        if (g.stun > 0) { g.stun -= dt; continue; }
        let spd = g.def.speed;
        for (const s of this.salts) if (G.dist(s.x, s.y, g.x, g.y) < s.r) { spd *= 0.4; if (!g._saltT || g._saltT <= 0) { this.damage(game, g, 6); g._saltT = 0.5; } }
        if (g._saltT > 0) g._saltT -= dt;
        if (g.dead) continue;
        const dx = p.x - g.x, dy = (p.y - 4) - g.y, d = Math.max(1, Math.hypot(dx, dy));
        g.ang = Math.atan2(dy, dx);
        if (d > 420 && !g.boss && !g.quest) { g.fading = true; continue; }
        // bay xuyên tường (ma) nhưng chậm hơn khi trong tường
        const wob = Math.sin(game.realT * 3 + g.seed) * 0.6;
        const k = d > 12 ? 1 : 0;
        g.x += (dx / d + -dy / d * wob * 0.4) * spd * dt * k;
        g.y += (dy / d + dx / d * wob * 0.4) * spd * dt * k;
        if (g.type === 'matroi' || g.type === 'malai') { g.x += Math.sin(game.realT * 7 + g.seed) * 30 * dt; }
        if (g.def.teleport) { g.tpT -= dt; if (g.tpT <= 0 && d > 60) { g.tpT = 4 + Math.random() * 3; const a = Math.random() * 7; this.burst(g.x, g.y - 8, '#ffffff', 8); g.x = p.x + Math.cos(a) * 70; g.y = p.y + Math.sin(a) * 50; g.alpha = 0.2; } }
        if (g.boss) {
          g.shootT -= dt;
          if (g.shootT <= 0) {
            g.shootT = g.def.shoot * (g.hp < g.maxHp / 2 ? 0.7 : 1);
            const n = g.hp < g.maxHp / 2 ? 12 : 8, off = Math.random();
            for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2 + off; this.orbs.push({ x: g.x, y: g.y - 10, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, t: 3, dmg: 8 }); }
            this.orbs.push({ x: g.x, y: g.y - 10, vx: dx / d * 130, vy: dy / d * 130, t: 3, dmg: 10 });
          }
          if (g.def.summon) { g.summonT -= dt; if (g.summonT <= 0 && game.ghosts.length < 10) { g.summonT = 9; for (let j = 0; j < 2; j++) { const m = G.makeGhost(g.def.summon, g.x + (Math.random() - 0.5) * 60, g.y + (Math.random() - 0.5) * 40, g.quest); m.minion = true; game.ghosts.push(m); } } }
        }
        if (d < 12 * g.scale && g.hitCd <= 0) { g.hitCd = 0.9; game.hurtPlayer(g.def.dmg); }
      }
    },

    draw(ctx, camX, camY, t) {
      for (const s of this.salts) {
        const a = Math.min(1, s.t / 2);
        ctx.strokeStyle = 'rgba(255,255,240,' + (0.7 * a) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.x - camX, s.y - camY, s.r, 0, 7); ctx.stroke();
        for (let i = 0; i < 24; i++) { const an = i / 24 * 7 + t * 0.5; G.px(ctx, 'rgba(255,255,255,' + a + ')', s.x - camX + Math.cos(an) * s.r * 0.8, s.y - camY + Math.sin(an) * s.r * 0.6, 1, 1); }
      }
      for (const s of this.shots) {
        ctx.save(); ctx.translate(Math.round(s.x - camX), Math.round(s.y - camY)); ctx.rotate(s.ang + Math.PI / 2);
        G.px(ctx, '#f8e070', -3, -5, 6, 10); G.px(ctx, '#c82a2a', -1, -3, 2, 6); G.px(ctx, '#c82a2a', -2, -1, 4, 1);
        ctx.restore();
        G.px(ctx, 'rgba(255,230,120,0.5)', s.x - camX - s.vx * 0.01 - 1, s.y - camY - s.vy * 0.01 - 1, 2, 2);
      }
      for (const o of this.orbs) {
        G.px(ctx, '#5a1a6a', o.x - camX - 3, o.y - camY - 3, 7, 7); G.px(ctx, '#c83af0', o.x - camX - 2, o.y - camY - 2, 5, 5); G.px(ctx, '#f8d0ff', o.x - camX - 1, o.y - camY - 1, 2, 2);
      }
      for (const q of this.parts) {
        if (q.ring) { ctx.strokeStyle = 'rgba(255,230,140,' + q.t * 2 + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x - camX, q.y - camY, q.r, 0, 7); ctx.stroke(); }
        else G.px(ctx, q.c, q.x - camX, q.y - camY, 2, 2);
      }
    }
  };
})();
