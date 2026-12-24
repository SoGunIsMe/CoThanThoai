'use strict';
/* Bot: chỉ dùng đúng các lệnh như người chơi. skill 0 dễ, 1 vừa, 2 khó. */
const D = require('./public/data.js');
const SIM = require('./public/sim.js');
const { BY, ITEM, ECO } = D;

// Món hợp vai: càng cao càng hợp
const FIT = {
  range: { nothan: 9, riuthan: 9, quatmo: 8, trongdong: 7, cungthantoc: 7, giaolua: 6, thuanthien: 5, buaongdung: 4, nanhho: 4, huyetdao: 4, vongdong: 3 },
  assassin: { riuthan: 9, nothan: 8, huyetdao: 8, thuanthien: 7, giapsat: 6, giaolua: 6, buaongdung: 5, vongdong: 5, saotruc: 4 },
  melee: { huyetdao: 9, vongdong: 8, giapsat: 8, thuanthien: 7, buaongdung: 8, banhchung: 6, ruavang: 5, nanhho: 5, aolua: 5, homenh: 4, saotruc: 4, kimquy: 4 },
  mage: { ngoclong: 9, holo: 8, giengtien: 8, duocma: 8, saotruc: 7, thuanthien: 6, chuong: 5, trongdong: 5 },
  tank: { aolua: 9, kimquy: 9, homenh: 8, banhchung: 9, voson: 9, khoto: 8, ruavang: 8, guongdong: 7, chenthuoc: 7, lada: 6, chuong: 6, nanhho: 3 },
  support: { giengtien: 8, holo: 8, saotruc: 7, lada: 7, chenthuoc: 6, guongdong: 6, chuong: 6, ngoclong: 5 },
};
const worth = (u) => BY[u.c].cost * [0, 1, 2.9, 9][u.s] * (1 + u.it.length * 0.12) + u.s;

/** Sức mạnh ước lượng của cả đội: giá trị quân cộng thưởng mốc hệ tộc. */
function power(list, augs) {
  let v = 0; for (const u of list) v += worth(u);
  const n = SIM.traitCount(list, augs); const avg = v / Math.max(1, list.length); let b = 0;
  for (const t in n) { const l = SIM.traitLevel(t, n[t]); if (l) b += avg * (0.35 + 0.45 * l) * (n[t] >= 4 ? 1.2 : 1); else if (n[t] > 1) b += avg * 0.08; }
  return v + b;
}
function bestTeam(units, size, tries, augs) {
  const list = units.slice().sort((a, b) => worth(b) - worth(a));
  // Không xếp 2 quân trùng tướng trừ khi thiếu quân
  const uniq = []; const dup = []; const seen = new Set();
  for (const u of list) (seen.has(u.c) ? dup : (seen.add(u.c), uniq)).push(u);
  let team = [...uniq, ...dup].slice(0, size); let rest = [...uniq, ...dup].slice(size); let best = power(team, augs);
  for (let pass = 0; pass < tries; pass++) {
    let done = true;
    for (let i = 0; i < team.length; i++) for (let j = 0; j < rest.length; j++) {
      const t = team.slice(); t[i] = rest[j];
      const v = power(t, augs); if (v > best + 0.01) { rest = rest.slice(); rest[j] = team[i]; team = t; best = v; done = false; }
    }
    if (done) break;
  }
  return team;
}

function place(p, team, rng) {
  const units = [...p.board, ...p.bench].filter(Boolean); const on = new Set(team);
  const board = Array(28).fill(null); const flip = rng.int(2);
  const col = (k) => (flip ? 6 - k : k);
  const put = (u, rows, cols) => { for (const r of rows) for (const k of cols) { const i = r * 7 + col(k); if (!board[i]) { board[i] = u; return; } } for (let i = 0; i < 28; i++) if (!board[i]) { board[i] = u; return; } };
  const role = (u) => BY[u.c].role;
  const order = team.slice().sort((a, b) => worth(b) - worth(a));
  for (const u of order.filter((x) => role(x) === 'tank')) put(u, [0, 1], [3, 2, 4, 1, 5, 0, 6]);
  for (const u of order.filter((x) => role(x) === 'melee')) put(u, [0, 1], [2, 4, 3, 5, 1, 0, 6]);
  for (const u of order.filter((x) => role(x) === 'assassin')) put(u, [2, 1], [0, 6, 1, 5, 2, 4, 3]);
  for (const u of order.filter((x) => BY[x.c].rg > 2 || role(x) === 'support')) if (!board.includes(u)) put(u, [3, 2], [3, 2, 4, 1, 5, 0, 6]);
  p.board = board;
  const bench = units.filter((u) => !on.has(u)); p.bench = Array(ECO.bench).fill(null).map((_, i) => bench[i] || null);
}

function items(p, team, G, skill) {
  if (!team.length) return;
  const order = team.slice().sort((a, b) => worth(b) - worth(a));
  const carry = order.filter((u) => ['range', 'mage', 'assassin', 'melee'].includes(BY[u.c].role)); const tank = order.filter((u) => ['tank', 'melee'].includes(BY[u.c].role));
  const who = [carry[0], tank.find((u) => u !== carry[0]), carry[1], carry[2], ...order].filter(Boolean);
  const cap = (u) => u.it.length < ECO.itemMax;
  for (let guard = 0; guard < 12; guard++) {
    let best = null; const parts = p.items.filter((x) => ITEM[x].part);
    const tryIt = (id, need) => who.forEach((u, k) => {
      if (!cap(u) || u.it.some((x) => ITEM[x].part)) return;
      const v = ((FIT[BY[u.c].role] || {})[id] || 0) * (u.it.includes(id) ? 0.6 : 1) - k * 1.1; if (v > 0 && (!best || v > best.v)) best = { v, u, need };
    });
    for (const id of p.items) if (!ITEM[id].part) tryIt(id, [id]);
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) tryIt(D.combine(parts[i], parts[j]), [parts[i], parts[j]]);
    if (!best || (skill === 0 && guard >= 1)) break;
    for (const id of best.need) { p.items.splice(p.items.indexOf(id), 1); require('./game.js').equip(p, best.u, id); }
  }
}

const TARGET = { 1: [1, 2, 3], 2: [3, 4, 4, 4, 5, 5], 3: [5, 6, 6, 6, 6, 6], 4: [7, 7, 7, 7, 7, 8], 5: [8, 8, 8, 8, 8, 8], 6: [8, 9, 9, 9, 9, 9] };

// Cách tiêu vàng theo chặng 1..6: keep = mức vàng cố giữ, floor = tung lại cho tới khi còn chừng này, up = cộng thêm vào cấp mục tiêu
const STYLE = [
  { keep: [0, 0, 0, 0, 0, 0], floor: [99, 99, 30, 24, 20, 14], up: -1, noise: 9, skip: 40 },
  { keep: [0, 10, 20, 20, 20, 0], floor: [99, 99, 40, 26, 22, 8], up: 0, noise: 5, skip: 30 },
  { keep: [0, 10, 20, 10, 10, 0], floor: [99, 99, 40, 4, 10, 2], up: 0, noise: 4, skip: 0 },
];

function think(G, p, rng) {
  const { act, all, onBoard, cap } = require('./game.js');
  const skill = p.bot ? p.skill : 1; const go = (a) => { try { act(G, p.i, a, rng); return true; } catch (e) { return false; } };
  if (p.choice) go({ t: 'aug', i: skill === 0 ? rng.int(3) : bestAug(G, p, rng) });
  const C = p.cfg || STYLE[skill]; const sg = Math.min(6, G.stage) - 1; const danger = p.hp < 35;
  const keep = danger && skill ? 0 : Math.min(C.keep[sg], Math.floor((p.gold + 3) / 10) * 10);

  const want = (id) => {
    const c = BY[id]; const mine = all(p); const same = mine.filter((u) => u.c === id);
    if (same.some((u) => u.s === 3)) return 0;
    const one = same.filter((u) => u.s === 1).length;
    let v = c.cost * 0.7;
    if (one === 2) v += 9; else if (same.length) v += 4 + (one ? 1.5 : 0);
    const cnt = SIM.traitCount([...p.board.filter(Boolean), { c: id }], p.augs); const old = SIM.traitCount(p.board.filter(Boolean), p.augs);
    for (const t of c.t) { if (SIM.traitLevel(t, cnt[t]) > SIM.traitLevel(t, old[t] || 0)) v += 4; else v += Math.min(3, (cnt[t] - 1) * 0.8); }
    if (mine.length < cap(p) + 2) v += 3;
    if (G.stage >= 4 && c.cost === 1 && !same.length) v -= 5;
    if (C.noise) v += rng.int(C.noise * 2 + 1) / 2 - C.noise / 2;
    return v;
  };
  const shopping = () => {
    if (C.skip && rng.int(100) < C.skip) return;
    for (let guard = 0; guard < 6; guard++) {
      let bi = -1; let bv = 4.2;
      p.shop.forEach((id, i) => { if (!id) return; const v = want(id); const c = BY[id].cost; if (p.gold < c) return; if (p.gold - c < keep && v < 9) return; if (v > bv) { bv = v; bi = i; } });
      if (bi < 0) return;
      if (p.bench.indexOf(null) < 0 && !clean()) return;
      if (!go({ t: 'buy', i: bi })) return;
    }
  };
  /** Bán quân ít giá trị nhất trên hàng chờ. */
  const clean = () => {
    let b = -1; let bv = Infinity; const mine = all(p);
    p.bench.forEach((u, i) => { if (!u) return; const same = mine.filter((x) => x.c === u.c).length; const v = worth(u) + (same > 1 ? 5 * same : 0) + (SIM.traitCount(p.board.filter(Boolean))[BY[u.c].t[0]] || 0); if (v < bv) { bv = v; b = i; } });
    return b >= 0 && go({ t: 'sell', z: 'b', i: b });
  };

  shopping();
  const tl = TARGET[Math.min(6, G.stage)]; let goal = tl[Math.min(tl.length, G.round) - 1]; goal += C.up;
  while (p.lvl < goal && p.gold - ECO.xpCost >= Math.min(keep, 30)) if (!go({ t: 'xp' })) break;
  if (skill > 0 && p.lvl < 9 && p.gold > 58 && G.stage >= 4) while (p.gold >= 58 && p.lvl < 9) if (!go({ t: 'xp' })) break;
  shopping();
  const floor = danger && skill ? 2 : C.floor[sg];
  for (let k = 0; k < 30 && (p.free > 0 || (p.gold - ECO.rollCost >= floor && G.stage >= 2)); k++) { if (!go({ t: 'roll' })) break; shopping(); }

  const team = bestTeam(all(p), cap(p), skill === 0 ? 1 : 4, p.augs);
  place(p, team, rng);
  // Quân ở hàng chờ đang giữ đồ mà không dùng tới thì bán lấy lại đồ
  if (skill > 0) p.bench.forEach((u, i) => { if (u && u.it.length && u.s < 3 && all(p).filter((x) => x.c === u.c).length === 1) go({ t: 'sell', z: 'b', i }); });
  if (G.no >= 3) items(p, team, G, skill);
  // Giữ chỗ trống cho vòng sau
  while (p.bench.filter(Boolean).length > 7 && clean());
  if (onBoard(p) > cap(p)) throw new Error('bot xếp quá số quân');
}

/** Chấm lõi: thứ tăng sức cả đội là an toàn, kinh tế thì sớm mới đáng. */
function bestAug(G, p, rng) {
  if (p.dice) return rng.int(3); // công cụ đo cân bằng: chọn hú họa để số liệu khách quan
  const early = G.stage === 2; const n = SIM.traitCount(p.board.filter(Boolean), p.augs); let bi = 0; let bv = -Infinity;
  p.choice.opts.forEach((id, i) => {
    const a = D.aug(id); let v = 5 + rng.int(30) / 10;
    if (a.gold || a.xp || a.interest || a.free) v += early ? 1.5 : -1.5;
    if (a.units || a.twin) v += early ? 1 : 0;
    if (a.cap) v += 3; if (a.items) v += 1.5; if (a.heal) v += p.hp < 45 ? 2 : -1;
    if (a.t) { const c = n[a.t] || 0; v += c && SIM.traitLevel(a.t, c + a.tr) > SIM.traitLevel(a.t, c) ? 3 : -3; }
    if (v > bv) { bv = v; bi = i; }
  });
  return bi;
}
/** Phiên chợ: lấy tướng đang cần, đồ hợp vai. */
function choose(G, p, rng) {
  const mine = [...p.board, ...p.bench].filter(Boolean); let bi = -1; let bv = -Infinity;
  G.fair.slots.forEach((s, i) => {
    if (s.by !== null) return; const c = BY[s.c]; const same = mine.filter((u) => u.c === s.c && u.s === 1).length;
    let v = c.cost + (same === 2 ? 6 : same ? 2 : 0) + rng.int(20) / 10 + (p.skill === 0 ? rng.int(60) / 10 : 0);
    if (!ITEM[s.it].part) v += Math.max(0, ...mine.map((u) => (FIT[BY[u.c].role] || {})[s.it] || 0)) / 3;
    if (v > bv) { bv = v; bi = i; }
  });
  return bi;
}

module.exports = { think, choose, bestTeam, power, FIT };
