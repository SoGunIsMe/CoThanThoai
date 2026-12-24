'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const D = require('../public/data.js'); const SIM = require('../public/sim.js'); const { seeded } = require('./util.js');
const U = (c, r, k, s, it) => ({ c, s: s || 1, it: it || [], r, k });
const army = (rng, n, items) => { const used = new Set(); return Array.from({ length: n }, () => { let i; do i = rng.int(28); while (used.has(i)); used.add(i); return U(D.CHAMPS[rng.int(D.CHAMPS.length)].id, (i / 7) | 0, i % 7, 1 + rng.int(3), items ? Array.from({ length: rng.int(4) }, () => D.ITEMS[rng.int(D.ITEMS.length)].id) : []); }); };
const sum = (S) => JSON.stringify([S.t, S.win, S.units.map((u) => [u.id, u.cell, Math.round(u.hp * 1e6), Math.round(u.dealt * 1e6), u.casts])]);

test('cùng đội hình và hạt giống thì trận y hệt, có ghi hình hay không', () => {
  for (let i = 0; i < 60; i++) { const r = seeded(i); const a = army(r, 6, true); const b = army(r, 6, true); const L = D.AUGS.map((x) => (x.tr ? `${x.id}:lac` : x.id)); const o = { seed: i + 5, stage: 4, aug: [[L[r.int(L.length)], L[r.int(L.length)]], [L[r.int(L.length)]]] };
    const x = SIM.run(SIM.create([a, b], o)); const y = SIM.create([a, b], { ...o, rec: true }); let ev = 0; while (!y.over) { SIM.step(y); ev += y.ev.length; y.ev.length = 0; }
    assert.equal(sum(x), sum(y)); assert.ok(ev > 20); }
});
test('trận ngẫu nhiên: không trùng ô, máu hợp lệ, luôn kết thúc', () => {
  for (let i = 0; i < 120; i++) { const r = seeded(1000 + i); const S = SIM.create([army(r, 1 + r.int(9), true), army(r, 1 + r.int(9), true)], { seed: i + 1, stage: 1 + r.int(7) });
    while (!S.over) { SIM.step(S); const seen = new Set(); for (const u of S.units) if (!u.dead) { assert.ok(!seen.has(u.cell), 'hai quân chung một ô'); seen.add(u.cell); assert.equal(S.occ[u.cell], u); assert.ok(Number.isFinite(u.hp) && u.hp <= u.max + 1e-6 && u.mana <= u.mmax && Number.isFinite(u.dealt)); } }
    assert.ok(S.t <= 42 * 20); }
});
test('công bằng: hai đội giống hệt nhau thắng xấp xỉ 50%', () => {
  let w = 0; let n = 0; for (let i = 0; i < 700; i++) { const a = army(seeded(5000 + i), 5); const S = SIM.run(SIM.create([a, a], { seed: i * 3 + 1, stage: 3 })); if (S.win >= 0) { n++; w += S.win === 0; } }
  assert.ok(w / n > 0.43 && w / n < 0.57, `đội nhà thắng ${(w / n * 100).toFixed(1)}%`);
});
test('mỗi tướng đều tung chiêu được ở 1, 2, 3 sao và có tác dụng', () => {
  for (const c of D.CHAMPS) for (const s of [1, 2, 3]) {
    const S = SIM.create([[U(c.id, 0, 3, s), U('langlieu', 0, 2, 2), U('coctia', 0, 4, 2)], [U('voichin', 0, 3, 2), U('chantinh', 0, 2, 2), U('moctinh', 1, 3, 2)]], { seed: 9, stage: 3, rec: true });
    const u = S.units[0]; u.mana = u.mmax; const kinds = new Set(); while (!S.over && u.casts < 1) { SIM.step(S); } assert.ok(u.casts >= 1, `${c.id} không tung được chiêu`); S.ev.length = 0; for (let i = 0; i < 40 && !S.over; i++) SIM.step(S); for (const e of S.ev) kinds.add(e.k);
    assert.ok(['dmg', 'heal', 'shield', 'fx'].some((k) => kinds.has(k)), c.id); }
});
test('hệ tộc: cộng đúng chỉ số theo mốc, tướng trùng chỉ tính 1', () => {
  const one = (list) => SIM.create([list, [U('chuot', 0, 0)]], { seed: 1 });
  let S = one([U('langlieu', 0, 1), U('coctia', 0, 2)]); assert.equal(S.units[0].perm.ar, D.TRAITS.ho.v.a[0]);
  S = one([U('langlieu', 0, 1), U('langlieu', 0, 2)]); assert.equal(S.units[0].perm.ar, 0);
  S = one([U('sodua', 0, 1), U('motgio', 0, 2)]); assert.equal(S.units[0].max, Math.round(D.BY.sodua.hp) + Math.round(D.BY.sodua.hp * D.TRAITS.dung.v.h[0] / 100));
  S = one([U('matroi', 3, 1), U('hotinh', 3, 2)]); assert.equal(S.units[0].AP, 100 + D.TRAITS.phap.v.a[0]);
  S = one([U('antiem', 3, 1), U('sodua', 0, 2)]); assert.ok(S.units[0].sh.length === 1);
});
test('Âm Phủ sống lại đúng 1 lần, Thích Khách nhảy ra sau', () => {
  let S = SIM.create([[U('motgio', 0, 3), U('matroi', 3, 3)], [U('giaolong', 0, 3, 2)]], { seed: 3, stage: 5, rec: true }); let rise = 0; while (!S.over) { SIM.step(S); rise += S.ev.filter((e) => e.k === 'rise').length; S.ev.length = 0; } assert.ok(rise >= 1 && rise <= 2);
  S = SIM.create([[U('bamuoi', 3, 3)], [U('langlieu', 0, 3), U('matroi', 3, 3)]], { seed: 3 }); const from = S.units[0].cell; for (let i = 0; i < 25; i++) SIM.step(S); assert.ok(SIM.dist(from, S.units[0].cell) >= 4);
});
test('đồ: mọi món đeo được, cộng đúng chỉ số, 28 công thức không trùng', () => {
  for (const it of D.ITEMS) { const S = SIM.create([[U('thachsanh', 0, 3, 1, [it.id])], [U('voichin', 0, 3)]], { seed: 4 }); const u = S.units[0]; if (it.st.hp) assert.equal(u.max, D.BY.thachsanh.hp + it.st.hp); if (it.st.ar) assert.equal(u.AR, D.BY.thachsanh.ar + it.st.ar); if (it.st.ap) assert.equal(u.AP, 100 + it.st.ap); SIM.run(S); assert.ok(S.over); }
  const k = Object.keys(D.PARTS); const got = new Set(); k.forEach((a, i) => k.slice(i).forEach((b) => { const x = D.combine(a, b); assert.ok(x); assert.equal(D.combine(b, a), x); got.add(x); })); assert.equal(got.size, 28);
});

test('lõi trong trận: cộng đúng chỉ số, đúng hàng, đúng đội', () => {
  const mk = (aug, r) => SIM.create([[U('thachsanh', r || 0, 3)], [U('voichin', 0, 3)]], { seed: 4, stage: 3, aug: [aug, []] }); const base = mk([]).units[0];
  for (const a of D.AUGS) for (const r of [0, 3]) { const u = mk([a.tr ? `${a.id}:lac` : a.id], r).units[0]; const st = { ...(a.st || {}) }; let hp = a.hp || 0; for (const [z, on] of [['front', r < 2], ['back', r >= 2]]) if (a[z] && on) { for (const k in a[z].st || {}) st[k] = (st[k] || 0) + a[z].st[k]; hp += a[z].hp || 0; }
    if (st.adp) assert.ok(Math.abs(u.AD - base.bad * (1 + st.adp / 100)) < 1e-9, a.id); if (st.ap) assert.equal(u.AP, 100 + st.ap); if (st.ar) assert.equal(u.AR, base.AR + st.ar); assert.equal(u.max, base.max + Math.round(base.max * hp / 100), a.id); if (a.sh) assert.ok(u.sh.length); if (a.mcut) assert.ok(u.mmax < base.mmax); }
  assert.equal(mk(['thanluc']).units[1].AP, 100, 'đội kia không được hưởng');
});
test('Ấn cộng vào hệ đã có tướng, không tự tạo hệ mới', () => { assert.deepEqual(SIM.traitCount([{ c: 'langlieu' }], ['an1:lac']), { lac: 2, ho: 1 }); assert.deepEqual(SIM.traitCount([{ c: 'langlieu' }], ['an2:am']), { lac: 1, ho: 1 }); });
test('Tứ Bất Tử hồi sinh đúng 2 quân mỗi trận', () => { const S = SIM.create([[U('cuoi', 0, 1), U('cuoi', 0, 3), U('cuoi', 0, 5)], [U('giaolong', 0, 3, 3)]], { seed: 2, stage: 5, rec: true, aug: [['batxu'], []] }); let n = 0; while (!S.over) { SIM.step(S); n += S.ev.filter((e) => e.k === 'rise').length; S.ev.length = 0; } assert.equal(n, 2); });
