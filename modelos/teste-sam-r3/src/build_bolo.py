# MODELO A: bolo do SAM reeditado. Roda no Blender aberto (via bl.py) ou headless:
#   blender --background --factory-startup --python build_bolo.py
# Medidas em config.py (DIAMETRO_CM, ALTURA_CM).
import bpy, math, os, time
import numpy as np
from mathutils import Vector, Matrix

S = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam-r3/src/"
exec(open(S + "config.py", encoding="utf-8").read())
exec(open(S + "corpo.py", encoding="utf-8").read())
exec(open(S + "morango.py", encoding="utf-8").read())
exec(open(S + "decoracao.py", encoding="utf-8").read())
EXPORTAR = globals().get("EXPORTAR", True)
t0 = time.time()

limpar_cena()

# ---------- corpo: textura do SAM transferida (bake) para uma parede limpa, sem prato e sem topo ----------
exec(open(S + "retoque.py", encoding="utf-8").read())
TEX_CACHE = TEX_DIR + "/bolo_lateral.png"
if globals().get("CORPO_CACHE", True) and os.path.exists(TEX_CACHE):
    # corpo aprovado: reaproveita a textura já transferida do SAM (mesmo resultado, sem refazer o bake)
    brilho = {"Roughness": 1.0, "Metallic": 1.0}
    bolo, hs, voff = criar_parede()
    tex = TEX_CACHE
else:
    sam = importar_sam()
    p_sam = [n for n in sam.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    brilho = {k: p_sam.inputs[k].default_value for k in ("Roughness", "Metallic")}
    bolo, hs, voff = criar_parede()
    _, raw = bake_parede(sam, bolo)
    tex = retocar(raw, TEX_DIR + "/bolo_lateral.png", hs, voff)
    bpy.data.objects.remove(sam, do_unlink=True)
bolo.name = "bolo"
img = bpy.data.images.load(tex); img.name = "bolo_lateral"; img.pack()
mb = bpy.data.materials.new("bolo_massa"); mb.use_nodes = True
pb = [n for n in mb.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
tn = mb.node_tree.nodes.new("ShaderNodeTexImage"); tn.image = img
mb.node_tree.links.new(tn.outputs[0], pb.inputs["Base Color"])
pb.inputs["Roughness"].default_value = brilho["Roughness"]; pb.inputs["Metallic"].default_value = brilho["Metallic"]
bolo.data.materials.clear(); bolo.data.materials.append(mb)
print("brilho do SAM mantido:", brilho)
Z_NO = 0.47 * H
RB = R

# base fechada (o SAM era oco por baixo, em cima do prato)
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=R * 0.99)
for v in bm.verts:
    v.co.z = 0.0005
bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
me = bpy.data.meshes.new("bolo_base"); bm.to_mesh(me); bm.free()
me.materials.append(mat_flat("massa_base", (140, 92, 76), 0.8))
base = bpy.data.objects.new("bolo_base", me); bpy.context.scene.collection.objects.link(base)

# ---------- chantilly ----------
COR_CH = globals().get("COR_CH_OVR", COR_CHANTILLY)
M_CH = mat_flat("chantilly", COR_CH, 0.65, metal=0.0)   # r3: dielétrico, acetinado
ZC = H + 0.0022 * K
topo = tampa(M_CH, ZC)
conchas = borda_bicos(M_CH, n=20)

# ---------- barbante ----------
barb = barbante(RB, Z_NO)

# ---------- morangos (9, como na foto: 5 inteiros, 4 metades) ----------
M = materiais(tex_dir=TEX_DIR)
# (theta graus a partir da frente, girando para a direita; tipo; direção da ponta em (radial, tangencial, z);
#  normal do corte em (radial, tangencial, z); raio do centro em m; escala; semente)
SPEC = [
    (15, "inteiro", (0.60, 0.55, -0.45), None, 0.062, 1.05, 11),   # da frente, ponta pra fora/lado
    (57, "metade", (0.0, -1.0, 0.05), (0.50, 0.0, 1.0), 0.067, 1.04, 12),
    (99, "inteiro", (0.55, 0.45, -0.55), None, 0.066, 1.00, 13),
    (140, "metade", (0.1, 1.0, 0.25), (-1.0, 0.0, 0.7), 0.065, 1.00, 14),
    (181, "inteiro", (0.20, 0.0, 1.0), None, 0.063, 0.98, 15),      # de pé, ponta pra cima
    (220, "metade", (0.0, -1.0, 0.30), (-1.0, 0.0, 0.25), 0.065, 1.00, 16),
    (260, "inteiro", (-0.30, 0.80, -0.30), None, 0.063, 1.00, 17),
    (300, "inteiro", (0.70, 0.40, -0.45), None, 0.065, 1.02, 18),
    (338, "metade", (0.0, -1.0, 0.0), (0.70, 0.0, 1.0), 0.063, 1.08, 19),  # metade grande, corte pra cima
]
R_IN = R - 0.017 * K


def piso(r):
    return ZC - 0.004 * K if r < R_IN else ZC + 0.001 * K


morangos = []
for i, (thd, tipo, tip, nc, rcen, esc, sd) in enumerate(SPEC):
    th = math.radians(thd)
    o_ = Vector((math.sin(th), -math.cos(th), 0)); t_ = Vector((math.cos(th), math.sin(th), 0)); z_ = Vector((0, 0, 1))
    tipw = (o_ * tip[0] + t_ * tip[1] + z_ * tip[2]).normalized()
    met = tipo == "metade"
    # r3: ~30% do diâmetro da foto -> inteiro ~5,6 x 4,3 cm, metade ~5,9 x 4,5 cm (num bolo de 20 cm)
    L = (0.059 if met else 0.056) * esc * K
    Rm = (0.0225 if met else 0.0215) * esc * K
    me = construir(f"morango_{i + 1}_{tipo}", M, L=L, Rm=Rm, metade=met, seed=sd, NT=40, NP=44, cabo=not met or i % 2 == 0)
    ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob)
    Zw = -tipw
    if met:
        n = (o_ * nc[0] + t_ * nc[1] + z_ * nc[2]).normalized()
        n = (n - Zw * n.dot(Zw)).normalized()
        Yw = -n
    else:
        ref = Vector((math.cos(sd), math.sin(sd), 0.3))
        Yw = (ref - Zw * ref.dot(Zw)).normalized()
    Xw = Yw.cross(Zw)
    rot = Matrix((Xw, Yw, Zw)).transposed().to_4x4()
    pts = [rot @ v.co for v in me.vertices]
    cx = sum(p.x for p in pts) / len(pts); cy = sum(p.y for p in pts) / len(pts)
    tx, ty = rcen * K * o_.x - cx, rcen * K * o_.y - cy
    dz = max(piso(math.hypot(p.x + tx, p.y + ty)) - p.z for p in pts)
    ob.matrix_world = Matrix.Translation((tx, ty, dz)) @ rot
    morangos.append(ob)

print("montagem ok", round(time.time() - t0, 1), "s")
TODOS = [bolo, base, topo, barb] + conchas + morangos

if EXPORTAR:
    for o in bpy.context.scene.objects:
        o.select_set(o in TODOS)
    bpy.context.view_layer.objects.active = bolo
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    kw = dict(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=True,
              export_draco_mesh_compression_enable=False, export_yup=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_image_format='JPEG', export_jpeg_quality=88)
    except TypeError:
        bpy.ops.export_scene.gltf(**kw, export_image_format='JPEG')
    nv = sum(len(o.data.vertices) for o in TODOS if o.type == 'MESH')
    print("GLB", OUT_GLB, round(os.path.getsize(OUT_GLB) / 1e6, 2), "MB; vertices na cena (com instâncias):", nv)
