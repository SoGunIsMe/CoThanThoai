"""Chạy: blender -b --factory-startup -P blender/xuat.py -- [glb] [tuong] [do] [ban] [soi]
glb: public/models/quan.glb · tuong: ảnh tướng, quái, linh thú · do: ảnh đồ · ban: public/models/ban.glb · soi: 1 ảnh tổng hợp để kiểm tra"""
import sys, os, math
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); PUB = os.path.join(HERE, '..', 'public')
import bpy
from kit import *
import nhanvat as N
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['glb', 'tuong', 'do', 'ban']


def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)


def studio(size, w=None):
    s = bpy.context.scene; r = s.render; r.engine = 'BLENDER_EEVEE'; r.resolution_x = w or size; r.resolution_y = size; r.film_transparent = True; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88
    s.view_settings.view_transform = 'Standard'; s.eevee.taa_render_samples = 24
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.68, 0.8, 1); bg.inputs[1].default_value = 0.55
    for e, a, c in ((3.1, (48, 0, 32), (1, 0.93, 0.8)), (1.0, (62, 0, -55), (0.7, 0.8, 1)), (2.6, (-52, 0, 150), (1, 0.82, 0.55))):  # đèn chính, đèn phụ, đèn viền
        l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = c; l.angle = 0.2; o = bpy.data.objects.new('l', l); o.rotation_euler = [math.radians(x) for x in a]; s.collection.objects.link(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; s.collection.objects.link(cam); s.camera = cam; return cam


def bounds(objs):
    ps = [o.matrix_world @ V(c) for o in objs if o.type == 'MESH' for c in o.bound_box]; return V([min(p[i] for p in ps) for i in range(3)]), V([max(p[i] for p in ps) for i in range(3)])


def aim(cam, objs, pitch=14, yaw=-14, pad=1.06):
    bpy.context.view_layer.update(); cam.rotation_euler = (math.radians(90 - pitch), 0, math.radians(yaw)); q = cam.rotation_euler.to_matrix(); inv = q.inverted()
    ps = [inv @ (o.matrix_world @ v.co) for o in objs if o.type == 'MESH' for v in o.data.vertices]; lo = [min(p[i] for p in ps) for i in range(3)]; hi = [max(p[i] for p in ps) for i in range(3)]
    cam.location = q @ V(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 5)); cam.data.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) * pad


def shot(path): os.makedirs(os.path.dirname(path), exist_ok=True); bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
def glb(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_texcoords=False, export_cameras=False, export_lights=False)
    print('GLB', path, os.path.getsize(path) // 1024, 'KB')


ALL = {**N.TUONG, **{'pet_' + k: v for k, v in N.LINHTHU.items()}}
if 'soi' in args:
    clear(); cam = studio(1300, 1900); objs = []; n = 11
    for i, (k, f) in enumerate(ALL.items()):
        os_ = build(k, f()); os_[0].location = ((i % n) * 1.15, 0, -(i // n) * 1.45); os_[0].rotation_euler = (0, 0, math.radians(-14)); objs += os_
    bpy.context.view_layer.update(); lo, hi = bounds(objs); cam.rotation_euler = (math.radians(90), 0, 0); cam.location = ((lo.x + hi.x) / 2, -20, (lo.z + hi.z) / 2); cam.data.ortho_scale = (hi.x - lo.x) * 1.02
    print('TRIS', {o.name: sum(len(p.vertices) - 2 for c in o.children for p in c.data.polygons) for o in objs if not o.parent}); shot(os.path.join(os.environ['SOI'], 'soi.png'))
if 'glb' in args:
    clear(); [build(k, f()) for k, f in ALL.items()]; glb(os.path.join(PUB, 'models', 'quan.glb'))
if 'tuong' in args:
    clear(); cam = studio(256)
    for k, f in ALL.items(): os_ = build(k, f()); aim(cam, os_); shot(os.path.join(PUB, 'img', k + '.webp')); [bpy.data.objects.remove(o, do_unlink=True) for o in os_]
if 'do' in args:
    import dodung; clear(); cam = studio(112)
    for k, f in dodung.DO.items(): p = Part('x'); f(p); os_ = build(k, [p]); aim(cam, os_, 10, -12, 1.04); shot(os.path.join(PUB, 'img', 'do_' + k + '.webp')); [bpy.data.objects.remove(o, do_unlink=True) for o in os_]
if 'ban' in args:
    import banco; clear(); [build(n, ps) for n, ps in banco.scene().items()]; glb(os.path.join(PUB, 'models', 'ban.glb'))
