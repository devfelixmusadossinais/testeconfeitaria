# MODELO B: naked cake de morango feito do zero, a partir da foto de referência.
# Blender headless:
#   blender --background --factory-startup --python bolo_build.py
# Antes, gere as texturas com o Python do sistema:
#   python tex_lateral.py && python tex_morango.py
#
# Escala real em metros, origem no centro da base, frente virada para -Y.
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector, Matrix, noise

# ------------------------------------------------------------------ medidas ----
DIAMETRO_CM = 20.0          # diâmetro do bolo (massa + recheio)
ALTURA_CM = 14.0            # altura do bolo sem a decoração (tirada da proporção da foto)

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import perfil_morango as pm

TEX = os.path.join(AQUI, "tex")
SAIDA = os.path.abspath(os.path.join(AQUI, "..", "bolo-naked-cake.glb"))

R = DIAMETRO_CM / 200.0
H = ALTURA_CM / 100.0
K = DIAMETRO_CM / 20.0      # escala da decoração (morangos, barbante) em relação à foto
rnd = random.Random(11)


def srgb2lin(c):
    c = np.asarray(c, np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ------------------------------------------------------------------ cena -------
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for m in list(bpy.data.meshes):
    bpy.data.meshes.remove(m)
sc = bpy.context.scene
COL = sc.collection


def make_mesh(name, verts, faces, uv=None, col=None, mats=(), mat_idx=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.validate(clean_customdata=False)
    if uv is not None:
        lay = me.uv_layers.new(name="UVMap")
        vi = np.zeros(len(me.loops), np.int64)
        me.loops.foreach_get("vertex_index", vi)
        uv = np.asarray(uv, np.float32)
        lay.data.foreach_set("uv", uv[vi].ravel())
    if col is not None:
        ca = me.color_attributes.new("Col", 'BYTE_COLOR', 'POINT')
        lin = srgb2lin(np.clip(np.asarray(col), 0, 1))
        rgba = np.concatenate([lin, np.ones((len(lin), 1))], 1).astype(np.float32)
        ca.data.foreach_set("color", rgba.ravel())
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set("material_index", np.asarray(mat_idx, np.int32))
    me.polygons.foreach_set("use_smooth", np.full(len(me.polygons), smooth, bool))
    me.update()
    o = bpy.data.objects.new(name, me)
    COL.objects.link(o)
    return o


def grid_faces(nr, nc, wrap=False, off=0):
    f = []
    cc = nc if wrap else nc - 1
    for i in range(nr - 1):
        for j in range(cc):
            j2 = (j + 1) % nc
            a, b = off + i * nc + j, off + i * nc + j2
            c, d = off + (i + 1) * nc + j2, off + (i + 1) * nc + j
            f.append((a, b, c, d))
    return f


# ------------------------------------------------------------------ materiais --
def load_img(fn, noncolor=False):
    p = os.path.join(TEX, fn)
    img = bpy.data.images.load(p, check_existing=True)
    if noncolor:
        img.colorspace_settings.name = 'Non-Color'
    return img


def material(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, img=None, nrm=None, nrm_str=1.0,
             rough_img=None, vcol=False, coat=0.0, coat_rough=0.1, spec=0.5, two_sided=True):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(p.outputs[0], out.inputs[0])
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    try:
        p.inputs["Specular IOR Level"].default_value = spec
    except KeyError:
        pass
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = coat_rough
    uvn = None
    if img or nrm or rough_img:
        uvn = nt.nodes.new("ShaderNodeUVMap")
        uvn.uv_map = "UVMap"
    if img:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        nt.links.new(uvn.outputs[0], t.inputs[0])
        nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    elif vcol:
        a = nt.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    if rough_img:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = rough_img
        nt.links.new(uvn.outputs[0], t.inputs[0])
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(t.outputs["Color"], sep.inputs[0])
        nt.links.new(sep.outputs[1], p.inputs["Roughness"])
    if nrm:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = nrm
        nt.links.new(uvn.outputs[0], t.inputs[0])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.uv_map = "UVMap"
        nm.inputs["Strength"].default_value = nrm_str
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs[0], p.inputs["Normal"])
    m.use_backface_culling = not two_sided
    return m


IMG_LAT = load_img("lateral.jpg")
IMG_LAT_R = load_img("lateral_rough.png", noncolor=True)
IMG_MOR = load_img("morango_cor.jpg")
IMG_MOR_N = load_img("morango_normal.png", noncolor=True)

M_LAT = material("massa_lateral", img=IMG_LAT, rough_img=IMG_LAT_R, rough=0.8, spec=0.35, two_sided=False)
M_TOPO = material("creme_topo", vcol=True, rough=0.55, spec=0.4, two_sided=False)
M_BASE = material("massa_base", base=tuple(srgb2lin([0.55, 0.38, 0.32])), rough=0.9, two_sided=False)
M_CHANT = material("chantilly", vcol=True, rough=0.5, spec=0.45, two_sided=False)
M_CASCA = material("morango_casca", img=IMG_MOR, nrm=IMG_MOR_N, nrm_str=1.0, rough=0.30, coat=0.35, coat_rough=0.12, spec=0.55, two_sided=False)
M_CORTE = material("morango_corte", img=IMG_MOR, nrm=IMG_MOR_N, nrm_str=0.6, rough=0.22, coat=0.25, coat_rough=0.08, spec=0.6, two_sided=False)
M_FOLHA = material("morango_folha", img=IMG_MOR, nrm=IMG_MOR_N, nrm_str=0.8, rough=0.5, spec=0.4, two_sided=True)
M_JUTA = material("barbante_juta", vcol=True, rough=0.85, spec=0.3, two_sided=False)
M_OURO = material("fio_dourado", base=tuple(srgb2lin([0.86, 0.66, 0.30])), rough=0.28, metal=1.0, two_sided=False)


# ------------------------------------------------------------------ lateral ----
def carregar_np(fn):
    img = bpy.data.images.load(os.path.join(TEX, fn), check_existing=True)
    w, h = img.size
    a = np.array(img.pixels[:], np.float32).reshape(h, w, img.channels)
    return a  # linha 0 = baixo (convenção do Blender)


MASK_MOR = carregar_np("lateral_morango.png")[..., 0]


def amostra_mask(u, v):
    h, w = MASK_MOR.shape
    x = (u % 1.0) * (w - 1)
    y = np.clip(v, 0, 1) * (h - 1)
    return MASK_MOR[y.astype(int), x.astype(int)]


def wobble(az, z):
    # irregularidade de bolo de verdade: baixa frequência, ~1 mm
    w = (0.0007 * np.sin(2 * az + 0.7) + 0.0005 * np.sin(3 * az + 2.1) + 0.0004 * np.sin(5 * az + 4.0)
         + 0.0003 * np.sin(7 * az + 1.3 + 6 * z / H))
    return w * K


NA, NV = 144, 60
az = np.linspace(-math.pi, math.pi, NA + 1)            # costura atrás (duplicada)
zs = np.linspace(0, H, NV)
AZ, ZZ = np.meshgrid(az, zs)
U = (AZ + math.pi) / (2 * math.pi)
V = ZZ / H
rad = R + wobble(AZ, ZZ)
# creme levemente mais saliente que a massa (faixa clara da textura) e pedaços de morango
creme = np.clip((V - 0.50) / 0.03, 0, 1) * np.clip((0.82 - V) / 0.03, 0, 1)
rad += 0.0005 * creme * K
from_mask = np.zeros_like(U)
for i in range(NV):
    from_mask[i] = amostra_mask(U[i], V[i])
rad += 0.0012 * from_mask * K
# borda de baixo um pouco arredondada, borda de cima levemente gasta
rad -= 0.0025 * np.clip(1 - ZZ / 0.004, 0, 1) ** 2
rad -= 0.0015 * np.clip(1 - (H - ZZ) / 0.003, 0, 1) ** 2
X = rad * np.sin(AZ)
Y = -rad * np.cos(AZ)
verts = np.stack([X, Y, ZZ], -1).reshape(-1, 3)
uv = np.stack([U, V], -1).reshape(-1, 2)
faces = grid_faces(NV, NA + 1)
o_lat = make_mesh("bolo_lateral", verts, faces, uv=uv, mats=[M_LAT])

# topo (creme claro, plano) e base
def disco(name, z, r, mat, col_fn=None, up=True, n=96, rings=6):
    vs, cs = [(0, 0, z)], [col_fn(0, 0) if col_fn else (1, 1, 1)]
    for k in range(1, rings + 1):
        rr = r * k / rings
        for j in range(n):
            a = 2 * math.pi * j / n
            w = float(wobble(np.array(a), np.array(z))) if k == rings else 0.0
            vs.append(((rr + w) * math.sin(a), -(rr + w) * math.cos(a), z))
            cs.append(col_fn(rr, a) if col_fn else (1, 1, 1))
    fs = []
    for j in range(n):
        fs.append((0, 1 + j, 1 + (j + 1) % n) if up else (0, 1 + (j + 1) % n, 1 + j))
    for k in range(1, rings):
        b0, b1 = 1 + (k - 1) * n, 1 + k * n
        for j in range(n):
            j2 = (j + 1) % n
            q = (b0 + j, b1 + j, b1 + j2, b0 + j2)
            fs.append(q if up else q[::-1])
    return make_mesh(name, vs, fs, col=cs if col_fn else None, mats=[mat])

TOPO_COR = np.array([233, 206, 194]) / 255.0          # creme do topo, visto na foto
def cor_topo(rr, a):
    n = noise.noise(Vector((rr * 60, a * 3, 0.5)))
    return TOPO_COR * (1 + 0.025 * n)
o_topo = disco("bolo_topo", H - 0.0005, R - 0.0015, M_TOPO, cor_topo, up=True)
o_base = disco("bolo_base", 0.0, R - 0.002, M_BASE, None, up=False)


# ------------------------------------------------------------------ chantilly --
CHANT = np.array([229, 189, 170]) / 255.0              # salmão claro da foto
N_SH = max(12, int(round(2 * math.pi * R / (0.031 * K))))
R_RING = R - 0.0085 * K
W_SH = 0.0122 * K          # meia largura (radial)
H_SH = 0.0165 * K          # altura
NS, NP = 26, 40
NRIDGE = 8


def g_shell(s):
    if s < 0.30:
        return math.sin(0.5 * math.pi * s / 0.30) ** 0.55
    x = (s - 0.30) / 0.70
    return max(0.0, 1 - x) ** 1.25


def build_chantilly():
    allv, allf, allc = [], [], []
    dang = 2 * math.pi / N_SH
    span = dang * 1.55
    for i in range(N_SH):
        a0 = i * dang + rnd.uniform(-0.03, 0.03) * dang
        sz = rnd.uniform(0.94, 1.06)
        tw = rnd.uniform(0.9, 1.4)
        base = len(allv)
        for si in range(NS):
            s = si / (NS - 1)
            g = g_shell(s) * sz
            a = a0 + span * s
            # leve curva em C: o meio do conchinha puxa para fora
            rc = R_RING + 0.0018 * K * math.sin(math.pi * s)
            cx, cy = rc * math.sin(a), -rc * math.cos(a)
            rdir = Vector((math.sin(a), -math.cos(a), 0))
            for pj in range(NP):
                psi = 2 * math.pi * pj / NP
                ridge = 0.86 + 0.14 * abs(math.cos(0.5 * NRIDGE * (psi + tw * s * 1.6))) ** 0.55
                lx = math.cos(psi) * W_SH * g * ridge          # radial
                lz = math.sin(psi) * H_SH * g * ridge
                zc = H + 0.30 * H_SH * g
                z = zc + lz
                if z < H - 0.0005:                              # base achatada no topo
                    z = H - 0.0005 + (z - (H - 0.0005)) * 0.08
                r_out = rc + lx
                if r_out > R:                                   # parte que passa da borda desce um pouco
                    z -= 0.5 * (r_out - R)
                p = Vector((cx, cy, 0)) + rdir * lx
                allv.append((p.x, p.y, z))
                groove = abs(math.cos(0.5 * NRIDGE * (psi + tw * s * 1.6))) ** 0.55
                ao = 0.86 + 0.14 * groove
                ao *= 0.92 + 0.08 * max(0.0, math.sin(psi))     # por baixo um pouco mais escuro
                allc.append(tuple(CHANT * ao * (1 + 0.015 * rnd.uniform(-1, 1))))
        for si in range(NS - 1):
            for pj in range(NP):
                p2 = (pj + 1) % NP
                a_, b_ = base + si * NP + pj, base + si * NP + p2
                c_, d_ = base + (si + 1) * NP + p2, base + (si + 1) * NP + pj
                allf.append((a_, d_, c_, b_))
    return make_mesh("chantilly_conchas", allv, allf, col=allc, mats=[M_CHANT])


o_ch = build_chantilly()


# ------------------------------------------------------------------ morangos ---
NT_B, NP_B = 34, 36


def berry_point(t, phi, L, seed, bend):
    e = 1.0 + 0.045 * noise.noise(Vector((math.cos(phi) * 1.4 + seed, math.sin(phi) * 1.4, t * 2.0)))
    e *= 1.0 + 0.03 * math.cos(3 * phi + seed)            # levemente irregular, não um cone perfeito
    r = pm.R(t) * L * e
    z = (-t + pm.z_cal(t)) * L
    return Vector((r * math.cos(phi) + bend * L * t * t, r * math.sin(phi), z))


def build_berry(name, L, half, seed, bend=0.0):
    vs, uvs, fs, mi = [], [], [], []
    ts = [0.0015 + (1 - 0.0015) * (i / (NT_B - 1)) ** 1.0 for i in range(NT_B)]
    ts[-1] = 0.999
    if half:
        phis = [math.pi * j / (NP_B // 2) for j in range(NP_B // 2 + 1)]
    else:
        phis = [2 * math.pi * j / NP_B for j in range(NP_B + 1)]   # costura duplicada
    nc = len(phis)
    for t in ts:
        for ph in phis:
            vs.append(berry_point(t, ph, L, seed, bend))
            uvs.append((ph / (2 * math.pi), 1 - 0.5 * t))
    fs += grid_faces(len(ts), nc)
    mi += [0] * len(fs)
    # tampa do cálice e da ponta
    top = len(vs); vs.append(Vector((0, 0, pm.z_cal(0) * L - 0.0005 * L))); uvs.append((0.5, 0.999))
    tip = len(vs); vs.append(berry_point(1.0, 0, L, seed, bend) * 1.0); uvs.append((0.5, 0.501))
    vs[tip] = Vector((bend * L, 0, -L))
    for j in range(nc - 1):
        fs.append((top, j + 1, j)); mi.append(0)
        b = (len(ts) - 1) * nc
        fs.append((tip, b + j, b + j + 1)); mi.append(0)
    if half:
        # face do corte (plano y = 0), costurada nas bordas phi = 0 e phi = pi
        NX = 12
        rows = []
        for i, t in enumerate(ts):
            pa = vs[i * nc + 0]          # phi = 0  (x > 0)
            pb = vs[i * nc + nc - 1]     # phi = pi (x < 0)
            row = [i * nc + nc - 1]
            for q in range(1, NX):
                k = q / NX
                p = pb.lerp(pa, k)
                p = Vector((p.x, 0.0, p.z))
                row.append(len(vs)); vs.append(p)
                uvs.append((0, 0))
            row.append(i * nc + 0)
            rows.append(row)
        cut_uv = {}
        for row, t in zip(rows, ts):
            for idx in row:
                p = vs[idx]
                x = (p.x - bend * L * t * t) / L
                cut_uv[idx] = (0.5 * (0.5 + x / (2.1 * pm.RMAX)), 0.5 - 0.5 * t)
        # vértices de borda precisam de UV própria: duplica a borda para a face do corte
        remap = {}
        for row in rows:
            for idx in (row[0], row[-1]):
                if idx not in remap:
                    remap[idx] = len(vs); vs.append(vs[idx].copy()); uvs.append(cut_uv[idx])
        for row in rows:
            for idx in row[1:-1]:
                uvs[idx] = cut_uv[idx]
        def rid(i):
            return remap.get(i, i)
        for i in range(len(rows) - 1):
            ra, rb = rows[i], rows[i + 1]
            for q in range(NX):
                fs.append((rid(ra[q]), rid(rb[q]), rid(rb[q + 1]), rid(ra[q + 1]))); mi.append(1)
        # tampa do topo do corte
        ctop = len(vs); vs.append(Vector((0, 0, vs[top].z))); uvs.append((0.25, 0.5))
        r0 = rows[0]
        for q in range(NX):
            fs.append((ctop, rid(r0[q]), rid(r0[q + 1]))); mi.append(1)
        tip2 = len(vs); vs.append(vs[tip].copy()); uvs.append((0.25, 0.0))
        rl = rows[-1]
        for q in range(NX):
            fs.append((tip2, rid(rl[q + 1]), rid(rl[q]))); mi.append(1)
    # ---- cálice: sépalas em estrela sobre o ombro
    rr = random.Random(seed * 13 + 1)
    nleaf = rr.choice([8, 9, 9, 10])
    surf = [(pm.R(t) * L, (-t + pm.z_cal(t)) * L) for t in [i / 300 * 0.45 for i in range(301)]]

    def surf_z(rho):
        for (r_, z_) in surf:
            if r_ >= rho:
                return z_
        return surf[-1][1]
    for k in range(nleaf):
        a = 2 * math.pi * k / nleaf + rr.uniform(-0.18, 0.18)
        d = Vector((math.cos(a), math.sin(a), 0))
        if half and d.y < -0.25:
            continue
        side = Vector((-d.y, d.x, 0))
        Ll = L * rr.uniform(0.30, 0.40)
        Wl = L * rr.uniform(0.075, 0.095)
        lift = L * rr.uniform(-0.01, 0.05)
        curl = rr.uniform(0.0, 1.0)
        NU, NV2 = 7, 3
        base = len(vs)
        for iu in range(NU + 1):
            uu = iu / NU
            w = Wl * (math.sin(math.pi * min(uu * 0.9 + 0.1, 1.0)) ** 0.8) * (1 - 0.45 * uu)
            rho = L * 0.03 + Ll * uu
            z = surf_z(rho) + 0.012 * L + lift * uu ** 2 + curl * 0.04 * L * uu ** 3
            for iv in range(NV2 + 1):
                vv = iv / NV2 * 2 - 1
                p = d * rho + side * (vv * w) + Vector((0, 0, z - 0.02 * L * abs(vv) * (1 - uu * 0.5)))
                vs.append(p)
                uvs.append((0.5 + 0.5 * (0.5 + 0.5 * vv), 0.5 - 0.5 * uu))
        for iu in range(NU):
            for iv in range(NV2):
                a_ = base + iu * (NV2 + 1) + iv
                fs.append((a_, a_ + 1, a_ + NV2 + 2, a_ + NV2 + 1)); mi.append(2)
    # cabinho
    ang = rr.uniform(0, 6.28)
    base = len(vs)
    for iz in range(4):
        uu = iz / 3
        c = Vector((0.06 * L * math.cos(ang) * uu, 0.06 * L * math.sin(ang) * uu, pm.z_cal(0) * L + 0.12 * L * uu))
        for q in range(6):
            b = 2 * math.pi * q / 6
            rs = 0.030 * L * (1 - 0.25 * uu)
            vs.append(c + Vector((rs * math.cos(b), rs * math.sin(b), 0)))
            uvs.append((0.5 + 0.5 * (0.45 + 0.1 * q / 6), 0.5 - 0.5 * (0.1 + 0.05 * uu)))
    for iz in range(3):
        for q in range(6):
            q2 = (q + 1) % 6
            fs.append((base + iz * 6 + q, base + iz * 6 + q2, base + (iz + 1) * 6 + q2, base + (iz + 1) * 6 + q)); mi.append(2)
    vv_ = [tuple(v) for v in vs]
    return make_mesh(name, vv_, fs, uv=uvs, mats=[M_CASCA, M_CORTE, M_FOLHA], mat_idx=mi)


def frame_from(d, n_side):
    d = Vector(d).normalized()          # cálice -> ponta (eixo -Z local)
    ez = -d
    ny = Vector(n_side)
    ny = (ny - ny.dot(d) * d)
    if ny.length < 1e-6:
        ny = Vector((0, 0, 1)) - d * d.z
    ny.normalize()
    ey = -ny                            # face do corte (normal -Y local) aponta para n_side
    ex = ey.cross(ez)
    return Matrix(((ex.x, ey.x, ez.x), (ex.y, ey.y, ez.y), (ex.z, ey.z, ez.z))).to_4x4()


# Morangos como na foto (ângulo a partir da frente, + para a direita; raio em cm).
# eixo = direção cálice -> ponta; lado = para onde aponta a face do corte (ou giro do inteiro).
def dirc(az_deg, out, up):
    a = math.radians(az_deg)
    return Vector((math.sin(a) * out, -math.cos(a) * out, up))

MORANGOS = [
    # nome,  az,  raio, metade, comprimento(cm), eixo (cálice->ponta), lado/corte, curva
    ("m1_esq",        -66, 6.3, False, 5.6, dirc(-20, 1, 0) + Vector((0, 0.9, -0.25)), Vector((0, -1, 0.4)), 0.04),
    ("m4_frente_esq", -22, 6.0, True,  6.0, Vector((-1, -0.15, -0.20)), Vector((0, -0.55, 1)), 0.03),
    ("m6_frente_dir",  22, 5.8, False, 6.2, Vector((-0.55, -0.75, -0.38)), Vector((0, -1, 0.3)), -0.03),
    ("m8_dir",         70, 6.6, True,  5.4, Vector((-0.55, 0.35, -0.25)), Vector((-0.35, -1, 0.55)), 0.02),
    ("m7_tras_dir",   112, 6.2, False, 5.6, Vector((-0.2, -0.45, -0.85)), Vector((1, 0, 0)), 0.03),
    ("m9_tras_dir2",  146, 6.0, True,  5.2, Vector((0.9, 0.3, -0.2)), Vector((-0.3, -0.6, 1)), -0.02),
    ("m5_tras",       174, 6.0, False, 5.8, Vector((0.1, -0.55, 0.45)), Vector((1, 0, 0)), 0.02),
    ("m3_tras_esq",  -156, 6.1, True,  5.4, Vector((0.95, 0.1, -0.15)), Vector((0, -0.7, 0.8)), 0.03),
    ("m2_tras_esq2", -116, 6.2, False, 5.8, Vector((0.6, -0.35, -0.6)), Vector((0, -1, 0)), -0.02),
]

berries = []
for idx, (nm, a_deg, r_cm, half, L_cm, eixo, lado, bend) in enumerate(MORANGOS):
    L = L_cm / 100.0 * K
    ob = build_berry(nm, L, half, seed=idx * 3.1 + 1.7, bend=bend)
    M = frame_from(eixo, lado)
    ob.data.transform(M)
    ob.data.update()
    # centro do corpo no ponto alvo, apoiado no topo (afunda um pouco no creme)
    vs = np.array([v.co[:] for v in ob.data.vertices])
    mid = Vector(vs.mean(0))
    a = math.radians(a_deg)
    tgt = Vector((math.sin(a) * r_cm / 100 * K, -math.cos(a) * r_cm / 100 * K, 0))
    zmin = vs[:, 2].min()
    ob.location = (tgt.x - mid.x, tgt.y - mid.y, H - zmin - 0.003 * K)
    berries.append(ob)


# ------------------------------------------------------------------ barbante ---
def frames(path):
    path = np.asarray(path, float)
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    n0 = np.cross(T[0], [0, 0, 1.0])
    if np.linalg.norm(n0) < 1e-6:
        n0 = np.cross(T[0], [1.0, 0, 0])
    n0 /= np.linalg.norm(n0)
    N = np.zeros_like(T); N[0] = n0
    for i in range(1, len(T)):
        v = np.cross(T[i - 1], T[i]); s = np.linalg.norm(v)
        if s < 1e-9:
            N[i] = N[i - 1]
        else:
            ang = math.asin(min(1.0, s)); v /= s; k = N[i - 1]
            N[i] = k * math.cos(ang) + np.cross(v, k) * math.sin(ang) + v * np.dot(v, k) * (1 - math.cos(ang))
    B = np.cross(T, N)
    return T, N, B


class Tubos:
    def __init__(self):
        self.v, self.f, self.c, self.mi = [], [], [], []

    def tubo(self, path, rad, seg, mi, col, twist_pitch=None, n_strands=1, ro=0.0, phase=0.0, col_var=0.12):
        path = np.asarray(path, float)
        sl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        T, N, B = frames(path)
        for k in range(n_strands):
            base = len(self.v)
            for i in range(len(path)):
                a = phase + 2 * math.pi * k / n_strands + (2 * math.pi * sl[i] / twist_pitch if twist_pitch else 0)
                c = path[i] + ro * (math.cos(a) * N[i] + math.sin(a) * B[i])
                taper = 1.0
                for q in range(seg):
                    b = 2 * math.pi * q / seg
                    p = c + rad * taper * (math.cos(b) * N[i] + math.sin(b) * B[i])
                    self.v.append(tuple(p))
                    tone = 1 + col_var * math.sin(k * 2.3 + sl[i] * 700 + q)
                    self.c.append(tuple(np.clip(np.asarray(col) * tone, 0, 1)))
            for i in range(len(path) - 1):
                for q in range(seg):
                    q2 = (q + 1) % seg
                    a_ = base + i * seg + q; b_ = base + i * seg + q2
                    c_ = base + (i + 1) * seg + q2; d_ = base + (i + 1) * seg + q
                    self.f.append((a_, b_, c_, d_)); self.mi.append(mi)


JUTA = np.array([186, 150, 98]) / 255.0
JUTA_CL = np.array([206, 176, 124]) / 255.0
RC = 0.0014 * K            # raio da cordinha (cada perna)


def surf_pt(azr, z, off):
    rr = R + float(wobble(np.array(azr), np.array(z))) + off
    return (rr * math.sin(azr), -rr * math.cos(azr), z)


def corda(tb, path, gold=True, col=JUTA, pitch=0.009):
    # 2 pernas de juta torcidas + fio dourado enrolado
    tb.tubo(path, RC * 0.85, 5, 0, col, twist_pitch=pitch * K, n_strands=2, ro=RC * 0.75)
    if gold:
        tb.tubo(path, RC * 0.32, 4, 1, (1, 1, 1), twist_pitch=pitch * 0.55 * K, n_strands=1, ro=RC * 1.25, phase=0.7, col_var=0)


tb = Tubos()
AZ_NO = math.radians(-9)                 # nó um pouco à esquerda do centro, como na foto
Z_NO = 0.525 * H
# voltas: espiral contínua de 4 voltas começando e terminando no nó, levemente inclinada
NTURN = 4
npts = 1100
th = np.linspace(0, NTURN * 2 * math.pi, npts)
z_lo, z_hi = 0.395 * H, 0.515 * H
path = []
for i, t_ in enumerate(th):
    azr = AZ_NO + t_
    frac = t_ / th[-1]
    z = z_lo + (z_hi - z_lo) * (0.5 + 0.5 * math.cos(math.pi * frac * NTURN / 2) * 0) + (z_hi - z_lo) * frac * 0
    # cada volta numa altura (as voltas ficam separadas como na foto), com inclinação
    turn = frac * NTURN
    z = z_lo + (z_hi - z_lo) * (turn / NTURN) - 0.004 * K * math.sin(azr)
    # perto do nó todas as voltas sobem até ele
    dn = min(abs(((azr - AZ_NO + math.pi) % (2 * math.pi)) - math.pi), 0.6) / 0.6
    z = Z_NO + (z - Z_NO) * (dn ** 0.7)
    path.append(surf_pt(azr, z, RC * 1.9))
corda(tb, path)

# laço: alça esquerda (curta, para cima) e alça direita (caída para baixo/direita)
def curva_superficie(pts_azz, off_fn):
    out = []
    n = len(pts_azz)
    for i, (a_, z_) in enumerate(pts_azz):
        out.append(surf_pt(a_, z_, off_fn(i / (n - 1))))
    return out

def bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n):
        t = i / (n - 1)
        out.append(tuple((1 - t) ** 3 * np.array(p0) + 3 * (1 - t) ** 2 * t * np.array(p1) + 3 * (1 - t) * t * t * np.array(p2) + t ** 3 * np.array(p3)))
    return out

dA = 1 / (R * 100 / K)          # 1 cm em radianos na superfície (aprox.)
zc = Z_NO
# alça esquerda: sai do nó, vai ~3 cm para a esquerda e um pouco para cima, volta
la = bezier((AZ_NO, zc), (AZ_NO - 3.6 * dA, zc + 0.016 * K), (AZ_NO - 4.2 * dA, zc - 0.002 * K), (AZ_NO, zc - 0.002 * K), 50)
corda(tb, curva_superficie(la, lambda s: RC * 2.4 + 0.004 * K * math.sin(math.pi * s)), gold=False, col=JUTA_CL)
# alça direita: cai para a direita e para baixo (~5 cm)
lb = bezier((AZ_NO, zc), (AZ_NO + 4.5 * dA, zc - 0.006 * K), (AZ_NO + 6.0 * dA, zc - 0.040 * K), (AZ_NO + 0.6 * dA, zc - 0.006 * K), 60)
corda(tb, curva_superficie(lb, lambda s: RC * 2.4 + 0.005 * K * math.sin(math.pi * s)), gold=False, col=JUTA_CL)
# ponta esquerda: desce em diagonal até perto da base, à esquerda
pa = bezier((AZ_NO, zc), (AZ_NO - 2.5 * dA, zc - 0.03 * K), (AZ_NO - 6.5 * dA, zc - 0.06 * K), (AZ_NO - 9.0 * dA, 0.13 * H), 60)
corda(tb, curva_superficie(pa, lambda s: RC * 2.4 + 0.0015 * K * math.sin(math.pi * s)), gold=False, col=JUTA_CL)
# ponta direita: desce quase reta até a base
pb = bezier((AZ_NO, zc), (AZ_NO + 1.6 * dA, zc - 0.03 * K), (AZ_NO + 2.6 * dA, 0.12 * H), (AZ_NO + 3.0 * dA, 0.015 * H), 60)
corda(tb, curva_superficie(pb, lambda s: RC * 2.4 + 0.0012 * K * math.sin(math.pi * s)), gold=False, col=JUTA_CL)
# nó
kn = surf_pt(AZ_NO, zc, RC * 3.2)
for j in range(3):
    a0 = AZ_NO + (j - 1) * 0.35 * dA
    ring = [surf_pt(a0 + 0.55 * dA * math.cos(t), zc + 0.0042 * K * math.sin(t), RC * (3.0 + 0.8 * math.cos(t * 2))) for t in np.linspace(0, 2 * math.pi, 24)]
    tb.tubo(ring, RC * 0.9, 5, 0, JUTA_CL, twist_pitch=0.006 * K, n_strands=2, ro=RC * 0.6)

# fiapos de juta soltos (perto do laço e nas pontas)
fr = random.Random(5)
def fiapo(p, dirv, Lf):
    pts = []
    d = Vector(dirv).normalized()
    cur = Vector(p)
    for i in range(6):
        pts.append(tuple(cur))
        d = (d + Vector((fr.uniform(-.5, .5), fr.uniform(-.5, .5), fr.uniform(-.5, .5)))).normalized()
        cur = cur + d * (Lf / 5)
    tb.tubo(pts, 0.00012 * K, 3, 0, JUTA_CL * 1.08, col_var=0.0)

for curva in (pa, pb, la, lb):
    for _ in range(9):
        a_, z_ = curva[fr.randrange(len(curva))]
        p = surf_pt(a_, z_, RC * 2.6)
        n_ = Vector((math.sin(a_), -math.cos(a_), 0))
        fiapo(p, n_ + Vector((fr.uniform(-1, 1), fr.uniform(-1, 1) * 0.3, fr.uniform(-1, 1))), fr.uniform(0.003, 0.008) * K)
for curva in (pa, pb):
    a_, z_ = curva[-1]
    p = surf_pt(a_, z_, RC * 2.4)
    for _ in range(10):
        fiapo(p, Vector((fr.uniform(-1, 1), fr.uniform(-1.2, -0.2), fr.uniform(-1.4, 0.2))), fr.uniform(0.004, 0.01) * K)

o_tw = make_mesh("barbante", tb.v, tb.f, col=tb.c, mats=[M_JUTA, M_OURO], mat_idx=tb.mi)


# ------------------------------------------------------------------ exporta ----
bpy.ops.object.select_all(action='DESELECT')
objs = [o for o in COL.objects if o.type == 'MESH']
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
nv = sum(len(o.data.vertices) for o in objs)
nf = sum(len(o.data.polygons) for o in objs)
print("VERTS", nv, "FACES", nf)
for o in objs:
    print("  ", o.name, len(o.data.vertices))

kw = dict(filepath=SAIDA, export_format='GLB', use_selection=True, export_apply=True,
          export_image_format='AUTO', export_draco_mesh_compression_enable=False,
          export_tangents=True, export_yup=True)
try:
    bpy.ops.export_scene.gltf(export_vertex_color='MATERIAL', **kw)
except TypeError:
    bpy.ops.export_scene.gltf(**kw)
print("GLB", SAIDA, os.path.getsize(SAIDA) / 1e6, "MB")
