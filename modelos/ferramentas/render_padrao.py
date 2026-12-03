# Render padrão para comparar modelos de forma justa.
# Importa um GLB numa cena nova e vazia, enquadra pela caixa do objeto e
# renderiza 3 vistas (frente, 45, topo) com a mesma luz e o mesmo fundo.
#
# Headless:  blender --background --factory-startup --python render_padrao.py -- <arquivo.glb> <pasta_saida> <prefixo>
# Blender aberto (via bl.py): defina GLB, OUT, PREFIX antes de exec() deste arquivo.
import bpy, math, sys, os
from mathutils import Vector

if "GLB" not in globals():
    argv = sys.argv[sys.argv.index("--") + 1:]
    GLB, OUT, PREFIX = argv[0], argv[1], argv[2]
os.makedirs(OUT, exist_ok=True)

LIVE = bpy.context.window is not None
if LIVE:
    old = bpy.context.window.scene
    sc = bpy.data.scenes.new("render_padrao")
    bpy.context.window.scene = sc
else:
    old = None
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o, do_unlink=True)

before = set(bpy.data.objects.keys())
with bpy.context.temp_override(scene=sc, view_layer=sc.view_layers[0]):
    bpy.ops.import_scene.gltf(filepath=GLB)
objs = [bpy.data.objects[n] for n in set(bpy.data.objects.keys()) - before]
for o in objs:
    if o.name not in sc.objects:
        sc.collection.objects.link(o)
bpy.context.view_layer.update()

pts = []
for o in objs:
    if o.type == 'MESH':
        pts += [o.matrix_world @ v.co for v in o.data.vertices]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (mn + mx) / 2
size = max((mx - mn).x, (mx - mn).y, (mx - mn).z)
print("BBOX_CM", [round(v * 100, 2) for v in (mx - mn)])

w = bpy.data.worlds.new("rp_world"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.95, 0.88, 0.89, 1); bg.inputs[1].default_value = 0.8

def area(name, loc, energy, sz):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.size = sz
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    o.location = ctr + Vector(loc) * size
    o.rotation_euler = (ctr - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o

k = size * size  # energia proporcional à escala
area("key", (1.6, -1.8, 2.2), 380 * k, 1.5 * size)
area("fill", (-2.0, -1.2, 1.0), 120 * k, 2.0 * size)
area("rim", (0.0, 2.2, 1.8), 180 * k, 1.5 * size)

cd = bpy.data.cameras.new("rp_cam"); cd.lens = 50
cam = bpy.data.objects.new("rp_cam", cd); sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.device = 'CPU'
sc.render.resolution_x = sc.render.resolution_y = 900
sc.view_settings.view_transform = 'Standard'

def shot(tag, az, el):
    dist = size * 1.9
    cam.location = ctr + Vector((dist * math.cos(el) * math.sin(az), -dist * math.cos(el) * math.cos(az), dist * math.sin(el)))
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, f"{PREFIX}_{tag}.png")
    bpy.ops.render.render(write_still=True)

shot("frente", 0.0, math.radians(8))
shot("45", math.radians(35), math.radians(30))
shot("topo", 0.0, math.radians(75))

# limpa a cena de render e volta para a anterior (no Blender aberto)
if LIVE:
    bpy.context.window.scene = old
    for o in list(sc.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(sc)
print("RENDER_OK")
