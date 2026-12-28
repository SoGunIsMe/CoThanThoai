"""Bộ dựng hình cho Cờ Thần Thoại: khối tròn, ống cong, khối tiện, phiến dẹt. Màu nằm ở đỉnh nên không cần ảnh texture.
Trục: Z lên, nhân vật quay mặt về -Y. Xuất glTF thì thành Y lên, mặt về +Z."""
import bpy, bmesh, math
from mathutils import Vector as V, Matrix as M, Euler

MATS = ['mau', 'kimloai', 'sang']  # thường, kim loại, tự phát sáng
MAIN, METAL, GLOW = 0, 1, 2


def lin(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def shade(col, k):
    """Sáng (k>1) hoặc tối (k<1) đi."""
    h = col.lstrip('#'); return '#' + ''.join('%02x' % max(0, min(255, int(int(h[i:i + 2], 16) * k))) for i in (0, 2, 4))


def rot(x=0, y=0, z=0): return Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix().to_4x4()
def at(x=0, y=0, z=0, r=None, s=None):
    m = M.Translation((x, y, z))
    if r: m = m @ rot(*r)
    if s: m = m @ (M.Diagonal((s, s, s, 1)) if isinstance(s, (int, float)) else M.Diagonal((*s, 1)))
    return m


class Part:
    """Một bộ phận cử động được, gốc xoay ở pivot."""
    def __init__(self, name, pivot=(0, 0, 0)):
        self.name = name; self.pivot = V(pivot); self.v = []; self.f = []; self.mx = M.Identity(4)

    def add(self, vs, fs, col, mat=MAIN, smooth=True, m=None):
        b = len(self.v); t = self.mx @ m if m else self.mx; c = lin(col) if isinstance(col, str) else col
        self.v += [t @ V(p) for p in vs]
        self.f += [([b + i for i in f], c, mat, smooth) for f in fs]
        return self

    def ell(self, c, r, col, ro=None, e=1.0, mat=MAIN, seg=14, warp=None):
        """Khối cầu dẹt. e<1 thì thành hộp bo tròn."""
        if isinstance(r, (int, float)): r = (r, r, r)
        n = max(6, seg // 2 + 1); vs = []; fs = []
        p = lambda x: math.copysign(abs(x) ** e, x)
        for i in range(n + 1):
            a = -math.pi / 2 + math.pi * i / n
            for j in range(seg):
                b = 2 * math.pi * j / seg; d = V((p(math.cos(a)) * p(math.cos(b)), p(math.cos(a)) * p(math.sin(b)), p(math.sin(a))))
                if warp: d = warp(d)
                vs.append((d.x * r[0], d.y * r[1], d.z * r[2]))
        for i in range(n):
            for j in range(seg):
                k = (j + 1) % seg; q = [i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j]
                if i == 0: q = q[1:] if False else [q[0], q[2], q[3]]
                elif i == n - 1: q = [q[0], q[1], q[2]]
                fs.append(q)
        return self.add(vs, fs, col, mat, True, at(*c, r=ro))

    def tube(self, pts, rad, col, seg=9, mat=MAIN, curve=True, flat=1.0, steps=4):
        """Ống đi theo các điểm, bán kính đổi dần. flat<1 thì bẹp."""
        P = [V(p) for p in pts]; R = rad if isinstance(rad, (list, tuple)) else [rad] * len(P)
        if curve and len(P) > 2:
            Q = []; RR = []
            for i in range(len(P) - 1):
                a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
                for k in range(steps):
                    t = k / steps
                    Q.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); RR.append(R[i] + (R[i + 1] - R[i]) * t)
            P = Q + [P[-1]]; R = RR + [R[-1]]
        vs = []; fs = []; T = (P[1] - P[0]).normalized(); N = T.orthogonal().normalized()
        up = V((0, 0, 1)) if abs(T.z) < 0.9 else V((0, 1, 0)); N = (up - T * up.dot(T)).normalized()
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); N = (N - t * N.dot(t)).normalized(); B = t.cross(N)
            for j in range(seg): a = 2 * math.pi * j / seg; vs.append(p + (N * math.cos(a) * flat + B * math.sin(a)) * max(R[i], 1e-4))
        L = len(P)
        for i in range(L - 1):
            for j in range(seg): k = (j + 1) % seg; fs.append([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j])
        for e, s in ((0, -1), (L - 1, 1)):  # chỏm tròn hai đầu
            t = (P[1] - P[0] if e == 0 else P[-1] - P[-2]).normalized(); vs.append(P[e] + t * s * R[e] * 0.6); c = len(vs) - 1
            for j in range(seg): fs.append([e * seg + j, e * seg + (j + 1) % seg, c])
        return self.add(vs, fs, col, mat)

    def cone(self, a, b, r0, r1, col, seg=10, mat=MAIN): return self.tube([a, b], [r0, r1], col, seg, mat, False)

    def lathe(self, prof, col, m=None, seg=20, mat=MAIN, smooth=True):
        """prof: [(bán kính, cao)...] tiện quanh trục Z."""
        vs = []; fs = []; n = len(prof)
        for r, z in prof:
            for j in range(seg): a = 2 * math.pi * j / seg; vs.append((math.cos(a) * max(r, 1e-4), math.sin(a) * max(r, 1e-4), z))
        for i in range(n - 1):
            for j in range(seg): k = (j + 1) % seg; fs.append([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j])
        return self.add(vs, fs, col, mat, smooth, m)

    def slab(self, poly, th, col, m=None, mat=MAIN, puff=0.6):
        """Phiến dẹt trong mặt XZ, dày theo Y, giữa gồ lên như lưỡi dao."""
        n = len(poly); cx = sum(p[0] for p in poly) / n; cz = sum(p[1] for p in poly) / n; h = th / 2; e = h * (1 - puff)
        vs = [(x, -e, z) for x, z in poly] + [(x, e, z) for x, z in poly] + [(cx, -h, cz), (cx, h, cz)]; fs = []
        for i in range(n): k = (i + 1) % n; fs += [[i, k, 2 * n], [n + k, n + i, 2 * n + 1], [i, n + i, n + k, k]]
        return self.add(vs, fs, col, mat, False, m)

    def ring(self, R, r, col, m=None, seg=22, mat=MAIN, sq=1.0):
        vs = []; fs = []; q = 8
        for i in range(seg):
            a = 2 * math.pi * i / seg
            for j in range(q): b = 2 * math.pi * j / q; rr = R + r * math.cos(b); vs.append((rr * math.cos(a), rr * math.sin(a), r * sq * math.sin(b)))
        for i in range(seg):
            for j in range(q): fs.append([i * q + j, ((i + 1) % seg) * q + j, ((i + 1) % seg) * q + (j + 1) % q, i * q + (j + 1) % q])
        return self.add(vs, fs, col, mat, True, m)

    def star(self, n, R, r, th, col, m=None, mat=MAIN):
        return self.slab([(math.sin(i * math.pi / n) * (r if i % 2 else R), math.cos(i * math.pi / n) * (r if i % 2 else R)) for i in range(2 * n)], th, col, m, mat)


_mats = {}
def material(i):
    if i in _mats: return _mats[i]
    m = bpy.data.materials.new(MATS[i]); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = [0.62, 0.3, 0.6][i]; b.inputs['Metallic'].default_value = [0, 0.75, 0][i]
    if i == GLOW: nt.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.1
    _mats[i] = m; return m


def build(name, parts, coll=None):
    """Ghép các bộ phận thành cây vật thể: gốc rỗng tên name, mỗi bộ phận 1 mesh."""
    coll = coll or bpy.context.scene.collection; root = bpy.data.objects.new(name, None); coll.objects.link(root); out = [root]
    for p in parts:
        if not p.v: continue
        me = bpy.data.meshes.new(f'{name}.{p.name}'); me.from_pydata([v - p.pivot for v in p.v], [], [f[0] for f in p.f]); me.validate(clean_customdata=False)
        used = sorted({f[2] for f in p.f})
        for k in used: me.materials.append(material(k))
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); lo = min(v.z for v in p.v); hi = max(v.z for v in p.v)
        if len(me.polygons) != len(p.f): raise RuntimeError(f'{name}.{p.name}: mặt hỏng')
        for poly, (_, c, mt, sm) in zip(me.polygons, p.f):
            poly.use_smooth = sm; poly.material_index = used.index(mt)
            for li in poly.loop_indices:
                z = me.vertices[me.loops[li].vertex_index].co.z + p.pivot.z; k = 1 if mt == GLOW else 0.8 + 0.24 * (z - lo) / max(hi - lo, 1e-3)  # chân tối, đỉnh sáng
                col.data[li].color = (c[0] * k, c[1] * k, c[2] * k, 1)
        me.color_attributes.active_color = col
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(f'{name}.{p.name}', me); coll.objects.link(o); o.parent = root; o.location = p.pivot; out.append(o)
    return out
