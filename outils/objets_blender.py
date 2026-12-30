# Génère objets.glb (et un aperçu). Avant : X, haut : Z. Usage : python objets_blender.py objets.glb [apercu.png]
import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
M = {}
def mat(name, rgb, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    M[name] = m
for n, c in {'paint':(0.8,0.8,0.8), 'vitre':(0.015,0.03,0.05), 'noir':(0.01,0.01,0.012), 'gris':(0.35,0.37,0.4), 'blanc':(0.8,0.82,0.85),
             'tronc':(0.12,0.06,0.025), 'feuille':(0.04,0.18,0.035), 'palme':(0.06,0.25,0.04), 'peau':(0.25,0.11,0.045),
             'jean':(0.02,0.05,0.14), 'phare':(1.0,0.82,0.45), 'bleu':(0.02,0.12,0.45)}.items(): mat(n, c)

parts = []
def add(m, bevel=0.0):
    o = bpy.context.object; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.clear(); o.data.materials.append(M[m])
    if bevel:
        mod = o.modifiers.new('b', 'BEVEL'); mod.width = bevel; mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(o); return o
def box(x, y, z, sx, sy, sz, m, bevel=0.0, ry=0.0, rz=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(0, ry, rz)); bpy.context.object.scale = (sx, sy, sz); add(m, bevel)
def cyl(x, y, z, r, d, m, n=10, axis='z', bevel=0.0):
    rot = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d, location=(x, y, z), rotation=rot); add(m, bevel)
def ball(x, y, z, r, m, sz=1.0, sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(x, y, z)); bpy.context.object.scale = (1, 1, sz); add(m)
def done(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    parts.clear()

# Arbre feuillu
cyl(0,0,1.3,0.22,2.6,'tronc',7)
for x,y,z,r in ((0,0,3.6,1.6),(0.9,0.3,3.0,1.0),(-0.8,-0.4,3.1,1.1),(0.1,-0.5,4.6,0.9),(-0.3,0.8,3.8,0.9)): ball(x,y,z,r,'feuille',0.85,2)
done('arbre')
# Palmier
for i in range(5): cyl(0.05*i*i/3,0,0.6+i*1.1,0.2-i*0.018,1.15,'tronc',7)
for i in range(8):
    a = i*math.pi/4
    box(0.27+1.1*math.cos(a), 1.1*math.sin(a), 5.75, 2.2, 0.42, 0.06, 'palme', ry=0.28*math.cos(a), rz=a)
    box(0.27+2.45*math.cos(a), 2.45*math.sin(a), 5.25, 0.9, 0.24, 0.05, 'palme', rz=a)
ball(0.27,0,5.75,0.35,'palme'); done('palmier')
# Cocotier : tronc penché, palmes retombantes et noix de coco
for i in range(8):
    t = i/7; x = 2.2*t*t
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.24-0.11*t, radius2=0.21-0.11*t, depth=1.08, location=(x,0,0.52+i*0.98), rotation=(0, math.atan(0.62*t), 0)); add('tronc')
for i in range(10):
    a = i*math.tau/10 + 0.2
    for r, z, l, w, tilt in ((0.9,8.15,1.9,0.55,-0.1), (2.3,7.85,1.5,0.42,0.42), (3.3,7.1,1.1,0.22,0.95)):
        box(2.2+r*math.cos(a), r*math.sin(a), z, l, w, 0.05, 'palme', ry=tilt*math.cos(a), rz=a)
for x,y in ((2.45,0.1),(2.05,0.28),(2.05,-0.22),(2.3,-0.3)): ball(x,y,7.65,0.2,'tronc',1,2)
done('cocotier')
# Personne (chemise = couleur variable)
for s in (-1,1):
    cyl(0,s*0.12,0.43,0.09,0.86,'jean',8); box(0.05,s*0.12,0.04,0.26,0.13,0.09,'noir',0.02)
    cyl(0,s*0.29,1.12,0.055,0.62,'peau',6)
box(0,0,1.17,0.26,0.46,0.66,'paint',0.08); cyl(0,0,1.54,0.06,0.1,'peau',6); ball(0,0,1.71,0.15,'peau',1.1,2); ball(-0.02,0,1.77,0.15,'noir',0.8,2)
done('personne')
# Moto avec conducteur
for x in (-0.68,0.7): cyl(x,0,0.32,0.32,0.13,'noir',14,'y'); cyl(x,0,0.32,0.16,0.15,'gris',10,'y')
box(-0.05,0,0.55,1.1,0.24,0.28,'paint',0.08); box(-0.33,0,0.74,0.65,0.22,0.12,'noir',0.04)
box(0.62,0,0.66,0.1,0.14,0.62,'gris',ry=-0.35); box(0.5,0,0.98,0.07,0.62,0.06,'noir'); ball(0.7,0,0.82,0.09,'phare')
box(-0.2,0,1.13,0.28,0.4,0.6,'paint',0.08,ry=0.2); ball(-0.08,0,1.62,0.18,'blanc',1,2)
for s in (-1,1):
    box(0.0,s*0.15,0.78,0.48,0.13,0.14,'jean'); box(0.25,s*0.15,0.58,0.13,0.11,0.42,'jean'); box(0.18,s*0.25,1.14,0.55,0.08,0.09,'peau',ry=0.3)
done('moto')
# Bus
box(0,0,1.75,11,2.5,2.6,'paint',0.3); box(0,0,2.2,10.2,2.54,0.95,'vitre'); box(5.48,0,2.0,0.08,2.2,1.4,'vitre'); box(0,0,3.12,9,2.1,0.16,'blanc',0.06)
for x in range(-4,5,2): box(x,0,2.2,0.12,2.57,0.97,'paint')
for x in (-3.6,3.8):
    for s in (-1,1): cyl(x,s*1.15,0.52,0.52,0.34,'noir',14,'y'); cyl(x,s*1.33,0.52,0.24,0.04,'gris',10,'y')
for s in (-1,1): box(5.52,s*0.85,0.9,0.08,0.4,0.22,'phare')
done('bus')
# Wagon
box(0,0,2.45,20,2.9,3.0,'blanc',0.35); box(0,0,2.85,18.6,2.94,1.0,'vitre'); box(0,0,1.75,19.9,2.94,0.35,'bleu')
for x in (-6,0,6): box(x,0,2.25,1.4,2.96,2.2,'gris')
box(0,0,4.02,17,2.0,0.2,'gris',0.05)
for x in (-7,7):
    box(x,0,0.72,3.2,2.2,0.45,'noir')
    for dx in (-0.9,0.9):
        for s in (-1,1): cyl(x+dx,s*1.0,0.46,0.46,0.16,'gris',12,'y')
done('wagon')
# Avion de ligne
cyl(0,0,4.2,1.9,27,'blanc',18,'x',0.3)
bpy.ops.mesh.primitive_cone_add(vertices=18,radius1=1.9,radius2=0.25,depth=6,location=(16.4,0,4.2),rotation=(0,math.pi/2,0)); add('blanc')
bpy.ops.mesh.primitive_cone_add(vertices=18,radius1=1.9,radius2=0.3,depth=8,location=(-17.4,0,4.5),rotation=(0,-math.pi/2,0)); add('blanc')
box(15.6,0,5.2,1.6,2.0,0.55,'vitre',0.15); box(0,0,4.5,24,3.86,0.3,'vitre')
for s in (-1,1):
    box(-1.5,s*8.5,3.5,4.6,14,0.4,'blanc',0.12,rz=s*0.38); box(2.0,s*6.5,2.4,0.4,0.3,1.8,'gris')
    cyl(1.4,s*6.5,2.1,1.05,4.2,'paint',14,'x',0.15); cyl(3.55,s*6.5,2.1,0.75,0.12,'noir',14,'x')
    box(-18.5,s*3.6,5.0,2.6,6.4,0.25,'blanc',0.08,rz=s*0.35)
    cyl(-1,s*2.6,0.7,0.7,0.6,'noir',12,'y'); box(-1,s*2.6,1.9,0.3,0.3,2.2,'gris')
box(-18,0,8.0,4.2,0.35,6.4,'paint',0.1,ry=-0.55)
cyl(12,0,0.55,0.55,0.5,'noir',12,'y'); box(12,0,1.7,0.25,0.25,2.0,'gris')
done('avion')
# Lampadaire
cyl(0,0,3,0.09,6,'gris',7); box(0.6,0,5.95,1.2,0.08,0.08,'gris'); box(1.2,0,5.88,0.45,0.24,0.14,'noir'); box(1.2,0,5.79,0.38,0.18,0.05,'phare')
done('lampadaire')
# Toit : cuve d'eau, climatiseurs, panneau solaire
for x in (-1.6,-0.7):
    for y in (0.7,1.6): box(x,y,0.35,0.1,0.1,0.7,'gris')
cyl(-1.15,1.15,1.35,0.7,1.3,'bleu',14,bevel=0.1); box(1.0,0.8,0.3,1.1,0.8,0.6,'blanc',0.06); cyl(1.0,0.8,0.62,0.28,0.05,'noir')
box(0.4,-1.1,0.45,2.2,1.4,0.08,'vitre',ry=-0.3); box(1.0,-1.1,0.3,0.08,1.3,0.6,'gris')
done('toit')

bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB')
for o in bpy.context.scene.objects: print(o.name, sum(len(p.vertices)-2 for p in o.data.polygons), 'triangles')
if len(sys.argv) > 2:
    sc = bpy.context.scene
    pos = {'avion':(0,16,0),'wagon':(0,0,0),'bus':(-9,-8,0),'arbre':(13,3,0),'palmier':(-14,0,0),'lampadaire':(9,-7,0),'toit':(12,-12,0),'moto':(-1,-11,0),'personne':(3,-11,0)}
    for n,p in pos.items(): sc.objects[n].location = p
    M['paint'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.75,0.15,0.03,1)
    bpy.ops.mesh.primitive_plane_add(size=200); mat('sol',(0.13,0.14,0.17)); bpy.context.object.data.materials.append(M['sol'])
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (26,-48,30); cam.data.lens = 48
    cam.rotation_euler = (Vector((-1,0,1)) - cam.location).to_track_quat('-Z','Y').to_euler()
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s','SUN')); sc.collection.objects.link(sun); sun.data.energy = 3.5; sun.rotation_euler = (0.7,0.2,0.5)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.5,0.65,0.9,1); bg.inputs[1].default_value = 0.8
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 1200, 800
    sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
