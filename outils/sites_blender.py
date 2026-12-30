# Tour Eiffel et pyramides de Gizeh, aux dimensions réelles approchées. Usage : python sites_blender.py dossier_sortie apercu.png
import bpy, sys, math
from mathutils import Vector
out, preview = sys.argv[1], sys.argv[2]

def mat(name, rgb, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
def mesh(name, verts, faces, m):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m); return o

class Beams:
    def __init__(s): s.v, s.f = [], []
    def add(s, a, b, r):
        a, b = Vector(a), Vector(b); d = (b - a).normalized()
        u = d.orthogonal().normalized() * r; w = d.cross(u)
        n = len(s.v)
        s.v += [a + u, a + w, a - u, a - w, b + u, b + w, b - u, b - w]
        s.f += [(n+i, n+(i+1) % 4, n+4+(i+1) % 4, n+4+i) for i in range(4)]
    def box(s, half, z, h):
        n = len(s.v)
        s.v += [Vector((x*half, y*half, zz)) for zz in (z, z+h) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]
        s.f += [(n,n+3,n+2,n+1), (n+4,n+5,n+6,n+7)] + [(n+i, n+(i+1) % 4, n+4+(i+1) % 4, n+4+i) for i in range(4)]

def eiffel():
    iron = mat('fer', (0.23, 0.13, 0.065), 0.5, 0.4); b = Beams()
    # (hauteur, demi-largeur extérieure, largeur d'un pilier)
    prof = [(0,62,25), (20,50,21), (40,41,18), (57,35,15), (90,25,11), (116,19,9), (150,14,14), (200,9.5,9.5), (250,7,7), (276,6,6)]
    for (z0,o0,w0), (z1,o1,w1) in zip(prof, prof[1:]):
        for sx in (-1,1):
            for sy in (-1,1):
                def ring(z, o, w): return [(sx*x, sy*y, z) for x, y in ((o,o), (o-w,o), (o-w,o-w), (o,o-w))]
                a, c = ring(z0,o0,w0), ring(z1,o1,w1)
                r = max(0.45, w0 * 0.07)
                for i in range(4):
                    j = (i+1) % 4
                    b.add(a[i], c[i], r); b.add(a[i], c[j], r*0.45); b.add(a[j], c[i], r*0.45); b.add(c[i], c[j], r*0.55)
    # Arches entre les piliers
    for k in range(4):
        ang = k * math.pi / 2
        rot = lambda x, y, z: (x*math.cos(ang) - y*math.sin(ang), x*math.sin(ang) + y*math.cos(ang), z)
        pts = [rot(37*math.cos(t), 52 - 14*math.sin(t), 8 + 40*math.sin(t)) for t in [i*math.pi/16 for i in range(17)]]
        for p, q in zip(pts, pts[1:]): b.add(p, q, 1.3)
    b.box(37, 57, 5); b.box(21, 116, 4); b.box(8, 276, 8); b.box(4, 284, 12)
    b.add((0,0,296), (0,0,310), 1.6); b.add((0,0,310), (0,0,330), 0.6)
    return [mesh('tour', b.v, b.f, iron)]

def pyramids():
    stone = [mat('calcaire', (0.55, 0.38, 0.17)), mat('calcaire2', (0.47, 0.31, 0.13))]
    objs = []
    # Positions en mètres par rapport à Khéops (est, nord)
    for name, (x, y), base, height in (('kheops', (0, 0), 230, 139), ('khephren', (-328, -345), 215, 136), ('mykerinos', (-579, -745), 104, 62)):
        steps = 40
        for i in range(steps):
            z0, z1 = height*i/steps, height*(i+1)/steps
            a, c = base/2*(1 - i/steps), base/2*(1 - (i+0.55)/steps)
            v = [(x+sx*a, y+sy*a, z0) for sx, sy in ((-1,-1),(1,-1),(1,1),(-1,1))] + [(x+sx*c, y+sy*c, z1) for sx, sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
            f = [(4,5,6,7)] + [(k, (k+1) % 4, 4+(k+1) % 4, 4+k) for k in range(4)]
            objs.append(mesh(name, v, f, stone[i % 2]))
    return objs

def export(build, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    for m in list(bpy.data.materials):
        group = [o for o in bpy.context.scene.objects if o.data.materials[0] == m]
        bpy.ops.object.select_all(action='DESELECT')
        for o in group: o.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        if len(group) > 1: bpy.ops.object.join()
    print(path, sum(len(p.vertices) - 2 for o in bpy.context.scene.objects for p in o.data.polygons), 'triangles')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB')

export(eiffel, out + '/tour-eiffel.glb')
export(pyramids, out + '/pyramides-gizeh.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
for o in eiffel(): o.location = (-330, 0, 0)
for o in pyramids(): o.location = (330, 300, 0)
sc = bpy.context.scene
mesh('sol', [(-3000,-3000,-0.5), (3000,-3000,-0.5), (3000,3000,-0.5), (-3000,3000,-0.5)], [(0,1,2,3)], mat('sol', (0.3, 0.24, 0.15)))
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (150, -1150, 420); cam.data.lens = 40; cam.data.clip_end = 8000
cam.rotation_euler = (Vector((0, 0, 90)) - cam.location).to_track_quat('-Z','Y').to_euler()
sun = bpy.data.objects.new('s', bpy.data.lights.new('s','SUN')); sc.collection.objects.link(sun); sun.data.energy = 3.5; sun.rotation_euler = (0.8,0.2,0.6)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.35,0.55,0.9,1); bg.inputs[1].default_value = 0.8
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 1200, 700
sc.render.filepath = preview; bpy.ops.render.render(write_still=True)
