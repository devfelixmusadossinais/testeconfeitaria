# Renderiza a cena-fonte salva (antes do export) num ângulo, para comparar com o GLB reimportado.
# Uso: blender --background CENA.blend --python render_fonte.py -- saida_prefixo
import bpy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
prefix = sys.argv[sys.argv.index("--") + 1]
sc = bpy.context.scene
mn, mx = lib.bbox_report()
lib.studio(sc)
c = (mn + mx) / 2
lib.render_views(prefix, target=(c.x, c.y, c.z), radius=(mx - mn).length / 2 * 0.92, samples=64, views=[("fonte_45", 45, 30)])
