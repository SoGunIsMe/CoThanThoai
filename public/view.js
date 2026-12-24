'use strict';
/* Vẽ bàn cờ, hàng chờ và diễn trận đánh lên canvas. app.js gán trạng thái, file này chỉ vẽ và dò tọa độ chuột. */
(function () {
  const { BY } = DATA; const COLS = 7; const DY = 0.64; const BENCH = 9;
  const TAU = Math.PI * 2;
  let cv; let g; let W = 0; let H = 0; let w = 60; let ox = 0; let oy = 0; let bg = null; let shake = 0;
  const V = {
    units: null,      // lúc xếp quân: { board: [28], bench: [9] } mỗi ô [tướng, sao, đồ, mã] hoặc null
    fight: null,      // lúc đánh: xem startFight
    fair: null,       // phiên chợ: { slots, t0, open, hover, names }
    own: true,        // đang xem bàn của mình (cho kéo thả)
    drag: null,       // { z, i, x, y }
    hover: null,      // ô đang rê tới khi kéo
    pick: null,       // mã quân đang được chọn để xem thông tin
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };

  /* ---------- Tọa độ ---------- */
  const at = (r, c) => ({ x: ox + (c + (r & 1) * 0.5 + 0.5) * w, y: oy + (r * DY + 0.43) * w });
  const cellAt = (i, flip) => { let r = (i / COLS) | 0; let c = i % COLS; if (flip) { r = 7 - r; c = 6 - c; } return at(r, c); };
  const benchAt = (i) => ({ x: W / 2 + (i - (BENCH - 1) / 2) * w * 0.86, y: oy + (8 * DY + 0.92) * w });
  const slotAt = (z, i) => (z === 'b' ? benchAt(i) : at(4 + ((i / COLS) | 0), i % COLS));

  function resize() {
    const d = Math.min(2, window.devicePixelRatio || 1); const b = cv.parentElement.getBoundingClientRect();
    if (!b.width || !b.height) return;
    W = b.width; H = b.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    const tall = 1.12 + 8 * DY + 1.34; w = Math.min((W - 12) / 8, H / tall); ox = (W - 7.5 * w) / 2; oy = (H - tall * w) / 2 + 1.12 * w;
    paint(d);
  }
  /** Ô gần con trỏ nhất trên nửa bàn mình hoặc hàng chờ. */
  function slot(x, y) {
    let best = null; let bd = 0.62 * w;
    for (const [z, n] of [['f', 28], ['b', BENCH]]) for (let i = 0; i < n; i++) { const p = slotAt(z, i); const d = Math.hypot(p.x - x, (p.y - y) * 1.25); if (d < bd) { bd = d; best = { z, i }; } }
    return best;
  }
  /** Quân dưới con trỏ (kể cả khi bấm vào thân, cao hơn ô). */
  function unitAt(x, y) {
    const list = (V.fight || V.fair ? [...(V.fight ? V.fight.spots : []), ...planSpots().filter((q) => q.z === 'b')] : planSpots()).slice().sort((a, b) => b.y - a.y);
    return list.find((s) => Math.abs(s.x - x) < 0.42 * w * s.k && y < s.y + 0.22 * w && y > s.y - 0.95 * w * s.k) || null;
  }
  function planSpots() {
    const out = []; if (!V.units) return out;
    for (const z of ['f', 'b']) (z === 'f' ? V.units.board : V.units.bench).forEach((u, i) => { if (u) { const p = slotAt(z, i); out.push({ z, i, u, x: p.x, y: p.y, k: size(BY[u[0]]) }); } });
    return out;
  }
  const size = (c) => (c.mob ? { giaolong: 1.75, tran: 1.35, heorung: 1.15, chuot: 0.85, conrong: 0.8 }[c.id] || 1 : [1, 0.98, 1, 1.05, 1.12, 1.2][c.cost]);

  /* ---------- Nền: sơn mài và trống đồng ---------- */
  function paint(d) {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const c = bg.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    let q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#1d1512'); q.addColorStop(1, '#2a1713'); c.fillStyle = q; c.fillRect(0, 0, W, H);
    // vụn vàng của sơn mài
    let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(224,170,80,${0.05 + rnd() * 0.22})`; const z = rnd() * 2.4; c.fillRect(rnd() * W, rnd() * H, z, z * (0.5 + rnd())); }
    const cy = oy + (3.5 * DY + 0.43) * w; const R = 4.75 * w;
    c.save(); c.translate(W / 2, cy); c.scale(1, 0.74);
    c.beginPath(); c.arc(0, w * 0.16, R + w * 0.12, 0, TAU); c.fillStyle = '#0b0706'; c.fill();
    q = c.createRadialGradient(0, 0, w * 0.4, 0, 0, R); q.addColorStop(0, '#5f8a70'); q.addColorStop(0.55, '#3f6a59'); q.addColorStop(1, '#274a40'); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = q; c.fill();
    c.lineWidth = w * 0.07; c.strokeStyle = '#b98a3c'; c.stroke();
    const gold = (a) => `rgba(228,184,98,${a})`; const circ = (r, a, l) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = gold(a); c.lineWidth = l || 1.4; c.stroke(); };
    [0.95, 0.9, 0.7, 0.66, 0.44, 0.4, 0.27].forEach((k) => circ(R * k, 0.42));
    c.fillStyle = gold(0.42); // ngôi sao 14 cánh
    c.beginPath(); for (let i = 0; i < 28; i++) { const r = R * (i % 2 ? 0.07 : 0.24); const a = i * TAU / 28; c.lineTo(Math.sin(a) * r, Math.cos(a) * r); } c.fill();
    for (let i = 0; i < 72; i++) { const a = i * TAU / 72; c.beginPath(); c.moveTo(Math.sin(a) * R * 0.95, Math.cos(a) * R * 0.95); c.lineTo(Math.sin(a + 0.035) * R * 0.905, Math.cos(a + 0.035) * R * 0.905); c.lineTo(Math.sin(a - 0.035) * R * 0.905, Math.cos(a - 0.035) * R * 0.905); c.fill(); }
    for (let i = 0; i < 40; i++) { const a = i * TAU / 40; c.beginPath(); c.arc(Math.sin(a) * R * 0.68, Math.cos(a) * R * 0.68, w * 0.035, 0, TAU); c.fill(); }
    for (let i = 0; i < 14; i++) { // chim Lạc
      c.save(); c.rotate(i * TAU / 14); c.translate(0, -R * 0.8); const u = w * 0.3; c.beginPath(); c.moveTo(-1.5 * u, 0.1 * u); c.lineTo(-0.5 * u, -0.12 * u); c.lineTo(0.1 * u, -0.95 * u); c.lineTo(0.35 * u, -0.1 * u); c.lineTo(1.5 * u, 0.25 * u); c.lineTo(0.4 * u, 0.3 * u); c.lineTo(-0.1 * u, 0.85 * u); c.lineTo(-0.3 * u, 0.22 * u); c.closePath(); c.fillStyle = gold(0.3); c.fill(); c.restore();
    }
    for (let i = 0; i < 20; i++) { const a = i * TAU / 20; c.save(); c.rotate(a); c.translate(0, -R * 0.55); c.beginPath(); c.rect(-w * 0.12, -w * 0.12, w * 0.24, w * 0.24); c.rect(-w * 0.05, -w * 0.05, w * 0.1, w * 0.1); c.strokeStyle = gold(0.28); c.lineWidth = 1.2; c.stroke(); c.restore(); }
    c.restore();
    for (let r = 0; r < 8; r++) for (let k = 0; k < COLS; k++) { const p = at(r, k); hex(c, p.x, p.y, 0.95); c.fillStyle = r < 4 ? 'rgba(40,16,14,.30)' : 'rgba(255,240,205,.13)'; c.fill(); c.strokeStyle = r < 4 ? 'rgba(214,110,84,.36)' : 'rgba(255,231,175,.5)'; c.lineWidth = 1.2; c.stroke(); }
    // hàng chờ: tấm gỗ sơn
    const a = benchAt(0); const b = benchAt(BENCH - 1); c.beginPath(); c.roundRect(a.x - w * 0.52, a.y - w * 0.2, b.x - a.x + w * 1.04, w * 0.52, w * 0.12); c.fillStyle = '#5a1d17'; c.fill(); c.strokeStyle = '#b98a3c'; c.lineWidth = 1.6; c.stroke();
    for (let i = 0; i < BENCH; i++) { const p = benchAt(i); c.beginPath(); c.ellipse(p.x, p.y + w * 0.07, w * 0.35, w * 0.13, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill(); }
  }
  function hex(c, x, y, k) { const s = w * 0.5774 * k; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i + 0.5) * TAU / 6; c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * 0.74); } c.closePath(); }
  function disc(x, y, r, col, a, line) { g.globalAlpha = a; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, r * 0.74), 0, 0, TAU); if (line) { g.strokeStyle = col; g.lineWidth = line; g.stroke(); } else { g.fillStyle = col; g.fill(); } g.globalAlpha = 1; }

  /* ---------- Vẽ 1 quân ---------- */
  function star(x, y, r, col) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10; const q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = '#1b0f0a'; g.lineWidth = 1.2; g.stroke(); }
  function sprite(id, x, y, o) {
    const c = BY[id]; const im = ART.sprite(id); const k = size(c) * (o.s === 3 ? 1.14 : o.s === 2 ? 1.05 : 1); const sw = 1.02 * w * k; const sh = sw * 126 / 116;
    if (!o.flat) disc(x, y + w * 0.05, sw * 0.32, '#000', 0.32 * (o.alpha === undefined ? 1 : o.alpha));
    if (!im.complete || !im.naturalWidth) return sh;
    g.save(); g.globalAlpha = o.alpha === undefined ? 1 : o.alpha; g.translate(x + (o.dx || 0), y + w * 0.1 + (o.dy || 0)); if (o.rot) g.rotate(o.rot); g.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
    g.drawImage(im, -sw / 2, -sh * 0.952, sw, sh); g.restore();
    return sh;
  }
  function bars(x, top, o) {
    const bw = w * 0.8; const bh = Math.max(5, w * 0.085); const x0 = x - bw / 2; let y = top;
    g.fillStyle = '#140b08'; g.fillRect(x0 - 1.5, y - 1.5, bw + 3, bh + (o.mmax ? bh * 0.62 : 0) + 3);
    const all = Math.max(o.max, o.hp + o.sh); const f = bw / all;
    g.fillStyle = o.team ? '#dd4b38' : o.ally ? '#55b8e0' : '#59c34f'; g.fillRect(x0, y, o.hp * f, bh);
    if (o.sh > 0) { g.fillStyle = '#f2f0e6'; g.fillRect(x0 + o.hp * f, y, Math.min(o.sh * f, bw - o.hp * f), bh); }
    g.fillStyle = 'rgba(0,0,0,.5)'; const seg = all > 4000 ? 1000 : 300; for (let v = seg; v < all; v += seg) g.fillRect(x0 + v * f, y, 1, bh);
    y += bh + 1; if (o.mmax) { g.fillStyle = '#4aa3f0'; g.fillRect(x0, y, bw * Math.min(1, o.mana / o.mmax), bh * 0.5); }
    badges(x, top, o.s, o.it, y + bh * 0.7);
  }
  /** Sao và đồ. yi: chỗ vẽ đồ, bỏ trống thì vẽ ngay dưới hàng sao. */
  function badges(x, top, s, it, yi) {
    if (s > 1) for (let i = 0; i < s; i++) star(x + (i - (s - 1) / 2) * w * 0.17, top - w * 0.11, w * 0.095, s === 3 ? '#ffc93a' : '#dfe7ea');
    if (it && it.length) { const y = yi === undefined ? top + w * 0.02 : yi; const z = w * 0.23; it.forEach((id, i) => { const X = x + (i - (it.length - 1) / 2) * z * 1.06 - z / 2; g.fillStyle = '#1b0f0acc'; g.fillRect(X, y, z, z); const im = ART.icon(id); if (im.complete && im.naturalWidth) g.drawImage(im, X + 1, y + 1, z - 2, z - 2); }); }
  }

  /* ---------- Cảnh xếp quân ---------- */
  function drawPlan(now) {
    if (V.own && V.drag) for (let i = 0; i < 28; i++) { const p = slotAt('f', i); hex(g, p.x, p.y, 0.95); g.fillStyle = 'rgba(255,230,160,.13)'; g.fill(); }
    if (V.hover) { const p = slotAt(V.hover.z, V.hover.i); if (V.hover.z === 'f') { hex(g, p.x, p.y, 0.95); g.fillStyle = 'rgba(255,205,90,.5)'; g.fill(); } else disc(p.x, p.y + w * 0.07, w * 0.38, '#ffcd5a', 0.5); }
    for (const s of planSpots().sort((a, b) => a.y - b.y)) {
      const dragging = V.drag && V.drag.z === s.z && V.drag.i === s.i;
      const bob = V.calm ? 0 : Math.sin(now / 420 + s.i * 1.7) * 0.012;
      if (s.u[3] === V.pick) disc(s.x, s.y + w * 0.05, w * 0.46, '#ffd76a', 0.55);
      const h = sprite(s.u[0], s.x, s.y, { s: s.u[1], alpha: dragging ? 0.3 : 1, sy: 1 + bob, sx: 1 - bob });
      if (!dragging) badges(s.x, s.y - h * 0.86, s.u[1], s.u[2]);
    }
    if (V.drag) { const s = planSpots().find((q) => q.z === V.drag.z && q.i === V.drag.i); if (s) sprite(s.u[0], V.drag.x, V.drag.y + w * 0.3, { s: s.u[1], rot: 0.04 }); }
  }

  /* ---------- Phiên chợ: tướng cầm đồ đi vòng quanh trống đồng ---------- */
  function fairSpots(now) {
    const F = V.fair; const n = F.slots.length; const cy = oy + (3.5 * DY + 0.5) * w; const R = 2.95 * w; const spin = V.calm ? 0 : (now - F.t0) / 1000 * 0.24;
    return F.slots.map((s, i) => { const a = i * TAU / n + spin; return { i, s, x: W / 2 + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.74, right: Math.sin(a) > 0 }; });
  }
  function fairAt(x, y) {
    const f = fairSpots(performance.now()).filter((s) => s.s.by === null).sort((a, b) => b.y - a.y).find((s) => Math.abs(s.x - x) < 0.55 * w && y < s.y + 0.32 * w && y > s.y - 1.4 * w);
    return f ? f.i : -1;
  }
  function drawFair(now) {
    for (const p of fairSpots(now).sort((a, b) => a.y - b.y)) {
      const taken = p.s.by !== null; const hot = !taken && V.fair.hover === p.i; const pulse = V.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260 + p.i);
      if (!taken) disc(p.x, p.y + w * 0.05, w * (hot ? 0.58 : 0.5), V.fair.open ? '#ffd76a' : '#f4ecd8', V.fair.open ? 0.35 + 0.25 * pulse : 0.16);
      const h = sprite(p.s.c, p.x, p.y, { s: hot ? 3 : 1, alpha: taken ? 0.28 : 1, flip: p.right, dy: taken || V.calm ? 0 : -Math.abs(Math.sin(now / 170 + p.i)) * w * 0.05 });
      g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = '#1a0d08';
      if (taken) { g.font = `800 ${w * 0.19}px "Segoe UI",system-ui,sans-serif`; g.strokeText(V.fair.names[p.s.by], p.x, p.y - w * 0.35); g.fillStyle = '#ffe08a'; g.fillText(V.fair.names[p.s.by], p.x, p.y - w * 0.35); continue; }
      const z = w * (hot ? 0.5 : 0.42); const y = p.y - h * 0.86 - z; g.beginPath(); g.arc(p.x, y + z / 2, z * 0.68, 0, TAU); g.fillStyle = '#1b0f0ae6'; g.fill(); g.strokeStyle = '#f0b93a'; g.lineWidth = 1.8; g.stroke();
      const im = ART.icon(p.s.it); if (im.complete && im.naturalWidth) g.drawImage(im, p.x - z / 2, y, z, z);
    }
  }

  /* ---------- Cảnh đánh ---------- */
  /** f: gói trận từ server, side: phía của người đang xem (0 đội nhà, 1 đội khách), t0: giờ bắt đầu đánh (giờ máy này) */
  function startFight(f, side, t0, speed) {
    const S = SIM.create([f.A, f.B], { seed: f.seed, stage: f.stage, aug: f.aug, rec: false });
    V.fight = { S, side, flip: side === 1, t0, speed, tf: 0, vis: S.units.map(() => ({})), fx: [], num: [], spots: [], over: false, f };
    catchUp(V.fight, performance.now());
  }
  function catchUp(F, now) {
    const want = Math.max(0, (now - F.t0) * F.speed * SIM.TPS / 1000); const S = F.S;
    if (want - S.t > 30) { S.rec = false; while (!S.over && S.t < want - 2) SIM.step(S); S.ev.length = 0; }
    S.rec = true;
    while (!S.over && S.t < want) { SIM.step(S); for (const e of S.ev) event(F, e, S.t); S.ev.length = 0; }
    F.tf = want; F.over = S.over;
    while (F.vis.length < S.units.length) F.vis.push({ born: S.t });
  }
  const upos = (F, u) => {
    const b = cellAt(u.cell, F.flip); const m = u.mv; if (!m || F.tf >= m.end) return { x: b.x, y: b.y, up: 0 };
    const a = cellAt(m.from, F.flip); const k = Math.max(0, Math.min(1, (F.tf - m.at) / (m.end - m.at)));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, up: m.leap ? Math.sin(k * Math.PI) * w * 0.55 : V.calm ? 0 : Math.abs(Math.sin(k * Math.PI * 2)) * w * 0.06 };
  };
  const CLR = { p: '#ffb06a', m: '#8fd0ff', t: '#ffffff' };
  function event(F, e, t) {
    const vis = (i) => { while (F.vis.length <= i) F.vis.push({ born: t }); return F.vis[i]; };
    if (e.k === 'dmg') { const v = vis(e.v); v.hurt = t; v.hy = e.crit ? 1.6 : 1; if (e.n >= 20 && F.num.length < 46) F.num.push({ u: e.v, t, txt: e.n + (e.crit ? '!' : ''), col: CLR[e.type], r: Math.min(1.5, 0.8 + e.n / 900) * (e.crit ? 1.15 : 1), ox: ((e.n * 37) % 11 - 5) / 14 }); }
    else if (e.k === 'heal') { if (F.num.length < 46) F.num.push({ u: e.v, t, txt: `+${e.n}`, col: '#8ff07a', r: 0.85, ox: 0.25 }); }
    else if (e.k === 'atk') { const v = vis(e.u); v.atk = t; v.at = e.v; if (e.far) F.fx.push({ name: 'bolt', a: e.u, b: e.v, n: e.n, col: shot[F.S.units[e.u].id] || '#ffe9b0', t, small: 1 }); }
    else if (e.k === 'cast') { const u = F.S.units[e.u]; vis(e.u).cast = t; if (u.c.cost >= 3) F.num.push({ u: e.u, t, txt: u.c.sk.n, col: '#ffe08a', r: 0.95, ox: 0, name: 1 }); }
    else if (e.k === 'die') vis(e.v).die = t;
    else if (e.k === 'rise') F.fx.push({ name: 'ring', c: F.S.units[e.v].cell, r: 0, col: '#b79aff', t });
    else if (e.k === 'fx') { if (e.name === 'text') F.num.push({ u: e.u, t, txt: e.txt, col: '#ffd24a', r: 1.05, ox: 0, name: 1 }); else if (e.name === 'lift') vis(e.v).lift = { t, n: e.n }; else F.fx.push({ ...e, t }); if (e.quake || e.name === 'wave') shake = V.calm ? 0 : 1; }
  }
  const shot = { matroi: '#7af0d4', cuoi: '#a8e07a', hotinh: '#ff9ac8', thangio: '#d6fbf6', thanmua: '#9fd4ff', tiendung: '#ffc4da', thienloi: '#fff27a', hangnga: '#eef2ff', thuytinh: '#7fd4f4', diemvuong: '#ff7a5a', auco: '#fff0b8', antiem: '#8fd06a', mychau: '#ffffff', caolo: '#ffe08a', gachincua: '#ffcf5a' };

  function drawFight(F) {
    const S = F.S; const t = F.tf; const order = S.units.map((u, i) => ({ u, i, v: F.vis[i] || {}, p: upos(F, u) })).sort((a, b) => a.p.y - b.p.y);
    F.pos = {}; order.forEach((o) => { F.pos[o.i] = o.p; }); F.spots = [];
    F.fx = F.fx.filter((e) => t - e.t < (LIFE[e.name] ? LIFE[e.name](e) : 10));
    for (const e of F.fx) if (UNDER[e.name]) { const k = (t - e.t) / LIFE[e.name](e); if (k >= 0) UNDER[e.name](e, k, F, t); }
    for (const { u, v, p, i } of order) {
      if (u.dead && (v.die === undefined || t - v.die > 14)) continue;
      const mine = u.team === F.side; const fade = u.dead ? Math.max(0, 1 - (t - v.die) / 14) : 1; const o = { s: u.s, alpha: fade, dy: -p.up };
      const tg = v.at !== undefined && F.pos[v.at]; o.flip = tg ? tg.x > p.x + 2 : F.flip ? u.team === 0 : u.team === 1;
      if (v.atk !== undefined && t - v.atk < 6 && tg) { const k = Math.sin((t - v.atk) / 6 * Math.PI); const d = Math.hypot(tg.x - p.x, tg.y - p.y) || 1; const f = u.c.rg > 2 ? -0.09 : 0.3; o.dx = (tg.x - p.x) / d * k * w * f; o.dy += (tg.y - p.y) / d * k * w * f; }
      if (v.hurt !== undefined && t - v.hurt < 4 && !V.calm) { o.dx = (o.dx || 0) + Math.sin(t * 9) * w * 0.03 * v.hy; o.sx = 1.05; o.sy = 0.95; }
      if (v.cast !== undefined && t - v.cast < 10) { const k = Math.sin((t - v.cast) / 10 * Math.PI); o.sx = 1 + 0.14 * k; o.sy = 1 + 0.18 * k; disc(p.x, p.y + w * 0.05, w * (0.3 + 0.3 * k), '#ffd76a', 0.5 * k); }
      if (v.lift && t - v.lift.t < v.lift.n + 3) o.dy -= Math.sin(Math.min(1, (t - v.lift.t) / v.lift.n) * Math.PI) * w * 1.1;
      if (u.down) { o.rot = 1.35; o.alpha = 0.45; }
      if (u.dead) { o.rot = (t - v.die) * 0.05; o.sy = 1 - (t - v.die) * 0.03; }
      if (u.u !== null && u.u === V.pick) disc(p.x, p.y + w * 0.05, w * 0.46, '#ffd76a', 0.5);
      const h = sprite(u.id, p.x, p.y, o); if (u.dead) continue;
      F.spots.push({ sim: u, x: p.x, y: p.y, k: size(u.c), u: [u.id, u.s, u.it, u.u] });
      if (u.stun > S.t && !u.down) for (let q = 0; q < 3; q++) { const a = t * 0.3 + q * TAU / 3; star(p.x + Math.cos(a) * w * 0.24, p.y - h * 0.8 + Math.sin(a) * w * 0.07 + o.dy, w * 0.06, '#ffe35a'); }
      if (!u.down) bars(p.x, p.y - h * 0.9 - w * 0.02 + Math.min(0, o.dy), { hp: u.hp, max: u.max, sh: sum(u.sh), mana: u.mana, mmax: u.mmax < 9999 ? u.mmax : 0, s: u.s, it: u.it, team: mine ? 0 : 1 });
      else { g.fillStyle = '#cdb8ff'; g.font = `700 ${w * 0.17}px "Segoe UI",sans-serif`; g.textAlign = 'center'; g.fillText('Hồi sinh…', p.x, p.y - w * 0.5); }
    }
    for (const e of F.fx) if (OVER[e.name]) { const k = (t - e.t) / LIFE[e.name](e); if (k >= 0) OVER[e.name](e, k, F, t); }
    F.num = F.num.filter((n) => t - n.t < 18);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const n of F.num) {
      const p = F.pos[n.u]; if (!p) continue; const k = (t - n.t) / 18; const y = p.y - w * (n.name ? 1.15 : 0.72) - k * w * 0.5;
      g.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1; g.font = `800 ${w * 0.21 * n.r}px "Segoe UI",system-ui,sans-serif`; g.lineWidth = 3.4; g.strokeStyle = '#1a0d08'; g.strokeText(n.txt, p.x + n.ox * w, y); g.fillStyle = n.col; g.fillText(n.txt, p.x + n.ox * w, y);
    }
    g.globalAlpha = 1;
  }
  const sum = (a) => { let n = 0; for (const s of a) n += s.v; return n; };

  /* ---------- Hiệu ứng chiêu. k chạy 0..1 trong đời hiệu ứng ---------- */
  const secs = (e) => (e.s || 3) * SIM.TPS;
  const LIFE = { bolt: (e) => e.n || 6, lob: (e) => e.n, ring: () => 12, boom: () => 13, claw: () => 8, slash: () => 8, rain: secs, gust: () => 14, chain: () => 14, coil: () => 18, roots: () => 22, castle: secs, bite: () => 9, cloud: secs, thunder: () => 8, zap: () => 6, aura: secs, flame: () => 9, mountain: (e) => e.n, wave: (e) => e.n + 6, breath: () => 16, mark: (e) => e.n + 4 };
  const mix = (a, b, k) => a + (b - a) * k; const C = (F, c) => cellAt(c, F.flip); const U = (F, i) => F.pos[i] || C(F, F.S.units[i].cell);
  const zig = (x1, y1, x2, y2, t) => { g.beginPath(); g.moveTo(x1, y1); for (let i = 1; i < 7; i++) { const k = i / 7; const s = Math.sin(i * 12.9 + Math.floor(t) * 7.1) * w * 0.16; g.lineTo(mix(x1, x2, k) + s, mix(y1, y2, k) + s * 0.5); } g.lineTo(x2, y2); g.strokeStyle = '#fff6b0'; g.lineWidth = w * 0.1; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.04; g.stroke(); };
  const heading = (F, e) => { const a = U(F, e.a); const c = C(F, e.c); const d = Math.hypot(c.x - a.x, (c.y - a.y) / 0.74) || 1; return { a, dx: (c.x - a.x) / d, dy: (c.y - a.y) / d }; };
  const UNDER = {
    ring(e, k, F) { const p = C(F, e.c); disc(p.x, p.y, w * (0.35 + (e.r + 0.35) * k), e.col, 1 - k, w * 0.1 * (1 - k) + 1); disc(p.x, p.y, w * (0.35 + (e.r + 0.35) * k), e.col, 0.22 * (1 - k)); },
    cloud(e, k, F, t) { const p = C(F, e.c); const a = Math.min(1, (1 - k) * 4) * 0.3; for (let i = 0; i < 12; i++) { const q = i * 2.4 + t * 0.01; const r = w * (0.5 + (i % 4) * 0.55); disc(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r * 0.7 - w * 0.05, w * (0.5 + 0.1 * Math.sin(t * 0.12 + i)), i % 2 ? '#8fc23a' : '#5a9a3a', a); } },
    roots(e, k, F) { const p = C(F, e.c); const a = 1 - Math.max(0, k - 0.7) / 0.3; g.globalAlpha = a; g.strokeStyle = '#7f5832'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const q = i * TAU / 9; const r = w * (0.6 + (i % 3) * 0.22); const x = p.x + Math.cos(q) * r; const y = p.y + Math.sin(q) * r * 0.74; const h = Math.min(1, k * 5) * w * 0.42; g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(x, y + w * 0.08); g.quadraticCurveTo(x + w * 0.1, y - h * 0.5, x - w * 0.04, y - h); g.stroke(); } g.globalAlpha = 1; },
    aura(e, k, F, t) { const p = U(F, e.u); if (F.S.units[e.u].dead) return; disc(p.x, p.y, w * (0.55 + 0.05 * Math.sin(t * 0.4)), e.col, 0.42); disc(p.x, p.y, w * 0.62, e.col, 0.8, 2.4); },
    castle(e, k, F, t) { const p = C(F, e.c); const a = Math.min(1, k * 8, (1 - k) * 6); disc(p.x, p.y, w * 2.25, '#ff9ac0', 0.2 * a); disc(p.x, p.y, w * 2.25 * ((t % 20) / 20), '#ffd1e0', 0.7 * a * (1 - (t % 20) / 20), 3); },
    flame(e, k, F) { const p = U(F, e.u); for (let i = 0; i < 14; i++) { const q = i * TAU / 14; const r = w * mix(0.4, 2.2, k); disc(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r * 0.74 - w * 0.1, w * 0.28 * (1 - k * 0.6), i % 2 ? '#ff7a2a' : '#ffc83a', 0.75 * (1 - k)); } },
  };
  const OVER = {
    bolt(e, k, F) {
      const a = U(F, e.a); const b = U(F, e.b); const x = mix(a.x, b.x, k); const y = mix(a.y, b.y, k) - w * 0.42 - (e.small ? 0 : Math.sin(k * Math.PI) * w * 0.18); const r = w * (e.big ? 0.2 : e.small ? 0.085 : 0.13);
      g.strokeStyle = e.col; g.globalAlpha = 0.4; g.lineWidth = r * 1.3; g.lineCap = 'round'; const q = Math.max(0, k - 0.25); g.beginPath(); g.moveTo(mix(a.x, b.x, q), mix(a.y, b.y, q) - w * 0.42); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1;
      if (e.art === 'tim') { g.font = `${w * 0.36}px "Segoe UI Emoji",sans-serif`; g.fillStyle = e.col; g.beginPath(); const z = w * 0.13; g.moveTo(x, y + z); g.bezierCurveTo(x - z * 2, y - z * 0.3, x - z, y - z * 1.6, x, y - z * 0.4); g.bezierCurveTo(x + z, y - z * 1.6, x + z * 2, y - z * 0.3, x, y + z); g.fill(); return; }
      if (e.art === 'ten' || e.art === 'cua' || e.art === 'long' || e.art === 'la') { g.save(); g.translate(x, y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.beginPath(); g.ellipse(0, 0, w * 0.19, w * (e.art === 'ten' ? 0.04 : 0.075), 0, 0, TAU); g.fillStyle = e.col; g.fill(); g.strokeStyle = '#1a0d08'; g.lineWidth = 1.2; g.stroke(); g.restore(); return; }
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = e.col; g.fill(); g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); g.fillStyle = '#fff'; g.fill();
    },
    lob(e, k, F) { const a = U(F, e.a); const b = C(F, e.c); const x = mix(a.x, b.x, k); const y = mix(a.y, b.y, k) - w * 0.4 - Math.sin(k * Math.PI) * w * 0.9; g.save(); g.translate(x, y); g.rotate(k * 9); g.beginPath(); g.arc(0, 0, w * 0.2, 0, TAU); g.fillStyle = '#2f8a3c'; g.fill(); g.strokeStyle = '#143f1a'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.ellipse(0, 0, w * 0.08, w * 0.2, 0, 0, TAU); g.stroke(); g.restore(); },
    boom(e, k, F) { const p = C(F, e.c); disc(p.x, p.y, w * (e.r + 0.6) * Math.min(1, k * 2.2), e.col, 0.5 * (1 - k)); disc(p.x, p.y, w * (e.r + 0.6) * Math.min(1, k * 2.2), '#fff', 0.8 * (1 - k), 3); g.fillStyle = e.col; for (let i = 0; i < 12; i++) { const q = i * 2.39; const r = w * (e.r + 0.7) * k; g.globalAlpha = 1 - k; g.fillRect(p.x + Math.cos(q) * r - 3, p.y + Math.sin(q) * r * 0.7 - Math.sin(k * Math.PI) * w * (0.3 + (i % 3) * 0.15) - 3, w * 0.09, w * 0.09); } g.globalAlpha = 1; },
    claw(e, k, F) { const p = C(F, e.c); g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = w * 0.06; g.lineCap = 'round'; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(p.x + i * w * 0.16 + w * 0.2, p.y - w * 0.8); g.lineTo(p.x + i * w * 0.16 + w * 0.2 - w * 0.42 * Math.min(1, k * 2), p.y - w * 0.8 + w * 0.75 * Math.min(1, k * 2)); g.stroke(); } g.globalAlpha = 1; },
    slash(e, k, F) { const p = C(F, e.c); const r = w * (e.big ? 1.15 : 0.62); g.globalAlpha = 1 - k; g.strokeStyle = e.big ? '#ffd76a' : '#eaffd8'; g.lineWidth = w * (e.big ? 0.2 : 0.1) * (1 - k * 0.6); g.lineCap = 'round'; g.beginPath(); g.arc(p.x, p.y - w * 0.3, r, -2.6 + k * 1.6, -1.2 + k * 3.2); g.stroke(); g.globalAlpha = 1; },
    rain(e, k, F, t) { const all = e.all; const p = all ? { x: W / 2, y: oy + 2.6 * w } : C(F, e.c); const rx = all ? 4 * w : w * 2.3; const ry = all ? 2.9 * w : w * 1.6; const a = Math.min(1, k * 8, (1 - k) * 6); g.strokeStyle = '#a8d8ff'; g.lineWidth = 1.8; g.globalAlpha = 0.6 * a; g.beginPath(); for (let i = 0; i < (all ? 90 : 34); i++) { const x = p.x + (((i * 73) % 100) / 50 - 1) * rx; const y = p.y - ry + ((((i * 41) % 100) / 100 + t * 0.09) % 1) * ry * 2; g.moveTo(x, y); g.lineTo(x - w * 0.06, y + w * 0.24); } g.stroke(); g.globalAlpha = 1; },
    gust(e, k, F) { const h = heading(F, e); g.strokeStyle = e.col || '#dffaf4'; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const d = (k * (e.len + 0.6) - i * 0.28) * w; if (d < 0) continue; g.globalAlpha = (1 - k) * (1 - i * 0.2); g.lineWidth = w * 0.08; g.beginPath(); g.ellipse(h.a.x + h.dx * d, h.a.y + h.dy * d - w * 0.35 + i * 3, w * (0.42 - i * 0.05), w * 0.17, k * 14 + i, 0, 5); g.stroke(); } g.globalAlpha = 1; },
    chain(e, k, F) { const a = U(F, e.a); const b = U(F, e.b); g.globalAlpha = 1 - k * k; g.strokeStyle = '#1a0d08'; g.lineWidth = w * 0.11; g.beginPath(); g.moveTo(a.x, a.y - w * 0.35); g.lineTo(b.x, b.y - w * 0.35); g.stroke(); g.strokeStyle = e.col; g.lineWidth = w * 0.06; g.setLineDash([w * 0.13, w * 0.06]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; },
    coil(e, k, F) { const p = C(F, e.c); g.globalAlpha = Math.min(1, (1 - k) * 3); g.strokeStyle = '#3d9a8a'; g.lineWidth = w * 0.1; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(p.x, p.y - w * (0.12 + i * 0.2), w * 0.36, w * 0.12, 0, 0, TAU * Math.min(1, k * 4)); g.stroke(); } g.globalAlpha = 1; },
    castle(e, k, F) { const p = C(F, e.c); const h = Math.min(1, k * 6); const a = Math.min(1, (1 - k) * 5); g.save(); g.globalAlpha = a * 0.92; g.translate(p.x, p.y + w * 0.1); g.scale(w / 60, w / 60 * h); g.strokeStyle = '#5a1d3a'; g.lineWidth = 2; for (const [y, s] of [[0, 1], [-26, 0.72], [-48, 0.48]]) { g.fillStyle = '#ffe9f2'; g.beginPath(); g.rect(-22 * s, y - 18, 44 * s, 18); g.fill(); g.stroke(); g.fillStyle = '#d8486e'; g.beginPath(); g.moveTo(-36 * s, y - 14); g.quadraticCurveTo(-14 * s, y - 20, 0, y - 34); g.quadraticCurveTo(14 * s, y - 20, 36 * s, y - 14); g.closePath(); g.fill(); g.stroke(); } g.restore(); g.globalAlpha = 1; },
    bite(e, k, F) { const p = C(F, e.c); const o = (1 - Math.min(1, k * 2.2)) * w * 0.55; g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4; g.fillStyle = '#fff'; g.strokeStyle = '#1a0d08'; g.lineWidth = 1.6; for (const d of [-1, 1]) { g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(p.x + (i - 4) * w * 0.12, p.y - w * 0.4 + d * (o + (i % 2 ? 0 : w * 0.2))); g.closePath(); g.fill(); g.stroke(); } g.globalAlpha = 1; },
    thunder(e, k, F, t) { const p = U(F, e.v); g.globalAlpha = 1 - k; zig(p.x + w * 0.3, p.y - w * 3.2, p.x, p.y - w * 0.1, t); disc(p.x, p.y, w * 0.7 * k + 4, '#fff6b0', 0.8 * (1 - k)); g.globalAlpha = 1; },
    zap(e, k, F, t) { const a = U(F, e.a); const b = U(F, e.b); g.globalAlpha = 1 - k; zig(a.x, a.y - w * 0.4, b.x, b.y - w * 0.4, t); g.globalAlpha = 1; },
    mountain(e, k, F) { const p = C(F, e.c); disc(p.x, p.y, w * 2.3 * k, '#000', 0.3); const y = p.y - (1 - k * k) * w * 4.5; g.save(); g.translate(p.x, y + w * 0.3); g.scale(w / 50, w / 50); g.strokeStyle = '#1a0d08'; g.lineWidth = 2; g.fillStyle = '#7f8f7a'; g.beginPath(); g.moveTo(-62, 0); g.lineTo(-30, -52); g.lineTo(-16, -34); g.lineTo(6, -86); g.lineTo(28, -40); g.lineTo(40, -54); g.lineTo(64, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#4f8a4a'; g.beginPath(); g.ellipse(0, 0, 60, 10, 0, 0, TAU); g.fill(); g.fillStyle = '#f4f4ea'; g.beginPath(); g.moveTo(6, -86); g.lineTo(-4, -62); g.lineTo(5, -67); g.lineTo(15, -62); g.closePath(); g.fill(); g.restore(); },
    wave(e, k, F) { const up = (e.team === 0) !== F.flip; const y = up ? mix(oy + 5.6 * w, oy - 0.6 * w, k) : mix(oy - 0.6 * w, oy + 5.6 * w, k); g.globalAlpha = 0.72 * Math.min(1, (1 - k) * 5); for (let j = 0; j < 2; j++) { g.fillStyle = j ? '#8fdcf4' : '#2f86bd'; g.beginPath(); const x0 = ox - w * 0.6; const x1 = ox + 8.1 * w; const h = w * (j ? 0.34 : 0.85); g.moveTo(x0, y + (up ? h : -h)); for (let i = 0; i <= 16; i++) g.lineTo(mix(x0, x1, i / 16), y + Math.sin(i * 1.3 + k * 20) * w * 0.14); g.lineTo(x1, y + (up ? h : -h)); g.closePath(); g.fill(); } g.globalAlpha = 1; },
    breath(e, k, F) { const h = heading(F, e); const len = w * (e.len + 0.4) * Math.min(1, k * 2.4); g.save(); g.globalAlpha = 0.8 * Math.min(1, (1 - k) * 2.4); g.lineCap = 'round'; for (const [c, z] of [['#1f7a6a', 1.7], ['#4fd0a8', 1.15], ['#e0fff0', 0.45]]) { g.strokeStyle = c; g.lineWidth = w * z; g.beginPath(); g.moveTo(h.a.x + h.dx * w * 0.6, h.a.y + h.dy * w * 0.6 - w * 0.25); g.lineTo(h.a.x + h.dx * len, h.a.y + h.dy * len - w * 0.25); g.stroke(); } g.restore(); },
    mark(e, k, F) { const p = U(F, e.v); const s = w * 0.3 * Math.min(1, k * 3); g.globalAlpha = Math.min(1, (1 - k) * 3); g.strokeStyle = '#1a0d08'; g.lineWidth = w * 0.17; g.lineCap = 'round'; const X = () => { g.beginPath(); g.moveTo(p.x - s, p.y - w * 0.45 - s); g.lineTo(p.x + s, p.y - w * 0.45 + s); if (k > 0.35) { g.moveTo(p.x + s, p.y - w * 0.45 - s); g.lineTo(p.x - s, p.y - w * 0.45 + s); } g.stroke(); }; X(); g.strokeStyle = '#ff4a3a'; g.lineWidth = w * 0.09; X(); g.globalAlpha = 1; },
  };

  function draw(now) {
    if (!W || !bg) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.restore();
    g.save();
    if (shake > 0.02) { g.translate(Math.sin(now * 0.09) * shake * w * 0.07, Math.cos(now * 0.11) * shake * w * 0.05); shake *= 0.9; }
    if (V.fight || V.fair) {
      if (V.fight) { catchUp(V.fight, now); drawFight(V.fight); } else drawFair(now);
      if (V.units) { const b = V.units; V.units = { board: [], bench: b.bench }; drawPlan(now); V.units = b; }
    } else drawPlan(now);
    g.restore();
  }

  window.VIEW = Object.assign(V, {
    init(el) { cv = el; g = cv.getContext('2d'); new ResizeObserver(resize).observe(cv.parentElement); resize(); },
    draw, slot, unitAt, startFight, fairAt, benchSpots: () => planSpots().filter((s) => s.z === 'b'), slotAt, scale: () => w,
  });
})();
