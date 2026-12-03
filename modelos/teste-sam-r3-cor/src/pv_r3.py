# Preview rápido r3 (headless): monta sem exportar, renderiza com a luz do render padrão e mede cores.
import bpy, sys, math, os, json
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUTD = argv[0]; TAG = argv[1]
if len(argv) > 2:
    for k, v in json.loads(argv[2]).items():
        globals()[k] = tuple(v) if isinstance(v, list) else v
EXPORTAR = globals().get("EXPORTAR", False)
S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam-r3/src/"
exec(open(S + "build_bolo.py", encoding="utf-8").read())
OBJS = TODOS
SAMPLES = 32; RES = 600
SHOTS = [(OUTD + f"/{TAG}_frente15.png", 0, 24, 1.0), (OUTD + f"/{TAG}_topo.png", 0, 80, 1.0)]
exec(open(S + "preview.py", encoding="utf-8").read())
# amostragem: vértices visíveis do chantilly (bicos) e da pele dos morangos na vista frontal
sc = bpy.context.scene; cam = sc.camera
az, el = 0.0, math.radians(24)
pts = []
for o in OBJS:
    pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (mn + mx) / 2; size = max(mx - mn); dist = size * 1.9
cam.location = ctr + Vector((0, -dist * math.cos(el), dist * math.sin(el)))
cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update()
img = bpy.data.images.load(SHOTS[0][0], check_existing=False)
W, Hh = img.size
a = np.array(img.pixels[:], np.float32).reshape(Hh, W, 4)
dg = bpy.context.evaluated_depsgraph_get()
def amostra(objs, filt=None):
    vals = []
    for o in objs:
        mw = o.matrix_world
        for p in o.data.polygons:
            if filt and not filt(p):
                continue
            c = mw @ p.center; n = (mw.to_3x3() @ p.normal).normalized()
            v = (cam.location - c)
            if n.dot(v.normalized()) < 0.35:
                continue
            hit, loc, *_ = sc.ray_cast(dg, cam.location, (c - cam.location).normalized())
            if not hit or (loc - c).length > 0.0015:
                continue
            q = world_to_camera_view(sc, cam, c)
            x, y = int(q.x * W), int(q.y * Hh)
            if 0 <= x < W and 0 <= y < Hh:
                vals.append(a[y, x, :3])
    v = np.array(vals) * 255
    return len(v), np.median(v, 0).round(), np.percentile(v, 20, 0).round(), np.percentile(v, 80, 0).round()
print("AMOSTRA_CHANTILLY_BICOS", amostra([o for o in OBJS if o.name.startswith("bico_")]))
mor = [o for o in OBJS if o.name.startswith("morango_")]
print("AMOSTRA_PELE", amostra(mor, lambda p: p.material_index == 0))
print("AMOSTRA_CORTE", amostra(mor, lambda p: p.material_index == 1))
