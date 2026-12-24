'use strict';
/* Mỗi tướng đấu trong đội hình cùng giá, cùng sao, đội bạn ngẫu nhiên: xem ai quá mạnh/yếu.  node tools/duel.js [số trận mỗi bậc] */
const D = require('../public/data.js'); const SIM = require('../public/sim.js');
const N = Number(process.argv[2]) || 1500; const STARV = Number(process.argv[3]) || 2;
let seed = 7; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const front = (c) => c.rg <= 2;
function team(pool, n) {
  const p = pool.slice(); const out = []; const used = new Set();
  while (out.length < n) { const c = p.splice(rnd(p.length), 1)[0]; let r; let k; do { r = front(c) ? rnd(2) : 2 + rnd(2); k = rnd(7); } while (used.has(r * 7 + k)); used.add(r * 7 + k); out.push({ c: c.id, s: STARV, it: [], r, k }); }
  return out;
}
const all = []; let T = 0; let F = 0; let draw = 0; let ot = 0; const t0 = Date.now();
for (let cost = 1; cost <= 5; cost++) {
  const pool = D.CHAMPS.filter((c) => c.cost === cost); const w = {}; const g = {}; const dmg = {}; const cast = {};
  for (let i = 0; i < N; i++) {
    const a = team(pool, 4); const b = team(pool, 4); const S = SIM.run(SIM.create([a, b], { seed: i * 31 + cost, stage: 3 }));
    T += S.t; F++; if (S.win < 0) draw++; if (S.t > 26 * 20) ot++;
    S.units.forEach((u) => { if (u.summon) return; g[u.id] = (g[u.id] || 0) + 1; w[u.id] = (w[u.id] || 0) + (S.win < 0 ? 0.5 : S.win === u.team ? 1 : 0); dmg[u.id] = (dmg[u.id] || 0) + u.dealt; cast[u.id] = (cast[u.id] || 0) + u.casts; });
  }
  all.push(`${cost}: ` + pool.map((c) => [w[c.id] / g[c.id] * 100, `${c.id} ${(w[c.id] / g[c.id] * 100).toFixed(0)}% (st ${(dmg[c.id] / g[c.id] | 0)}, chiêu ${(cast[c.id] / g[c.id]).toFixed(1)})`]).sort((x, y) => y[0] - x[0]).map((x) => x[1]).join(' | '));
}
console.log(all.join('\n')); console.log(`dài TB ${(T / F / 20).toFixed(1)}s, quá giờ ${(ot / F * 100).toFixed(1)}%, hòa ${draw}, ${((Date.now() - t0) / F).toFixed(2)}ms/trận`);
