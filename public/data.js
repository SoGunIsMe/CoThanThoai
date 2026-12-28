/*
 * Toàn bộ số liệu của Cờ Thần Thoại: tướng, hệ tộc, đồ, quái, kinh tế.
 * Muốn chỉnh cân bằng thì sửa ở đây rồi chạy: node tools/balance.js
 * Dùng chung cho server (require) và trình duyệt (window.DATA).
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.DATA = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Hệ tộc: at = mốc kích hoạt, v = giá trị theo mốc ---------- */
  const TRAITS = {
    lac:   { n: 'Lạc Việt', kind: 'Tộc', at: [2, 4, 6], v: { s: [15, 28, 44], a: [10, 22, 40] }, d: 'Đầu trận, tướng Lạc Việt được khiên bằng {s}% máu tối đa trong 8 giây và gây thêm {a}% sát thương.' },
    son:   { n: 'Sơn Lâm', kind: 'Tộc', at: [2, 4, 6], v: { a: [15, 32, 60], h: [0, 1, 2] }, d: 'Tướng Sơn Lâm đánh nhanh hơn {a}% và hồi {h}% máu tối đa mỗi giây.' },
    thuy:  { n: 'Thủy Tộc', kind: 'Tộc', at: [2, 4, 6], v: { h: [9, 15, 24], m: [10, 16, 26] }, d: 'Cứ 4 giây, thủy triều hồi {h}% máu tối đa và {m} năng lượng cho tướng Thủy Tộc.' },
    tien:  { n: 'Tiên', kind: 'Tộc', at: [2, 4], v: { r: [14, 28], m: [10, 25] }, d: 'Tướng Tiên giảm {r}% sát thương phải chịu. Cả đội vào trận có thêm {m} năng lượng.' },
    thien: { n: 'Thiên Đình', kind: 'Tộc', at: [2, 4], v: { n: [2, 4], p: [9, 13] }, d: 'Cứ 4 giây, sét đánh {n} kẻ địch ngẫu nhiên, gây sát thương phép bằng {p}% máu tối đa của chúng.' },
    yeu:   { n: 'Yêu Quái', kind: 'Tộc', at: [2, 4], v: { l: [14, 28], a: [10, 22] }, d: 'Yêu Quái hồi máu bằng {l}% sát thương gây ra. Mỗi lần hạ gục, gây thêm {a}% sát thương tới hết trận.' },
    am:    { n: 'Âm Phủ', kind: 'Tộc', at: [2, 4], v: { h: [30, 60] }, d: 'Lần đầu gục ngã, tướng Âm Phủ sống lại với {h}% máu.' },
    ho:    { n: 'Hộ Vệ', kind: 'Nghề', at: [2, 4, 6], v: { a: [25, 55, 110] }, d: 'Hộ Vệ có thêm {a} giáp và {a} kháng phép.' },
    dung:  { n: 'Dũng Sĩ', kind: 'Nghề', at: [2, 4, 6], v: { h: [18, 36, 64] }, d: 'Dũng Sĩ có thêm {h}% máu tối đa.' },
    xa:    { n: 'Xạ Thủ', kind: 'Nghề', at: [2, 4], v: { a: [18, 42], s: [2, 4] }, d: 'Xạ Thủ có thêm {a}% sức đánh. Mỗi đòn đánh tăng {s}% tốc đánh, cộng dồn 15 lần.' },
    phap:  { n: 'Pháp Sư', kind: 'Nghề', at: [2, 4, 6], v: { a: [22, 55, 110] }, d: 'Pháp Sư có thêm {a} sức mạnh phép.' },
    thich: { n: 'Thích Khách', kind: 'Nghề', at: [2, 4], v: { c: [25, 50], d: [25, 50] }, d: 'Vào trận, Thích Khách nhảy ra sau lưng địch. Có thêm {c}% tỉ lệ chí mạng và {d}% sát thương chí mạng, chiêu cũng chí mạng được.' },
    thuoc: { n: 'Thầy Thuốc', kind: 'Nghề', at: [2, 4], v: { p: [25, 60], h: [0.6, 1.5] }, d: 'Thầy Thuốc hồi máu và tạo khiên mạnh hơn {p}%. Cả đội hồi {h}% máu tối đa mỗi giây.' },
  };

  /*
   * Tướng. hp/ad/as/ar/mr/rg: máu, sức đánh, tốc đánh, giáp, kháng phép, tầm đánh.
   * m: [năng lượng đầu trận, năng lượng để tung chiêu]. v: số liệu chiêu theo 1/2/3 sao.
   * d,h,s tăng theo sức mạnh phép; p là % sức đánh; t là giây.
   */
  const C = (id, n, cost, t, st, m, role, sk) => ({ id, n, cost, t, hp: st[0], ad: st[1], as: st[2], ar: st[3], mr: st[4], rg: st[5], m, role, sk });
  const CHAMPS = [
    // 1 vàng
    C('langlieu', 'Lang Liêu', 1, ['lac', 'ho'], [550, 51, 0.6, 40, 35, 1], [30, 75], 'tank', { n: 'Bánh Chưng', v: { s: [270, 360, 500], d: [80, 120, 180] }, d: 'Dựng bánh chưng làm khiên chặn {s} sát thương trong 4 giây và gây {d} sát thương phép lên địch đứng cạnh.' }),
    C('antiem', 'Mai An Tiêm', 1, ['lac', 'xa'], [430, 59, 0.7, 15, 15, 4], [0, 60], 'range', { n: 'Ném Dưa Hấu', v: { p: [230, 235, 250], x: [25, 25, 25] }, d: 'Ném quả dưa vào mục tiêu, gây {p}% sức đánh thành sát thương vật lý lên địch trong 1 ô và làm chậm {x}% tốc đánh trong 3 giây.' }),
    C('sodua', 'Sọ Dừa', 1, ['lac', 'dung'], [550, 58, 0.65, 30, 30, 1], [20, 75], 'melee', { n: 'Lăn Tròn', v: { d: [230, 345, 520], t: [1.25, 1.5, 2] }, d: 'Lăn vào mục tiêu, gây {d} sát thương phép và làm choáng {t} giây.' }),
    C('cuoi', 'Chú Cuội', 1, ['tien', 'thuoc'], [450, 52, 0.65, 15, 25, 4], [20, 70], 'support', { n: 'Lá Đa Thần', v: { h: [250, 370, 560] }, d: 'Đắp lá đa cho đồng đội yếu máu nhất, hồi {h} máu.' }),
    C('matroi', 'Ma Trơi', 1, ['am', 'phap'], [400, 45, 0.7, 15, 20, 4], [0, 55], 'mage', { n: 'Lửa Ma', v: { d: [250, 375, 570], b: [1.5, 1.5, 1.5] }, d: 'Phóng lửa ma, gây {d} sát thương phép rồi thiêu đốt {b}% máu tối đa mỗi giây trong 4 giây.' }),
    C('motgio', 'Quỷ Một Giò', 1, ['am', 'dung'], [510, 56, 0.65, 30, 30, 1], [0, 70], 'melee', { n: 'Giậm Chân', v: { d: [150, 225, 345], h: [130, 180, 270] }, d: 'Giậm mạnh, gây {d} sát thương phép lên địch đứng cạnh và hồi {h} máu cho mình.' }),
    C('bamuoi', 'Ông Ba Mươi', 1, ['son', 'thich'], [450, 62, 0.75, 20, 20, 1], [0, 50], 'assassin', { n: 'Vồ Mồi', v: { p: [220, 225, 240], b: [30, 30, 35] }, d: 'Vồ mục tiêu, gây {p}% sức đánh rồi làm chảy máu thêm {b}% số đó mỗi giây trong 3 giây.' }),
    C('coctia', 'Cóc Tía', 1, ['son', 'ho'], [550, 47, 0.6, 40, 40, 1], [30, 85], 'tank', { n: 'Kiện Trời', v: { h: [290, 380, 520], x: [20, 25, 30] }, d: 'Nghiến răng gọi mưa: hồi {h} máu trong 3 giây, địch trong 2 ô gây ít hơn {x}% sát thương trong 4 giây.' }),
    C('cachep', 'Cá Chép', 1, ['thuy', 'dung'], [560, 58, 0.7, 25, 25, 1], [20, 55], 'melee', { n: 'Vượt Vũ Môn', v: { h: [150, 220, 340], a: [22, 26, 34] }, d: 'Vượt sóng: tăng {h} máu tối đa và {a}% sức đánh tới hết trận. Lần thứ 3 thì hóa rồng, đánh nhanh hơn 60%.' }),
    // 2 vàng
    C('lythong', 'Lý Thông', 2, ['lac', 'thich'], [530, 70, 0.75, 25, 25, 1], [0, 60], 'assassin', { n: 'Cướp Công', v: { p: [300, 305, 330] }, d: 'Lao tới kẻ địch yếu máu nhất trong 3 ô, gây {p}% sức đánh. Nếu hạ gục thì cướp 1 vàng (tối đa 2 vàng mỗi trận).' }),
    C('mychau', 'Mỵ Châu', 2, ['lac', 'thuoc'], [480, 55, 0.7, 20, 25, 4], [20, 80], 'support', { n: 'Áo Lông Ngỗng', v: { s: [170, 250, 380], x: [28, 36, 55] }, d: 'Rắc lông ngỗng cho 2 đồng đội có sức đánh cao nhất: khiên {s} và đánh nhanh hơn {x}% trong 5 giây.' }),
    C('hotinh', 'Hồ Tinh', 2, ['yeu', 'phap'], [490, 50, 0.7, 20, 20, 4], [10, 70], 'mage', { n: 'Mê Hoặc', v: { d: [330, 490, 745], t: [1.25, 1.5, 2] }, d: 'Mê hoặc mục tiêu, gây {d} sát thương phép và làm choáng {t} giây.' }),
    C('moctinh', 'Mộc Tinh', 2, ['yeu', 'son', 'ho'], [590, 56, 0.6, 45, 40, 1], [40, 100], 'tank', { n: 'Rễ Quỷ', v: { d: [125, 190, 285], h: [150, 210, 320], t: [1.25, 1.5, 2] }, d: 'Rễ cây trói địch trong 1 ô: choáng {t} giây, gây {d} sát thương phép, hồi {h} máu cho mình.' }),
    C('thangio', 'Thần Gió', 2, ['thien', 'xa'], [480, 68, 0.75, 20, 20, 4], [0, 70], 'range', { n: 'Lốc Xoáy', v: { p: [210, 215, 230], t: [0.8, 1, 1.25] }, d: 'Thổi lốc xoáy xuyên thẳng qua mục tiêu, gây {p}% sức đánh lên mọi địch trên đường và hất tung {t} giây.' }),
    C('mada', 'Ma Da', 2, ['am', 'thuy', 'thich'], [530, 68, 0.7, 25, 30, 1], [0, 65], 'assassin', { n: 'Kéo Chân', v: { d: [285, 430, 640], t: [1, 1.25, 1.5] }, d: 'Kéo kẻ địch xa nhất trong 4 ô về cạnh mình, gây {d} sát thương phép và làm choáng {t} giây.' }),
    C('thuongluong', 'Thuồng Luồng', 2, ['thuy', 'ho'], [600, 56, 0.6, 45, 35, 1], [30, 80], 'tank', { n: 'Quấn Siết', v: { d: [185, 275, 410], s: [180, 240, 350], t: [1.75, 2, 2.5] }, d: 'Quấn chặt mục tiêu: choáng {t} giây, gây {d} sát thương phép và nhận khiên {s}.' }),
    C('chudongtu', 'Chử Đồng Tử', 2, ['tien', 'dung'], [570, 66, 0.7, 35, 30, 1], [20, 75], 'melee', { n: 'Gậy Thần Nón Lá', v: { s: [180, 260, 390], d: [170, 255, 390] }, d: 'Cắm gậy úp nón: khiên {s} cho mình và đồng đội yếu máu nhất, gây {d} sát thương phép lên mục tiêu.' }),
    // 3 vàng
    C('gachincua', 'Gà Chín Cựa', 3, ['son', 'xa'], [550, 75, 0.8, 25, 25, 3], [0, 75], 'range', { n: 'Chín Cựa', v: { p: [46, 48, 55] }, d: 'Phóng chín cựa vào mục tiêu, mỗi cựa gây {p}% sức đánh. Mục tiêu gục thì chuyển sang kẻ gần nhất.' }),
    C('nguachin', 'Ngựa Chín Hồng Mao', 3, ['son', 'dung'], [690, 80, 0.75, 35, 35, 1], [0, 70], 'melee', { n: 'Phi Nước Đại', v: { p: [220, 225, 245], t: [1, 1.25, 1.75] }, d: 'Phi thẳng tới kẻ địch xa nhất trong 5 ô, gây {p}% sức đánh lên mọi địch trên đường và làm choáng {t} giây.' }),
    C('ngutinh', 'Ngư Tinh', 3, ['yeu', 'thuy', 'dung'], [720, 75, 0.65, 35, 35, 1], [20, 75], 'melee', { n: 'Nuốt Chửng', v: { d: [295, 445, 690], x: [10, 12, 16] }, d: 'Đớp mục tiêu, gây {d} cộng {x}% máu tối đa của nó thành sát thương phép, hồi lại nửa số đó.' }),
    C('thanmua', 'Thần Mưa', 3, ['thien', 'thuoc'], [560, 56, 0.7, 25, 30, 4], [30, 100], 'support', { n: 'Mưa Rào', v: { h: [190, 290, 460], x: [15, 20, 30] }, d: 'Gọi mưa 4 giây: cả đội hồi {h} máu, mọi địch đánh chậm đi {x}%.' }),
    C('caolo', 'Cao Lỗ', 3, ['lac', 'xa'], [550, 77, 0.75, 25, 25, 5], [0, 80], 'range', { n: 'Nỏ Liên Châu', v: { n: [6, 7, 9], p: [75, 78, 85] }, d: 'Bắn {n} mũi tên thần, chia đều cho các địch gần nhất, mỗi mũi gây {p}% sức đánh.' }),
    C('tiendung', 'Tiên Dung', 3, ['tien', 'phap'], [560, 56, 0.7, 25, 30, 4], [20, 85], 'mage', { n: 'Lâu Đài Hiện Lên', v: { d: [128, 192, 305] }, d: 'Dựng lâu đài ở chỗ đông địch nhất, mỗi giây gây {d} sát thương phép trong 2 ô, kéo dài 3 giây.' }),
    C('dautrau', 'Đầu Trâu Mặt Ngựa', 3, ['am', 'ho'], [730, 66, 0.6, 50, 50, 1], [40, 100], 'tank', { n: 'Xiềng Xích', v: { d: [160, 245, 380], t: [1.5, 1.75, 2.25], a: [35, 45, 70] }, d: 'Quăng xích vào 3 kẻ địch gần nhất: choáng {t} giây, gây {d} sát thương phép. Mình được thêm {a} giáp và kháng phép trong 4 giây.' }),
    // 4 vàng
    C('daibang', 'Đại Bàng Tinh', 4, ['yeu', 'thich'], [710, 93, 0.85, 35, 35, 1], [0, 60], 'assassin', { n: 'Quắp Lên Trời', v: { p: [330, 345, 700], t: [1.25, 1.5, 3] }, d: 'Quắp mục tiêu rồi thả xuống, gây {p}% sức đánh lên nó và nửa số đó lên địch cạnh bên, choáng {t} giây.' }),
    C('thachsanh', 'Thạch Sanh', 4, ['lac', 'dung'], [880, 101, 0.8, 45, 45, 1], [0, 65], 'melee', { n: 'Rìu Thần', v: { p: [300, 310, 700], h: [35, 35, 50] }, d: 'Bổ rìu, gây {p}% sức đánh lên mục tiêu và địch đứng cạnh nó, hồi máu bằng {h}% sát thương gây ra.' }),
    C('chantinh', 'Chằn Tinh', 4, ['yeu', 'ho'], [880, 76, 0.65, 60, 55, 1], [50, 110], 'tank', { n: 'Phun Độc', v: { d: [115, 170, 535], r: [30, 35, 60] }, d: 'Phun độc vào địch trong 2 ô, mỗi giây gây {d} sát thương phép trong 4 giây. Trong lúc đó giảm {r}% sát thương phải chịu.' }),
    C('voichin', 'Voi Chín Ngà', 4, ['son', 'ho'], [970, 79, 0.6, 60, 60, 1], [50, 120], 'tank', { n: 'Rung Trời Lở Đất', v: { d: [260, 395, 1255], t: [1.5, 2, 5] }, d: 'Giậm đất, gây {d} sát thương phép lên địch trong 2 ô và làm choáng {t} giây.' }),
    C('thienloi', 'Thiên Lôi', 4, ['thien', 'phap'], [710, 56, 0.8, 30, 40, 4], [0, 75], 'mage', { n: 'Lưỡi Tầm Sét', v: { d: [390, 585, 1895], n: [5, 5, 8] }, d: 'Sét đánh mục tiêu gây {d} sát thương phép, rồi lan qua tổng cộng {n} kẻ địch, mỗi lần lan yếu đi 15%.' }),
    C('hangnga', 'Hằng Nga', 4, ['tien', 'xa'], [680, 92, 0.8, 30, 35, 5], [0, 80], 'range', { n: 'Ánh Nguyệt', v: { x: [60, 70, 150], d: [90, 130, 415] }, d: 'Trong 5 giây, đánh nhanh hơn {x}%, mỗi đòn xuyên qua mục tiêu và gây thêm {d} sát thương phép lên mọi địch trên đường.' }),
    // 5 vàng
    C('giong', 'Thánh Gióng', 5, ['thien', 'lac', 'dung'], [940, 104, 0.85, 55, 55, 1], [20, 90], 'melee', { n: 'Ngựa Sắt Phun Lửa', v: { d: [140, 215, 1625], h: [320, 450, 2700] }, d: 'Vươn vai thành tráng sĩ: hồi {h} máu, trong 6 giây ngựa sắt phun lửa mỗi nửa giây, gây {d} sát thương phép lên địch trong 2 ô.' }),
    C('sontinh', 'Sơn Tinh', 5, ['son', 'ho'], [1050, 85, 0.7, 65, 65, 2], [60, 130], 'tank', { n: 'Dời Núi', v: { d: [365, 545, 4560], t: [1.75, 2.25, 6], s: [230, 340, 1800] }, d: 'Thả ngọn núi xuống chỗ đông địch nhất, gây {d} sát thương phép trong 2 ô và choáng {t} giây. Cả đội được khiên {s}.' }),
    C('thuytinh', 'Thủy Tinh', 5, ['thuy', 'phap'], [760, 62, 0.8, 35, 45, 4], [30, 110], 'mage', { n: 'Dâng Nước', v: { d: [375, 565, 4560], t: [1, 1.25, 3] }, d: 'Dâng sóng quét cả bàn, gây {d} sát thương phép lên mọi địch và hất tung {t} giây.' }),
    C('laclongquan', 'Lạc Long Quân', 5, ['thuy', 'dung'], [970, 102, 0.85, 50, 50, 2], [35, 90], 'melee', { n: 'Hóa Rồng', v: { d: [455, 680, 4875], h: [20, 25, 60] }, d: 'Hóa rồng phun hơi thở theo đường thẳng rộng 3 ô, gây {d} sát thương phép, giảm 40% giáp và kháng phép của địch trong 5 giây, hồi {h}% máu tối đa cho mình.' }),
    C('auco', 'Âu Cơ', 5, ['tien', 'thuoc'], [820, 65, 0.8, 35, 45, 4], [50, 120], 'support', { n: 'Trăm Trứng', v: { h: [290, 440, 2920], n: [2, 3, 6] }, d: 'Hồi {h} máu cho cả đội và nở ra {n} người con cùng ra trận.' }),
    C('diemvuong', 'Diêm Vương', 5, ['am', 'phap'], [840, 65, 0.8, 40, 45, 4], [30, 100], 'mage', { n: 'Sổ Sinh Tử', v: { d: [535, 805, 6385], x: [15, 18, 50] }, d: 'Gạch tên 3 kẻ địch yếu máu nhất, gây {d} sát thương phép mỗi người. Ai còn dưới {x}% máu thì chết ngay.' }),
  ];

  // Quái và quân gọi ra: không nằm trong shop
  const M = (id, n, st, sk) => ({ id, n, cost: 0, t: [], hp: st[0], ad: st[1], as: st[2], ar: st[3], mr: st[4], rg: st[5], m: [0, 9999], role: 'melee', mob: true, sk });
  const MOBS = [
    M('chuot', 'Chuột Đồng', [230, 28, 0.6, 5, 5, 1]),
    M('heorung', 'Heo Rừng', [700, 60, 0.65, 25, 20, 1]),
    M('tran', 'Trăn Tinh', [1500, 110, 0.7, 40, 40, 2]),
    M('giaolong', 'Giao Long', [4200, 210, 0.8, 60, 60, 3]),
    M('conrong', 'Con Rồng Cháu Tiên', [380, 55, 0.8, 25, 25, 1]),
  ];

  /* ---------- Đồ: 7 mảnh ghép ra 28 món ---------- */
  const PARTS = {
    riu:  { n: 'Rìu Đồng', st: { adp: 15 } },
    cung: { n: 'Cung Tre', st: { asp: 14 } },
    ngoc: { n: 'Ngọc Trai', st: { ap: 14 } },
    nuoc: { n: 'Nước Thiêng', st: { mana: 15 } },
    mai:  { n: 'Mai Rùa', st: { ar: 20 } },
    bua:  { n: 'Lá Bùa', st: { mr: 20 } },
    banh: { n: 'Bánh Dày', st: { hp: 160 } },
  };
  const I = (a, b, id, n, st, d) => ({ id, n, st, d, from: [a, b] });
  const ITEMS = [
    I('riu', 'riu', 'riuthan', 'Rìu Thạch Sanh', { adp: 50, amp: 8 }, ''),
    I('riu', 'cung', 'nothan', 'Nỏ Thần', { adp: 22, asp: 20 }, 'Bỏ qua 40% giáp của mục tiêu.'),
    I('riu', 'ngoc', 'thuanthien', 'Gươm Thuận Thiên', { adp: 20, ap: 20, ls: 22 }, 'Hồi máu theo sát thương gây ra.'),
    I('riu', 'nuoc', 'giaolua', 'Giáo Lửa', { adp: 22, mana: 15 }, 'Mỗi đòn đánh được thêm 6 năng lượng.'),
    I('riu', 'mai', 'giapsat', 'Giáp Sắt Phù Đổng', { adp: 22, ar: 30 }, 'Lần đầu xuống dưới nửa máu, nhận khiên 30% máu tối đa.'),
    I('riu', 'bua', 'huyetdao', 'Huyết Đao', { adp: 25, mr: 25, ls: 15 }, 'Lần đầu xuống dưới 40% máu, hồi 25% máu tối đa.'),
    I('riu', 'banh', 'buaongdung', 'Búa Ông Đùng', { adp: 18, hp: 250 }, 'Mỗi đòn đánh tăng 3% sức đánh, cộng dồn 12 lần.'),
    I('cung', 'cung', 'cungthantoc', 'Cung Thần Tốc', { asp: 55 }, 'Có thêm 10% tỉ lệ chí mạng.'),
    I('cung', 'ngoc', 'trongdong', 'Trống Đồng', { asp: 15, ap: 15 }, 'Mỗi đòn đánh tăng 4% tốc đánh tới hết trận.'),
    I('cung', 'nuoc', 'saotruc', 'Sáo Trúc', { asp: 20, mana: 15 }, 'Tung chiêu xong được lại 20 năng lượng.'),
    I('cung', 'mai', 'vongdong', 'Vòng Đồng', { asp: 15, ar: 25 }, 'Mỗi lần đánh hoặc trúng đòn, gây thêm 1% sát thương, tối đa 25%.'),
    I('cung', 'bua', 'quatmo', 'Quạt Mo Thằng Bờm', { asp: 18, mr: 20 }, 'Mỗi đòn đánh bắn thêm vào 1 địch khác, gây 55% sức đánh.'),
    I('cung', 'banh', 'nanhho', 'Nanh Hổ', { asp: 20, hp: 160 }, 'Đòn đánh thiêu 1,2% máu tối đa mỗi giây trong 4 giây và giảm một nửa hồi máu của địch.'),
    I('ngoc', 'ngoc', 'ngoclong', 'Ngọc Long Vương', { ap: 60, amp: 8 }, ''),
    I('ngoc', 'nuoc', 'holo', 'Hồ Lô Tiên', { ap: 22, mana: 15 }, 'Cứ 4 giây tăng 18 sức mạnh phép.'),
    I('ngoc', 'mai', 'guongdong', 'Gương Đồng', { ap: 18, ar: 25 }, 'Đầu trận, mình và đồng đội đứng cạnh được khiên 20% máu tối đa trong 10 giây.'),
    I('ngoc', 'bua', 'chuong', 'Chuông Đồng', { ap: 20, mr: 25 }, 'Địch trong 3 ô bị giảm 35% kháng phép.'),
    I('ngoc', 'banh', 'duocma', 'Đuốc Ma', { ap: 25, hp: 160 }, 'Chiêu thiêu 1,2% máu tối đa mỗi giây trong 4 giây và giảm một nửa hồi máu của địch.'),
    I('nuoc', 'nuoc', 'giengtien', 'Giếng Cổ Loa', { mana: 30, ap: 15 }, 'Cần ít hơn 15 năng lượng để tung chiêu.'),
    I('nuoc', 'mai', 'ruavang', 'Khiên Rùa Vàng', { mana: 20, ar: 30 }, 'Lần đầu xuống dưới nửa máu, nhận 40 năng lượng và khiên 20% máu tối đa.'),
    I('nuoc', 'bua', 'chenthuoc', 'Chén Thuốc Tiên', { mana: 20, mr: 25 }, 'Mỗi giây hồi 3% số máu đã mất và 3 năng lượng.'),
    I('nuoc', 'banh', 'lada', 'Cây Đa Thần', { mana: 15, hp: 200 }, 'Cứ 4 giây hồi 12% số máu đã mất cho đồng đội trong 1 ô.'),
    I('mai', 'mai', 'kimquy', 'Mai Kim Quy', { ar: 70 }, 'Giảm 8% sát thương phải chịu. Kẻ đánh thường vào mình nhận 45 sát thương phép.'),
    I('mai', 'bua', 'voson', 'Áo Vỏ Sơn', { ar: 30, mr: 30 }, 'Thêm 12 giáp và kháng phép cho mỗi kẻ đang nhắm vào mình.'),
    I('mai', 'banh', 'aolua', 'Áo Lửa', { ar: 25, hp: 220 }, 'Cứ 2 giây đốt địch đứng cạnh: 1,2% máu tối đa mỗi giây trong 4 giây, giảm một nửa hồi máu.'),
    I('bua', 'bua', 'homenh', 'Bùa Hộ Mệnh', { mr: 70 }, 'Cứ 2 giây hồi 4% máu tối đa.'),
    I('bua', 'banh', 'khoto', 'Khố Chử Đồng Tử', { mr: 25, hp: 220 }, 'Địch trong 2 ô bị giảm 35% giáp.'),
    I('banh', 'banh', 'banhchung', 'Bánh Chưng Khổng Lồ', { hp: 800 }, ''),
  ];

  /* ---------- Kinh tế và vòng đấu ---------- */
  const ECO = {
    hp: 100, gold: 4, bench: 9, itemMax: 3, rollCost: 2, xpCost: 4, xpGain: 4, maxLevel: 9,
    xp: [0, 2, 2, 6, 10, 20, 36, 48, 72],          // xp[l] = kinh nghiệm để từ cấp l lên l+1
    odds: [null, [100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 36, 14, 1], [16, 22, 32, 25, 5], [10, 16, 25, 34, 15]],
    pool: [0, 18, 15, 12, 9, 8],                  // số bản mỗi tướng theo giá, dùng chung cả bàn
    base: [0, 2, 3, 4, 5],                         // vàng cơ bản mấy vòng đầu, sau đó 5
    interest: 5, streak: [0, 0, 1, 1, 2, 3],
    dmg: [0, 0, 2, 5, 7, 10, 13, 17],              // sát thương thua theo chặng, cộng số địch còn sống
    plan: 30, plan1: 22,
  };
  // Vòng quái: [quái, số lượng, sao], thưởng: mảnh đồ và vàng
  const PVE = {
    '1-1': { mobs: [['chuot', 2, 1]], parts: 1, gold: 1 },
    '1-2': { mobs: [['chuot', 3, 1]], parts: 1, gold: 1 },
    '1-3': { mobs: [['chuot', 4, 1]], parts: 1, gold: 2 },
    '2-6': { mobs: [['heorung', 3, 1]], parts: 2, gold: 3 },
    '3-6': { mobs: [['tran', 2, 1], ['heorung', 2, 1]], parts: 3, gold: 3 },
    '4-6': { mobs: [['tran', 3, 2]], parts: 3, gold: 5 },
    '5-6': { mobs: [['giaolong', 1, 2]], parts: 3, gold: 5 },
    '6-6': { mobs: [['giaolong', 2, 2]], parts: 3, gold: 8 },
    '7-6': { mobs: [['giaolong', 3, 2]], parts: 3, gold: 8 },
  };
  const STAR = { hp: [1, 1.8, 3.24], ad: [1, 1.5, 2.25] };
  const ROUNDS = (stage) => (stage === 1 ? 3 : 6);
  // Phiên chợ: vòng x-4, tướng cầm đồ đi vòng quanh, ai ít máu chọn trước
  const FAIR = {
    round: 4, intro: 5000, wave: 5000, // mili giây; intro là lúc dạo xem hàng và đặt trước
    costs: { 2: [1, 1, 2, 2, 2, 3, 3, 1, 3], 3: [2, 2, 3, 3, 3, 2, 3, 1, 4], 4: [3, 3, 3, 4, 4, 3, 4, 2, 4], 5: [4, 4, 5, 4, 4, 5, 4, 3, 5] },
    full: 5, // từ chặng này tướng cầm đồ đã ghép sẵn
    rare: { 3: 0, 4: 3, 5: 8 }, // từ chặng 3 có 1 suất hàng quý: đồ đã ghép sẵn, kèm chừng này vàng
  };

  /*
   * Lõi. k: bậc 0 Bạc, 1 Vàng, 2 Ngũ Sắc. ic: hình dùng lại từ đồ (item:) hoặc hệ (trait:).
   * Nhận một lần: gold, xp, parts (mảnh), items (đồ ghép sẵn), heal (máu người chơi), units [giá,...], twin (số bản sao)
   * Lâu dài: interest (lãi tối đa), free (lượt đổi tướng miễn phí mỗi vòng), xpUp, cap (thêm chỗ trên bàn), tr (cộng vào hệ tộc)
   * Trong trận: st (cộng chỉ số cả đội), hp (% máu), front/back (chỉ 2 hàng đầu / 2 hàng sau), sh (% khiên), mcut (% bớt năng lượng), team, rally, rez
   */
  const A = (id, k, n, ic, o, d) => Object.assign({ id, k, n, ic, d }, o);
  const AUGS = [
    A('haubao', 0, 'Hầu Bao', 'item:holo', { gold: 10 }, 'Nhận ngay 10 vàng.'),
    A('khaitam', 0, 'Khai Tâm', 'item:bua', { xp: 10 }, 'Nhận ngay 10 kinh nghiệm.'),
    A('ganhdo', 0, 'Gánh Đồ', 'item:riu', { parts: 2 }, 'Nhận 2 mảnh đồ ngẫu nhiên.'),
    A('banduong', 0, 'Bạn Đường', 'item:cung', { units: [3], gold: 6 }, 'Nhận 1 tướng giá 3 vàng và 6 vàng.'),
    A('doitay', 0, 'Mau Tay', 'item:quatmo', { free: 1 }, 'Mỗi vòng được đổi tướng miễn phí 1 lần.'),
    A('luongkho', 0, 'Lương Khô', 'item:banh', { heal: 18, gold: 6 }, 'Hồi 18 máu cho bạn và nhận 6 vàng.'),
    A('traumong', 0, 'Trâu Mộng', 'item:banhchung', { hp: 9 }, 'Cả đội thêm 9% máu tối đa.'),
    A('vuotsac', 0, 'Vuốt Sắc', 'item:nanhho', { st: { adp: 14 } }, 'Cả đội thêm 14% sức đánh.'),
    A('channhanh', 0, 'Nhanh Như Sóc', 'item:cungthantoc', { st: { asp: 12 } }, 'Cả đội thêm 12% tốc đánh.'),
    A('khicong', 0, 'Khí Công', 'item:ngoc', { st: { ap: 20 } }, 'Cả đội thêm 20 sức mạnh phép.'),
    A('daday', 0, 'Da Dày', 'item:mai', { st: { ar: 14, mr: 14 } }, 'Cả đội thêm 14 giáp và 14 kháng phép.'),
    A('nuocsuoi', 0, 'Nước Suối', 'item:nuoc', { mana: 15 }, 'Cả đội vào trận có thêm 15 năng lượng.'),

    A('phuho', 1, 'Phú Hộ', 'item:holo', { gold: 16, interest: 7 }, 'Nhận 16 vàng. Lãi tối đa mỗi vòng tăng từ 5 lên 7.'),
    A('hocgioi', 1, 'Học Một Biết Mười', 'item:homenh', { xp: 8, xpUp: 2 }, 'Nhận 8 kinh nghiệm. Mỗi lần mua kinh nghiệm được thêm 2.'),
    A('thoren', 1, 'Thợ Rèn', 'item:buaongdung', { items: 1, parts: 2 }, 'Nhận 1 món đồ đã ghép và 2 mảnh đồ ngẫu nhiên.'),
    A('chodem', 1, 'Chợ Đêm', 'item:quatmo', { free: 2 }, 'Mỗi vòng được đổi tướng miễn phí 2 lần.'),
    A('songsinh', 1, 'Song Sinh', 'item:guongdong', { twin: 2, gold: 8 }, 'Chọn ngẫu nhiên 1 tướng 1 sao giá tới 3 vàng bạn đang có, nhận thêm 2 bản của nó và 8 vàng.'),
    A('an1', 1, 'Ấn', '', { tr: 1, parts: 1, gold: 6 }, ''),
    A('dongtam', 1, 'Trăm Họ Một Lòng', 'trait:tien', { team: 3 }, 'Mỗi hệ tộc đang kích hoạt giúp cả đội gây thêm 3% sát thương.'),
    A('maulua', 1, 'Máu Lửa', 'item:huyetdao', { st: { adp: 14, ls: 10 } }, 'Cả đội thêm 14% sức đánh và hồi máu bằng 10% sát thương gây ra.'),
    A('thanhluy', 1, 'Thành Cổ Loa', 'trait:ho', { front: { st: { ar: 20, mr: 20 }, hp: 10 } }, 'Quân xếp ở 2 hàng đầu thêm 20 giáp, 20 kháng phép và 10% máu tối đa.'),
    A('xatran', 1, 'Trận Nỏ', 'trait:xa', { back: { st: { asp: 15, adp: 15, ap: 20 } } }, 'Quân xếp ở 2 hàng sau thêm 15% tốc đánh, 15% sức đánh và 20 sức mạnh phép.'),
    A('songdai', 1, 'Lá Lành Đùm Lá Rách', 'item:lada', { rally: 13 }, 'Mỗi khi một đồng đội gục, cả đội hồi 13% máu tối đa.'),
    A('khientroi', 1, 'Khiên Trời', 'item:ruavang', { sh: 27 }, 'Đầu trận cả đội nhận khiên bằng 27% máu tối đa trong 8 giây.'),

    A('themcho', 2, 'Chiêu Hiền', 'item:trongdong', { cap: 1, gold: 8 }, 'Bạn được đặt thêm 1 quân trên bàn. Nhận 8 vàng.'),
    A('ruongthan', 2, 'Rương Thần', 'item:thuanthien', { items: 2, parts: 2 }, 'Nhận 2 món đồ đã ghép và 2 mảnh đồ ngẫu nhiên.'),
    A('longmach', 2, 'Long Mạch', 'item:ngoclong', { gold: 34 }, 'Nhận ngay 34 vàng.'),
    A('an2', 2, 'Đại Ấn', '', { tr: 2, parts: 2, gold: 10 }, ''),
    A('giangthe', 2, 'Thần Tiên Giáng Thế', 'trait:tien', { units: [5, 4], gold: 12 }, 'Nhận 1 tướng giá 5 vàng, 1 tướng giá 4 vàng và 12 vàng.'),
    A('batxu', 2, 'Tứ Bất Tử', 'trait:am', { rez: 2 }, 'Mỗi trận, 2 quân đầu tiên gục ngã sẽ sống lại với 50% máu.'),
    A('thanluc', 2, 'Thần Lực', 'trait:dung', { hp: 11, st: { adp: 14, ap: 14 } }, 'Cả đội thêm 11% máu tối đa, 14% sức đánh và 14 sức mạnh phép.'),
    A('thongthien', 2, 'Hô Phong Hoán Vũ', 'trait:thien', { mcut: 22 }, 'Cả đội cần ít hơn 22% năng lượng để tung chiêu.'),
  ];
  const AUG_ROUNDS = { '2-1': [45, 45, 10], '3-2': [30, 50, 20], '4-2': [25, 50, 25] }; // tỉ lệ ra bậc Bạc, Vàng, Ngũ Sắc
  const AUG_TIER = ['Bạc', 'Vàng', 'Ngũ Sắc'];
  const AUG = {}; AUGS.forEach((a) => { AUG[a.id] = a; });
  /** Lõi theo mã. Ấn hệ tộc có dạng "an1:lac". */
  const aug = (id) => { const [k, t] = id.split(':'); const a = AUG[k]; return t ? Object.assign({}, a, { id, n: `${a.n} ${TRAITS[t].n}`, ic: `trait:${t}`, t, d: `Hệ ${TRAITS[t].n} luôn được tính thêm ${a.tr} tướng khi trên bàn có ít nhất 1 tướng hệ này. Nhận thêm ${a.parts} mảnh đồ và ${a.gold} vàng.` }) : a; };

  const BY = {}; [...CHAMPS, ...MOBS].forEach((c) => { BY[c.id] = c; });
  const ITEM = {}; ITEMS.forEach((i) => { ITEM[i.id] = i; });
  Object.keys(PARTS).forEach((k) => { ITEM[k] = { id: k, n: PARTS[k].n, st: PARTS[k].st, d: '', part: true }; });
  const combine = (a, b) => { const x = ITEMS.find((i) => (i.from[0] === a && i.from[1] === b) || (i.from[0] === b && i.from[1] === a)); return x ? x.id : null; };
  // Món hợp vai: càng cao càng hợp
  const FIT = {
    range: { nothan: 9, riuthan: 9, quatmo: 8, trongdong: 7, cungthantoc: 7, giaolua: 6, thuanthien: 5, buaongdung: 4, nanhho: 4, huyetdao: 4, vongdong: 3 },
    assassin: { riuthan: 9, nothan: 8, huyetdao: 8, thuanthien: 7, giapsat: 6, giaolua: 6, buaongdung: 5, vongdong: 5, saotruc: 4 },
    melee: { huyetdao: 9, vongdong: 8, giapsat: 8, thuanthien: 7, buaongdung: 8, banhchung: 6, ruavang: 5, nanhho: 5, aolua: 5, homenh: 4, saotruc: 4, kimquy: 4 },
    mage: { ngoclong: 9, holo: 8, giengtien: 8, duocma: 8, saotruc: 7, thuanthien: 6, chuong: 5, trongdong: 5 },
    tank: { aolua: 9, kimquy: 9, homenh: 8, banhchung: 9, voson: 9, khoto: 8, ruavang: 8, guongdong: 7, chenthuoc: 7, lada: 6, chuong: 6, nanhho: 3 },
    support: { giengtien: 8, holo: 8, saotruc: 7, lada: 7, chenthuoc: 6, guongdong: 6, chuong: 6, ngoclong: 5 },
  };
  /** Đồ đề xuất cho 1 tướng, hợp nhất trước. */
  const suggest = (id, n) => Object.entries(FIT[BY[id].role] || {}).sort((a, b) => b[1] - a[1]).slice(0, n || 3).map((x) => x[0]);

  /* ---------- Đồ nghề, linh thú, tín hiệu ---------- */
  const TOOLS = {
    kim: { n: 'Kìm Gỡ Đồ', d: 'Gỡ hết đồ trên một quân, trả về túi. Bấm vào kìm rồi bấm vào quân.', start: 1 },
    bua: { n: 'Búa Đập Đồ', d: 'Đập món đã ghép thành 2 mảnh ban đầu, hoặc rèn 1 mảnh thành mảnh khác ngẫu nhiên. Bấm vào búa rồi bấm vào món trong túi.', start: 1 },
  };
  const TOOL_MAX = 3; // mỗi chặng từ chặng 3 được thêm 1 kìm, 1 búa, giữ tối đa chừng này
  const PETS = {
    nghe: { n: 'Nghê Con', d: 'Giữ đình làng, thích được xoa đầu.' }, rong: { n: 'Rồng Con', d: 'Mới nở từ bọc trăm trứng.' }, lac: { n: 'Chim Lạc', d: 'Bay ra từ mặt trống đồng.' }, rua: { n: 'Rùa Vàng', d: 'Chậm mà chắc.' },
    trau: { n: 'Nghé Con', d: 'Đeo chuông, mê cỏ non.' }, tho: { n: 'Thỏ Ngọc', d: 'Xuống trần từ cung trăng.' }, chep: { n: 'Chép Hồng', d: 'Đang tập vượt vũ môn.' }, coc: { n: 'Cóc Con', d: 'Nghiến răng là trời mưa.' },
  };
  const PINGS = { nhin: 'Nhìn chỗ này', hay: 'Hay đấy', nguy: 'Cẩn thận', can: 'Tôi cần cái này' };
  const EMOTES = { vui: 'Vui', khoc: 'Khóc', gian: 'Tức', tim: 'Thả tim' };
  const sellPrice = (id, star) => { const c = BY[id].cost; return star === 1 ? c : c * (star === 2 ? 3 : 9) - (c > 1 ? 1 : 0); };
  const copies = (star) => (star === 1 ? 1 : star === 2 ? 3 : 9);

  return { TRAITS, CHAMPS, MOBS, PARTS, ITEMS, ITEM, BY, ECO, PVE, STAR, ROUNDS, FAIR, AUGS, AUG_ROUNDS, AUG_TIER, aug, combine, sellPrice, copies, FIT, suggest, TOOLS, TOOL_MAX, PETS, PINGS, EMOTES };
});
