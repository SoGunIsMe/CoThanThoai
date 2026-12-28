'use strict';
/*
 * Luật ván đấu: vàng, cửa hàng, lên cấp, lên sao, đồ, xếp cặp, trừ máu.
 * Không dính tới mạng. Thời gian truyền vào từ ngoài nên kiểm thử chạy nhanh được.
 */
const D = require('./public/data.js');
const SIM = require('./public/sim.js');
const { ECO, BY, ITEM } = D;
const PARTS = Object.keys(D.PARTS); const FULL = D.ITEMS.map((i) => i.id);
const PETS = Object.keys(D.PETS); const INTRO = 1800; const OUTRO = 2200;

class RuleError extends Error {}
const fail = (m) => { throw new RuleError(m); };
const pick = (rng, a) => a[rng.int(a.length)];
const shuffle = (rng, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function create(seats, opt, rng, now) {
  const G = {
    phase: 'plan', stage: 1, round: 0, no: 0, at: now, until: now, speed: opt.speed || 1, plan: opt.plan || 1, uid: 1,
    pool: Object.fromEntries(D.CHAMPS.map((c) => [c.id, ECO.pool[c.cost]])), fights: [], next: null, fair: null, log: [], logAt: 0,
    tiers: rollTiers(rng),
    players: seats.map((s, i) => ({
      i, name: s.name, bot: !!s.bot, skill: s.skill === undefined ? 1 : s.skill, auto: false, hp: ECO.hp, gold: ECO.gold, lvl: 1, xp: 0,
      shop: [null, null, null, null, null], lock: false, bench: Array(ECO.bench).fill(null), board: Array(28).fill(null), items: [],
      streak: 0, alive: true, place: 0, augs: [], choice: null, free: 0, ready: false, opp: [], last: null,
      kim: D.TOOLS.kim.start, bua: D.TOOLS.bua.start, pet: PETS.includes(s.pet) ? s.pet : pick(rng, PETS),
    })),
  };
  for (const p of G.players) { const c = draw(G, rng, 1); if (c) p.bench[0] = unit(G, c); }
  nextRound(G, rng, now);
  return G;
}
/** Bậc lõi của từng đợt, cả bàn giống nhau. */
const rollTiers = (rng) => Object.fromEntries(Object.entries(D.AUG_ROUNDS).map(([k, w]) => { let r = rng.int(100); let t = 0; while (t < 2 && (r -= w[t]) >= 0) t++; return [k, t]; }));
/** Ván lưu từ bản chưa có lõi và phiên chợ: bù phần còn thiếu để chơi tiếp được. */
function upgrade(G, rng) {
  if (!G.tiers) G.tiers = rollTiers(rng);
  if (G.fair === undefined) G.fair = null;
  for (const p of G.players) { p.augs = p.augs || []; p.choice = p.choice || null; p.free = p.free || 0; if (p.offer) { p.items.push(p.offer[0]); } delete p.offer; }
  for (const p of G.players) { if (p.kim === undefined) { p.kim = 1; p.bua = 1; } if (!D.PETS[p.pet]) p.pet = pick(rng, PETS); }
  if (G.next === undefined) G.next = null; if (G.fair && !G.fair.wish) G.fair.wish = {};
  for (const f of G.fights) f.aug = f.aug || [[], []];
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
/** Kho hết tướng giá này thì lấy giá gần nhất còn hàng, ưu tiên rẻ hơn. */
function drawNear(G, rng, cost) {
  for (const c of [cost, cost - 1, cost - 2, cost - 3, cost - 4, cost + 1, cost + 2, cost + 3, cost + 4]) if (c >= 1 && c <= 5) { const id = draw(G, rng, c); if (id) return id; }
  return null;
}
function fillShop(G, p, rng) {
  for (const id of p.shop) if (id) G.pool[id]++;
  p.shop = p.shop.map(() => {
    let r = rng.int(100); let cost = 1;
    for (const o of ECO.odds[p.lvl]) { r -= o; if (r < 0) break; cost++; }
    return drawNear(G, rng, Math.min(cost, 5));
  });
}
/** Tổng một thuộc tính của các lõi đang có. */
const perk = (p, k) => (p.augs || []).reduce((n, id) => n + (D.aug(id)[k] || 0), 0);
const cap = (p) => p.lvl + perk(p, 'cap');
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

/** Đưa 1 tướng vào hàng chờ. Đầy chỗ mà không lên sao được thì trả về false. */
function seat(G, p, c, it) {
  let b = freeBench(p);
  if (b < 0) {
    if (all(p).filter((u) => u.c === c && u.s === 1).length < 2) return false;
    p.bench.push(null); b = p.bench.length - 1;
  }
  p.bench[b] = unit(G, c); if (it) p.bench[b].it = it;
  merge(G, p);
  if (p.bench.length > ECO.bench) p.bench.length = ECO.bench;
  return true;
}
/** Tặng tướng: hết chỗ thì quy ra vàng, đồ vẫn được nhận. */
function gift(G, p, c, it) { if (!seat(G, p, c, it)) { p.gold += BY[c].cost; G.pool[c]++; p.items.push(...(it || [])); } }

/* ---------- Lõi ---------- */

/** Bốc 1 lõi đúng bậc, không trùng cái đã có hoặc đang bày. */
function drawAug(p, tier, rng, skip) {
  const held = [...p.augs, ...skip].map((x) => x.split(':')[0]);
  const a = pick(rng, D.AUGS.filter((x) => x.k === tier && !held.includes(x.id)));
  if (!a.tr) return a.id;
  const mine = Object.keys(SIM.traitCount(all(p))); // Ấn ưu tiên hệ mình đang có
  return `${a.id}:${pick(rng, mine.length ? mine : Object.keys(D.TRAITS))}`;
}
function offerAug(p, tier, rng) { const opts = []; while (opts.length < 3) opts.push(drawAug(p, tier, rng, opts)); p.choice = { tier, opts, used: [false, false, false] }; }
function takeAug(G, p, id, rng) {
  const a = D.aug(id); p.augs.push(id); p.choice = null;
  p.gold += a.gold || 0; if (a.xp) gainXp(p, a.xp);
  if (a.heal) p.hp = Math.min(ECO.hp, p.hp + a.heal);
  for (let i = 0; i < (a.parts || 0); i++) p.items.push(pick(rng, PARTS));
  for (let i = 0; i < (a.items || 0); i++) p.items.push(pick(rng, FULL));
  for (const cost of a.units || []) { const c = drawNear(G, rng, cost); if (c) gift(G, p, c); }
  if (a.twin) {
    const own = all(p).filter((u) => u.s === 1 && BY[u.c].cost <= 3 && G.pool[u.c] >= a.twin); const c = own.length ? pick(rng, own).c : drawNear(G, rng, 2);
    if (!own.length && c) G.pool[c]++;
    for (let i = 0; i < a.twin && c && G.pool[c] > 0; i++) { G.pool[c]--; gift(G, p, c); }
  }
  p.free += a.free || 0;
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
    if (!seat(G, p, id)) fail('Hàng chờ đã đầy.'); // đầy vẫn mua được nếu mua xong là lên sao ngay
    p.gold -= cost; p.shop[a.i] = null;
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
    if (a.from.z === 'b' && a.to.z === 'f' && !y && onBoard(p) >= cap(p)) fail(`Bạn chỉ được đặt ${cap(p)} quân.`);
    B[a.to.i] = x; A[a.from.i] = y;
  },
  roll(G, p, a, rng) {
    if (p.free > 0) p.free--; else if (p.gold < ECO.rollCost) fail('Không đủ vàng.'); else p.gold -= ECO.rollCost;
    fillShop(G, p, rng);
  },
  xp(G, p) {
    if (p.lvl >= ECO.maxLevel) fail('Đã đạt cấp cao nhất.');
    if (p.gold < ECO.xpCost) fail('Không đủ vàng.');
    p.gold -= ECO.xpCost; gainXp(p, ECO.xpGain + perk(p, 'xpUp'));
  },
  lock(G, p) { p.lock = !p.lock; },
  item(G, p, a) {
    if (!Number.isInteger(a.i) || !p.items[a.i]) fail('Không có món đồ này.');
    const z = at(p, a.to); lockedFight(G, a.to.z);
    const u = z[a.to.i]; if (!u) fail('Hãy thả đồ lên một quân.');
    if (!equip(p, u, p.items[a.i])) fail('Quân này đã đeo đủ 3 món.');
    p.items.splice(a.i, 1);
  },
  /** Gỡ hết đồ của 1 quân về túi, tốn 1 kìm. */
  strip(G, p, a) {
    if (p.kim < 1) fail('Bạn hết kìm. Sang chặng mới sẽ có thêm.');
    const z = at(p, a); lockedFight(G, a.z);
    const u = z[a.i]; if (!u) fail('Không có quân ở đây.');
    if (!u.it.length) fail('Quân này chưa đeo đồ.');
    p.items.push(...u.it.splice(0)); p.kim--;
  },
  /** Đập 1 món trong túi, tốn 1 búa: món đã ghép tách thành 2 mảnh, mảnh thì rèn ra mảnh khác. */
  smash(G, p, a, rng) {
    if (p.bua < 1) fail('Bạn hết búa. Sang chặng mới sẽ có thêm.');
    const id = Number.isInteger(a.i) ? p.items[a.i] : null; if (!id) fail('Không có món đồ này.');
    p.items.splice(a.i, 1, ...(ITEM[id].part ? [pick(rng, PARTS.filter((x) => x !== id))] : ITEM[id].from)); p.bua--;
  },
  /** Ghép 2 mảnh ngay trong túi. */
  fuse(G, p, a) {
    if (!Number.isInteger(a.i) || !Number.isInteger(a.j) || a.i === a.j || !p.items[a.i] || !p.items[a.j]) fail('Không có món đồ này.');
    const id = ITEM[p.items[a.i]].part && ITEM[p.items[a.j]].part ? D.combine(p.items[a.i], p.items[a.j]) : null; if (!id) fail('Chỉ ghép được 2 mảnh với nhau.');
    p.items[Math.min(a.i, a.j)] = id; p.items.splice(Math.max(a.i, a.j), 1);
  },
  aug(G, p, a, rng) {
    if (!p.choice) fail('Chưa tới lúc chọn lõi.');
    if (!Number.isInteger(a.i) || !p.choice.opts[a.i]) fail('Chọn 1 trong 3 lõi.');
    takeAug(G, p, p.choice.opts[a.i], rng);
  },
  reaug(G, p, a, rng) {
    const c = p.choice; if (!c) fail('Chưa tới lúc chọn lõi.');
    if (!Number.isInteger(a.i) || !c.opts[a.i]) fail('Chọn 1 trong 3 lõi.');
    if (c.used[a.i]) fail('Ô này đã đổi rồi.');
    c.used[a.i] = true; c.opts[a.i] = drawAug(p, c.tier, rng, c.opts);
  },
  pick(G, p, a) {
    const f = G.fair; if (G.phase !== 'fair' || !f) fail('Chưa tới phiên chợ.');
    if (f.done[p.i] !== undefined) fail('Bạn đã chọn rồi.');
    if (!f.waves.slice(0, f.wave + 1).some((w) => w.includes(p.i))) fail('Chưa tới lượt bạn.');
    const s = Number.isInteger(a.i) ? f.slots[a.i] : null; if (!s) fail('Không có tướng này.');
    if (s.by !== null) fail('Người khác đã lấy mất rồi.');
    takeSlot(G, p, a.i);
  },
  /** Đặt trước ở phiên chợ: tới lượt là lấy ngay nếu còn. Bấm lại để bỏ. */
  wish(G, p, a) {
    const f = G.fair; if (G.phase !== 'fair' || !f || f.done[p.i] !== undefined) fail('Chưa đặt trước được lúc này.');
    const s = Number.isInteger(a.i) ? f.slots[a.i] : null; if (!s) fail('Không có tướng này.');
    if (s.by !== null) fail('Người khác đã lấy mất rồi.');
    if (f.wish[p.i] === a.i) delete f.wish[p.i]; else f.wish[p.i] = a.i;
  },
  ready(G, p) { if (p.choice) fail('Hãy chọn lõi trước.'); if (G.phase === 'plan') p.ready = !p.ready; },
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
const income = (p) => ({ int: Math.min(Math.max(ECO.interest, ...(p.augs || []).map((id) => D.aug(id).interest || 0)), Math.floor(p.gold / 10)), streak: ECO.streak[Math.min(5, Math.abs(p.streak))] });

function nextRound(G, rng, now) {
  G.round++; G.no++; G.fights = [];
  if (G.round > D.ROUNDS(G.stage)) { G.stage++; G.round = 1; if (G.stage > 2) for (const p of live(G)) { p.kim = Math.min(D.TOOL_MAX, p.kim + 1); p.bua = Math.min(D.TOOL_MAX, p.bua + 1); } }
  G.next = isPve(G) ? null : pairs(G, rng); // ghép cặp sớm để mọi người biết trước đối thủ
  if (G.stage > 1 && G.round === D.FAIR.round) startFair(G, rng, now); else startPlan(G, rng, now);
}

/* ---------- Phiên chợ ---------- */

/** Tướng cầm đồ đi vòng quanh, nhiều hơn số người 1 con. Ít máu chọn trước, mỗi lượt 2 người (bàn ít người thì 1). */
function startFair(G, rng, now) {
  const ps = shuffle(rng, live(G)).sort((a, b) => a.hp - b.hp); const n = ps.length + 1;
  const costs = shuffle(rng, D.FAIR.costs[Math.min(5, G.stage)]).slice(0, n); const bag = G.stage >= D.FAIR.full ? shuffle(rng, FULL) : [...shuffle(rng, PARTS), ...shuffle(rng, PARTS)];
  const slots = costs.map((cost, i) => ({ c: drawNear(G, rng, cost), it: bag[i], by: null, gold: 0, rare: false })).filter((s) => s.c);
  if (G.stage >= 3) { const r = slots[rng.int(slots.length)]; r.rare = true; r.gold = D.FAIR.rare[Math.min(5, G.stage)]; if (ITEM[r.it].part) r.it = pick(rng, FULL); }
  const per = ps.length > 4 ? 2 : 1; const waves = [];
  for (let i = 0; i < ps.length; i += per) waves.push(ps.slice(i, i + per).map((p) => p.i));
  // Mọi mốc giờ tính từ G.at để tạm dừng không làm lệch
  G.phase = 'fair'; G.at = now; G.fair = { slots, waves, wave: -1, next: D.FAIR.intro, go: {}, done: {}, wish: {}, end: 0 };
  G.until = now + D.FAIR.intro + waves.length * D.FAIR.wave;
}
function takeSlot(G, p, i) { const f = G.fair; const s = f.slots[i]; s.by = p.i; f.done[p.i] = i; delete f.wish[p.i]; p.gold += s.gold || 0; for (const k in f.wish) if (f.wish[k] === i) delete f.wish[k]; gift(G, p, s.c, [s.it]); }
function closeFair(G, rng, now) {
  const f = G.fair;
  for (const p of live(G)) if (f.done[p.i] === undefined) { const free = f.slots.map((s, i) => (s.by === null ? i : -1)).filter((i) => i >= 0); if (free.length) takeSlot(G, p, pick(rng, free)); }
  for (const s of f.slots) if (s.by === null) G.pool[s.c]++;
  G.fair = null; startPlan(G, rng, now);
}
function tickFair(G, rng, now) {
  const f = G.fair; const t = now - G.at; let moved = false; const left = (w) => w.filter((i) => f.done[i] === undefined);
  const open = () => f.waves.slice(0, f.wave + 1).flat();
  if (f.end) { if (t < f.end) return false; closeFair(G, rng, now); return true; }
  if (f.wave < f.waves.length - 1 && (t >= f.next || (f.wave >= 0 && !left(open()).length))) {
    f.wave++; f.next = t + D.FAIR.wave; for (const i of f.waves[f.wave]) f.go[i] = t + 700 + rng.int(1700); moved = true;
  }
  for (const i of left(open())) if (f.wish[i] !== undefined && f.slots[f.wish[i]].by === null) { takeSlot(G, G.players[i], f.wish[i]); moved = true; } // ai ít máu xét trước
  for (const i of left(open())) {
    const p = G.players[i]; if (!(p.bot || p.auto) || t < (f.go[i] || 0)) continue;
    takeSlot(G, p, require('./bot.js').choose(G, p, rng)); moved = true;
  }
  if (f.wave === f.waves.length - 1 && (!left(open()).length || t >= f.next)) { f.end = t + 1100; moved = true; }
  G.until = G.at + (f.end || f.next + (f.waves.length - 1 - f.wave) * D.FAIR.wave);
  return moved;
}

function startPlan(G, rng, now) {
  G.phase = 'plan'; G.at = now;
  for (const p of live(G)) {
    p.ready = false;
    if (G.no > 1) {
      const c = income(p); const base = G.no - 1 < ECO.base.length ? ECO.base[G.no - 1] : 5;
      p.gold += base + c.int + c.streak; p.got = { base, int: c.int, streak: c.streak };
      gainXp(p, 2);
    }
    if (!p.lock) fillShop(G, p, rng);
    p.lock = false; p.free = perk(p, 'free');
    if (label(G) in G.tiers) offerAug(p, G.tiers[label(G)], rng);
  }
  G.until = now + ((G.no <= 2 ? ECO.plan1 : ECO.plan) + (label(G) in G.tiers ? 15 : 0)) * 1000 * G.plan;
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
/** Cặp đã báo trước còn dùng được không (đủ mặt người còn sống, không ai thừa). */
const goodNext = (G) => { const n = G.next; if (!n) return false; const s = n.flatMap((f) => (f.ghost ? [f.a] : [f.a, f.b])).sort().join(); return s === live(G).map((p) => p.i).sort().join() && n.every((f) => G.players[f.b].alive); };
const army = (p) => p.board.map((u, i) => (u ? { c: u.c, s: u.s, it: u.it.slice(), r: (i / 7) | 0, k: i % 7, u: u.u } : null)).filter(Boolean);
function mobArmy(G) {
  const out = []; const slots = [[1, 3], [1, 1], [1, 5], [2, 2], [2, 4], [0, 3]]; let n = 0;
  for (const [c, k, s] of D.PVE[label(G)].mobs) for (let i = 0; i < k; i++) { const [r, col] = slots[n++]; out.push({ c, s, it: [], r, k: col }); }
  return out;
}

/** Còn chỗ trên bàn mà hàng chờ có quân thì tự đưa ra, mạnh trước. */
function autoPlace(p) {
  while (onBoard(p) < cap(p)) {
    let b = -1; let bv = -1;
    p.bench.forEach((u, i) => { if (u) { const v = BY[u.c].cost * D.copies(u.s); if (v > bv) { bv = v; b = i; } } });
    if (b < 0) return;
    const c = BY[p.bench[b].c]; const rows = c.rg > 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]; let to = -1;
    for (const r of rows) for (const k of [3, 2, 4, 1, 5, 0, 6]) if (to < 0 && !p.board[r * 7 + k]) to = r * 7 + k;
    p.board[to] = p.bench[b]; p.bench[b] = null;
  }
}

function startFight(G, rng, now) {
  for (const p of live(G)) { if (p.choice) takeAug(G, p, pick(rng, p.choice.opts), rng); autoPlace(p); }
  G.phase = 'fight'; G.at = now;
  const pve = isPve(G);
  const list = pve ? live(G).map((p) => ({ a: p.i, b: -1, ghost: false })) : goodNext(G) ? G.next : pairs(G, rng);
  let wait = 0;
  G.fights = list.map((f) => {
    const A = army(G.players[f.a]); const B = f.b < 0 ? mobArmy(G) : army(G.players[f.b]);
    const seed = rng.int(4294967295) + 1; const aug = [G.players[f.a].augs.slice(), f.b < 0 ? [] : G.players[f.b].augs.slice()];
    const S = SIM.run(SIM.create([A, B], { seed, stage: G.stage, aug }));
    const o = { a: f.a, b: f.b, ghost: f.ghost, seed, A, B, aug, stage: G.stage, win: S.win, left: [SIM.survivors(S, 0), SIM.survivors(S, 1)], len: S.t, loot: S.loot };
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
    p.alive = false; p.hp = 0; p.place = before - k; p.choice = null;
    for (const u of all(p)) G.pool[u.c] += D.copies(u.s);
    for (const id of p.shop) if (id) G.pool[id]++;
    p.shop = [null, null, null, null, null]; p.bench = Array(ECO.bench).fill(null); // bàn cờ giữ lại để xem
    if (p.place > 1) say(G, p.i, `bị loại, hạng ${p.place}.`, 'out');
  });
  const rest = live(G);
  if (rest.length <= 1) {
    if (rest.length) rest[0].place = 1;
    G.phase = 'end'; G.at = now; G.until = 0; G.fights = []; G.next = null;
    say(G, G.players.find((p) => p.place === 1).i, 'vô địch!', 'win');
    return;
  }
  nextRound(G, rng, now);
}
/** Kết thúc ngay pha hiện tại, không chờ giờ. */
function advance(G, rng, now) { (G.phase === 'plan' ? startFight : G.phase === 'fair' ? closeFair : endFight)(G, rng, now); }

/** Gọi đều đặn. Trả về true nếu ván chuyển pha. */
function tick(G, rng, now) {
  if (G.phase === 'end') return false;
  const hs = humans(G).filter((p) => p.alive);
  if (!hs.length && humans(G).length) { // người thật đã bị loại hết: đánh nốt cho xong để ra bảng xếp hạng
    for (let k = 0; k < 400 && G.phase !== 'end'; k++) advance(G, rng, now);
    return true;
  }
  if (G.phase === 'fair') return tickFair(G, rng, now);
  const skip = G.phase === 'plan' && hs.length && hs.every((p) => p.ready || p.auto) && hs.some((p) => p.ready);
  if (!skip && now < G.until) return false;
  advance(G, rng, now);
  return true;
}

/* ---------- Bản gửi cho người chơi ---------- */
const u3 = (u) => (u ? [u.c, u.s, u.it, u.u] : null);
const pub = (p) => ({ i: p.i, name: p.name, bot: p.bot, auto: p.auto, hp: p.hp, lvl: p.lvl, streak: p.streak, alive: p.alive, place: p.place, ready: p.ready, board: p.board.map(u3), bench: p.bench.map(u3), items: p.items, augs: p.augs, cap: cap(p), last: p.last, pet: p.pet, rich: Math.min(5, Math.floor(p.gold / 10)) });
const priv = (p, G) => ({ kim: p.kim, bua: p.bua, wish: G && G.fair && G.fair.wish[p.i] !== undefined ? G.fair.wish[p.i] : null, gold: p.gold, xp: p.xp, shop: p.shop, lock: p.lock, free: p.free, choice: p.choice, got: p.got || null });

module.exports = { create, upgrade, act, tick, advance, startFight, endFight, cap, takeAug, live, label, isPve, pub, priv, all, onBoard, equip, merge, income, RuleError, INTRO, OUTRO, ACT };
