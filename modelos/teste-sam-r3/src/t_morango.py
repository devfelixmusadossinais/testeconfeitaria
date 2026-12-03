S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/"
P = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad/A/"
exec(open(S + "config.py", encoding="utf-8").read())
exec(open(S + "morango.py", encoding="utf-8").read())
import time
t0 = time.time()
for o in list(bpy.data.objects):
    if o.name.startswith("tm_"):
        bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.context.scene.objects:
    o.hide_render = True
M = materiais(tex_dir=TEX_DIR)
print("texturas", round(time.time() - t0, 1))
objs = []
for i, (met, sd) in enumerate(((False, 1), (True, 2), (False, 3))):
    me = construir(f"tm_{i}", M, metade=met, seed=sd)
    o = bpy.data.objects.new(f"tm_{i}", me); bpy.context.scene.collection.objects.link(o)
    o.location = (i * 0.05 - 0.05, 0.3, 0.03)
    o.rotation_euler = (math.radians(-60), 0, 0) if not met else (math.radians(90), 0, math.radians(180))
    objs.append(o)
o = objs[1]; o.rotation_euler = (math.radians(-90 + 25), 0, 0)
bpy.context.view_layer.update()
OBJS = objs
SHOTS = [(P + "mor_a.png", 0, 25, 1.0), (P + "mor_b.png", 180, 40, 1.0)]
SAMPLES = 32; RES = 700
exec(open(S + "preview.py", encoding="utf-8").read())
print("tempo", round(time.time() - t0, 1), [len(o.data.vertices) for o in objs])
