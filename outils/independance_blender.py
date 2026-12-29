# Monument de l'Indépendance (Lomé), version stylisée d'après descriptions. Face : -Y. Usage : python independance_blender.py sortie.glb [apercu.png]
import bpy, sys, math
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
stone = mat('pierre', (0.55, 0.47, 0.36)); white = mat('blanc', (0.82, 0.8, 0.76), 0.5); floor = mat('dalle', (0.3, 0.27, 0.24))
grass = mat('pelouse', (0.04, 0.16, 0.03)); water = mat('bassin', (0.02, 0.18, 0.32), 0.15); gold = mat('or', (0.7, 0.45, 0.05), 0.35, 0.8)

def obj(o, m):
    o.data.materials.append(m); return o
def box(x, y, z, sx, sy, sz, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (sx, sy, sz); return obj(o, m)
def cyl(x, y, z, r, d, m, n=48, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d, location=(x, y, z))
    else: bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r2, depth=d, location=(x, y, z))
    return obj(bpy.context.object, m)
def ball(x, y, z, r, m, sz=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12 if r > 0.2 else 6, ring_count=8 if r > 0.2 else 4, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale.z = sz; return obj(o, m)
def limb(a, b, r, m):
    a, b = Vector(a), Vector(b)
    o = cyl(0, 0, 0, r, (b - a).length, m, 10); o.location = (a + b) / 2; o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()

# Stèle (x, z) percée d'une silhouette
outer = [(-5.2, 1.2), (5.2, 1.2), (4.3, 9), (4.6, 15), (2.6, 17), (0, 17.6), (-2.6, 17), (-4.6, 15), (-4.3, 9)]
hole = [(-1.7, 2.2), (-0.5, 2.2), (0, 6.3), (0.5, 2.2), (1.7, 2.2), (1.35, 8), (1.4, 10.4), (3.3, 14), (3.0, 15.2), (2.1, 14.8),
        (0.85, 12.1), (0.5, 12.2), (0.9, 13.0), (0.75, 14.1), (0, 14.6), (-0.75, 14.1), (-0.9, 13.0), (-0.5, 12.2), (-0.85, 12.1),
        (-2.1, 14.8), (-3.0, 15.2), (-3.3, 14), (-1.4, 10.4), (-1.35, 8)]
pts = outer + hole; n = len(pts); half = 0.8
verts = [(x, -half, z) for x, z in pts] + [(x, half, z) for x, z in pts]
tris = tessellate_polygon([[Vector((x, z, 0)) for x, z in outer], [Vector((x, z, 0)) for x, z in hole]])
faces = [tuple(t) for t in tris] + [tuple(i + n for i in reversed(t)) for t in tris]
for start, size in ((0, len(outer)), (len(outer), len(hole))):
    for i in range(size):
        a, b = start + i, start + (i + 1) % size
        faces.append((a, b, b + n, a + n))
me = bpy.data.meshes.new('stele'); me.from_pydata(verts, [], faces); me.update()
o = bpy.data.objects.new('stele', me); bpy.context.collection.objects.link(o); obj(o, stone)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT')

# Socle et marches
box(0, 0, 0.9, 12, 3.4, 0.6, white); box(0, 0, 0.45, 13.4, 4.8, 0.35, stone); box(0, 0, 0.18, 14.8, 6.2, 0.25, stone)
# Statue : femme portant une jarre
box(0, -5.2, 0.8, 2.2, 2.2, 1.6, stone); box(0, -6.32, 0.9, 1.3, 0.06, 0.55, gold)
cyl(0, -5.2, 2.5, 0.65, 1.8, white, 20, 0.34); cyl(0, -5.2, 3.75, 0.34, 0.75, white, 16, 0.45); ball(0, -5.2, 4.45, 0.3, white, 1.1)
ball(0, -5.2, 5.4, 0.55, white, 0.85); cyl(0, -5.2, 5.92, 0.24, 0.22, white, 16); cyl(0, -5.2, 4.83, 0.2, 0.2, white, 16)
for s in (-1, 1):
    limb((s*0.42, -5.2, 3.95), (s*0.9, -5.2, 4.5), 0.12, white); limb((s*0.9, -5.2, 4.5), (s*0.48, -5.2, 5.3), 0.1, white)
# Esplanade
cyl(0, -2, 0.05, 19, 0.1, floor, 64)
for s in (-1, 1):
    box(s*11, -1, 0.14, 7, 13, 0.1, grass); box(s*5.2, -11, 0.2, 5, 3.4, 0.3, stone); box(s*5.2, -11, 0.36, 4.4, 2.8, 0.05, water)
for i in range(64):
    a = i * math.tau / 64
    if -1.85 < a - math.pi < -1.29 or abs(a - 3*math.pi/2) < 0.3: continue
    x, y = 18.6 * math.cos(a), -2 + 18.6 * math.sin(a)
    cyl(x, y, 0.7, 0.09, 1.3, gold, 6); ball(x, y, 1.42, 0.14, gold)

for m in (stone, white, floor, grass, water, gold):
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
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -0.01)); obj(bpy.context.object, mat('sol', (0.2, 0.17, 0.13)))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (17, -46, 17); cam.data.lens = 48
    cam.rotation_euler = (Vector((0, -2, 6.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sc.collection.objects.link(sun); sun.data.energy = 3.5; sun.rotation_euler = (0.8, 0.1, 0.5)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.35, 0.55, 0.9, 1); bg.inputs[1].default_value = 0.8
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 900, 900
    sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
