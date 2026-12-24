'use strict';
/* Hình vẽ tự làm bằng SVG. ART.champ(id), ART.item(id), ART.trait(id) trả về chuỗi <svg>; ART.sprite(id) trả về ảnh cho canvas. */
(function () {
  const K = '#22130f';
  const S = (w) => `stroke="${K}" stroke-width="${w || 2.4}" stroke-linejoin="round" stroke-linecap="round"`;
  const P = (d, f, w) => `<path d="${d}" fill="${f}" ${S(w)}/>`;
  const L = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const C = (x, y, r, f, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${S(w)}/>`;
  const E = (x, y, a, b, f, w, r) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${S(w)} ${r ? `transform="rotate(${r} ${x} ${y})"` : ''}/>`;
  const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const G = (t, s) => `<g transform="${t}">${s}</g>`;
  const limb = (d, c, w) => L(d, K, (w || 8) + 4.5) + L(d, c, w || 8);
  const SK = '#f0c39a'; const SK2 = '#d99a68'; const GOLD = '#f0b93a'; const RED = '#c4312a';

  /* ---------- Mặt ---------- */
  function face(o) {
    const e = o.eye || K; const y = o.fy || 42; const cx = o.fx || 50; const d = o.fd || 9;
    const eye = (x) => (o.closed ? L(`M${x - 4} ${y}q4 4 8 0`, K, 2.4) : `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="4.8" fill="${e}"/>${dot(x + 1.2, y - 1.8, 1.4, '#fff')}`);
    const brow = { angry: L(`M${cx - d - 5} ${y - 10}l9 4M${cx + d + 5} ${y - 10}l-9 4`, o.bc || K, 3), calm: L(`M${cx - d - 4} ${y - 9}q4 -2 8 0M${cx + d - 4} ${y - 9}q4 -2 8 0`, o.bc || K, 2.2), sad: L(`M${cx - d - 5} ${y - 7}l8 -3M${cx + d + 5} ${y - 7}l-8 -3`, o.bc || K, 2.4), none: '' }[o.brow || 'calm'];
    const mouth = { smile: L(`M${cx - 5} ${y + 10}q5 5 10 0`, K, 2.3), flat: L(`M${cx - 4} ${y + 11}h8`, K, 2.3), grin: P(`M${cx - 7} ${y + 8}h14q-1 8 -7 8t-7 -8z`, '#7d1f1c', 1.8) + `<path d="M${cx - 5} ${y + 9}h10v2.600h-10z" fill="#fff"/>`, fang: P(`M${cx - 8} ${y + 8}q8 4 16 0q-2 8 -8 8t-8 -8z`, '#7d1f1c', 1.8) + `<path d="M${cx - 6} ${y + 9.5}l2 5 2 -4zM${cx + 6} ${y + 9.5}l-2 5 -2 -4z" fill="#fff"/>`, o: E(cx, y + 11, 2.6, 3.4, '#7d1f1c', 1.6), none: '' }[o.mouth || 'smile'];
    return (o.blush === false ? '' : `<g opacity=".35">${dot(cx - d - 5, y + 7, 4, '#e8604a')}${dot(cx + d + 5, y + 7, 4, '#e8604a')}</g>`) + eye(cx - d) + eye(cx + d) + brow + mouth;
  }
  const HAIR = {
    bun: (c) => ['', P('M25 40Q22 13 50 13Q78 13 75 40Q69 26 50 25Q31 26 25 40z', c) + C(50, 10, 7, c)],
    long: (c) => [P('M23 38Q18 8 50 9Q82 8 77 38L82 78Q72 86 67 72L33 72Q28 86 18 78z', c), P('M25 42Q22 13 50 13Q78 13 75 42Q70 28 53 25Q36 28 25 42z', c)],
    short: (c) => ['', P('M25 42Q20 14 48 12Q80 11 75 42Q72 32 66 28L60 32L54 25L46 31L40 26L33 33z', c)],
    kid: (c) => ['', P('M42 17Q50 2 58 17Q50 22 42 17z', c) + P('M24 36Q22 28 28 25Q31 32 28 40zM76 36Q78 28 72 25Q69 32 72 40z', c)],
    wild: (c) => [P('M20 50L14 38L20 34L14 22L25 22L26 10L38 14L46 3L54 13L66 6L70 17L83 17L79 29L88 36L79 40L82 52z', c), P('M26 40Q26 20 50 20Q74 20 74 40L66 30L58 33L50 26L42 33L34 30z', c)],
    side: (c) => [P('M70 24Q92 34 84 66Q78 76 74 64Q78 46 68 36z', c), P('M25 42Q22 13 50 13Q78 13 75 42Q64 38 58 24Q46 36 25 42z', c)],
    none: () => ['', ''],
  };
  const HAT = {
    khan: (c, c2) => P('M24 32Q24 12 50 12Q76 12 76 32Q50 22 24 32z', c) + L('M29 24Q50 12 72 25M34 17Q52 8 69 19', c2 || '#0004', 2),
    nonla: (c) => P('M12 32L50 2L88 32Q50 44 12 32z', c || '#e8cf8a') + L('M24 28L50 7M76 28L50 7M50 5V35M20 30Q50 40 80 30', '#a9853f', 1.6),
    crown: (c, c2) => P('M27 28L25 8L38 18L50 2L62 18L75 8L73 28Q50 20 27 28z', c || GOLD) + dot(50, 15, 3.4, c2 || RED) + dot(36, 21, 2.2, c2 || RED) + dot(64, 21, 2.2, c2 || RED),
    feather: (c, c2) => [-44, -22, 0, 22, 44].map((a) => G(`rotate(${a} 50 34)`, P('M50 22Q42 8 50 -8Q58 8 50 22z', a % 44 ? c2 : c) + L('M50 20V-2', '#0005', 1.4))).join('') + P('M25 34Q26 21 50 20Q74 21 75 34Q50 24 25 34z', GOLD),
    helm: (c, c2) => P('M22 40Q18 10 50 9Q82 10 78 40L72 32Q50 24 28 32z', c) + P('M46 12L50 -4L54 12z', c2 || GOLD) + P('M24 34Q50 22 76 34L76 40Q50 28 24 40z', c2 || GOLD),
    chuon: (c) => P('M27 28Q28 10 50 10Q72 10 73 28Q50 20 27 28z', c) + P('M34 14Q36 2 50 3Q64 2 66 14z', c) + E(14, 20, 13, 5, c, 2.4, 8) + E(86, 20, 13, 5, c, 2.4, -8) + dot(50, 18, 3, GOLD),
    horns: (c) => P('M28 26Q10 20 12 0Q20 14 36 16zM72 26Q90 20 88 0Q80 14 64 16z', c || '#efe2c4'),
    band: (c) => P('M25 33Q50 20 75 33L75 39Q50 26 25 39z', c),
    antler: () => L('M36 18Q28 8 30 -4M32 6L22 2M64 18Q72 8 70 -4M68 6L78 2', K, 7) + L('M36 18Q28 8 30 -4M32 6L22 2M64 18Q72 8 70 -4M68 6L78 2', '#f3d9a0', 3),
    flower: (c) => [0, 72, 144, 216, 288].map((a) => G(`rotate(${a} 72 22)`, E(72, 15, 4, 6, c, 1.8))).join('') + dot(72, 22, 3, GOLD),
    moon: () => P('M50 -2A12 12 0 1 0 62 12A10 10 0 0 1 50 -2z', '#fff3c4'),
  };

  /** Người kiểu chibi. o: skin, hair, hs, hat, c1, c2, body, face..., back, front, hands */
  function man(o) {
    const sk = o.skin || SK; const [hb, hf] = HAIR[o.hs || 'short'](o.hair || '#2d1d18'); const c1 = o.c1; const c2 = o.c2 || GOLD;
    const L1 = o.la || 'M36 68Q26 72 23 84'; const R1 = o.ra || 'M64 68Q74 72 78 82'; const arm = o.body === 'kho' ? sk : o.sleeve || c1;
    const hand = (d) => { const m = d.match(/(-?[\d.]+) (-?[\d.]+)$/); return C(m[1], m[2], 5, sk, 2.2); };
    const legs = o.float ? '' : limb('M42 90V101', o.body === 'kho' ? sk : o.leg || c2, 8) + limb('M58 90V101', o.body === 'kho' ? sk : o.leg || c2, 8);
    const body = {
      ao: P('M35 64Q50 57 65 64L73 99Q50 107 27 99z', c1) + P('M44 62L50 74L56 62Q50 59 44 62z', c2, 2) + L('M50 74V101', '#0003', 2) + P('M32 80Q50 86 68 80L69 86Q50 92 31 86z', c2, 2),
      kho: P('M35 64Q50 57 65 64L65 88Q50 92 35 88z', sk) + L('M43 72q3 3 6 1M57 72q-3 3 -6 1M50 78v5', '#0003', 2) + P('M33 83Q50 89 67 83L67 92Q50 97 33 92z', c1) + P('M44 88H56L55 101Q50 104 45 101z', c1),
      giap: P('M34 64Q50 56 66 64L69 94Q50 101 31 94z', c1) + L('M34 74Q50 80 66 74M33 84Q50 90 67 84', '#0004', 2.4) + P('M44 61L50 70L56 61z', c2, 2) + C(34, 66, 7, c2, 2.4) + C(66, 66, 7, c2, 2.4),
    }[o.body || 'ao'];
    const beard = { long: P('M34 50Q50 60 66 50Q64 78 50 84Q36 78 34 50z', o.bc || '#e9e4da') , short: P('M34 48Q50 60 66 48Q66 66 50 68Q34 66 34 48z', o.bc || '#2d1d18'), mus: P('M36 52Q44 46 50 51Q56 46 64 52Q56 56 50 53Q44 56 36 52z', o.bc || '#2d1d18', 1.6), goatee: P('M45 60Q50 62 55 60L50 72z', o.bc || '#2d1d18', 1.8) }[o.beard] || '';
    return (o.back || '') + (o.cape ? P('M36 62Q20 80 16 102Q50 110 84 102Q80 80 64 62z', o.cape) : '') + hb + legs + (o.behind || '') + limb(L1, arm) + body + limb(R1, arm) + hand(L1) + (o.hold || '') + hand(R1)
      + E(26, 42, 4, 6, sk, 2.2) + E(74, 42, 4, 6, sk, 2.2) + C(50, 38, 25, sk) + (o.paint || '') + (o.beard === 'long' || o.beard === 'short' ? beard + face(o) : face(o) + beard) + hf + (o.hat || '') + (o.front || '');
  }

  /* ---------- Vũ khí, đồ cầm tay (đặt ở tay phải, quanh điểm 78 82) ---------- */
  const W = {
    axe: (c, big) => limb('M74 98L84 44', '#8a5a30', 4) + P(big ? 'M80 40Q100 34 102 58Q92 62 78 60z' : 'M81 46Q96 42 98 60Q90 62 79 60z', c || '#b9c2c6'),
    spear: (c) => limb('M72 106L86 22', '#8a5a30', 3.6) + P('M82 26L89 4L93 28z', c || '#cfd6d8'),
    sword: (c) => P('M76 80L90 28L96 22L95 32L82 82z', c || '#dfe6e8') + L('M72 78L87 83', GOLD, 5),
    staff: (top) => limb('M76 104L82 30', '#8a5a30', 3.8) + (top || C(82, 26, 7, '#6fd0e0')),
    bow: () => L('M74 50Q100 78 74 108', K, 7) + L('M74 50Q100 78 74 108', '#a5692f', 3.4) + L('M74 50V108', '#f4ead2', 1.6),
    xbow: () => P('M62 76L98 70L99 77L63 84z', '#8a5a30') + L('M88 54Q100 74 92 96', K, 7.5) + L('M88 54Q100 74 92 96', GOLD, 3.8) + L('M88 54L72 78L92 96', '#f4ead2', 1.5) + P('M92 71L106 71L100 66M106 71L100 76', 'none', 2),
    fan: (c) => P('M78 84Q70 52 92 46Q106 60 96 80z', c || '#d9c07c') + L('M79 82L84 52M80 82L92 52M81 82L99 62', '#8a6a2c', 1.7),
    book: () => P('M68 74L84 68L100 74V92L84 87L68 92z', '#f1e3c0') + L('M84 68V87M73 78l7 -3M73 83l7 -3M88 76l7 3M88 81l7 3', '#8a3a2a', 1.6),
    hammer: () => limb('M74 100L82 54', '#8a5a30', 4) + P('M68 42H98V58H68z', '#7f8a90'),
    drum: () => E(82, 76, 13, 6, '#caa050') + P('M69 76Q72 88 70 96H94Q92 88 95 76Q82 86 69 76z', '#9b6b2a') + L('M75 76h14M82 73v6', '#7a4f1b', 1.5),
    melon: () => C(84, 74, 15, '#2f8a3c') + L('M84 59Q74 74 84 89M84 59Q94 74 84 89M72 66Q69 74 73 83M96 66Q99 74 95 83', '#1c5a26', 2.4),
    chung: () => P('M66 66H98V96H66z', '#4f9a3f') + L('M82 66V96M66 81H98', '#f1e3c0', 3) + L('M70 70L78 77M94 92L87 85', '#2f6a28', 1.6),
    leafs: () => limb('M76 100L80 54', '#7a5a2a', 3.4) + [[80, 48], [70, 54], [92, 54], [74, 40], [88, 40]].map(([x, y]) => E(x, y, 8, 5.5, '#5fb04a', 2, (x - 80) * 5)).join(''),
    plume: () => P('M74 88Q72 56 94 40Q100 62 80 90z', '#fdfcf6') + L('M78 86Q80 66 92 46M80 74l8 -4M80 66l8 -6', '#b8b2a2', 1.5),
    trident: () => limb('M74 106L84 40', '#3f8fae', 3.6) + L('M74 36Q74 24 78 20M85 40V14M96 38Q98 26 94 20M74 36Q84 46 96 38', K, 6.5) + L('M74 36Q74 24 78 20M85 40V14M96 38Q98 26 94 20M74 36Q84 46 96 38', '#bfeef2', 2.8),
    bolt: () => P('M84 30L70 62H82L74 92L100 54H87L96 30z', '#ffe35a'),
    lute: () => C(82, 86, 11, '#a5692f') + limb('M82 76L88 42', '#7a4a20', 3.6) + dot(82, 86, 3.4, K) + L('M82 90L88 44', '#f4ead2', 1),
  };
  const wing = (c, c2) => P('M34 66Q4 40 0 70Q6 72 8 78Q14 80 17 86Q26 86 34 80zM66 66Q96 40 100 70Q94 72 92 78Q86 80 83 86Q74 86 66 80z', c) + L('M30 70Q12 60 6 70M31 76Q18 70 14 79M70 70Q88 60 94 70M69 76Q82 70 86 79', c2, 1.8);
  const cloud = (c) => P('M14 104Q6 94 18 91Q20 82 32 86Q42 78 52 86Q64 78 72 87Q86 84 86 95Q94 104 82 106H20z', c || '#f2f0ea', 2);
  const ribbon = (c) => L('M22 70Q0 52 14 34M78 70Q100 52 86 34M14 34Q22 26 18 16M86 34Q78 26 82 16', K, 7) + L('M22 70Q0 52 14 34M78 70Q100 52 86 34M14 34Q22 26 18 16M86 34Q78 26 82 16', c, 3.6);
  const flameTop = (c, c2) => P('M22 44Q14 24 28 14Q28 24 36 20Q34 6 50 -4Q50 10 60 14Q64 6 62 0Q80 14 78 44Q50 60 22 44z', c) + P('M34 40Q32 26 44 20Q46 28 52 14Q66 26 66 40z', c2, 0.01);

  /* ---------- 36 tướng ---------- */
  const A = {
    langlieu: () => man({ hs: 'bun', c1: '#b5512f', c2: '#f1d9a0', hat: HAT.band('#f1d9a0'), hold: W.chung(), ra: 'M64 68Q70 74 70 84' }),
    antiem: () => man({ hs: 'short', c1: '#d8792f', body: 'kho', skin: SK2, hat: HAT.nonla(), fy: 46, hold: W.melon(), ra: 'M64 68Q70 74 72 80', mouth: 'grin' }),
    sodua: () => P('M12 70Q8 30 50 26Q92 30 88 70Q84 104 50 106Q16 104 12 70z', '#8a5a34') + L('M20 52Q30 40 40 38M22 80Q18 66 20 60M78 50Q70 40 62 38M80 78Q84 66 80 58M36 98Q28 94 25 88M66 98Q74 94 77 86', '#5c3a1e', 2.4) + P('M30 72Q28 50 50 48Q72 50 70 72Q66 90 50 91Q34 90 30 72z', SK) + face({ fy: 68, mouth: 'grin' }) + P('M44 28Q42 12 54 8Q54 18 60 20Q56 24 56 28z', '#5fa04a') + limb('M34 102V106', SK, 7) + limb('M66 102V106', SK, 7),
    cuoi: () => man({ hs: 'kid', c1: '#5d8f4a', c2: '#e9d59a', hold: W.leafs(), mouth: 'grin', back: '<g opacity=".95">' + C(26, 30, 20, '#ffeeb0', 2) + dot(20, 26, 4, '#e8cf85') + dot(30, 38, 3, '#e8cf85') + '</g>' }),
    matroi: () => P('M50 2Q58 18 72 26Q90 44 84 70Q80 92 62 96Q66 104 58 108Q56 100 48 102Q44 110 38 104Q40 98 34 96Q16 88 16 66Q16 48 30 38Q28 50 36 50Q32 24 50 2z', '#3fc6a8') + P('M50 30Q56 42 66 48Q74 60 68 76Q62 88 50 88Q36 86 33 74Q30 60 40 52Q42 60 46 56Q42 44 50 30z', '#c9fff0', 0.01) + face({ fy: 66, brow: 'angry', mouth: 'fang', blush: false }),
    motgio: () => limb('M50 80V98', '#7d8fb0', 15) + E(50, 102, 17, 6, '#7d8fb0') + P('M34 58Q50 52 66 58L64 84Q50 90 36 84z', '#7d8fb0') + P('M35 74Q50 80 65 74L66 88Q50 94 34 88z', '#6b4a8a') + limb('M36 62Q20 66 18 82', '#7d8fb0', 9) + limb('M64 62Q80 66 82 82', '#7d8fb0', 9) + C(18, 84, 6, '#7d8fb0') + C(82, 84, 6, '#7d8fb0') + HAIR.wild('#3a2b52')[0] + C(50, 36, 25, '#8fa2c4') + face({ brow: 'angry', mouth: 'fang', eye: '#c4312a', blush: false, fy: 40 }) + HAIR.wild('#3a2b52')[1] + P('M47 17L50 2L53 17z', '#efe2c4'),
    bamuoi: () => L('M78 88Q104 84 94 60', K, 12) + L('M78 88Q104 84 94 60', '#ef9a35', 7) + limb('M34 92V101', '#ef9a35', 11) + limb('M66 92V101', '#ef9a35', 11) + P('M26 76Q28 58 50 58Q72 58 74 76Q76 98 50 99Q24 98 26 76z', '#ef9a35') + E(50, 84, 13, 14, '#fff1d6', 1.5) + L('M27 78l8 2M73 78l-8 2M28 88l7 -1M72 88l-7 -1', K, 3.4) + P('M22 26L20 6L38 14zM78 26L80 6L62 14z', '#ef9a35') + C(50, 38, 28, '#ef9a35') + L('M50 11v9M42 12l2 8M58 12l-2 8M23 36l9 2M77 36l-9 2M24 46l8 0M76 46l-8 0', K, 3.4) + E(50, 53, 14, 10, '#fff1d6', 1.6) + face({ fy: 38, fd: 11, brow: 'angry', mouth: 'none', eye: '#1c1008', blush: false }) + P('M45 48h10l-5 5z', '#c25a4a', 1.6) + P('M42 57l3 6 3 -5M58 57l-3 6 -3 -5', '#fff', 1.6) + L('M50 53v4', K, 2),
    coctia: () => P('M12 98Q4 92 14 80Q10 56 50 54Q90 56 86 80Q96 92 88 98Q76 106 50 105Q24 106 12 98z', '#a65a6a') + E(50, 90, 26, 13, '#f0d3b8', 2) + dot(24, 70, 4, '#7d3a4a') + dot(76, 68, 4.5, '#7d3a4a') + dot(66, 60, 3, '#7d3a4a') + dot(34, 61, 3, '#7d3a4a') + C(30, 44, 13, '#a65a6a') + C(70, 44, 13, '#a65a6a') + C(30, 43, 8.5, '#ffe9a0', 1.8) + C(70, 43, 8.5, '#ffe9a0', 1.8) + dot(32, 44, 4.6, K) + dot(68, 44, 4.6, K) + L('M20 32l16 5M80 32l-16 5', K, 3.6) + L('M22 74Q50 90 78 74', K, 3) + L('M8 104l6 -5M18 106l2 -6M92 104l-6 -5M82 106l-2 -6', K, 3),
    cachep: () => P('M74 72Q98 54 100 76Q98 84 90 84Q100 92 94 102Q80 102 70 88z', '#f3b13a') + P('M44 34Q58 12 74 34L70 48L44 46z', '#f3b13a') + P('M8 70Q14 36 50 36Q80 40 82 74Q78 102 46 102Q12 102 8 70z', '#e8622e') + P('M12 78Q28 90 44 100Q16 100 12 78z', '#ffe2b0', 0.01) + L('M46 50q8 6 0 13M58 52q8 7 0 14M46 68q8 7 0 14M60 72q7 6 0 13', '#a53a18', 2.4) + P('M40 82Q52 80 56 94Q44 98 38 92z', '#f3b13a') + C(26, 62, 8, '#fff', 2) + dot(24, 62, 4.4, K) + L('M8 76q6 4 11 1', K, 2.6) + L('M10 80Q0 84 2 94M14 84Q8 92 12 98', K, 2.4) + L('M18 50l12 1', K, 3),
    lythong: () => man({ hs: 'bun', c1: '#5a4a6a', c2: '#c9b26a', hat: HAT.khan('#3d3350', '#0005'), brow: 'angry', mouth: 'smile', beard: 'mus', hold: W.sword('#cfe0c0'), fy: 41 }),
    mychau: () => man({ hs: 'long', c1: '#f4f1e8', c2: '#d86a86', hat: HAT.flower('#f0a0b4'), hold: W.plume(), cape: '#fdfcf6', brow: 'sad' }),
    hotinh: () => man({ hs: 'long', hair: '#e8702a', c1: '#c4312a', c2: '#ffd9a0', back: [-62, -38, -14, 14, 38, 62].map((a) => G(`rotate(${a} 50 88)`, P('M50 90Q34 58 50 30Q66 58 50 90z', '#f08a3c') + P('M44 46Q50 22 56 46Q50 54 44 46z', '#fff3e0', 0.01))).join(''), hat: P('M26 26L20 2L42 14zM74 26L80 2L58 14z', '#e8702a') + P('M28 20L25 9L36 15zM72 20L75 9L64 15z', '#ffe0c4', 0.01), brow: 'angry', eye: '#7d1f5a', ra: 'M64 68Q74 72 70 84' }),
    moctinh: () => limb('M36 88L28 104', '#6d4a2a', 11) + limb('M64 88L72 104', '#6d4a2a', 11) + limb('M28 64Q10 62 8 44', '#6d4a2a', 9) + limb('M72 64Q90 62 92 44', '#6d4a2a', 9) + L('M8 46L2 36M8 46L14 34M92 46L98 36M92 46L86 34', K, 6) + L('M8 46L2 36M8 46L14 34M92 46L98 36M92 46L86 34', '#6d4a2a', 3) + P('M24 94Q20 60 26 36Q50 26 74 36Q80 60 76 94Q50 104 24 94z', '#7f5832') + L('M32 80Q36 88 33 94M66 78Q62 88 66 95M50 82V96', '#55371b', 2.6) + P('M8 34Q0 16 20 14Q26 -4 48 4Q66 -8 78 10Q98 10 92 32Q82 44 68 36Q50 46 34 36Q18 44 8 34z', '#4f8a3a') + L('M22 24q6 -6 12 0M50 16q6 -6 12 0M70 26q6 -5 11 0', '#2f5c22', 2.4) + P('M32 52L46 57L44 64L34 62zM68 52L54 57L56 64L66 62z', '#ffd24a', 2) + dot(41, 59.5, 2.4, K) + dot(59, 59.5, 2.4, K) + P('M36 74Q50 68 64 74Q58 84 50 80Q42 84 36 74z', '#2f1a0c'),
    thangio: () => man({ hs: 'wild', hair: '#dff0f0', c1: '#6fb7bf', c2: '#eafaf8', float: 1, back: cloud('#e4f3f2'), hold: W.fan('#8fd4c8'), brow: 'angry', beard: 'goatee', bc: '#dff0f0' }),
    mada: () => man({ hs: 'long', hair: '#16323a', skin: '#9cc7bd', c1: '#35606e', c2: '#7fb7a6', float: 1, mouth: 'fang', brow: 'sad', eye: '#0f4a3a', blush: false, back: P('M24 100Q14 90 24 84L76 84Q88 90 76 100Q84 108 66 107Q50 112 34 107Q16 108 24 100z', '#3f8fae'), front: P('M27 30Q30 58 38 66Q38 40 48 24z', '#16323a', 2), la: 'M36 68Q18 66 12 54', ra: 'M64 68Q82 66 88 54' }),
    thuongluong: () => P('M50 106Q8 108 10 84Q12 66 38 68Q60 68 58 58Q54 50 40 52Q22 50 24 30Q28 6 56 8Q84 12 82 36Q82 48 74 54Q92 66 88 88Q82 108 50 106z', '#3d9a8a') + L('M18 84Q26 78 40 82Q64 86 76 74M20 96Q40 100 60 96', '#256a60', 2.6) + P('M58 8L66 -4L70 12L82 4L79 20L92 20L82 32z', '#f0b93a') + P('M24 34Q10 36 8 46Q20 52 38 50z', '#3d9a8a') + L('M12 45q10 3 20 1', K, 2.2) + C(40, 28, 8, '#ffe9a0', 2) + dot(38, 29, 4.2, K) + L('M30 18l15 3', K, 3.4) + P('M14 47l3 7 3 -6M24 49l2 6 4 -6', '#fff', 1.5),
    chudongtu: () => man({ hs: 'bun', body: 'kho', c1: '#e8d9b0', skin: SK2, hat: HAT.nonla('#f1dd9c'), fy: 46, hold: W.staff(C(82, 26, 6, GOLD)), mouth: 'smile' }),
    gachincua: () => P('M70 74Q104 70 98 34Q90 44 84 40Q88 26 78 22Q76 48 62 56z', '#2f6a5a') + L('M74 66Q92 60 92 44M70 60Q84 52 82 36', '#8fd4a0', 2.4) + limb('M42 92V102', '#f0a030', 5) + limb('M58 92V102', '#f0a030', 5) + L('M34 105h14M52 105h14M40 98l-9 3M60 98l9 3M41 94l-8 0M59 94l8 0', K, 3) + P('M22 72Q22 46 44 44Q74 46 78 72Q76 96 50 97Q24 96 22 72z', '#c4402a') + P('M44 62Q70 58 74 76Q62 88 48 82z', '#8a2418') + P('M26 48Q22 14 46 14Q66 16 62 50Q44 62 26 48z', '#f3b13a') + P('M30 16Q26 4 34 6Q36 -4 44 2Q52 -6 56 6Q64 6 58 18Q44 12 30 16z', RED) + P('M22 32L6 38L24 44z', '#f7d774') + P('M22 44Q16 56 24 58Q30 54 27 45z', RED, 2) + C(36, 30, 6.5, '#fff', 2) + dot(34.5, 30, 3.6, K) + L('M28 21l14 4', K, 3),
    nguachin: () => L('M82 70Q104 74 98 100', K, 12) + L('M82 70Q104 74 98 100', '#e8502a', 7) + limb('M36 84V102', '#c9402c', 8) + limb('M50 86V102', '#c9402c', 8) + limb('M76 84V102', '#c9402c', 8) + P('M28 74Q32 58 56 60Q86 56 86 76Q84 94 58 92Q30 94 28 74z', '#c9402c') + P('M30 76Q24 50 34 34Q40 20 56 24Q58 48 54 66z', '#c9402c') + P('M52 14Q72 18 68 34Q76 38 70 48Q76 54 66 64L50 58Q60 40 50 24z', '#f5a53a') + P('M36 24Q38 12 46 10L48 26z', '#c9402c') + P('M42 24Q22 26 6 48Q6 60 18 58Q32 54 44 46z', '#d95a3c') + dot(11, 50, 2.2, K) + C(32, 36, 5, '#fff', 2) + dot(31, 36.5, 3, K) + L('M12 56q6 0 9 -3', K, 2.2) + L('M25 29l11 2', K, 3) + L('M36 96v4M50 97v4M76 96v4', GOLD, 4),
    ngutinh: () => P('M78 74Q102 58 100 88Q98 100 84 98Q78 92 74 88z', '#2f6a8a') + P('M40 30Q56 6 74 34z', '#2f6a8a') + P('M6 66Q10 30 50 28Q86 32 86 72Q82 104 48 104Q8 102 6 66z', '#4a92b4') + P('M4 66Q26 56 50 68Q52 92 30 96Q6 92 4 66z', '#5a1f28') + P('M6 67l5 9 5 -11 6 10 6 -11 6 11 6 -9 5 10 4 -9M10 88l5 -8 5 11 6 -10 5 11 6 -10 5 8', '#fff', 1.6) + C(40, 46, 9, '#ffe35a', 2) + dot(38, 47, 4.6, K) + L('M28 34l17 5', K, 4) + L('M60 56q8 6 0 13M70 60q7 6 0 12M62 80q7 5 0 11', '#2f6a8a', 2.6) + L('M50 28Q34 10 20 18', K, 5) + L('M50 28Q34 10 20 18', '#4a92b4', 2) + C(18, 20, 6, '#fff3a0', 2),
    thanmua: () => man({ hs: 'bun', hair: '#4a6a9a', c1: '#4a78b8', c2: '#cfe4f8', float: 1, back: cloud('#8fa6c0'), beard: 'long', bc: '#cfe4f8', hat: HAT.khan('#2f4f86', '#fff5'), hold: W.staff(P('M82 34Q70 26 82 10Q94 26 82 34z', '#7fd0f4')) }),
    caolo: () => man({ hs: 'bun', c1: '#4a6a4a', c2: '#d9b45a', body: 'giap', beard: 'short', hat: HAT.feather('#e8e0c8', '#7fae5a'), hold: W.xbow(), ra: 'M64 68Q70 74 72 80', brow: 'angry', mouth: 'flat', fy: 41 }),
    tiendung: () => man({ hs: 'long', c1: '#e88aa8', c2: '#fff0d8', back: ribbon('#ffd1e0'), hat: HAT.crown(GOLD, '#e8508a'), ra: 'M64 68Q76 70 80 58', la: 'M36 68Q24 70 20 58', hold: C(82, 50, 9, '#ffe9f4', 2) + P('M75 52L82 42L89 52z', '#e8508a', 1.6) }),
    dautrau: () => man({ skin: '#8a6a58', hs: 'none', c1: '#5a2f3a', c2: '#c9b26a', body: 'giap', hat: HAT.horns() + P('M20 34L8 28L22 24zM80 34L92 28L78 24z', '#8a6a58'), fy: 36, brow: 'angry', mouth: 'none', eye: '#e8402a', blush: false, paint: E(50, 54, 17, 11, '#c9a08a') + dot(43, 53, 2.6, K) + dot(57, 53, 2.6, K) + L('M44 60q6 3 12 0', K, 2.2) + L('M46 58a4.5 4.5 0 1 0 8 0', GOLD, 2.4), hold: L('M78 82Q96 84 92 100M92 100Q84 108 76 102', K, 7) + L('M78 82Q96 84 92 100M92 100Q84 108 76 102', '#b9b2a6', 3) }),
    daibang: () => G('translate(0 4)', P('M36 60Q6 24 -4 52Q2 56 2 64Q8 66 9 74Q16 76 18 84Q28 86 38 78zM64 60Q94 24 104 52Q98 56 98 64Q92 66 91 74Q84 76 82 84Q72 86 62 78z', '#7a5230') + L('M32 62Q12 44 4 54M32 70Q18 58 10 68M68 62Q88 44 96 54M68 70Q82 58 90 68', '#4d3018', 2) + P('M32 62Q50 50 68 62Q72 88 50 98Q28 88 32 62z', '#8f623a') + L('M44 70q6 5 12 0M42 79q8 6 16 0', '#5c3a1e', 2.4) + L('M40 96l-4 7M44 97v7M56 97v7M60 96l4 7', '#f0b030', 4) + P('M26 40Q24 10 50 10Q76 10 74 40Q70 60 50 60Q30 60 26 40z', '#f4ead8') + P('M40 40Q50 34 60 40Q58 54 50 62Q42 54 40 40z', '#f0a92a') + L('M42 44q8 3 16 0', K, 2) + P('M28 26L45 33L42 40Q32 40 28 26zM72 26L55 33L58 40Q68 40 72 26z', '#ffd83a', 2) + dot(38, 34.5, 2.6, K) + dot(62, 34.5, 2.6, K) + L('M26 23l21 8M74 23l-21 8', K, 4)),
    thachsanh: () => man({ hs: 'wild', body: 'kho', c1: '#8a4a2a', c2: GOLD, skin: SK2, hat: HAT.band('#c4312a'), hold: W.axe('#c9d2d6', 1), brow: 'angry', mouth: 'smile', behind: G('translate(-62 -14) rotate(-14 82 86)', W.lute()) }),
    chantinh: () => man({ skin: '#6a9a52', hs: 'wild', hair: '#2a3a1c', body: 'kho', c1: '#6a4a2a', mouth: 'fang', brow: 'angry', eye: '#e8c02a', blush: false, hat: HAT.horns('#d9cfa8'), hold: W.hammer(), paint: L('M34 30l5 5M66 30l-5 5M30 50l5 2M70 50l-5 2', '#3f6a2c', 2.6), back: L('M66 96Q104 104 94 66', K, 14) + L('M66 96Q104 104 94 66', '#6a9a52', 9) }),
    voichin: () => limb('M28 84V101', '#8d97a6', 14) + limb('M72 84V101', '#8d97a6', 14) + P('M16 70Q18 48 50 48Q82 48 84 70Q86 98 50 98Q14 98 16 70z', '#9aa5b5') + P('M34 52Q50 46 66 52L68 72Q50 80 32 72z', '#c4312a') + L('M36 68Q50 75 64 68', GOLD, 3) + E(14, 36, 14, 19, '#8d97a6') + E(86, 36, 14, 19, '#8d97a6') + E(15, 37, 8, 12, '#d9a9a4', 0.01) + E(85, 37, 8, 12, '#d9a9a4', 0.01) + C(50, 34, 26, '#9aa5b5') + P('M42 42Q40 66 46 82Q48 92 58 88Q62 84 57 80Q56 60 58 42z', '#9aa5b5') + L('M43 56h14M44 64h13M45 72h11', '#6d7888', 2) + [0, 1, 2].map((i) => P(`M${40 - i * 4} ${50 - i * 3}Q${28 - i * 5} ${62 - i * 2} ${18 - i * 5} ${56 - i * 6}Q${27 - i * 5} ${54 - i * 4} ${36 - i * 4} ${46 - i * 3}zM${60 + i * 4} ${50 - i * 3}Q${72 + i * 5} ${62 - i * 2} ${82 + i * 5} ${56 - i * 6}Q${73 + i * 5} ${54 - i * 4} ${64 + i * 4} ${46 - i * 3}z`, '#fff3d8', 1.8)).join('') + face({ fy: 31, fd: 13, brow: 'angry', mouth: 'none', blush: false }) + P('M36 12Q50 4 64 12L60 20Q50 15 40 20z', GOLD),
    thienloi: () => man({ skin: '#7f9ad0', hs: 'wild', hair: '#f3d23a', body: 'kho', c1: '#3a3a7a', c2: GOLD, brow: 'angry', mouth: 'grin', eye: '#fff36a', blush: false, bc: '#f3d23a', hold: W.bolt(), behind: G('translate(-66 -6)', W.axe('#ffe35a')), back: [20, 50, 80].map((x) => C(x, 14, 8, '#c4402a', 2)).join('') + L('M20 14Q50 -8 80 14', K, 3) }),
    hangnga: () => man({ hs: 'long', c1: '#b9c4f0', c2: '#fff8e0', back: C(50, 44, 45, '#fff3c4', 2) + dot(24, 26, 6, '#ecd99a') + dot(76, 62, 8, '#ecd99a') + dot(80, 28, 4, '#ecd99a') + ribbon('#8f9ce0'), hat: HAT.flower('#fff'), hold: W.bow(), ra: 'M64 68Q70 74 74 80' }),
    giong: () => man({ hs: 'short', c1: '#6a747c', c2: '#e8502a', body: 'giap', hat: HAT.helm('#7f8a92', '#e8502a'), brow: 'angry', mouth: 'grin', cape: '#c4312a', hold: limb('M72 106L86 22', '#6f9a3a', 5.5) + L('M75 88l8 2M78 70l8 2M81 52l8 2', K, 2.4) + E(92, 30, 9, 3.6, '#7fb04a', 1.8, -30) + E(78, 20, 9, 3.6, '#7fb04a', 1.8, 24), front: P('M18 104Q8 92 18 82Q18 90 24 88Q24 78 32 74Q30 86 38 92Q42 100 34 106z', '#ff8a2a') + P('M22 104Q20 96 27 90Q32 96 31 104z', '#ffe35a', 0.01) }),
    sontinh: () => man({ hs: 'bun', c1: '#3f7a4a', c2: '#d9b45a', beard: 'long', bc: '#4a3626', hat: HAT.crown('#8a6a3a', '#5fd07a'), brow: 'angry', cape: '#2a4a30', mouth: 'flat', back: P('M-4 104L22 44L34 60L50 22L70 60L82 46L104 104z', '#7f8f7a') + P('M50 22L42 40L50 36L57 42zM22 44L17 56L24 54L29 56zM82 46L77 56L83 55L88 58z', '#f4f4ea', 0.01), hold: W.staff(P('M70 34L82 8L94 34z', '#8fae7a')) }),
    thuytinh: () => man({ hs: 'long', hair: '#2f5fa8', skin: '#cfe6ee', c1: '#2a6fb0', c2: '#9fe0ee', hat: HAT.crown('#7fd4e8', '#fff'), brow: 'angry', mouth: 'flat', back: P('M-2 104Q0 62 26 60Q12 74 28 78Q30 46 58 34Q44 58 62 66Q74 44 96 50Q82 62 98 74Q104 90 102 104z', '#4aa6d0') + L('M6 98Q10 78 22 74M34 92Q36 66 48 56M88 98Q90 80 80 72', '#d6f4fa', 2.6), hold: W.trident() }),
    laclongquan: () => man({ hs: 'bun', c1: '#1f7a6a', c2: GOLD, beard: 'mus', hat: HAT.crown() + HAT.antler(), brow: 'angry', mouth: 'flat', hold: W.sword('#bff0dc'), back: L('M20 100Q-8 80 10 58Q26 40 8 22Q0 10 14 2', K, 17) + L('M20 100Q-8 80 10 58Q26 40 8 22Q0 10 14 2', '#2fa88a', 12) + L('M20 98Q-4 80 12 58Q28 40 10 22', '#8fe8c4', 3) + P('M8 8Q12 -8 28 -4Q38 0 34 8Q24 14 12 14z', '#2fa88a') + dot(22, 2, 2.4, '#fff36a') + L('M16 -4l-4 -8M24 -5l2 -8', GOLD, 3) }),
    auco: () => man({ hs: 'long', c1: '#f3e3b0', c2: '#e8703a', back: wing('#fffaf0', '#d9c79a') + ribbon('#f7b05a'), hat: HAT.feather('#fffaf0', '#f3c25a'), closed: 1, ra: 'M64 68Q72 80 58 84', la: 'M36 68Q28 80 42 84', front: E(44, 82, 6, 7.5, '#fffdf4', 2) + E(56, 82, 6, 7.5, '#fffdf4', 2) + E(50, 87, 6, 7.5, '#fffdf4', 2) }),
    diemvuong: () => man({ skin: '#c25a4a', hs: 'wild', hair: '#1a1014', c1: '#2a1a2e', c2: '#c4312a', beard: 'short', bc: '#1a1014', hat: HAT.chuon('#1f1520'), brow: 'angry', mouth: 'none', eye: '#ffe35a', blush: false, hold: W.book(), ra: 'M64 68Q70 74 72 82', cape: '#4a1420' }),
    // quái
    chuot: () => L('M74 92Q104 96 96 66', K, 7) + L('M74 92Q104 96 96 66', '#d9a0a0', 3.4) + P('M18 86Q18 58 50 56Q82 58 80 88Q76 104 48 104Q20 104 18 86z', '#a08a72') + C(26, 44, 12, '#a08a72') + C(62, 40, 12, '#a08a72') + C(26, 44, 7, '#e0b0a8', 0.01) + C(62, 40, 7, '#e0b0a8', 0.01) + P('M4 76Q14 46 46 46Q70 50 66 74Q56 88 30 86Q10 86 4 76z', '#b39c82') + C(5, 76, 4, '#e07a7a', 2) + dot(28, 64, 4.4, K) + dot(48, 62, 4.4, K) + P('M14 84l3 8 4 -7', '#fff', 1.6) + L('M8 72l-8 -4M8 78l-9 2', K, 1.8) + L('M36 104h8M62 103h8', K, 4),
    heorung: () => limb('M30 88V102', '#5c4030', 10) + limb('M72 88V102', '#5c4030', 10) + P('M10 72Q14 44 54 42Q94 46 94 74Q92 98 54 98Q14 98 10 72z', '#6d4d3a') + P('M34 46L40 30L48 42L56 27L62 42L72 30L74 46z', '#2d1d16') + P('M2 74Q8 50 32 52Q50 58 46 80Q36 94 18 90Q4 88 2 74z', '#7f5c46') + E(8, 78, 7, 9, '#d99a8a') + dot(6, 76, 1.8, K) + dot(6, 82, 1.8, K) + P('M16 86Q14 98 26 74zM24 88Q26 100 34 76z', '#fff3d8', 1.8) + dot(26, 64, 3.8, '#e8402a') + L('M18 56l13 4', K, 3.6) + P('M36 54L46 40L50 58z', '#6d4d3a'),
    tran: () => P('M50 106Q4 106 8 84Q12 70 40 74Q70 78 72 66Q70 58 52 60Q26 58 28 36Q32 12 60 14Q84 18 80 40Q92 58 90 80Q86 106 50 106z', '#8a7a34') + L('M16 86l8 -5 8 6 8 -5 8 6 8 -5 8 5 8 -7M18 96l8 -4 8 5 8 -4 8 5 8 -5 8 4', '#4a3f16', 3) + P('M30 34Q16 34 12 42Q18 52 38 52z', '#a08f42') + C(44, 32, 6, '#e8402a', 2) + dot(43, 32, 2.8, K) + L('M14 44L0 46M4 45L-2 40M4 45L-1 51', RED, 2.4) + P('M20 47l2 8 4 -7', '#fff', 1.5),
    giaolong: () => L('M50 100Q2 104 6 74Q10 54 34 62', K, 20) + L('M50 100Q2 104 6 74Q10 54 34 62', '#6a3a8a', 14) + P('M40 100Q92 108 92 74Q92 52 70 50L40 56Q66 72 40 84z', '#6a3a8a') + L('M54 94Q80 94 80 74M44 90l6 6', '#a86ac4', 3) + P('M24 40Q18 12 50 10Q84 12 80 44Q74 66 46 66Q14 66 10 54Q12 46 24 40z', '#7f4aa0') + P('M40 12L30 -8L52 8zM64 12L78 -8L76 18z', '#f0d9a0') + P('M80 30L96 26L86 40L98 46L80 50z', '#c46ae0') + C(42, 32, 7, '#ffe35a', 2) + C(66, 32, 7, '#ffe35a', 2) + dot(41, 33, 3.4, K) + dot(65, 33, 3.4, K) + L('M32 21l15 5M76 21l-15 5', K, 4) + L('M14 54Q40 60 68 54', K, 2.6) + P('M22 56l3 8 4 -7M36 58l3 8 4 -8M52 58l3 8 4 -9', '#fff', 1.6) + dot(18, 48, 2, K),
    conrong: () => man({ hs: 'kid', body: 'kho', c1: '#e8703a', c2: GOLD, hat: HAT.antler(), hold: W.spear(), mouth: 'grin', brow: 'angry' }),
  };

  /* ---------- Đồ (khung 48) ---------- */
  const T = {
    riu: () => limb('M14 42L30 12', '#8a5a30', 4) + P('M24 10Q44 4 44 26Q34 30 24 24z', '#c98a3a'),
    cung: () => L('M14 6Q46 24 14 42', K, 8) + L('M14 6Q46 24 14 42', '#7fae4a', 4) + L('M14 6V42', '#f4ead2', 1.8),
    ngoc: () => C(24, 24, 15, '#f4f0ff') + dot(19, 19, 5, '#fff') + L('M34 28q-3 7 -10 7', '#b9a8e8', 3),
    nuoc: () => P('M24 4Q40 24 38 32Q35 44 24 44Q13 44 10 32Q8 24 24 4z', '#4ab0e0') + L('M17 30q1 7 7 8', '#d6f4fa', 3),
    mai: () => P('M6 30Q8 8 24 8Q40 8 42 30Q36 40 24 40Q12 40 6 30z', '#7a8a3a') + P('M24 14L32 20V29L24 34L16 29V20z', '#a8b85a', 2) + L('M24 8v6M32 20l8 -3M16 20l-8 -3M32 29l6 6M16 29l-6 6', K, 2),
    bua: () => P('M13 5H35V43H13z', '#f3d04a') + L('M24 10v28M18 14h12M18 22q6 6 12 0M18 32l12 0', RED, 2.6),
    banh: () => E(24, 28, 18, 13, '#fbf5e4') + E(24, 22, 14, 8, '#fff', 0.01) + L('M10 34q14 9 28 0', '#d9ccb0', 2.4),
    riuthan: () => limb('M24 44V8', '#8a5a30', 4) + P('M22 8Q4 4 4 24Q14 26 22 24zM26 8Q44 4 44 24Q34 26 26 24z', '#e8502a') + dot(24, 16, 4, GOLD),
    nothan: () => P('M20 6H28V44H20z', '#8a5a30') + L('M4 26Q24 0 44 26', K, 8) + L('M4 26Q24 0 44 26', GOLD, 4) + L('M4 26L24 34L44 26', '#f4ead2', 1.8) + P('M24 2L30 12H18z', '#e8f0f0'),
    thuanthien: () => P('M21 32L22 6L24 2L26 6L27 32z', '#bfeef2') + P('M12 30H36V35H12z', GOLD) + P('M21 35H27V45H21z', '#2f7a6a') + L('M24 8V28', '#fff', 1.6),
    giaolua: () => limb('M10 44L30 16', '#8a5a30', 3.6) + P('M26 18Q24 6 34 2Q34 8 40 8Q46 16 38 24Q32 26 26 18z', '#ff7a2a') + P('M32 18Q32 12 36 11Q40 16 36 20z', '#ffe35a', 0.01),
    giapsat: () => P('M10 10L18 6Q24 12 30 6L38 10L36 40Q24 46 12 40z', '#8a959c') + L('M12 20h24M12 29h24M24 12v30', '#4d565c', 2.2) + dot(24, 20, 3.4, '#e8502a'),
    huyetdao: () => P('M10 42L16 34Q18 14 40 4Q40 26 22 38L16 44z', '#d8302a') + L('M20 34Q24 18 36 9', '#ffb0a0', 2.2),
    buaongdung: () => limb('M24 44V20', '#8a5a30', 5) + P('M6 6H42V22H6z', '#6f7f8a') + L('M12 6V22M36 6V22', GOLD, 3),
    cungthantoc: () => L('M10 6Q38 24 10 42M20 6Q48 24 20 42', K, 7) + L('M10 6Q38 24 10 42M20 6Q48 24 20 42', '#5fd07a', 3.4) + L('M10 6V42', '#f4ead2', 1.6),
    trongdong: () => C(24, 24, 19, '#b8803a') + `<circle cx="24" cy="24" r="13" fill="none" stroke="#6b4316" stroke-width="2"/>` + [0, 45, 90, 135].map((a) => G(`rotate(${a} 24 24)`, '<path d="M24 14L26 24L24 34L22 24z" fill="#ffe09a"/>')).join(''),
    saotruc: () => L('M6 40L42 8', K, 10) + L('M6 40L42 8', '#c9b04a', 5.6) + [14, 20, 26, 32].map((x) => dot(x, 48 - x * 0.89 - 1.5, 1.8, K)).join('') + L('M34 26q8 2 6 12M34 26l-1 10', '#5fd0c0', 2.6),
    vongdong: () => `<circle cx="24" cy="24" r="14" fill="none" stroke="${K}" stroke-width="12"/><circle cx="24" cy="24" r="14" fill="none" stroke="#c98a3a" stroke-width="7.5"/>` + [0, 60, 120, 180, 240, 300].map((a) => G(`rotate(${a} 24 24)`, dot(24, 10, 2, '#6b4316'))).join(''),
    quatmo: () => P('M20 40Q2 24 12 8Q30 -2 42 14Q42 30 26 40z', '#d9b86a') + L('M23 40L14 12M23 40L24 6M23 40L36 14', '#8a6a2c', 2) + limb('M23 40L20 46', '#8a5a30', 3),
    nanhho: () => P('M10 6Q30 8 34 24Q34 38 24 45Q26 28 10 18z', '#fff3d8') + P('M8 4H24V14H10z', '#ef9a35') + L('M14 5v7M19 5v8', K, 2.4),
    ngoclong: () => C(24, 24, 13, '#58d0b0') + dot(20, 19, 4, '#e0fff4') + L('M6 30Q2 8 22 5M42 18Q46 40 26 43', K, 6) + L('M6 30Q2 8 22 5M42 18Q46 40 26 43', GOLD, 2.8),
    holo: () => C(24, 34, 11, '#d9792a') + C(24, 17, 7, '#d9792a') + P('M21 10L22 4H27L27 10z', '#5fa04a') + L('M16 24h16', '#c4312a', 3.6) + dot(20, 31, 3, '#ffd09a'),
    guongdong: () => C(24, 19, 14, '#c98a3a') + C(24, 19, 9, '#cfeef0', 1.6) + L('M20 22l7 -8', '#fff', 2.6) + P('M21 33H27V45H21z', '#c98a3a'),
    chuong: () => P('M10 36Q14 32 14 20Q14 8 24 8Q34 8 34 20Q34 32 38 36z', '#d9a53a') + L('M14 28h20', '#8a5f16', 2.2) + C(24, 40, 4, '#8a5f16', 2) + L('M24 8V3', K, 4),
    duocma: () => limb('M24 46V28', '#6b4122', 5) + P('M24 2Q38 14 34 26Q30 34 24 34Q18 34 14 26Q12 18 20 14Q20 20 24 18Q22 10 24 2z', '#6a5ad0') + P('M24 18Q30 24 27 30H21Q18 26 24 18z', '#d0c8ff', 0.01),
    giengtien: () => P('M8 24H40L37 42H11z', '#8f8a7a') + E(24, 24, 16, 6, '#4ab0e0') + L('M10 32h28M20 26v6M30 32v9M17 33v8', '#5c5848', 1.8) + P('M24 4Q30 12 28 16Q24 20 20 16Q18 12 24 4z', '#9fe0f4', 2),
    ruavang: () => P('M24 4L40 10Q42 34 24 45Q6 34 8 10z', GOLD) + P('M24 14L32 19V28L24 33L16 28V19z', '#fff0a8', 2) + L('M24 5v9M32 19l7 -4M16 19l-7 -4M24 33v10', '#8a5f16', 2),
    chenthuoc: () => P('M6 22H42Q40 40 24 40Q8 40 6 22z', '#f4ead8') + E(24, 22, 18, 5, '#5fb04a') + L('M18 12q-4 -4 0 -8M28 12q-4 -4 0 -8', '#cfe8c0', 2.6) + P('M17 40H31L33 45H15z', '#d9c79a', 2) + L('M14 30q10 5 20 0', '#3f7ac0', 2.2),
    lada: () => P('M24 45Q24 36 24 30', 'none') + P('M24 34Q2 28 10 6Q18 10 24 4Q30 10 38 6Q46 28 24 34z', '#5fb04a') + L('M24 44V12M24 24l-8 -7M24 24l8 -7', '#2f6a28', 2.4),
    kimquy: () => P('M4 28Q6 8 24 8Q42 8 44 28Q36 40 24 40Q12 40 4 28z', '#2f8a6a') + P('M24 13L33 19V29L24 35L15 29V19z', GOLD, 2) + L('M24 8v5M33 19l8 -3M15 19l-8 -3M33 29l5 6M15 29l-5 6', GOLD, 2.6),
    voson: () => P('M8 12L18 6Q24 11 30 6L40 12L36 22L34 20V42H14V20L12 22z', '#8a3a2a') + L('M18 26q6 5 12 0M18 33q6 5 12 0', GOLD, 2.4) + dot(24, 17, 3, GOLD),
    aolua: () => P('M8 12L18 6Q24 11 30 6L40 12L36 22L34 20V42H14V20L12 22z', '#e8622a') + P('M24 18Q32 26 29 34Q24 40 19 34Q17 30 20 27Q22 30 23 27Q21 22 24 18z', '#ffe35a', 1.8),
    homenh: () => P('M14 4H34V40L24 45L14 40z', '#c4312a') + L('M24 9v28M18 14h12M18 23q6 6 12 0', '#ffe09a', 2.8),
    khoto: () => P('M4 14H44V24H4z', '#e8d9b0') + P('M16 22H32L30 44Q24 47 18 44z', '#f4ead2') + L('M4 19h40M20 30h8M20 36h8', '#b89a5a', 2),
    banhchung: () => P('M6 8H42V42H6z', '#4f9a3f') + L('M24 8V42M6 25H42', '#f4ead2', 4.4) + L('M11 13l8 7M37 13l-8 7M11 37l8 -7M37 37l-8 -7', '#2f6a28', 2),
  };

  /* ---------- Biểu tượng hệ tộc (khung 24, một màu) ---------- */
  const R = {
    lac: '<path d="M2 15Q8 8 13 10L22 5L17 12Q18 17 11 18L7 22L8 17Q4 18 2 15z"/><circle cx="13.5" cy="12" r="1.2" fill="#0009"/>',
    son: '<path d="M1 21L9 6L13 13L16 9L23 21z"/><path d="M9 6L6.5 11L9 10L11 11z" fill="#0006"/>',
    thuy: '<path d="M1 10Q5 4 9 8T17 8Q20 6 23 8V12Q20 10 17 12T9 12Q5 8 1 14zM1 18Q5 12 9 16T17 16Q20 14 23 16V20Q20 18 17 20T9 20Q5 16 1 22z"/>',
    tien: '<path d="M12 2L14.5 9L22 11.500L14.5 14L12 22L9.5 14L2 11.500L9.5 9z"/>',
    thien: '<path d="M13.5 1L4 14H11L9 23L20 9.500H13z"/>',
    yeu: '<path d="M3 2Q4 8 8 8H16Q20 8 21 2Q24 9 20 14Q19 22 12 22T4 14Q0 9 3 2z"/><path d="M6.5 12l4 2-3.5 1.500zM17.5 12l-4 2 3.5 1.500z" fill="#000b"/>',
    am: '<path d="M12 2Q21 2 21 11Q21 15 18 17V21H6V17Q3 15 3 11Q3 2 12 2z"/><circle cx="8.5" cy="11.5" r="2.3" fill="#000b"/><circle cx="15.5" cy="11.5" r="2.3" fill="#000b"/>',
    ho: '<path d="M12 1.500L21 5Q22 17 12 22.500Q2 17 3 5z"/>',
    dung: '<path d="M3 8h4V6h3v5h4V6h3v2h4v8h-4v2h-3v-5h-4v5H7v-2H3z"/>',
    xa: '<path d="M12 1a11 11 0 1 0 .01 0zM12 5a7 7 0 1 1-.01 0zM12 9a3 3 0 1 0 .01 0z" fill-rule="evenodd"/>',
    phap: '<path d="M12 1Q17 7 16 10Q19 9 18.5 6Q23 13 19 18.500Q16 23 12 23T5 18.500Q2 13 7 7Q7 11 10 11Q8 5 12 1z"/>',
    thich: '<path d="M20 2L22 4L11 16L13.5 18.500L11.5 20.500L8.5 17.500L4 22L2 20L6.5 15.500L3.5 12.500L5.5 10.500L8 13z"/>',
    thuoc: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
  };

  const svg = (box, inner, cls, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="${cls || ''}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;
  const cache = {};
  const load = (key, make) => { if (!cache[key]) { const im = new Image(); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(make())}`; cache[key] = im; } return cache[key]; };
  window.ART = {
    ids: Object.keys(A),
    champ: (id, cls) => svg('-8 -14 116 126', A[id](), cls),
    item: (id, cls) => svg('0 0 48 48', T[id](), cls),
    trait: (id, cls) => svg('0 0 24 24', R[id], cls),
    // Ảnh cho canvas: khung 116 x 126, chân ở y = 120/126
    sprite: (id) => load(`c:${id}`, () => svg('-8 -14 116 126', A[id]()).replace('<svg ', '<svg width="232" height="252" ')),
    icon: (id) => load(`i:${id}`, () => svg('0 0 48 48', T[id]()).replace('<svg ', '<svg width="64" height="64" ')),
  };
})();
