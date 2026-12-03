# Reimporta um GLB exportado e renderiza 3 ângulos (frente, 45°, topo) para conferir o export.
# Uso: blender --background --python verificar.py -- caminho.glb prefixo_saida [amostras]
import bpy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
glb, prefix = a[0], a[1]
samples = int(a[2]) if len(a) > 2 else 96
sc = lib.reset()
bpy.ops.import_scene.gltf(filepath=glb)
mn, mx = lib.bbox_report()
for m in bpy.data.materials:
    print("mat", m.name)
for im in bpy.data.images:
    print("img", im.name, tuple(im.size))
lib.studio(sc)
c = (mn + mx) / 2
rad = (mx - mn).length / 2
lib.render_views(prefix, target=(c.x, c.y, c.z), radius=rad * 0.92, samples=samples)
