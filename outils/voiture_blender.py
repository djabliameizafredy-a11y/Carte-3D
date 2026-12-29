# Génère voiture.glb avec Blender. Avant : X, haut : Z. Usage : python voiture_blender.py voiture.glb [apercu.png]
import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
paint = mat('paint', (0.6, 0.02, 0.03), 0.35, 0.25); glass = mat('vitre', (0.015, 0.03, 0.05), 0.6, 0.08)
tyre = mat('pneu', (0.008, 0.008, 0.008), 0, 0.85); rim = mat('jante', (0.55, 0.57, 0.6), 0.9, 0.3)
front = mat('phare', (1.0, 0.85, 0.5)); back = mat('feu', (0.8, 0.01, 0.01))

def finish(o, m, bevel):
    o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o
    if bevel:
        mod = o.modifiers.new('b', 'BEVEL'); mod.width = bevel; mod.segments = 2; mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

# Profil (x, z) extrudé en largeur ; la largeur diminue vers le haut
def profile(pts, half, top_half, m, bevel):
    zs = [z for _, z in pts]; lo, hi = min(zs), max(zs); n = len(pts)
    w = lambda z: half + (top_half - half) * (z - lo) / (hi - lo)
    verts = [(x, -w(z), z) for x, z in pts] + [(x, w(z), z) for x, z in pts]
    faces = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [(i, i+n, (i+1) % n + n, (i+1) % n) for i in range(n)]
    me = bpy.data.meshes.new('p'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    return finish(o, m, bevel)

def box(x, y, z, sx, sy, sz, m, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True)
    return finish(o, m, bevel)

def cyl(x, y, z, r, d, m, bevel=0.0, n=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d, location=(x, y, z), rotation=(math.pi/2, 0, 0))
    return finish(bpy.context.object, m, bevel)

profile([(-2.15,0.42),(-1.85,0.3),(1.9,0.3),(2.18,0.45),(2.15,0.7),(1.85,0.85),(0.95,0.98),(-1.55,1.02),(-2.12,0.95)], 0.9, 0.84, paint, 0.09)
profile([(-1.6,0.99),(1.0,0.95),(0.3,1.45),(-0.9,1.47)], 0.8, 0.64, glass, 0.05)
box(-0.32, 0, 1.48, 1.3, 1.3, 0.09, paint, 0.04)
profile([(-0.40,0.99),(-0.31,0.99),(-0.31,1.46),(-0.40,1.46)], 0.815, 0.655, paint, 0)
for s in (-1, 1):
    box(0.82, s*0.99, 1.07, 0.16, 0.24, 0.13, paint, 0.05)
    box(2.17, s*0.55, 0.66, 0.07, 0.38, 0.12, front)
    box(-2.16, s*0.55, 0.8, 0.07, 0.4, 0.12, back)
    for x in (-1.38, 1.38):
        cyl(x, s*0.84, 0.37, 0.37, 0.26, tyre, 0.06)
        cyl(x, s*0.975, 0.37, 0.23, 0.03, rim)
        cyl(x, s*0.995, 0.37, 0.07, 0.03, tyre, n=10)
box(2.19, 0, 0.5, 0.05, 0.9, 0.16, tyre)

# Une pièce par matière : moins d'appels de dessin
for m in (paint, glass, tyre, rim, front, back):
    bpy.ops.object.select_all(action='DESELECT')
    group = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.data.materials[0] == m]
    for o in group: o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    if len(group) > 1: bpy.ops.object.join()
    bpy.context.object.name = m.name
print('triangles', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB')

if len(sys.argv) > 2:
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(mat('sol', (0.12, 0.13, 0.16)))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam)
    cam.location = (6.2, -5.6, 3.4); cam.data.lens = 55
    cam.rotation_euler = (Vector((0, 0, 0.65)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 3.5; sun.rotation_euler = (0.7, 0.2, 0.5)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.5, 0.65, 0.9, 1); bg.inputs[1].default_value = 0.7
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
