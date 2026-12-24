'use strict';
/* Cho 8 bot đánh trọn ván rồi thống kê hạng trung bình.  node tools/balance.js [số ván] [hạt giống] */
const D = require('../public/data.js'); const SIM = require('../public/sim.js'); const G0 = require('../game.js');
const N = Number(process.argv[2]) || 40; const base = Number(process.argv[3]) || 1; const J = process.argv[4] === 'json';
// Chia cho nhiều tiến trình, chừa lại vài nhân cho máy
if (!J && N > 30) {
  const { execFile } = require('child_process'); const W = Math.max(1, Math.min(6, require('os').cpus().length - 2)); const all = [];
  for (let w = 0; w < W; w++) execFile(process.execPath, [__filename, Math.ceil(N / W), base * 100 + w, 'json', ...(process.argv[4] === 'mix' ? ['mix'] : [])], { maxBuffer: 1e8 }, (e, out) => {
    if (e) throw e; all.push(JSON.parse(out)); if (all.length < W) return;
    const s = all.reduce((a, b) => { for (const k in b) if (typeof b[k] === 'number') a[k] += b[k]; else for (const x in b[k]) { if (Array.isArray(b[k][x])) { const y = a[k][x] = a[k][x] || [0, 0]; y[0] += b[k][x][0]; y[1] += b[k][x][1]; } else a[k][x] = (a[k][x] || 0) + b[k][x]; } return a; });
    report(s, Math.ceil(N / W) * W);
  });
} else main();
function main() {
const mk = (s) => { let a = s >>> 0; return { int: (n) => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n); } }; };
const st = { a: {}, c: {}, t: {}, i: {}, s3: {}, rounds: 0, lens: 0, fights: 0, ot: 0, skill: {}, end: {}, lvl: 0 };
const add = (m, k, v) => { const x = m[k] = m[k] || [0, 0]; x[0] += v; x[1]++; };
for (let g = 0; g < N; g++) {
  const rng = mk(base * 7919 + g); let now = 0;
  const G = G0.create(Array.from({ length: 8 }, (_, i) => ({ name: `B${i}`, bot: true, skill: process.argv[5] || process.argv[4] === 'mix' ? i % 3 : 2 })), {}, rng, now);
  if (process.argv[4] !== 'mix' && process.argv[5] !== 'mix') G.players.forEach((p) => { p.dice = true; });
  while (G.phase !== 'end') { now = G.until + 1; const plan = G.phase === 'plan'; if (G.phase === 'fair') G0.tick(G, rng, now); else G0.advance(G, rng, now); if (plan) for (const f of G.fights) if (f.b >= 0) { st.lens += f.len; st.fights++; if (f.len > 520) st.ot++; } if (G.no > 60) throw new Error('ván quá dài'); }
  st.rounds += G.no; st.end[G.stage] = (st.end[G.stage] || 0) + 1;
  for (const p of G.players) {
    for (const id of p.augs) add(st.a, `${D.aug(id).k}${id.split(':')[0]}`, p.place);
    add(st.skill, p.skill, p.place); st.lvl += p.lvl; const t = p.board.filter(Boolean); const seen = new Set();
    for (const u of t) { if (!seen.has(u.c)) add(st.c, u.c, p.place); seen.add(u.c); if (u.s === 3) add(st.s3, BY(u.c), p.place); for (const it of u.it) if (!D.ITEM[it].part) add(st.i, it, p.place); }
    const n = SIM.traitCount(t); for (const k in n) { const l = SIM.traitLevel(k, n[k]); if (l) add(st.t, `${k}${D.TRAITS[k].at[l - 1]}`, p.place); }
  }
}
if (J) process.stdout.write(JSON.stringify(st)); else report(st, N);
}
function BY(c) { return D.BY[c].cost; }
function report(s, n) {
  const show = (m) => Object.entries(m).map(([k, [v, c]]) => [v / c, `${k} ${(v / c).toFixed(2)}(${c})`]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' ');
  for (const k of [0, 1, 2]) console.log('LÕI', D.AUG_TIER[k], show(Object.fromEntries(Object.entries(s.a).filter(([x]) => x[0] === String(k)).map(([x, v]) => [x.slice(1), v]))));
  console.log('TƯỚNG', show(s.c)); console.log('HỆ', show(s.t)); console.log('ĐỒ', show(s.i)); console.log('3 SAO theo giá', show(s.s3), '| BOT', show(s.skill));
  console.log(`vòng TB ${(s.rounds / n).toFixed(1)}, trận TB ${(s.lens / s.fights / 20).toFixed(1)}s, quá giờ ${(s.ot / s.fights * 100).toFixed(1)}%, cấp cuối TB ${(s.lvl / n / 8).toFixed(1)}, kết ở chặng`, JSON.stringify(s.end));
}
