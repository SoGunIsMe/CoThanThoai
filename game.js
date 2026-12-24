'use strict';
/*
 * Luật ván đấu: vàng, cửa hàng, lên cấp, lên sao, đồ, xếp cặp, trừ máu.
 * Không dính tới mạng. Thời gian truyền vào từ ngoài nên kiểm thử chạy nhanh được.
 */
const D = require('./public/data.js');
const SIM = require('./public/sim.js');
const { ECO, BY, ITEM } = D;
const PARTS = Object.keys(D.PARTS);
const INTRO = 1800; const OUTRO = 2200;

class RuleError extends Error {}
const fail = (m) => { throw new RuleError(m); };
const pick = (rng, a) => a[rng.int(a.length)];
const shuffle = (rng, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function create(seats, opt, rng, now) {
  const G = {
    phase: 'plan', stage: 1, round: 0, no: 0, at: now, until: now, speed: opt.speed || 1, plan: opt.plan || 1, uid: 1,
    pool: Object.fromEntries(D.CHAMPS.map((c) => [c.id, ECO.pool[c.cost]])), fights: [], log: [], logAt: 0,
    players: seats.map((s, i) => ({
      i, name: s.name, bot: !!s.bot, skill: s.skill === undefined ? 1 : s.skill, auto: false, hp: ECO.hp, gold: ECO.gold, lvl: 1, xp: 0,
      shop: [null, null, null, null, null], lock: false, bench: Array(ECO.bench).fill(null), board: Array(28).fill(null), items: [],
      streak: 0, alive: true, place: 0, offer: null, ready: false, opp: [], last: null,
    })),
  };
  for (const p of G.players) { const c = draw(G, rng, 1); if (c) p.bench[0] = unit(G, c); }
  startPlan(G, rng, now);
  return G;
}
const unit = (G, c, s) => ({ u: G.uid++, c, s: s || 1, it: [] });
const say = (G, p, txt, k) => { G.log.push({ i: G.logAt++, p, txt, k }); if (G.log.length > 120) G.log.shift(); };

/* ---------- Cửa hàng ---------- */

/** Rút 1 tướng theo giá từ kho chung, tướng còn nhiều bản thì dễ ra hơn. */
function draw(G, rng, cost) {
  const list = D.CHAMPS.filter((c) => c.cost === cost && G.pool[c.id] > 0);
  let n = list.reduce((t, c) => t + G.pool[c.id], 0);
  if (!n) return null;
  n = rng.int(n);
  for (const c of list) { n -= G.pool[c.id]; if (n < 0) { G.pool[c.id]--; return c.id; } }
  return null;
}
function fillShop(G, p, rng) {
  for (const id of p.shop) if (id) G.pool[id]++;
  p.shop = p.shop.map(() => {
    let r = rng.int(100); let cost = 1;
    for (const o of ECO.odds[p.lvl]) { r -= o; if (r < 0) break; cost++; }
    cost = Math.min(cost, 5);
    let id = draw(G, rng, cost);
    for (let c = 1; !id && c <= 5; c++) id = draw(G, rng, c);
    return id;
  });
}
const all = (p) => [...p.board, ...p.bench].filter(Boolean);
const onBoard = (p) => p.board.filter(Boolean).length;
const freeBench = (p) => p.bench.indexOf(null);

/** 3 quân giống nhau cùng sao thì lên sao. Quân trên bàn được giữ chỗ, đồ dồn lại. */
function merge(G, p) {
  for (let again = true; again;) {
    again = false;
    const m = {};
    for (const zone of [p.board, p.bench]) zone.forEach((u, i) => { if (u && u.s < 3) (m[`${u.c}:${u.s}`] = m[`${u.c}:${u.s}`] || []).push([zone, i]); });
    for (const k in m) {
      if (m[k].length < 3) continue;
      const three = m[k].slice(0, 3); const keep = three[0][0][three[0][1]];
      for (const [z, i] of three.slice(1)) { const u = z[i]; z[i] = null; for (const it of u.it) if (!equip(p, keep, it)) p.items.push(it); }
      keep.s++;
      if (keep.s === 3) say(G, p.i, `có ${BY[keep.c].n} 3 sao!`, 'star');
      again = true; break;
    }
  }
}
/** Đeo 1 món. Mảnh gặp mảnh thì ghép. Trả về false nếu không còn chỗ. */
function equip(p, u, id) {
  if (ITEM[id].part) {
    const k = u.it.findIndex((x) => ITEM[x].part);
    if (k >= 0) { u.it[k] = D.combine(u.it[k], id); return true; }
  }
  if (u.it.length >= ECO.itemMax) return false;
  u.it.push(id);
  return true;
}
function gainXp(p, n) {
  if (p.lvl >= ECO.maxLevel) return;
  p.xp += n;
  while (p.lvl < ECO.maxLevel && p.xp >= ECO.xp[p.lvl]) { p.xp -= ECO.xp[p.lvl]; p.lvl++; }
  if (p.lvl >= ECO.maxLevel) p.xp = 0;
}

/* ---------- Hành động của người chơi ---------- */

const zone = (p, z) => (z === 'b' ? p.bench : z === 'f' ? p.board : fail('Vị trí không hợp lệ.'));
function at(p, w) {
  if (!w || typeof w !== 'object') fail('Vị trí không hợp lệ.');
  const z = zone(p, w.z);
  if (!Number.isInteger(w.i) || w.i < 0 || w.i >= z.length) fail('Vị trí không hợp lệ.');
  return z;
}
const lockedFight = (G, z) => { if (G.phase === 'fight' && z === 'f') fail('Đang đánh, chưa đổi quân trên bàn được.'); };

const ACT = {
  buy(G, p, a) {
    const id = Number.isInteger(a.i) ? p.shop[a.i] : null;
    if (!id) fail('Ô này đã bán.');
    const cost = BY[id].cost;
    if (p.gold < cost) fail('Không đủ vàng.');
    let b = freeBench(p);
    if (b < 0) {
      // Hàng chờ đầy vẫn mua được nếu mua xong là lên sao ngay
      if (all(p).filter((u) => u.c === id && u.s === 1).length < 2) fail('Hàng chờ đã đầy.');
      p.bench.push(null); b = p.bench.length - 1;
    }
    p.gold -= cost; p.shop[a.i] = null; p.bench[b] = unit(G, id);
    merge(G, p);
    if (p.bench.length > ECO.bench) p.bench.length = ECO.bench;
  },
  sell(G, p, a) {
    const z = at(p, a); lockedFight(G, a.z);
    const u = z[a.i]; if (!u) fail('Không có quân ở đây.');
    z[a.i] = null; p.gold += D.sellPrice(u.c, u.s); G.pool[u.c] += D.copies(u.s); p.items.push(...u.it);
  },
  move(G, p, a) {
    const A = at(p, a.from); const B = at(p, a.to);
    lockedFight(G, a.from.z); lockedFight(G, a.to.z);
    const x = A[a.from.i]; if (!x) fail('Không có quân ở đây.');
    const y = B[a.to.i];
    if (a.from.z === 'b' && a.to.z === 'f' && !y && onBoard(p) >= p.lvl) fail(`Cấp ${p.lvl} chỉ được đặt ${p.lvl} quân.`);
    B[a.to.i] = x; A[a.from.i] = y;
  },
  roll(G, p, a, rng) {
    if (p.gold < ECO.rollCost) fail('Không đủ vàng.');
    p.gold -= ECO.rollCost; fillShop(G, p, rng);
  },
  xp(G, p) {
    if (p.lvl >= ECO.maxLevel) fail('Đã đạt cấp cao nhất.');
    if (p.gold < ECO.xpCost) fail('Không đủ vàng.');
    p.gold -= ECO.xpCost; gainXp(p, ECO.xpGain);
  },
  lock(G, p) { p.lock = !p.lock; },
  item(G, p, a) {
    if (!Number.isInteger(a.i) || !p.items[a.i]) fail('Không có món đồ này.');
    const z = at(p, a.to); lockedFight(G, a.to.z);
    const u = z[a.to.i]; if (!u) fail('Hãy thả đồ lên một quân.');
    if (!equip(p, u, p.items[a.i])) fail('Quân này đã đeo đủ 3 món.');
    p.items.splice(a.i, 1);
  },
  pick(G, p, a) {
    if (!p.offer) fail('Không có quà để chọn.');
    if (!Number.isInteger(a.i) || !p.offer[a.i]) fail('Chọn 1 trong các món.');
    p.items.push(p.offer[a.i]); p.offer = null;
  },
  ready(G, p) { if (G.phase === 'plan') p.ready = !p.ready; },
};
function act(G, i, a, rng) {
  const p = G.players[i];
  if (!p) fail('Bạn không ngồi trong ván này.');
  if (G.phase === 'end') fail('Ván đã kết thúc.');
  if (!p.alive) fail('Bạn đã bị loại.');
  if (!a || typeof a !== 'object' || !Object.prototype.hasOwnProperty.call(ACT, a.t)) fail('Lệnh không hợp lệ.');
  ACT[a.t](G, p, a, rng);
}

/* ---------- Nhịp ván đấu ---------- */

const live = (G) => G.players.filter((p) => p.alive);
const humans = (G) => G.players.filter((p) => !p.bot);
const label = (G) => `${G.stage}-${G.round}`;
const isPve = (G) => !!D.PVE[label(G)];
const income = (p) => ({ int: Math.min(ECO.interest, Math.floor(p.gold / 10)), streak: ECO.streak[Math.min(5, Math.abs(p.streak))] });

function startPlan(G, rng, now) {
  G.round++; G.no++;
  if (G.round > D.ROUNDS(G.stage)) { G.stage++; G.round = 1; }
  G.phase = 'plan'; G.fights = []; G.at = now;
  for (const p of live(G)) {
    p.ready = false;
    if (G.no > 1) {
      const c = income(p); const base = G.no - 1 < ECO.base.length ? ECO.base[G.no - 1] : 5;
      p.gold += base + c.int + c.streak; p.got = { base, int: c.int, streak: c.streak };
      gainXp(p, 2);
    }
    if (!p.lock) fillShop(G, p, rng);
    p.lock = false;
    if (G.stage > 1 && G.round === D.GIFT_ROUND) p.offer = shuffle(rng, PARTS).slice(0, 3);
  }
  G.until = now + (G.no <= 2 ? ECO.plan1 : ECO.plan) * 1000 * G.plan;
  const bot = require('./bot.js');
  for (const p of live(G)) if (p.bot || p.auto) bot.think(G, p, rng);
}

/** Ghép cặp: thử nhiều cách, chọn cách ít gặp lại đối thủ gần đây nhất. */
function pairs(G, rng) {
  const ids = live(G).map((p) => p.i); let best = null; let bc = Infinity;
  for (let t = 0; t < 40 && bc > 0; t++) {
    const s = shuffle(rng, ids); const out = []; let c = 0;
    for (let i = 0; i < s.length; i += 2) {
      const a = s[i]; let b = s[i + 1]; let ghost = false;
      if (b === undefined) { b = pick(rng, ids.filter((x) => x !== a)); ghost = true; }
      const k = G.players[a].opp.lastIndexOf(b);
      if (k >= 0 && ids.length > 2) c += k + 1;
      out.push({ a, b, ghost });
    }
    if (c < bc) { bc = c; best = out; }
  }
  return best;
}
const army = (p) => p.board.map((u, i) => (u ? { c: u.c, s: u.s, it: u.it.slice(), r: (i / 7) | 0, k: i % 7, u: u.u } : null)).filter(Boolean);
function mobArmy(G) {
  const out = []; const slots = [[1, 3], [1, 1], [1, 5], [2, 2], [2, 4], [0, 3]]; let n = 0;
  for (const [c, k, s] of D.PVE[label(G)].mobs) for (let i = 0; i < k; i++) { const [r, col] = slots[n++]; out.push({ c, s, it: [], r, k: col }); }
  return out;
}

/** Còn chỗ trên bàn mà hàng chờ có quân thì tự đưa ra, mạnh trước. */
function autoPlace(p) {
  while (onBoard(p) < p.lvl) {
    let b = -1; let bv = -1;
    p.bench.forEach((u, i) => { if (u) { const v = BY[u.c].cost * D.copies(u.s); if (v > bv) { bv = v; b = i; } } });
    if (b < 0) return;
    const c = BY[p.bench[b].c]; const rows = c.rg > 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]; let to = -1;
    for (const r of rows) for (const k of [3, 2, 4, 1, 5, 0, 6]) if (to < 0 && !p.board[r * 7 + k]) to = r * 7 + k;
    p.board[to] = p.bench[b]; p.bench[b] = null;
  }
}

function startFight(G, rng, now) {
  for (const p of live(G)) { if (p.offer) { p.items.push(pick(rng, p.offer)); p.offer = null; } autoPlace(p); }
  G.phase = 'fight'; G.at = now;
  const pve = isPve(G);
  const list = pve ? live(G).map((p) => ({ a: p.i, b: -1, ghost: false })) : pairs(G, rng);
  let wait = 0;
  G.fights = list.map((f) => {
    const A = army(G.players[f.a]); const B = f.b < 0 ? mobArmy(G) : army(G.players[f.b]);
    const seed = rng.int(4294967295) + 1;
    const S = SIM.run(SIM.create([A, B], { seed, stage: G.stage }));
    const o = { a: f.a, b: f.b, ghost: f.ghost, seed, A, B, stage: G.stage, win: S.win, left: [SIM.survivors(S, 0), SIM.survivors(S, 1)], len: S.t, loot: S.loot };
    if (!G.players[f.a].bot || (f.b >= 0 && !f.ghost && !G.players[f.b].bot)) wait = Math.max(wait, S.t);
    if (G.watch) G.watch(o, S);
    return o;
  });
  G.until = now + INTRO + (wait / SIM.TPS) * 1000 / G.speed + OUTRO;
}

function settle(G, p, res, left, opp, loot) {
  p.gold += loot;
  const pve = opp < 0; let dmg = 0;
  if (res === 1) { if (!pve) { p.gold += 1; p.streak = p.streak > 0 ? p.streak + 1 : 1; } } else {
    dmg = ECO.dmg[Math.min(G.stage, ECO.dmg.length - 1)] + (G.stage === 1 ? 0 : left);
    p.hp -= dmg; if (!pve) p.streak = p.streak < 0 ? p.streak - 1 : -1;
  }
  p.last = { res, dmg, opp };
  if (!pve) { p.opp.push(opp); if (p.opp.length > Math.min(4, G.players.length - 2)) p.opp.shift(); }
}
function endFight(G, rng, now) {
  for (const f of G.fights) {
    settle(G, G.players[f.a], f.win === 0 ? 1 : f.win === 1 ? -1 : 0, f.left[1], f.b, f.loot[0]);
    if (f.b >= 0 && !f.ghost) settle(G, G.players[f.b], f.win === 1 ? 1 : f.win === 0 ? -1 : 0, f.left[0], f.a, f.loot[1]);
  }
  if (isPve(G)) {
    const w = D.PVE[label(G)];
    for (const p of live(G)) { p.gold += w.gold; const got = Array.from({ length: w.parts }, () => pick(rng, PARTS)); p.items.push(...got); p.last.got = got; }
  }
  const before = live(G).length;
  const out = live(G).filter((p) => p.hp <= 0).sort((a, b) => a.hp - b.hp);
  out.forEach((p, k) => {
    p.alive = false; p.hp = 0; p.place = before - k; p.offer = null;
    for (const u of all(p)) G.pool[u.c] += D.copies(u.s);
    for (const id of p.shop) if (id) G.pool[id]++;
    p.shop = [null, null, null, null, null]; p.bench = Array(ECO.bench).fill(null); // bàn cờ giữ lại để xem
    if (p.place > 1) say(G, p.i, `bị loại, hạng ${p.place}.`, 'out');
  });
  const rest = live(G);
  if (rest.length <= 1) {
    if (rest.length) rest[0].place = 1;
    G.phase = 'end'; G.at = now; G.until = 0; G.fights = [];
    say(G, G.players.find((p) => p.place === 1).i, 'vô địch!', 'win');
    return;
  }
  startPlan(G, rng, now);
}

/** Gọi đều đặn. Trả về true nếu ván chuyển pha. */
function tick(G, rng, now) {
  if (G.phase === 'end') return false;
  const hs = humans(G).filter((p) => p.alive);
  if (!hs.length && humans(G).length) { // người thật đã bị loại hết: đánh nốt cho xong để ra bảng xếp hạng
    for (let k = 0; k < 300 && G.phase !== 'end'; k++) (G.phase === 'plan' ? startFight : endFight)(G, rng, now);
    return true;
  }
  const skip = G.phase === 'plan' && hs.length && hs.every((p) => p.ready || p.auto) && hs.some((p) => p.ready);
  if (!skip && now < G.until) return false;
  (G.phase === 'plan' ? startFight : endFight)(G, rng, now);
  return true;
}

/* ---------- Bản gửi cho người chơi ---------- */
const u3 = (u) => (u ? [u.c, u.s, u.it, u.u] : null);
const pub = (p) => ({ i: p.i, name: p.name, bot: p.bot, auto: p.auto, hp: p.hp, lvl: p.lvl, streak: p.streak, alive: p.alive, place: p.place, ready: p.ready, board: p.board.map(u3), bench: p.bench.map(u3), items: p.items, last: p.last, rich: Math.min(5, Math.floor(p.gold / 10)) });
const priv = (p) => ({ gold: p.gold, xp: p.xp, shop: p.shop, lock: p.lock, offer: p.offer, got: p.got || null });

module.exports = { create, act, tick, startFight, endFight, live, label, isPve, pub, priv, all, onBoard, equip, merge, income, RuleError, INTRO, OUTRO, ACT };
