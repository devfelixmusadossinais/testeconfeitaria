# Ovo de colher gourmet (v2) - gera modelos/v2/ovo-colher.glb
# Casca de chocolate meio amargo, recheio de brigadeiro com bicos, morangos,
# medalhão dourado, raspas, escorridos de brigadeiro, colher dourada e prato de cerâmica.
# Uso: blender --background --python ovo.py
import bpy, bmesh, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, lib
importlib.reload(lib)
lib.BAKE_DIR = os.path.join(lib.BAKE_DIR, "ovo"); os.makedirs(lib.BAKE_DIR, exist_ok=True)
from lib import *
from mathutils import Vector, Quaternion, Euler, Matrix, noise

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
OUT = os.path.join(RAIZ, "modelos", "v2", "ovo-colher.glb")
rnd = random.Random(11)
sc = reset()

M = {
    "prato": new_mat("prato_ceramica", (0.92, 0.91, 0.89), rough=0.07, coat=0.6, coat_rough=0.02),
    "casca": new_mat("casca_chocolate", (0.040, 0.0140, 0.0066), rough=0.11, spec=0.45),
    "borda": new_mat("casca_borda", (0.085, 0.036, 0.019), rough=0.6),
    "brig": new_mat("brigadeiro", (0.13, 0.056, 0.029), rough=0.36, coat=0.15, coat_rough=0.2),
    "raspa": new_mat("raspas_chocolate", (0.06, 0.024, 0.012), rough=0.45, double=True),
    "ouro": new_mat("medalhao_dourado", (1.0, 0.64, 0.24), rough=0.3, metal=1.0),
    "colher": new_mat("colher_dourada", (0.98, 0.70, 0.34), rough=0.16, metal=1.0),
}

# ------------------------------------------------ prato
prof = fillet([(0, 0.004), (0.27, 0.004), (0.285, 0.0), (0.315, 0.0), (0.33, 0.007), (0.46, 0.024), (0.497, 0.036),
               (0.5, 0.041), (0.49, 0.043), (0.455, 0.034), (0.40, 0.022), (0, 0.022)], 0.006, 4)
prato = mesh_from_bm("prato", lathe_bm(prof, 128), [M["prato"]])
ZP = 0.022

# ------------------------------------------------ casca (meio ovo deitado, abertura para cima)
L, W, HV = 0.72, 0.50, 0.205
EY = 0.07          # ovo um pouco para trás, colher na frente
T = 0.016           # espessura da casca
KA = 0.08           # assimetria (uma ponta mais larga)


def r_egg(x, Lx=L, Wy=W):
    u = 2 * x / Lx
    return (Wy / 2) * math.sqrt(max(0.0, 1 - u * u)) * (1 + KA * u)


prof = []
N = 48
for i in range(N + 1):
    a = math.pi * i / N
    z = -L / 2 * math.cos(a)
    prof.append((r_egg(z) if 0 < i < N else 0.0, z))
bm = lathe_bm(prof, 96, rot0=math.pi / 96)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
for v in bm.verts:
    v.co.z *= HV / (W / 2)
geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0.0006), plane_no=(0, 0, 1), clear_outer=True)
bm.normal_update()
casca = mesh_from_bm("casca", bm, [M["casca"], M["borda"]])
mod = casca.modifiers.new("solid", 'SOLIDIFY')
mod.thickness = T; mod.offset = -1; mod.use_rim = True; mod.use_even_offset = True
mod.material_offset_rim = 1
select_only([casca]); bpy.ops.object.modifier_apply(modifier="solid")
ZR = ZP + HV - 0.004            # altura da borda
casca.location = (0, EY, ZR)
apply_transform(casca)

# ------------------------------------------------ recheio (superfície abaulada) + escorridos
Li, Wi = L - 2 * T, W - 2 * T


def outline(a, k=1.0):
    x = (Li / 2) * math.cos(a) * k
    y = (Wi / 2) * math.sin(a) * (1 + KA * math.cos(a)) * k
    return x, y


DOME = 0.032


def zfill(rho):
    return ZR - 0.003 + DOME * (1 - rho * rho)


bm = bmesh.new()
SEG, K = 96, 12
center = bm.verts.new((0, EY, zfill(0)))
rings = []
for k in range(1, K + 1):
    rho = k / K
    ring = []
    for i in range(SEG):
        x, y = outline(TAU * i / SEG, rho)
        ring.append(bm.verts.new((x, EY + y, zfill(rho))))
    rings.append(ring)
skirt = []
for i in range(SEG):
    x, y = outline(TAU * i / SEG, 0.985)
    skirt.append(bm.verts.new((x, EY + y, ZR - 0.035)))
rings.append(skirt)
for i in range(SEG):
    bm.faces.new((center, rings[0][i], rings[0][(i + 1) % SEG]))
for a_, b_ in zip(rings, rings[1:]):
    for i in range(SEG):
        j = (i + 1) % SEG
        bm.faces.new((a_[i], b_[i], b_[j], a_[j]))
for v in bm.verts:
    v.co.z += 0.003 * noise.noise(v.co * 18)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.normal_update()
if bm.faces[0].normal.z < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
recheio = mesh_from_bm("recheio", bm, [M["brig"]])

# escorridos de brigadeiro passando pela borda da frente
parts = []


def egg_pt(x, phi, off):
    """Ponto na casca externa, na posição x, descendo phi rad a partir da borda da frente."""
    r = r_egg(x)
    rz = r * HV / (W / 2)
    y = -(r + off) * math.cos(phi)
    z = -(rz + off) * math.sin(phi)
    return Vector((x, EY + y, ZR + z))


# filete sobre a borda da frente (o recheio transbordando)
pts = []
for i in range(70):
    x = -0.20 + 0.42 * i / 69
    pts.append(egg_pt(x, 0.0, 0.0) + Vector((0, 0.003, 0.003)))
parts.append(mesh_from_bm("escorrido_borda", sweep_bm(pts, lambda t: 0.0095 * (0.35 + 0.65 * math.sin(math.pi * t) ** 0.5), segs=14, flat=0.8), [M["brig"]]))
for x0, ln in ((-0.135, 0.36), (-0.04, 0.6), (0.06, 0.27), (0.155, 0.47)):
    pts = [egg_pt(x0, 0.02 + ln * (i / 24), 0.002) for i in range(25)]
    rf = lambda t: (0.0095 * (1 - 0.45 * t) + 0.005 * math.exp(-((t - 0.84) / 0.08) ** 2)) * (math.sqrt(max(0.0, 1 - ((t - 0.9) / 0.1) ** 2)) if t > 0.9 else 1.0)
    parts.append(mesh_from_bm("escorrido", sweep_bm(pts, rf, segs=14, flat=1.35), [M["brig"]]))
escorrido = join(parts, "escorrido_brigadeiro")

# ------------------------------------------------ bicos de brigadeiro
bm = kiss_bm(R=0.061, H=0.068, points=8, ridge=0.2, twist=3.2, rings=18, segs=48, lean=0.12, bulge=0.25, curl=0.15)
bico = mesh_from_bm("bico_brigadeiro", bm, [M["brig"]])
spots = [(-0.24, 0.0), (-0.12, 0.0), (0.0, 0.0), (0.12, 0.0), (0.24, 0.0),
         (-0.18, 0.105), (-0.06, 0.11), (0.06, 0.11), (0.18, 0.105),
         (-0.18, -0.105), (-0.06, -0.11), (0.06, -0.11), (0.18, -0.105)]
first = True
for (x, y) in spots:
    rho = math.sqrt((x / (Li / 2)) ** 2 + (y / (Wi / 2)) ** 2)
    s = rnd.uniform(0.88, 1.05) * (1 - 0.25 * max(0, rho - 0.6))
    loc = (x + rnd.uniform(-0.01, 0.01), EY + y + rnd.uniform(-0.01, 0.01), zfill(min(1, rho)) - 0.008)
    q = Euler((rnd.uniform(-0.08, 0.08), rnd.uniform(-0.08, 0.08), rnd.uniform(0, TAU))).to_quaternion()
    if first:
        bico.location = loc; bico.rotation_mode = 'QUATERNION'; bico.rotation_quaternion = q; bico.scale = (s,) * 3
        first = False
    else:
        instance(bico, loc, q, s, "bico_brigadeiro")

# ------------------------------------------------ morangos
LS, RS = 0.115, 0.048
inteiro, metade = make_strawberries("morango", LS, RS, seed=5.0)


def place(src, center, zdir, ydir, s=1.0, name=None, cz=0.55, move=False):
    q = basis_quat(zdir, ydir)
    loc = Vector(center) - q @ Vector((0, 0, LS * cz * s))
    if move:
        src.rotation_mode = 'QUATERNION'; src.rotation_quaternion = q; src.scale = (s,) * 3; src.location = loc
        return src
    return instance(src, loc, q, s, name)


def surf_z(x, y):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, 1.0)), Vector((0, 0, -1)))
    return loc.z if hit else zfill(0)


def put(src, tip, zdir, cutn, s, name=None, move=False):
    """A origem da malha do morango fica na ponta: posiciona a ponta enterrada no recheio."""
    q = basis_quat(zdir, -Vector(cutn))
    if move:
        src.rotation_mode = 'QUATERNION'; src.rotation_quaternion = q; src.scale = (s,) * 3; src.location = tip
        return src
    return instance(src, tip, q, s, name)


P = {k: (x, EY + y) for k, (x, y) in {"inteiro": (0.10, 0.085), "m1": (-0.075, 0.07), "m2": (0.275, -0.035),
                                         "m3": (-0.285, 0.0), "med": (-0.005, -0.03)}.items()}
Z = {k: surf_z(*v) for k, v in P.items()}
# inteiro em pé, atrás (folhas para cima)
put(inteiro, Vector((*P["inteiro"], Z["inteiro"] - 0.02)), Vector((0.18, 0.4, 1.0)), Vector((0, -1, 0)), 1.4, move=True)
# metade encostada atrás, corte virado para a frente
put(metade, Vector((*P["m1"], Z["m1"] - 0.018)), Vector((-0.3, 0.5, 1.0)), Vector((0.12, -1.0, 0.3)), 1.45, move=True)
# metades deitadas nas pontas, corte para cima/frente
put(metade, Vector((*P["m2"], Z["m2"] - 0.012)), Vector((-1.0, 0.1, 0.42)), Vector((0.1, -0.55, 1.0)), 1.15, "morango_metade.2")
put(metade, Vector((*P["m3"], Z["m3"] - 0.012)), Vector((1.0, 0.15, 0.45)), Vector((-0.1, -0.5, 1.0)), 1.05, "morango_metade.3")

# ------------------------------------------------ medalhão dourado
prof = fillet([(0, 0), (0.06, 0), (0.06, 0.006), (0.057, 0.0095), (0.052, 0.0095), (0.0495, 0.0068),
               (0.037, 0.0068), (0.0355, 0.0078), (0.034, 0.0068), (0, 0.0068)], 0.0012, 3)
bm = lathe_bm(prof, 240)
for v in bm.verts:
    r = math.hypot(v.co.x, v.co.y)
    if 0.0515 < r < 0.0575 and v.co.z > 0.008:
        v.co.z += 0.0011 * math.cos(64 * math.atan2(v.co.y, v.co.x))
bm.normal_update()
med = mesh_from_bm("medalhao", bm, [M["ouro"]])
q = basis_quat(Vector((0.05, -0.85, 0.5)), Vector((0, 0, 1)))
med.rotation_mode = 'QUATERNION'; med.rotation_quaternion = q
med.scale = (1.1,) * 3
med.location = Vector((*P["med"], Z["med"] + 0.05))

# ------------------------------------------------ colher dourada (na frente, sobre o prato)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=1.0)
for v in bm.verts:
    v.co.x *= 0.072; v.co.y *= 0.049; v.co.z *= 0.02
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1e-5], context='VERTS')
bm.normal_update()
concha = mesh_from_bm("colher_concha", bm, [M["colher"]])
mod = concha.modifiers.new("solid", 'SOLIDIFY'); mod.thickness = 0.0035; mod.offset = -1; mod.use_even_offset = True
select_only([concha]); bpy.ops.object.modifier_apply(modifier="solid")
pts = []
for i in range(40):
    s = i / 39
    x = 0.064 + 0.36 * s
    z = 0.002 + 0.034 * (1 - math.cos(math.pi * min(1, s * 1.6))) / 2 - 0.007 * max(0, s - 0.6)
    pts.append((x, 0, z))


def rf(t):
    w = 0.0072 + 0.004 * math.sin(math.pi * min(1, t * 2.2)) * (1 - t) + 0.016 * max(0, (t - 0.45) / 0.55) ** 1.6
    if t > 0.93:
        w *= math.sqrt(max(0.05, 1 - ((t - 0.93) / 0.07) ** 2))
    return w


cabo = mesh_from_bm("colher_cabo", sweep_bm(pts, rf, segs=16, flat=lambda t: min(1.0, 0.0036 / max(1e-4, rf(t)))), [M["colher"]])
colher = join([concha, cabo], "colher_dourada")
mn_z = min((colher.matrix_world @ v.co).z for v in colher.data.vertices)
colher.rotation_euler = (0, 0, math.radians(-10))
colher.location = (-0.235, -0.315, ZP - mn_z + 0.0005)

# ------------------------------------------------ raspas de chocolate (pousadas com ray cast)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
flakes = []
for i in range(34):
    for _ in range(20):
        a = rnd.uniform(0, TAU); rr = math.sqrt(rnd.uniform(0, 1)) * 0.85
        x, y = outline(a, rr)
        hit, loc, nrm, idx, ob, mtx = sc.ray_cast(dg, Vector((x, EY + y, 1.0)), Vector((0, 0, -1)))
        if hit and ob.name.startswith(("bico", "recheio")):
            break
    bmf = bmesh.new()
    w, h = rnd.uniform(0.010, 0.020), rnd.uniform(0.006, 0.011)
    vs = []
    for iy in range(3):
        row = []
        for ix in range(4):
            u, v = ix / 3 - 0.5, iy / 2 - 0.5
            row.append(bmf.verts.new((u * w, v * h * (1 - 0.3 * abs(u)), 0.004 * (u * u) * rnd.uniform(0.5, 1.5) + 0.001 * rnd.uniform(-1, 1))))
        vs.append(row)
    for iy in range(2):
        for ix in range(3):
            bmf.faces.new((vs[iy][ix], vs[iy][ix + 1], vs[iy + 1][ix + 1], vs[iy + 1][ix]))
    bmf.normal_update()
    q = basis_quat(nrm, Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) + Vector((0.01, 0, 0)))
    q = q @ Euler((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 0)).to_quaternion()
    bmesh.ops.transform(bmf, verts=bmf.verts, matrix=Matrix.Translation(loc + nrm * 0.002) @ q.to_matrix().to_4x4())
    flakes.append(mesh_from_bm("raspa", bmf, [M["raspa"]]))
raspas = join(flakes, "raspas_chocolate")

bbox_report()
export_glb(OUT)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.BAKE_DIR, "ovo_v2.blend"))
