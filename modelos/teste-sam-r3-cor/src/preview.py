# Render de iteração dentro do Blender aberto (mesma luz do render_padrao, câmera livre).
# Defina antes do exec: OBJS (lista de objetos), SHOTS = [(arquivo, az_graus, el_graus, zoom)], opcional ALVO, SAMPLES, RES
import bpy, math
from mathutils import Vector

sc = bpy.context.scene
pts = []
for o in OBJS:
    if o.type == 'MESH':
        pts += [o.matrix_world @ Vector(c) for c in [bb for bb in o.bound_box]]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (mn + mx) / 2 if "ALVO" not in globals() else Vector(ALVO)
size = max((mx - mn).x, (mx - mn).y, (mx - mn).z)
for o in list(sc.objects):
    if o.name.startswith("pv_"):
        bpy.data.objects.remove(o, do_unlink=True)
w = bpy.data.worlds.get("pv_world") or bpy.data.worlds.new("pv_world"); sc.world = w; w.use_nodes = True
bg = [n for n in w.node_tree.nodes if n.type == "BACKGROUND"][0]; bg.inputs[0].default_value = (0.95, 0.88, 0.89, 1); bg.inputs[1].default_value = 0.8
k = size * size
def area(name, loc, energy, sz):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.size = sz
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    o.location = ctr + Vector(loc) * size
    o.rotation_euler = (ctr - o.location).to_track_quat('-Z', 'Y').to_euler()
area("pv_key", (1.6, -1.8, 2.2), 380 * k, 1.5 * size)
area("pv_fill", (-2.0, -1.2, 1.0), 120 * k, 2.0 * size)
area("pv_rim", (0.0, 2.2, 1.8), 180 * k, 1.5 * size)
cd = bpy.data.cameras.new("pv_cam"); cd.lens = 50
cam = bpy.data.objects.new("pv_cam", cd); sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = 'CYCLES'; sc.cycles.samples = globals().get("SAMPLES", 48); sc.cycles.device = 'CPU'
sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = globals().get("RES", 700)
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = False
hide = [o for o in sc.objects if o.type == 'MESH' and o not in OBJS]
for o in hide:
    o.hide_render = True
for fn, az, el, zoom in SHOTS:
    az, el = math.radians(az), math.radians(el)
    dist = size * 1.9 / zoom
    cam.location = ctr + Vector((dist * math.cos(el) * math.sin(az), -dist * math.cos(el) * math.cos(az), dist * math.sin(el)))
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = fn
    bpy.ops.render.render(write_still=True)
for o in hide:
    o.hide_render = False
print("preview ok")
