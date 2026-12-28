"""Bàn cờ: mặt trống đồng chạm nổi, 56 ô lục giác, hàng chờ, ao sen, đèn đá, tre. Đơn vị: 1 = bề rộng 1 ô.
Ô (hàng r, cột c): x = c + 0.5*(r lẻ) - 3.25, y = (3.5 - r)*0.866. Phải khớp với public/view.js."""
import math
from kit import *
from nhanvat import GOLD, RED, WOOD
R = 5.0; TAU = 2 * math.pi
def rnd(s=[7]): s[0] = s[0] * 16807 % 2147483647; return s[0] / 2147483647
def hexpts(k): return [(math.cos((i + 0.5) * TAU / 6) * k, math.sin((i + 0.5) * TAU / 6) * k) for i in range(6)]


def hexframe(p, x, y, r1, r2, h, col, mat):
    a, b = hexpts(r1), hexpts(r2); vs = [(x + q[0], y + q[1], z) for q, z in [(q, 0) for q in a] + [(q, h) for q in a] + [(q, h) for q in b] + [(q, 0) for q in b]]; fs = []
    for i in range(6): k = (i + 1) % 6; fs += [[i, k, 6 + k, 6 + i], [6 + i, 6 + k, 12 + k, 12 + i], [12 + i, 12 + k, 18 + k, 18 + i]]
    p.add(vs, fs, col, mat, False)


def drum():
    p = Part('trong'); J = '#2f6652'; p.lathe([(0, 0), (1.0, 0), (R * 0.52, -0.005), (R * 0.94, -0.01), (R, -0.03), (R + 0.07, -0.1), (R + 0.02, -0.24), (R - 0.35, -0.6), (0, -0.6)], '#23503f', None, 96)
    p.lathe([(0, 0.004), (R * 0.42, 0.004), (R * 0.43, 0)], J, None, 80); p.ring(R - 0.02, 0.07, '#c08f3e', at(0, 0, -0.03), 96, METAL)
    for k in (0.95, 0.895, 0.705, 0.66, 0.44, 0.4): p.ring(R * k, 0.017, '#b98f48', at(0, 0, 0.0), 96, METAL)
    g = '#c79a4c'
    def flat(poly, th, m): p.slab(poly, th, g, m @ rot(90, 0, 0), METAL, 0.5)
    flat([(math.sin(i * math.pi / 14) * R * (0.085 if i % 2 else 0.25), math.cos(i * math.pi / 14) * R * (0.085 if i % 2 else 0.25)) for i in range(28)], 0.05, at(0, 0, 0.004))
    for i in range(72): flat([(0, 0.105), (0.1, -0.11), (-0.1, -0.11)], 0.024, rot(0, 0, i * 5) @ at(0, R * 0.922, 0))
    for i in range(44): a = i * TAU / 44; p.lathe([(0.05, 0), (0.03, 0.018), (0, 0.022)], g, at(math.sin(a) * R * 0.682, math.cos(a) * R * 0.682, 0), 8, METAL)
    for i in range(14):  # chim Lạc bay ngược chiều kim đồng hồ
        m = rot(0, 0, i * TAU / 14 * 57.2958) @ at(0, R * 0.8, 0) @ rot(0, 0, 0); s = 0.36
        for poly in ([(1.75, 0.02), (0.9, 0.14), (0.2, 0.17), (-0.7, 0.1), (-1.5, 0.36), (-1.3, 0), (-1.5, -0.32), (-0.7, -0.09), (0.2, -0.15), (0.9, -0.08)], [(0.5, 0.1), (0.05, 0.62), (-0.85, 1.12), (-0.5, 0.45), (-0.3, 0.08)], [(0.5, -0.08), (0.05, -0.55), (-0.85, -1.0), (-0.5, -0.42), (-0.3, -0.06)]): flat([(x * s, z * s) for x, z in poly], 0.03, m)
    for i in range(24): m = rot(0, 0, i * 15) @ at(0, R * 0.55, 0); flat([(-0.13, -0.13), (0.13, -0.13), (0.13, 0.13), (-0.13, 0.13)], 0.018, m)
    return p


def tiles():
    p = Part('o'); q = Part('o2')
    for r in range(8):
        for c in range(7): x = c + 0.5 * (r % 2) - 3.25; y = (3.5 - r) * 0.8660254; mine = r > 3; hexframe(p, x, y, 0.555, 0.505, 0.022, '#d9b56a' if mine else '#a8503a', METAL)
    return [p]


def bench():
    p = Part('ghe', (0, 0, 0)); y = -4.32; p.ell((0, y, -0.02), (4.55, 0.5, 0.15), '#6a231b', e=0.22, seg=28); p.ell((0, y, -0.1), (4.66, 0.6, 0.12), '#c08f3e', e=0.22, seg=28, mat=METAL)
    for i in range(9): x = (i - 4) * 0.95; p.ring(0.36, 0.022, '#e0b45c', at(x, y, 0.135), 28, METAL); p.lathe([(0, 0.139), (0.33, 0.139), (0.35, 0.132)], '#451510', at(x, y, 0), 24)
    [p.ell((k * 4.6, y, 0.05), (0.13, 0.3, 0.2), GOLD, mat=METAL) for k in (-1, 1)]; return p


def leaf(p, x, y, r, a, c):
    n = 16; pts = [(math.cos(a + 0.2 + i * (TAU - 0.4) / n) * r, math.sin(a + 0.2 + i * (TAU - 0.4) / n) * r) for i in range(n + 1)] + [(math.cos(a) * r * 0.12, math.sin(a) * r * 0.12)]
    p.slab([(q[0], -q[1]) for q in pts], 0.05, c, at(x, y, -0.41) @ rot(90, 0, 0), puff=0.5); [p.cone((x, y, -0.384), (x + q[0] * 0.86, y + q[1] * 0.86, -0.396), 0.012, 0.004, shade(c, 1.3), 5) for q in pts[1:-1:3]]
def lotus(p, x, y, s, c='#f58ab0'):
    for ring_, (n, tilt, h) in enumerate(((8, 58, 0.34), (7, 34, 0.33), (5, 14, 0.28))):
        for i in range(n): p.slab([(0, 0), (0.085, 0.13), (0, h), (-0.085, 0.13)], 0.04, shade(c, 1 + ring_ * 0.1), at(x, y, -0.34, None, s) @ rot(0, 0, i * 360 / n + ring_ * 20) @ rot(-tilt, 0, 0))
    p.ell((x, y, -0.27), 0.07 * s, '#ffd866', mat=GLOW)
def lantern(p, x, y, s=1.0):
    m = at(x, y, -0.42, None, s); st = '#8f8a7c'; k = dict(smooth=False)
    p.lathe([(0, 0), (0.34, 0), (0.3, 0.13), (0.13, 0.18), (0.11, 0.62), (0.26, 0.7), (0.26, 0.77), (0, 0.77)], st, m, 6, **k); p.ell(m @ V((0, 0, 0.94)), (0.17 * s, 0.17 * s, 0.17 * s), '#ffb84a', e=0.6, mat=GLOW)
    [p.cone(m @ V((math.cos(a) * 0.2, math.sin(a) * 0.2, 0.75)), m @ V((math.cos(a) * 0.2, math.sin(a) * 0.2, 1.14)), 0.032 * s, 0.032 * s, st, 6) for a in (0.5, 1.55, 2.6, 3.65, 4.7, 5.75)]; p.lathe([(0.4, 1.13), (0.42, 1.18), (0.2, 1.34), (0.05, 1.42), (0, 1.56)], shade(st, 0.8), m, 6, **k)
def rock(p, x, y, s, c): p.ell((x, y, -0.4), (s, s * 0.8, s * 0.62), c, (0, 0, x * 40), warp=lambda d: d * (0.86 + 0.24 * abs(math.sin(d.x * 5 + x) * math.cos(d.y * 4 + y) + d.z * 0.3)), seg=10)
def bamboo(p, x, y, n):
    for i in range(n):
        a = i * 2.4; bx = x + math.cos(a) * 0.17 * i ** 0.6; by = y + math.sin(a) * 0.17 * i ** 0.6; h = 2.1 + rnd() * 1.3; dx = (rnd() - 0.5) * 0.5; dy = rnd() * 0.25; seg = 6
        for j in range(seg): t0 = j / seg; t1 = (j + 0.93) / seg; f = lambda t: (bx + dx * t * t, by + dy * t * t, -0.45 + h * t); p.cone(f(t0), f(t1), 0.055 * (1 - t0 * 0.5), 0.05 * (1 - t1 * 0.5), '#6f9a3f' if i % 2 else '#83ad4c', 7)
        for j in range(9): t = 0.5 + j * 0.06; q = (bx + dx * t * t, by + dy * t * t, -0.45 + h * t); p.slab([(0, 0), (0.05, 0.13), (0, 0.42), (-0.05, 0.13)], 0.012, ('#5d9238', '#7ab44a', '#4c7d30')[j % 3], at(*q) @ rot(0, 0, j * 137) @ rot(105, 0, 0))
def ground():
    p = Part('nuoc'); p.lathe([(0, -0.45), (7, -0.45), (14, -0.45), (30, -0.46), (30, -1), (0, -1)], '#2a6a70', None, 40); q = Part('canh')
    for i in range(46):
        a = i * 2.39996; r = 5.6 + rnd() * 4.4; x = math.cos(a) * r; y = math.sin(a) * r * 0.8
        if abs(x) < 5.2 and y < -3.4: continue
        leaf(q, x, y, 0.24 + rnd() * 0.3, rnd() * 6, ('#3f7f4c', '#4f9356', '#356e45')[i % 3])
        if i % 5 == 1: lotus(q, x + 0.3, y + 0.1, 0.85 + rnd() * 0.5, ('#f58ab0', '#fff0f4')[i % 2])
    for k in (-1, 1):  # đèn đá, tre, đá
        lantern(q, k * 5.6, -3.55, 0.95); lantern(q, k * 5.35, 3.75, 0.95); bamboo(q, k * 7.0, 3.2, 7); bamboo(q, k * 8.3, 0.7, 5)
        for x, y, s in ((5.25, 2.95, 0.36), (6.2, 3.8, 0.5), (6.7, -3.2, 0.44), (5.2, -4.55, 0.4), (7.3, -1.2, 0.5)): rock(q, k * x, y, s, '#6d776f' if s > 0.4 else '#7f887d')
    return p, q


def scene(): a, b = ground(); return {'ban': [drum(), *tiles(), bench()], 'canh': [a, b]}
