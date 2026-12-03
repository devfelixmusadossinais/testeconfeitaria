# Render de conferência: importa o GLB e fotografa com uma câmera parecida com a
# da foto de referência (perto, de cima), com a mesma luz do render_padrao.
# Junta lado a lado com a foto em <saida>/comparacao_foto.png
#   blender --background --factory-startup --python render_foto.py -- <glb> <pasta_saida> [samples]
import bpy, math, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = argv[0], argv[1]
SAMPLES = int(argv[2]) if len(argv) > 2 else 48
os.makedirs(OUT, exist_ok=True)
AQUI = os.path.dirname(os.path.abspath(__file__))
FOTO = os.path.abspath(os.path.join(AQUI, "..", "..", "..", "referencias", "bolo-referencia.png"))

sc = bpy.context.scene
for o in list(sc.objects):
    bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=GLB)
objs = [o for o in sc.objects if o.type == 'MESH']
pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (mn + mx) / 2
size = max((mx - mn).x, (mx - mn).y, (mx - mn).z)

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.95, 0.88, 0.89, 1); bg.inputs[1].default_value = 0.8


def area(name, loc, energy, sz):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.size = sz
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    o.location = ctr + Vector(loc) * size
    o.rotation_euler = (ctr - o.location).to_track_quat('-Z', 'Y').to_euler()


k = size * size
area("key", (1.6, -1.8, 2.2), 380 * k, 1.5 * size)
area("fill", (-2.0, -1.2, 1.0), 120 * k, 2.0 * size)
area("rim", (0.0, 2.2, 1.8), 180 * k, 1.5 * size)

cd = bpy.data.cameras.new("cam"); cd.lens = 30
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
# câmera da foto: ~53 cm do centro, ~36 cm de altura (estimado pelas elipses do topo e da base)
cam.location = Vector((0.0, -0.53, 0.356))
alvo = Vector((0, 0, 0.085))
cam.rotation_euler = (alvo - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.device = 'CPU'
try:
    sc.cycles.use_denoising = True
except Exception:
    pass
sc.render.resolution_x, sc.render.resolution_y = 498, 574
sc.render.resolution_percentage = 150
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = False
f1 = os.path.join(OUT, "foto_angulo.png")
sc.render.filepath = f1
bpy.ops.render.render(write_still=True)

# lado a lado com a foto (o fundo da foto recortado vira branco)
ref = bpy.data.images.load(FOTO)
ren = bpy.data.images.load(f1)
import numpy as np
def arr(img):
    w_, h_ = img.size
    return np.array(img.pixels[:], np.float32).reshape(h_, w_, img.channels)
ren.scale(498, 574)
A = arr(ref); B = arr(ren)
if A.shape[2] == 4:
    a = A[..., 3:4]; A = A[..., :3] * a + (1 - a) * 1.0
B = B[..., :3]
C = np.concatenate([A, B], 1)
h_, w_ = C.shape[:2]
out = bpy.data.images.new("cmp", w_, h_)
out.pixels[:] = np.concatenate([C, np.ones((h_, w_, 1), np.float32)], 2).ravel()
out.filepath_raw = os.path.join(OUT, "comparacao_foto.png"); out.file_format = 'PNG'; out.save()
print("FOTO_OK")
