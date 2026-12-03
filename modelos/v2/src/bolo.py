# Naked cake de morango (v2) - gera modelos/v2/bolo-naked-cake.glb
# Uso: blender --background --python bolo.py
import bpy, bmesh, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, lib
importlib.reload(lib)
lib.BAKE_DIR = os.path.join(lib.BAKE_DIR, "bolo"); os.makedirs(lib.BAKE_DIR, exist_ok=True)
from lib import *
from mathutils import Vector, Quaternion, Euler, noise

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
OUT = os.path.join(RAIZ, "modelos", "v2", "bolo-naked-cake.glb")
rnd = random.Random(7)

sc = reset()

# ------------------------------------------------ medidas (1 unidade = largura total do prato)
R = 0.36            # raio do bolo (diâmetro 0.72 = proporcao_corpo 0.72)
Z0 = 0.024          # topo do prato
LAY = [             # (nome, altura, material)
    ("massa1", 0.100, "massa"),
    ("brigadeiro", 0.042, "brig"),
    ("massa2", 0.084, "massa"),
    ("creme", 0.088, "creme"),
    ("massa3", 0.100, "massa"),
]


def wob_r(x, y, z):   # irregularidade radial comum a todas as camadas (sem frestas)
    return 0.0022 * noise.noise(Vector((x * 5.0, y * 5.0, z * 3.0 + 4.2)))


def wob_z(x, y, k):   # ondulação das divisões entre camadas
    return 0.0045 * noise.noise(Vector((x * 3.2 + k * 11.3, y * 3.2, 1.7 * k)))


# ------------------------------------------------ materiais
M = {
    "massa": mat_sponge("massa"),
    "creme": mat_cream("creme", (0.84, 0.78, 0.66), 0.55, 0.11, 22.0),
    "brig": new_mat("brigadeiro", (0.040, 0.014, 0.008), rough=0.3, coat=0.4, coat_rough=0.12),
    "chantilly": new_mat("chantilly_rosa", (0.80, 0.42, 0.34), rough=0.42, sss=0.25, sss_radius=(0.8, 0.5, 0.4), spec=0.45),
    "prato": new_mat("prato_ceramica", (0.92, 0.91, 0.89), rough=0.07, coat=0.6, coat_rough=0.02),
    "fita": new_mat("barbante_dourado", (0.85, 0.56, 0.20), rough=0.28, metal=1.0),
}

# ------------------------------------------------ prato
prof = fillet([(0, 0.004), (0.27, 0.004), (0.285, 0.0), (0.315, 0.0), (0.33, 0.007), (0.46, 0.024), (0.497, 0.036),
               (0.5, 0.041), (0.49, 0.043), (0.455, 0.034), (0.40, 0.024), (0, 0.024)], 0.006, 4)
prato = mesh_from_bm("prato", lathe_bm(prof, 128), [M["prato"]])

# ------------------------------------------------ camadas
z = Z0
bounds = [Z0]
objs = {"massa": [], "creme": [], "brig": []}
for k, (nm, h, mk) in enumerate(LAY):
    z0, z1 = z, z + h
    if mk == "massa":
        side = [(R, z0 + h * i / 6) for i in range(1, 6)]
        pts = fillet([(0, z0), (R, z0)] + side + [(R, z1), (0, z1)], 0.007, 4)
    else:
        bul = 0.0045 if mk == "creme" else 0.0065
        pts = fillet([(0, z0), (R - 0.004, z0), (R + bul, z0 + h * 0.5), (R - 0.004, z1), (0, z1)], 0.03, 6)
    bm = lathe_bm(pts, 128)
    for v in bm.verts:
        f = (v.co.z - z0) / h
        dz = wob_z(v.co.x, v.co.y, k) * (1 - f) + wob_z(v.co.x, v.co.y, k + 1) * f
        rr = math.hypot(v.co.x, v.co.y)
        if rr > 1e-6:
            extra = 0.0
            if mk != "massa":  # recheio escorre/abaula de forma irregular, sem abrir fresta nas bordas
                extra = 0.0055 * noise.noise(Vector((v.co.x * 9, v.co.y * 9, v.co.z * 14 + k))) * math.sin(math.pi * max(0, min(1, f)))
            s = 1 + (wob_r(v.co.x, v.co.y, v.co.z) + extra) / rr
            v.co.x *= s; v.co.y *= s
        v.co.z += dz
    bm.normal_update()
    objs[mk].append(mesh_from_bm(nm, bm, [M[mk]]))
    z = z1
    bounds.append(z1)
TOPO = z
massa = join(objs["massa"], "massa")
creme = objs["creme"][0]
brig = objs["brig"][0]

# cobertura fina de chantilly no topo
pts = fillet([(0, TOPO - 0.004), (R - 0.012, TOPO - 0.004), (R - 0.012, TOPO + 0.010), (0, TOPO + 0.012)], 0.006, 4)
bm = lathe_bm(pts, 128)
for v in bm.verts:
    v.co.z += wob_z(v.co.x, v.co.y, len(LAY))
bm.normal_update()
tampa = mesh_from_bm("cobertura", bm, [M["chantilly"]])

# ------------------------------------------------ bico de chantilly na borda (bico pitanga, conchinhas)
bm = kiss_bm(R=0.031, H=0.048, points=7, ridge=0.26, twist=1.9, rings=16, segs=42, lean=0.55, stretch=1.25, bulge=0.18)
bico = mesh_from_bm("bico_chantilly", bm, [M["chantilly"]])
NB_ = 27
rr_b = R - 0.046
for i in range(NB_):
    a = TAU * i / NB_ + 0.05
    x, y = rr_b * math.cos(a), rr_b * math.sin(a)
    zz = TOPO + 0.004 + wob_z(x, y, len(LAY))
    q = Euler((0, 0, a + math.pi / 2)).to_quaternion()
    q = Quaternion(Vector((math.cos(a + math.pi / 2), math.sin(a + math.pi / 2), 0)), math.radians(-12)) @ q
    s = rnd.uniform(0.93, 1.07)
    if i == 0:
        bico.location = (x, y, zz); bico.rotation_mode = 'QUATERNION'; bico.rotation_quaternion = q; bico.scale = (s,) * 3
    else:
        instance(bico, (x, y, zz), q, s, f"bico_chantilly.{i:03d}")

# ------------------------------------------------ morangos
L, RM = 0.115, 0.048
inteiro, metade = make_strawberries("morango", L, RM, seed=3.0)


def place(src, center, zdir, ydir, s=1.0, name=None, cz=0.55):
    q = basis_quat(zdir, ydir)
    off = q @ Vector((0, 0, L * cz * s))
    return instance(src, Vector(center) - off, q, s, name)


# no topo: inteiros em anel, com a ponta para fora e as folhas para dentro/para cima
ZT = TOPO + 0.012
UP = Vector((0, 0, 1))
first = True
for i in range(6):
    a = TAU * i / 6 + 0.25
    out = Vector((math.cos(a), math.sin(a), 0))
    e = math.radians(rnd.uniform(30, 44))
    zdir = -out * math.cos(e) + UP * math.sin(e)
    ydir = UP.cross(out) * (1 if i % 2 else -1)
    s = rnd.uniform(1.25, 1.4)
    c = out * rnd.uniform(0.19, 0.205) + Vector((0, 0, ZT + 0.048 * s))
    if first:
        q = basis_quat(zdir, ydir)
        inteiro.rotation_mode = 'QUATERNION'; inteiro.rotation_quaternion = q
        inteiro.scale = (s,) * 3; inteiro.location = c - q @ Vector((0, 0, L * 0.55 * s))
        first = False
    else:
        place(inteiro, c, zdir, ydir, s, f"morango_inteiro.{i:03d}")
# centro: um inteiro em pé (folhas para cima)
place(inteiro, (0.01, 0.0, ZT + 0.085), Vector((0.15, 0.1, 1.0)), Vector((1, 0, 0)), 1.35, "morango_inteiro.centro")
# metades entre os inteiros, com o corte virado para cima/fora
for i in range(6):
    a = TAU * i / 6 + 0.25 + TAU / 12 + rnd.uniform(-0.08, 0.08)
    out = Vector((math.cos(a), math.sin(a), 0))
    tang = Vector((-math.sin(a), math.cos(a), 0))
    cutn = (out * 0.75 + UP * 0.9).normalized()
    zdir = (-out * 0.55 + UP * 0.35 + tang * rnd.uniform(-0.3, 0.3))
    zdir = (zdir - cutn * cutn.dot(zdir)).normalized()
    s = rnd.uniform(1.15, 1.3)
    place(metade, out * 0.215 + Vector((0, 0, ZT + 0.030 * s)), zdir, -cutn, s, f"morango_metade.{i:03d}", cz=0.5)
for i, a in enumerate((0.9, 3.6)):
    out = Vector((math.cos(a), math.sin(a), 0))
    cutn = (out * 0.8 + UP * 0.7).normalized()
    zdir = (UP - cutn * cutn.dot(UP)).normalized()
    place(metade, out * 0.075 + Vector((0, 0, ZT + 0.07)), zdir, -cutn, 1.25, f"morango_metade.c{i}", cz=0.5)
# pedaços dentro do recheio branco, com o corte aparecendo na lateral
zc0, zc1 = bounds[3], bounds[4]
for i in range(13):
    a = TAU * i / 13 + rnd.uniform(-0.12, 0.12)
    out = Vector((math.cos(a), math.sin(a), 0))
    tang = Vector((-math.sin(a), math.cos(a), 0))
    tilt = rnd.uniform(-0.6, 0.6)
    zdir = (tang * math.cos(tilt) + Vector((0, 0, math.sin(tilt)))).normalized()
    s = rnd.uniform(0.55, 0.68)
    zz = (zc0 + zc1) / 2 + rnd.uniform(-0.008, 0.008)
    face = (out + tang * rnd.uniform(-0.35, 0.35) + Vector((0, 0, rnd.uniform(-0.2, 0.2)))).normalized()
    if i % 3 == 1:   # pedaço com a casca para fora (dá volume)
        c = out * (R - 0.006) + Vector((0, 0, zz))
        place(metade, c, zdir, face, s * 0.9, f"morango_recheio.{i:03d}", cz=0.5)
    else:            # pedaço com o corte aparecendo
        c = out * (R + 0.006) + Vector((0, 0, zz))
        place(metade, c, zdir, -face, s, f"morango_recheio.{i:03d}", cz=0.5)
# a malha-mestra da metade fica escondida no centro do bolo (dentro do creme)
metade.location = (0, 0, (zc0 + zc1) / 2 - 0.02)
metade.scale = (0.3,) * 3

# ------------------------------------------------ barbante dourado + laço (frente = -Y)
r0 = 0.0042
ZK = bounds[3] - 0.004
TW = TAU / 0.05


def rope(pts, closed=False, rf=None, name="barbante"):
    bm = sweep_bm(pts, rf or (lambda t: r0), segs=9, closed=closed, twist=TW, lobes=3, lobe_amt=0.26)
    return mesh_from_bm(name, bm, [M["fita"]])


cords = []
for k, dz in enumerate((-0.0065, 0.0065)):
    pts = []
    n = 720
    for i in range(n):
        a = TAU * i / n
        x, y = math.cos(a), math.sin(a)
        zz = ZK + dz + 0.0018 * math.sin(3 * a + k)
        rr = R + 0.0045 + 0.0025 + wob_r(x * R, y * R, zz) + 0.0008 * math.sin(5 * a + 2 * k)
        pts.append((x * rr, y * rr, zz))
    cords.append(rope(pts, True))
RB = R + 0.007


def surf(x, z, off):
    return (x, -math.sqrt(max(1e-6, (RB + off) ** 2 - x * x)), z)


# laço: duas alças (lemniscata) caídas para baixo
pts = []
for i in range(160):
    t = TAU * i / 160
    st = math.sin(t)
    x = 0.088 * st
    zz = ZK + 0.030 * math.sin(2 * t) - 0.016 * abs(st) ** 1.5
    off = 0.006 + 0.018 * st * st
    pts.append(surf(x, zz, off))
cords.append(rope(pts, True))
# pontas soltas
for sgn, ln, wig in ((-1, 0.13, 0.012), (1, 0.15, 0.016)):
    pts = []
    for i in range(48):
        s = i / 47
        x = sgn * (0.006 + 0.028 * s + wig * math.sin(math.pi * s * 1.2))
        zz = ZK - 0.010 - ln * s
        pts.append(surf(x, zz, 0.0075 + 0.003 * s))
    cords.append(rope(pts, False, lambda t: r0 * (1 - 0.35 * t ** 6)))
# nó
pts = [surf(-0.012 + 0.024 * i / 13, ZK - 0.001, 0.0115) for i in range(14)]
cords.append(rope(pts, False, lambda t: 0.0085 * math.sqrt(max(0.05, 1 - (2 * t - 1) ** 2 * 0.85))))
barbante = join(cords, "barbante_dourado")

# ------------------------------------------------ bake das texturas procedurais
smart_uv(massa, 0.004)
bake(massa, 1024, 1024, name="massa")
smart_uv(creme, 0.006)
bake(creme, 512, 512, name="creme")

bbox_report()
export_glb(OUT)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(lib.BAKE_DIR, "bolo_v2.blend"))
