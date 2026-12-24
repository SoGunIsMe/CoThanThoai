/*
 * Bộ đánh trận. Chạy y hệt nhau ở server và trình duyệt:
 *   - chỉ dùng + - * / và số ngẫu nhiên có hạt giống, không dùng Math.sin/pow/random hay giờ máy
 *   - server chạy một mạch để biết kết quả, trình duyệt chạy từng nhịp để vẽ
 *
 *   const S = SIM.create([doiNha, doiKhach], { seed, stage, rec, aug: [loiNha, loiKhach] })
 *   while (!S.over) SIM.step(S)      // S.win = 0 | 1 | -1 (hòa)
 *
 * Mỗi quân đầu vào: { c: tướng, s: sao, it: [đồ], r: 0..3 (0 là hàng đầu), k: cột 0..6, u: mã quân }
 * Bàn 8 hàng x 7 cột, hàng lẻ lệch phải nửa ô. Đội 0 ở hàng 4-7, đội 1 ở hàng 0-3.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./data.js')); else root.SIM = make(root.DATA);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const TPS = 20; const ROWS = 8; const COLS = 7; const N = ROWS * COLS;
  const STEP = 7;               // số nhịp để đi 1 ô
  const OVERTIME = 26 * TPS;    // quá giờ: ai cũng đánh mạnh và nhanh hơn dần
  const LIMIT = 42 * TPS;
  const sec = (s) => Math.round(s * TPS);

  /* ---------- Lưới lục giác ---------- */
  const DIST = new Uint8Array(N * N);
  const NEAR = [];
  {
    const q = (i) => (i % COLS) - ((((i / COLS) | 0) - (((i / COLS) | 0) & 1)) >> 1);
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const dq = q(a) - q(b); const dr = ((a / COLS) | 0) - ((b / COLS) | 0);
      DIST[a * N + b] = (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
    }
    for (let a = 0; a < N; a++) { NEAR.push([]); for (let b = 0; b < N; b++) if (DIST[a * N + b] === 1) NEAR[a].push(b); }
  }
  const dist = (a, b) => DIST[a * N + b];
  // Tọa độ phẳng để tính đường thẳng (đơn vị: bề rộng 1 ô)
  const px = (i) => (i % COLS) + (((i / COLS) | 0) & 1) * 0.5;
  const py = (i) => ((i / COLS) | 0) * 0.866;
  const toCell = (team, r, k) => (team === 0 ? (4 + r) * COLS + k : (3 - r) * COLS + (6 - k));

  function rand(S) {
    S.seed = (S.seed + 0x6d2b79f5) >>> 0;
    let t = S.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ev = (S, e) => { if (S.rec) S.ev.push(e); };

  /* ---------- Hệ tộc ---------- */
  /** Đếm tướng khác nhau theo hệ. augs: danh sách lõi, Ấn cộng thêm vào hệ đã có ít nhất 1 tướng. */
  function traitCount(units, augs) {
    const seen = new Set(); const n = {};
    for (const u of units) {
      if (seen.has(u.c)) continue;
      seen.add(u.c);
      for (const t of D.BY[u.c].t) n[t] = (n[t] || 0) + 1;
    }
    for (const id of augs || []) { const a = D.aug(id); if (a.t && n[a.t]) n[a.t] += a.tr; }
    return n;
  }
  const traitLevel = (t, n) => { let l = 0; for (const a of D.TRAITS[t].at) if (n >= a) l++; return l; };

  /* ---------- Tạo quân ---------- */
  function makeUnit(S, team, d, cell) {
    const c = D.BY[d.c]; const s = d.s || 1;
    const u = {
      i: S.units.length, u: d.u === undefined ? null : d.u, team, id: c.id, c, s, cell, it: d.it || [], mob: !!c.mob, summon: !!d.summon,
      hp: 0, max: 0, sh: [], mana: c.m[0], mmax: c.m[1], bad: c.ad * D.STAR.ad[s - 1],
      perm: { adp: 0, asp: 0, ap: 0, ar: 0, mr: 0, cc: 25, cd: 40, ls: 0, amp: 0, dr: 0, pen: 0, heal: 0 },
      mods: [], dots: [], fx: {}, T: {}, dirty: true,
      AD: 0, AS: 0, AP: 0, AR: 0, MR: 0, amp: 0, dr: 0, ls: 0, heal: 0,
      mv: null, tg: null, cd: 0, stun: 0, cast: 0, casts: 0, atks: 0, wait: 0, moon: 0,
      dead: false, down: 0, revived: false, once: {}, stack: 0, dealt: 0, healed: 0, took: 0,
    };
    let hp = c.hp * D.STAR.hp[s - 1];
    for (const id of u.it) {
      const it = D.ITEM[id];
      for (const k in it.st) {
        if (k === 'hp') hp += it.st.hp; else if (k === 'mana') u.mana += it.st.mana; else u.perm[k] += it.st[k];
      }
      u.fx[id] = (u.fx[id] || 0) + 1;
    }
    if (u.fx.cungthantoc) u.perm.cc += 10 * u.fx.cungthantoc;
    if (u.fx.giengtien) u.mmax = Math.max(20, u.mmax - 15 * u.fx.giengtien);
    if (u.fx.kimquy) u.perm.dr += 8;
    u.max = Math.round(hp); u.hp = u.max;
    u.mana = Math.min(u.mana, u.mmax);
    S.units.push(u);
    S.occ[cell] = u;
    return u;
  }
  function applyTraits(S, u) {
    for (const t of u.c.t) {
      const l = S.lv[u.team][t] || 0; if (!l) continue;
      const v = D.TRAITS[t].v; const g = (k) => v[k][l - 1];
      u.T[t] = l;
      if (t === 'lac') { shield(S, u, u, u.max * g('s') / 100, 8, true); u.perm.amp += g('a'); }
      else if (t === 'son') u.perm.asp += g('a');
      else if (t === 'tien') u.perm.dr += g('r');
      else if (t === 'yeu') u.perm.ls += g('l');
      else if (t === 'ho') { u.perm.ar += g('a'); u.perm.mr += g('a'); }
      else if (t === 'dung') { const m = Math.round(u.max * g('h') / 100); u.max += m; u.hp += m; }
      else if (t === 'xa') u.perm.adp += g('a');
      else if (t === 'phap') u.perm.ap += g('a');
      else if (t === 'thich') { u.perm.cc += g('c'); u.perm.cd += g('d'); }
      else if (t === 'thuoc') u.perm.heal += g('p');
    }
    if (S.lv[u.team].tien) u.mana = Math.min(u.mmax, u.mana + D.TRAITS.tien.v.m[S.lv[u.team].tien - 1]);
  }

  /** Lõi có tác dụng trong trận. */
  function applyAugs(S, u) {
    if (u.mob) return;
    const row = u.team === 0 ? ((u.cell / COLS) | 0) - 4 : 3 - ((u.cell / COLS) | 0);
    const give = (a) => {
      for (const k in a.st || {}) u.perm[k] += a.st[k];
      if (a.hp) { const m = Math.round(u.max * a.hp / 100); u.max += m; u.hp += m; }
    };
    let cut = 0; let mana = 0;
    for (const id of S.aug[u.team]) {
      const a = D.aug(id); give(a);
      if (a.front && row < 2) give(a.front);
      if (a.back && row >= 2) give(a.back);
      if (a.team) u.perm.amp += a.team * Object.values(S.lv[u.team]).filter((l) => l > 0).length;
      cut += a.mcut || 0; mana += a.mana || 0;
    }
    if (cut) u.mmax = Math.max(20, Math.round(u.mmax * (1 - cut / 100)));
    u.mana = Math.min(u.mmax, u.mana + mana);
    for (const id of S.aug[u.team]) { const a = D.aug(id); if (a.sh) shield(S, u, u, u.max * a.sh / 100, 8, true); }
  }

  function create(teams, opt) {
    const S = {
      t: 0, seed: (opt.seed >>> 0) || 1, stage: opt.stage || 2, rec: !!opt.rec, ev: [], units: [], occ: new Array(N).fill(null),
      q: [], order: [], lv: [{}, {}], over: false, win: -1, loot: [0, 0], cnt: [{}, {}],
      aug: [(opt.aug && opt.aug[0]) || [], (opt.aug && opt.aug[1]) || []], rez: [0, 0], rally: [0, 0],
    };
    for (let t = 0; t < 2; t++) for (const id of S.aug[t]) { S.rez[t] += D.aug(id).rez || 0; S.rally[t] += D.aug(id).rally || 0; }
    teams.forEach((list, team) => {
      S.cnt[team] = traitCount(list, S.aug[team]);
      for (const t in S.cnt[team]) S.lv[team][t] = traitLevel(t, S.cnt[team][t]);
      for (const d of list) makeUnit(S, team, d, toCell(team, d.r, d.k));
    });
    for (const u of S.units) { applyTraits(S, u); applyAugs(S, u); }
    for (const u of S.units) recalc(u);
    // Thứ tự hành động xáo ngẫu nhiên để không đội nào được lợi
    S.order = S.units.slice();
    for (let i = S.order.length - 1; i > 0; i--) { const j = Math.floor(rand(S) * (i + 1)); const x = S.order[i]; S.order[i] = S.order[j]; S.order[j] = x; }
    for (const u of S.units) {
      if (u.fx.guongdong) for (const v of S.units) if (v.team === u.team && dist(u.cell, v.cell) <= 1) shield(S, u, v, v.max * 0.2 * u.fx.guongdong, 10, true);
      if (u.c.t.includes('thich')) later(S, 8 + (u.i % 3) * 2, () => leapBack(S, u));
    }
    for (const u of S.units) u.max0 = u.max;
    return S;
  }

  /* ---------- Chỉ số ---------- */
  const mod = (S, u, k, v, s) => { if (u.dead) return; u.mods.push({ k, v, until: S.t + sec(s) }); u.dirty = true; };
  const grow = (u, k, v) => { u.perm[k] += v; u.dirty = true; };
  function recalc(u) {
    const p = u.perm; let adp = p.adp; let asp = p.asp; let ap = p.ap; let ar = u.c.ar + p.ar; let mr = u.c.mr + p.mr; let amp = p.amp; let dr = p.dr; let shred = 0; let mshred = 0; let cut = 0;
    for (const m of u.mods) {
      if (m.k === 'asp') asp += m.v; else if (m.k === 'adp') adp += m.v; else if (m.k === 'ap') ap += m.v; else if (m.k === 'def') { ar += m.v; mr += m.v; }
      else if (m.k === 'dr') dr += m.v; else if (m.k === 'weak') amp -= m.v; else if (m.k === 'shred') shred = Math.max(shred, m.v); else if (m.k === 'mshred') mshred = Math.max(mshred, m.v); else if (m.k === 'cut') cut = 50;
    }
    u.AD = u.bad * (1 + adp / 100);
    u.AS = Math.min(4, u.c.as * Math.max(0.3, 1 + asp / 100));
    u.AP = 100 + ap;
    u.AR = Math.max(0, ar * (1 - shred / 100)); u.MR = Math.max(0, mr * (1 - mshred / 100));
    u.amp = Math.max(-80, amp); u.dr = Math.min(75, dr); u.ls = p.ls; u.heal = p.heal; u.cut = cut;
    u.dirty = false;
  }

  /* ---------- Gây sát thương, hồi máu ---------- */
  const alive = (u) => !!u && !u.dead && !u.down;
  function hit(S, src, v, amt, type, o) {
    o = o || {};
    if (!alive(v) || amt <= 0) return 0;
    let crit = false;
    if (src) {
      if (src.dirty) recalc(src);
      amt *= 1 + src.amp / 100;
      if ((o.atk || (o.skill && src.T.thich)) && rand(S) * 100 < src.perm.cc) { crit = true; amt *= 1 + src.perm.cd / 100; }
    }
    if (v.dirty) recalc(v);
    if (S.t > OVERTIME) amt *= 1 + (S.t - OVERTIME) / (5 * TPS);
    const raw = amt;
    if (type === 'p') amt *= 100 / (100 + v.AR * (src && src.fx.nothan ? 0.6 : 1));
    else if (type === 'm') amt *= 100 / (100 + v.MR);
    amt *= 1 - v.dr / 100;
    let left = amt;
    while (left > 0 && v.sh.length) {
      const s = v.sh[0];
      if (s.v > left) { s.v -= left; left = 0; } else { left -= s.v; v.sh.shift(); }
    }
    v.hp -= left; v.took += amt;
    if (src) { src.dealt += amt; if (src.ls && !o.dot) heal(S, src, src, amt * src.ls / 100, true); }
    if (v.mmax < 9999 && !v.cast) v.mana = Math.min(v.mmax, v.mana + Math.min(15, raw * 0.01 + left * 0.05));
    if (!o.quiet) ev(S, { k: 'dmg', v: v.i, n: Math.round(amt), type, crit });
    if (v.hp <= 0) { kill(S, src, v); return amt; }
    lowHp(S, v);
    if (o.atk && src) {
      if (v.fx.kimquy) hit(S, v, src, 45 * v.fx.kimquy, 'm', { dot: true });
      if (v.fx.vongdong) stackVong(v);
    }
    return amt;
  }
  function stackVong(u) { if (u.stack < 25) { u.stack++; grow(u, 'amp', u.fx.vongdong); } }
  function lowHp(S, v) {
    const h = v.hp / v.max;
    if (h < 0.5) {
      if (v.fx.giapsat && !v.once.gs) { v.once.gs = 1; shield(S, v, v, v.max * 0.3, 8, true); }
      if (v.fx.ruavang && !v.once.rv) { v.once.rv = 1; shield(S, v, v, v.max * 0.2, 8, true); v.mana = Math.min(v.mmax, v.mana + 40); }
    }
    if (h < 0.4 && v.fx.huyetdao && !v.once.hd) { v.once.hd = 1; heal(S, v, v, v.max * 0.25, true); }
  }
  function heal(S, src, v, amt, raw) {
    if (!alive(v)) return;
    if (!raw && src) amt *= 1 + src.heal / 100;
    if (v.dirty) recalc(v);
    if (v.cut) amt *= 0.5;
    if (S.t > OVERTIME) amt *= 0.4;
    const n = Math.min(amt, v.max - v.hp);
    if (n <= 0) return;
    v.hp += n; if (src) src.healed += n;
    if (n >= 25) ev(S, { k: 'heal', v: v.i, n: Math.round(n) });
  }
  function shield(S, src, v, amt, s, raw) {
    if (!alive(v)) return;
    if (!raw && src) amt *= 1 + src.heal / 100;
    v.sh.push({ v: amt, until: S.t + sec(s) });
    v.sh.sort((a, b) => a.until - b.until);
    ev(S, { k: 'shield', v: v.i });
  }
  function stun(S, src, v, s) {
    if (!alive(v)) return;
    const t = S.t + sec(s);
    if (t > v.stun) v.stun = t;
    v.cast = 0;
    ev(S, { k: 'stun', v: v.i, s });
  }
  /** Sát thương theo giây. pct: theo % máu tối đa của nạn nhân. cùng key thì thay cái cũ. */
  function dot(S, src, v, o) {
    if (!alive(v)) return;
    if (o.key) v.dots = v.dots.filter((d) => d.key !== o.key);
    v.dots.push({ src, n: o.n || 0, pct: o.pct || 0, type: o.type, key: o.key || '', left: o.s, at: S.t + TPS });
  }
  const burn = (S, src, v, pct) => { dot(S, src, v, { pct, type: 't', s: 4, key: 'burn' }); mod(S, v, 'cut', 1, 4); };

  function kill(S, src, v) {
    v.hp = 0; v.sh = []; v.dots = []; v.mods = []; v.cast = 0; v.dirty = true; v.stun = 0;
    const am = v.T.am ? D.TRAITS.am.v.h[v.T.am - 1] : 0; const rez = !am && !v.summon && !v.revived && S.rez[v.team] > 0;
    if ((am || rez) && !v.revived) { // Âm Phủ hoặc lõi Tứ Bất Tử: gục rồi đứng dậy tại chỗ
      if (rez) S.rez[v.team]--;
      v.back = rez ? 50 : am; v.revived = true; v.down = S.t + sec(1.3); v.mv = null;
      ev(S, { k: 'down', v: v.i });
    } else {
      v.dead = true; if (S.occ[v.cell] === v) S.occ[v.cell] = null;
      ev(S, { k: 'die', v: v.i });
      if (S.rally[v.team] && !v.summon) for (const m of mates(S, v)) heal(S, null, m, m.max * S.rally[v.team] / 100, true);
    }
    if (src && src.team !== v.team && src.T.yeu) grow(src, 'amp', D.TRAITS.yeu.v.a[src.T.yeu - 1]);
  }

  /* ---------- Tiện ích cho chiêu ---------- */
  const foes = (S, u) => S.units.filter((v) => v.team !== u.team && alive(v));
  const mates = (S, u) => S.units.filter((v) => v.team === u.team && alive(v));
  const around = (S, cell, r, team) => S.units.filter((v) => v.team === team && alive(v) && dist(cell, v.cell) <= r);
  const later = (S, ticks, fn) => { S.q.push({ at: S.t + Math.max(1, Math.round(ticks)), fn }); };
  const lowest = (list, f) => { let b = null; let bv = Infinity; for (const x of list) { const v = f(x); if (v < bv) { bv = v; b = x; } } return b; };
  const sortBy = (list, f) => list.map((x) => [f(x), x]).sort((a, b) => a[0] - b[0] || a[1].i - b[1].i).map((x) => x[1]);
  function crowd(S, u, r) { // địch đứng giữa chỗ đông nhất
    let best = null; let bn = -1;
    for (const v of foes(S, u)) { const n = around(S, v.cell, r, v.team).length * 100 - dist(u.cell, v.cell); if (n > bn) { bn = n; best = v; } }
    return best;
  }
  function freeNear(S, cell, max, toward) {
    let best = -1; let bd = Infinity;
    for (let i = 0; i < N; i++) {
      if (S.occ[i]) continue;
      const d = dist(cell, i); if (d > max || d === 0 && S.occ[i]) continue;
      const k = d * 100 + (toward === undefined ? 0 : dist(toward, i));
      if (k < bd) { bd = k; best = i; }
    }
    return best;
  }
  function jump(S, u, cell, ticks) {
    if (cell < 0 || S.occ[cell]) return false;
    if (S.occ[u.cell] === u) S.occ[u.cell] = null;
    const from = u.cell; u.cell = cell; S.occ[cell] = u;
    u.mv = { from, to: cell, at: S.t, end: S.t + ticks, leap: true };
    return true;
  }
  /** Địch nằm trên đường thẳng từ a qua b (dài len ô, rộng w ô). */
  function line(S, u, b, len, w) {
    const ax = px(u.cell); const ay = py(u.cell); let dx = px(b) - ax; let dy = py(b) - ay;
    const m = Math.sqrt(dx * dx + dy * dy) || 1; dx /= m; dy /= m;
    return foes(S, u).filter((v) => {
      const x = px(v.cell) - ax; const y = py(v.cell) - ay; const along = x * dx + y * dy; const off = Math.abs(x * dy - y * dx);
      return along > 0.1 && along <= len && off <= w;
    });
  }
  function leapBack(S, u) {
    if (!alive(u)) return;
    const f = foes(S, u); if (!f.length) return;
    const far = sortBy(f, (v) => -dist(u.cell, v.cell))[0];
    const c = freeNear(S, far.cell, 2, u.team === 0 ? 3 : 52);
    if (c >= 0 && jump(S, u, c, 9)) { u.tg = far; ev(S, { k: 'leap', u: u.i }); }
  }
  const fx = (S, name, o) => ev(S, Object.assign({ k: 'fx', name }, o));

  /* ---------- Chiêu của từng tướng. V(k): số theo sao, A(k): số nhân sức mạnh phép ---------- */
  const SKILL = {
    langlieu(S, u, t, V, A) { shield(S, u, u, A('s'), 4); for (const v of around(S, u.cell, 1, 1 - u.team)) hit(S, u, v, A('d'), 'm', { skill: true }); fx(S, 'ring', { c: u.cell, r: 1, col: '#9fc36a' }); },
    antiem(S, u, t, V) { const c = t.cell; fx(S, 'lob', { a: u.i, c, art: 'dua', n: 9 }); later(S, 9, () => { fx(S, 'boom', { c, r: 1, col: '#e8504a' }); for (const v of around(S, c, 1, 1 - u.team)) { hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true }); mod(S, v, 'asp', -V('x'), 3); } }); },
    sodua(S, u, t, V, A) { const c = freeNear(S, t.cell, 1); if (c >= 0) jump(S, u, c, 6); later(S, 6, () => { hit(S, u, t, A('d'), 'm', { skill: true }); stun(S, u, t, V('t')); fx(S, 'boom', { c: t.cell, r: 0, col: '#d9a35c' }); }); },
    cuoi(S, u, t, V, A) { const v = lowest(mates(S, u), (x) => x.hp / x.max); fx(S, 'bolt', { a: u.i, b: v.i, col: '#8fd46a', art: 'la' }); later(S, 6, () => heal(S, u, v, A('h'))); },
    matroi(S, u, t, V, A) { fx(S, 'bolt', { a: u.i, b: t.i, col: '#6fe0c8', big: 1 }); later(S, 7, () => { hit(S, u, t, A('d'), 'm', { skill: true }); burn(S, u, t, V('b')); }); },
    motgio(S, u, t, V, A) { fx(S, 'ring', { c: u.cell, r: 1, col: '#c9b8e8' }); for (const v of around(S, u.cell, 1, 1 - u.team)) hit(S, u, v, A('d'), 'm', { skill: true }); heal(S, u, u, A('h')); },
    bamuoi(S, u, t, V) { const n = u.AD * V('p') / 100; fx(S, 'claw', { c: t.cell }); hit(S, u, t, n, 'p', { skill: true }); dot(S, u, t, { n: n * V('b') / 100, type: 'p', s: 3, key: 'bleed' }); },
    coctia(S, u, t, V, A) { const n = A('h') / 3; for (let i = 0; i < 3; i++) later(S, 1 + i * TPS, () => heal(S, u, u, n)); for (const v of around(S, u.cell, 2, 1 - u.team)) mod(S, v, 'weak', V('x'), 4); fx(S, 'rain', { c: u.cell, r: 2, s: 3 }); },
    cachep(S, u, t, V, A) { const h = A('h'); u.max += h; heal(S, u, u, h); grow(u, 'adp', V('a')); if (u.casts === 3) grow(u, 'asp', 60); fx(S, 'ring', { c: u.cell, r: 0, col: '#ffb13d' }); if (u.casts === 3) fx(S, 'text', { u: u.i, txt: 'Hóa rồng!' }); },
    lythong(S, u, t, V) { const v = lowest(around(S, u.cell, 3, 1 - u.team), (x) => x.hp) || t; const c = freeNear(S, v.cell, 1); if (dist(u.cell, v.cell) > 1 && c >= 0) jump(S, u, c, 5); u.tg = v; later(S, 5, () => { fx(S, 'slash', { c: v.cell }); hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true }); if (!alive(v) && S.loot[u.team] < 2 && !v.summon) { S.loot[u.team]++; fx(S, 'text', { u: u.i, txt: '+1 vàng' }); } }); },
    mychau(S, u, t, V, A) { for (const v of sortBy(mates(S, u), (x) => -x.AD).slice(0, 2)) { shield(S, u, v, A('s'), 5); mod(S, v, 'asp', V('x'), 5); fx(S, 'bolt', { a: u.i, b: v.i, col: '#ffffff', art: 'long' }); } },
    hotinh(S, u, t, V, A) { fx(S, 'bolt', { a: u.i, b: t.i, col: '#ff7ab8', art: 'tim' }); later(S, 7, () => { hit(S, u, t, A('d'), 'm', { skill: true }); stun(S, u, t, V('t')); }); },
    moctinh(S, u, t, V, A) { fx(S, 'roots', { c: u.cell, r: 1 }); for (const v of around(S, u.cell, 1, 1 - u.team)) { hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); } heal(S, u, u, A('h')); },
    thangio(S, u, t, V) { fx(S, 'gust', { a: u.i, c: t.cell, len: 7 }); const list = line(S, u, t.cell, 7, 0.75); for (const v of list) later(S, 2 + dist(u.cell, v.cell) * 2, () => { hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true }); stun(S, u, v, V('t')); }); },
    mada(S, u, t, V, A) { const v = sortBy(around(S, u.cell, 4, 1 - u.team), (x) => -dist(u.cell, x.cell))[0] || t; fx(S, 'chain', { a: u.i, b: v.i, col: '#58b6c9' }); if (dist(u.cell, v.cell) > 1) jump(S, v, freeNear(S, u.cell, 1), 6); hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); u.tg = v; },
    thuongluong(S, u, t, V, A) { stun(S, u, t, V('t')); hit(S, u, t, A('d'), 'm', { skill: true }); shield(S, u, u, A('s'), 4); fx(S, 'coil', { c: t.cell }); },
    chudongtu(S, u, t, V, A) { shield(S, u, u, A('s'), 4); const v = lowest(mates(S, u).filter((x) => x !== u), (x) => x.hp / x.max); if (v) shield(S, u, v, A('s'), 4); hit(S, u, t, A('d'), 'm', { skill: true }); fx(S, 'ring', { c: u.cell, r: 0, col: '#f1dfa8' }); },
    gachincua(S, u, t, V) { let v = t; for (let i = 0; i < 9; i++) later(S, 1 + i * 2, () => { if (!alive(u)) return; if (!alive(v)) v = lowest(foes(S, u), (x) => dist(u.cell, x.cell) * 100 + x.i); if (!v) return; fx(S, 'bolt', { a: u.i, b: v.i, col: '#ffcf5a', art: 'cua', n: 3 }); hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true }); }); },
    nguachin(S, u, t, V) { const v = sortBy(around(S, u.cell, 5, 1 - u.team), (x) => -dist(u.cell, x.cell))[0] || t; const list = line(S, u, v.cell, dist(u.cell, v.cell) + 0.6, 0.75); const c = freeNear(S, v.cell, 2); fx(S, 'gust', { a: u.i, c: v.cell, len: dist(u.cell, v.cell), col: '#ff8a4a' }); if (c >= 0) jump(S, u, c, 7); for (const x of list) later(S, 4, () => { hit(S, u, x, u.AD * V('p') / 100, 'p', { skill: true }); stun(S, u, x, V('t')); }); u.tg = v; },
    ngutinh(S, u, t, V, A) { fx(S, 'bite', { c: t.cell }); const n = hit(S, u, t, A('d') + t.max * V('x') / 100, 'm', { skill: true }); heal(S, u, u, n * 0.5); },
    thanmua(S, u, t, V, A) { fx(S, 'rain', { all: 1, s: 4 }); const n = A('h') / 4; for (let i = 0; i < 4; i++) later(S, 1 + i * TPS, () => { for (const v of mates(S, u)) heal(S, u, v, n); }); for (const v of foes(S, u)) mod(S, v, 'asp', -V('x'), 4); },
    caolo(S, u, t, V) { const k = V('n'); for (let i = 0; i < k; i++) later(S, 1 + i * 2, () => { if (!alive(u)) return; const f = sortBy(foes(S, u), (x) => dist(u.cell, x.cell)); if (!f.length) return; const v = f[i % Math.min(3, f.length)]; fx(S, 'bolt', { a: u.i, b: v.i, col: '#ffe08a', art: 'ten', n: 4 }); later(S, 4, () => hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true })); }); },
    tiendung(S, u, t, V, A) { const c = crowd(S, u, 2).cell; fx(S, 'castle', { c, r: 2, s: 3 }); for (let i = 0; i < 3; i++) later(S, 6 + i * TPS, () => { for (const v of around(S, c, 2, 1 - u.team)) hit(S, u, v, A('d'), 'm', { skill: true }); }); },
    dautrau(S, u, t, V, A) { for (const v of sortBy(foes(S, u), (x) => dist(u.cell, x.cell)).slice(0, 3)) { fx(S, 'chain', { a: u.i, b: v.i, col: '#b9b2a6' }); hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); } mod(S, u, 'def', V('a'), 4); },
    daibang(S, u, t, V) { stun(S, u, t, V('t')); fx(S, 'lift', { v: t.i, n: 14 }); later(S, 14, () => { fx(S, 'boom', { c: t.cell, r: 1, col: '#c99a5a' }); const n = u.AD * V('p') / 100; const near = around(S, t.cell, 1, 1 - u.team).filter((x) => x !== t); hit(S, u, t, n, 'p', { skill: true }); for (const v of near) hit(S, u, v, n / 2, 'p', { skill: true }); }); },
    thachsanh(S, u, t, V) { fx(S, 'slash', { c: t.cell, big: 1 }); let n = 0; for (const v of around(S, t.cell, 1, 1 - u.team)) n += hit(S, u, v, u.AD * V('p') / 100, 'p', { skill: true }); heal(S, u, u, n * V('h') / 100); },
    chantinh(S, u, t, V, A) { mod(S, u, 'dr', V('r'), 4); fx(S, 'cloud', { c: u.cell, r: 2, s: 4 }); for (const v of around(S, u.cell, 2, 1 - u.team)) dot(S, u, v, { n: A('d'), type: 'm', s: 4, key: 'doc' }); },
    voichin(S, u, t, V, A) { fx(S, 'boom', { c: u.cell, r: 2, col: '#b58a5c', quake: 1 }); for (const v of around(S, u.cell, 2, 1 - u.team)) { hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); } },
    thienloi(S, u, t, V, A) { let cur = t; let n = A('d'); const done = [t]; const k = V('n'); fx(S, 'thunder', { v: t.i }); hit(S, u, t, n, 'm', { skill: true }); for (let i = 1; i < k; i++) { const nx = lowest(foes(S, u).filter((x) => !done.includes(x)), (x) => dist(cur.cell, x.cell) * 100 + x.i); if (!nx) break; n *= 0.85; const a = cur; const m = n; done.push(nx); later(S, i * 2, () => { fx(S, 'zap', { a: a.i, b: nx.i }); hit(S, u, nx, m, 'm', { skill: true }); }); cur = nx; } },
    hangnga(S, u, t, V) { mod(S, u, 'asp', V('x'), 5); u.moon = S.t + sec(5); fx(S, 'aura', { u: u.i, col: '#dfe9ff', s: 5 }); },
    giong(S, u, t, V, A) { heal(S, u, u, A('h')); fx(S, 'aura', { u: u.i, col: '#ff7a2a', s: 6 }); for (let i = 0; i < 12; i++) later(S, 1 + i * 10, () => { if (!alive(u)) return; fx(S, 'flame', { u: u.i, r: 2 }); for (const v of around(S, u.cell, 2, 1 - u.team)) hit(S, u, v, A('d'), 'm', { skill: true }); }); },
    sontinh(S, u, t, V, A) { const c = crowd(S, u, 2).cell; fx(S, 'mountain', { c, r: 2, n: 12 }); for (const v of mates(S, u)) shield(S, u, v, A('s'), 5); later(S, 12, () => { fx(S, 'boom', { c, r: 2, col: '#7f8f6a', quake: 1 }); for (const v of around(S, c, 2, 1 - u.team)) { hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); } }); },
    thuytinh(S, u, t, V, A) { fx(S, 'wave', { team: u.team, n: 24 }); for (const v of foes(S, u)) { const r = (v.cell / COLS) | 0; const d = u.team === 0 ? 7 - r : r; later(S, 3 + d * 3, () => { hit(S, u, v, A('d'), 'm', { skill: true }); stun(S, u, v, V('t')); }); } },
    laclongquan(S, u, t, V, A) { fx(S, 'breath', { a: u.i, c: t.cell, len: 6 }); heal(S, u, u, u.max * V('h') / 100); for (const v of line(S, u, t.cell, 6, 1.35)) later(S, 2 + dist(u.cell, v.cell) * 2, () => { mod(S, v, 'shred', 40, 5); mod(S, v, 'mshred', 40, 5); hit(S, u, v, A('d'), 'm', { skill: true }); }); },
    auco(S, u, t, V, A) { for (const v of mates(S, u)) heal(S, u, v, A('h')); for (let i = 0; i < V('n'); i++) { const c = freeNear(S, u.cell, 4); if (c < 0) break; const e = makeUnit(S, u.team, { c: 'conrong', s: u.s, summon: true }, c); const boost = 1 + (S.stage - 2) * 0.15; e.max = Math.round(e.max * boost); e.hp = e.max; e.max0 = e.max; e.stun = S.t + 10; recalc(e); S.order.push(e); ev(S, { k: 'spawn', u: e.i }); } },
    diemvuong(S, u, t, V, A) { for (const v of sortBy(foes(S, u), (x) => x.hp).slice(0, 3)) { fx(S, 'mark', { v: v.i, n: 10 }); later(S, 10, () => { if (!alive(v)) return; hit(S, u, v, A('d'), 'm', { skill: true }); if (alive(v) && v.hp / v.max < V('x') / 100) { fx(S, 'text', { u: v.i, txt: 'Gạch tên' }); kill(S, u, v); } }); } },
  };
  // Chiêu dùng được ngay, không cần địch trong tầm đánh
  const FREE = new Set(['langlieu', 'cuoi', 'mychau', 'thanmua', 'auco', 'thuytinh', 'sontinh', 'diemvuong', 'tiendung']);

  function doCast(S, u) {
    const t = u.tg && alive(u.tg) ? u.tg : lowest(foes(S, u), (v) => dist(u.cell, v.cell) * 100 + v.i);
    if (!t) return;
    if (u.dirty) recalc(u);
    u.casts++;
    const val = u.c.sk.v; const V = (k) => val[k][u.s - 1]; const A = (k) => val[k][u.s - 1] * u.AP / 100;
    const before = u.fx.duocma ? foes(S, u).map((v) => [v, v.hp]) : null;
    SKILL[u.id](S, u, t, V, A);
    // Đuốc Ma: thiêu những ai trúng chiêu trong 1 giây kế tiếp
    if (before) later(S, 21, () => { for (const [v, h] of before) if (alive(v) && v.hp < h) burn(S, u, v, 1.2); });
    if (u.fx.saotruc) u.mana = Math.min(u.mmax, u.mana + 20 * u.fx.saotruc);
  }

  /* ---------- Đánh thường ---------- */
  function onHit(S, u, v, mult) {
    if (!alive(v)) return;
    hit(S, u, v, u.AD * (mult || 1), 'p', { atk: true });
    if (u.fx.nanhho && alive(v)) burn(S, u, v, 1.2);
  }
  function attack(S, u, v) {
    const far = u.c.rg > 1; const d = dist(u.cell, v.cell); const fly = far ? 3 + d : 3;
    u.atks++;
    ev(S, { k: 'atk', u: u.i, v: v.i, far, n: fly });
    if (u.moon > S.t) { // Hằng Nga: đòn xuyên
      const n = u.c.sk.v.d[u.s - 1] * u.AP / 100;
      for (const x of line(S, u, v.cell, 9, 0.6)) if (x !== v) later(S, fly, () => hit(S, u, x, n, 'm', { skill: true }));
      later(S, fly, () => hit(S, u, v, n, 'm', { skill: true }));
    }
    later(S, fly, () => onHit(S, u, v));
    if (u.fx.quatmo) {
      const o = lowest(foes(S, u).filter((x) => x !== v && dist(u.cell, x.cell) <= u.c.rg + 1), (x) => dist(v.cell, x.cell) * 100 + x.i);
      if (o) { fx(S, 'bolt', { a: u.i, b: o.i, col: '#e9d59a', n: fly }); later(S, fly, () => onHit(S, u, o, 0.55 * u.fx.quatmo)); }
    }
    if (u.mmax < 9999) u.mana = Math.min(u.mmax, u.mana + 12 + (u.fx.giaolua ? 6 * u.fx.giaolua : 0));
    if (u.T.xa && u.atks <= 15) grow(u, 'asp', D.TRAITS.xa.v.s[u.T.xa - 1]);
    if (u.fx.trongdong) grow(u, 'asp', 4 * u.fx.trongdong);
    if (u.fx.buaongdung && u.atks <= 12) grow(u, 'adp', 3 * u.fx.buaongdung);
    if (u.fx.vongdong) stackVong(u);
  }

  /* ---------- Tìm đường ---------- */
  const seen = new Int32Array(N); let mark = 0; const from = new Int8Array(N); const que = new Int8Array(N);
  /** Loang từ chỗ đứng tới ô gần nhất đánh được ai đó. Trả về [bước đầu, mục tiêu]. */
  function path(S, u) {
    const f = foes(S, u); if (!f.length) return null;
    mark++; let h = 0; let e = 0; que[e++] = u.cell; seen[u.cell] = mark; from[u.cell] = -1;
    while (h < e) {
      const c = que[h++];
      if (c !== u.cell) {
        let best = null; let bd = 99;
        for (const v of f) { const d = dist(c, v.cell); if (d <= u.c.rg && d < bd) { bd = d; best = v; } }
        if (best) { let s = c; while (from[s] !== u.cell) s = from[s]; return [s, best]; }
      }
      const nb = NEAR[c];
      for (let k = 0; k < nb.length; k++) { const x = u.team === 0 ? nb[k] : nb[nb.length - 1 - k]; if (seen[x] !== mark && !S.occ[x]) { seen[x] = mark; from[x] = c; que[e++] = x; } }
    }
    return null;
  }

  function act(S, u) {
    if (u.dead) return;
    if (u.down) {
      if (S.t < u.down) return;
      u.down = 0; u.hp = Math.round(u.max * u.back / 100); u.dirty = true;
      ev(S, { k: 'rise', v: u.i });
    }
    for (let i = u.mods.length - 1; i >= 0; i--) if (u.mods[i].until <= S.t) { u.mods.splice(i, 1); u.dirty = true; }
    while (u.sh.length && u.sh[0].until <= S.t) u.sh.shift();
    for (let i = u.dots.length - 1; i >= 0; i--) {
      const d = u.dots[i]; if (!d || d.at > S.t) continue;
      d.at += TPS; if (--d.left <= 0) u.dots.splice(i, 1);
      hit(S, d.src, u, d.n + u.max * d.pct / 100, d.type, { dot: true });
      if (!alive(u)) return;
    }
    if (u.dirty) recalc(u);
    if (u.mv) { if (S.t < u.mv.end) return; u.mv = null; }
    if (u.stun > S.t) return;
    if (u.cast) { if (S.t < u.cast) return; u.cast = 0; doCast(S, u); return; }
    if (u.cd > 0) u.cd -= u.AS * (S.t > OVERTIME ? 1.5 : 1) / TPS;
    // Giữ mục tiêu cũ nếu còn trong tầm, không thì chọn kẻ gần nhất
    if (!u.tg || !alive(u.tg) || dist(u.cell, u.tg.cell) > u.c.rg) {
      const f = foes(S, u); const v = lowest(f, (x) => dist(u.cell, x.cell) * 100 + x.i);
      u.tg = v && dist(u.cell, v.cell) <= u.c.rg ? v : null;
    }
    if (u.mana >= u.mmax && (u.tg || FREE.has(u.id)) && SKILL[u.id]) {
      u.mana = 0; u.cast = S.t + 7;
      ev(S, { k: 'cast', u: u.i });
      return;
    }
    if (u.tg) { if (u.cd <= 0) { u.cd += 1; if (u.cd < 0) u.cd = 0; attack(S, u, u.tg); } return; }
    if (S.t < u.wait) return;
    const p = path(S, u);
    if (!p) { u.wait = S.t + 4; return; }
    S.occ[u.cell] = null; S.occ[p[0]] = u;
    u.mv = { from: u.cell, to: p[0], at: S.t, end: S.t + STEP }; u.cell = p[0];
  }

  /** Việc mỗi giây: hồi máu, hệ tộc và đồ có nhịp. */
  function second(S) {
    const n = S.t / TPS;
    for (const u of S.units) {
      if (!alive(u)) continue;
      if (u.T.son && D.TRAITS.son.v.h[u.T.son - 1]) heal(S, u, u, u.max * D.TRAITS.son.v.h[u.T.son - 1] / 100, true);
      const med = S.lv[u.team].thuoc; if (med) heal(S, null, u, u.max * D.TRAITS.thuoc.v.h[med - 1] / 100, true);
      if (u.fx.chenthuoc) { heal(S, u, u, (u.max - u.hp) * 0.03 * u.fx.chenthuoc, true); u.mana = Math.min(u.mmax, u.mana + 3 * u.fx.chenthuoc); }
      if (u.fx.chuong) for (const v of around(S, u.cell, 3, 1 - u.team)) mod(S, v, 'mshred', 35, 1.1);
      if (u.fx.khoto) for (const v of around(S, u.cell, 2, 1 - u.team)) mod(S, v, 'shred', 35, 1.1);
      if (u.fx.voson) { let k = 0; for (const v of S.units) if (v.tg === u && alive(v)) k++; if (k) mod(S, u, 'def', 12 * k * u.fx.voson, 1.05); }
      if (n % 2 === 0) {
        if (u.fx.homenh) heal(S, u, u, u.max * 0.04 * u.fx.homenh, true);
        if (u.fx.aolua) for (const v of around(S, u.cell, 1, 1 - u.team)) burn(S, u, v, 1.2);
      }
      if (n % 4 === 0) {
        if (u.T.thuy) { const v = D.TRAITS.thuy.v; heal(S, u, u, u.max * v.h[u.T.thuy - 1] / 100, true); u.mana = Math.min(u.mmax, u.mana + v.m[u.T.thuy - 1]); fx(S, 'ring', { c: u.cell, r: 0, col: '#58b6e0' }); }
        if (u.fx.holo) grow(u, 'ap', 18 * u.fx.holo);
        if (u.fx.lada) for (const v of around(S, u.cell, 1, u.team)) heal(S, u, v, (v.max - v.hp) * 0.12 * u.fx.lada, true);
      }
    }
    if (n % 4 === 0) for (let t = 0; t < 2; t++) {
      const l = S.lv[t].thien; if (!l) continue;
      const src = S.units.find((u) => u.team === t && u.T.thien && alive(u)); if (!src) continue;
      const pool = foes(S, src);
      for (let i = 0; i < D.TRAITS.thien.v.n[l - 1] && pool.length; i++) { const v = pool.splice(Math.floor(rand(S) * pool.length), 1)[0]; fx(S, 'thunder', { v: v.i }); hit(S, src, v, v.max * D.TRAITS.thien.v.p[l - 1] / 100, 'm', {}); }
    }
  }

  function step(S) {
    if (S.over) return;
    S.t++;
    if (S.q.length) {
      const due = []; const rest = [];
      for (const e of S.q) (e.at <= S.t ? due : rest).push(e);
      S.q = rest;
      for (const e of due) e.fn();
    }
    if (S.t % TPS === 0) second(S);
    for (let i = 0; i < S.order.length; i++) act(S, S.order[i]);
    let a = 0; let b = 0;
    for (const u of S.units) if (!u.dead) { if (u.team === 0) a++; else b++; }
    if (!a || !b || S.t >= LIMIT) {
      S.over = true; S.win = a && !b ? 0 : b && !a ? 1 : -1;
      ev(S, { k: 'end', win: S.win });
    }
  }
  function run(S) { while (!S.over) step(S); return S; }
  /** Số quân còn sống của 1 đội (không tính quân gọi ra). */
  const survivors = (S, team) => S.units.filter((u) => u.team === team && !u.dead && !u.summon).length;

  return { TPS, ROWS, COLS, STEP, create, step, run, survivors, traitCount, traitLevel, toCell, dist, px, py };
});
