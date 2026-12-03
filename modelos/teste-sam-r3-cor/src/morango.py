# Morango procedural para o MODELO A.
# Diferente do morango_gen.py antigo: forma cônica de morango grande (ombros + ponta arredondada),
# vermelho carmim da foto (não rosado, não laranja), covinhas e sementes pintadas numa textura
# (cor + normal map) em vez de milhares de esferinhas, metade cortada com miolo claro,
# cálice de sépalas finas com textura. Todos os morangos usam as mesmas 4 texturas.
# Unidades: metros. Eixo local: cálice na origem, ponta em -Z.
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise

# perfil normalizado (r/Rm, z/L) do centro do cálice até a ponta
PROF = [(0.00, -0.050), (0.20, -0.036), (0.42, -0.010), (0.58, -0.004), (0.74, -0.022), (0.88, -0.075),
        (0.97, -0.160), (1.00, -0.250), (0.975, -0.360), (0.90, -0.490), (0.77, -0.630),
        (0.59, -0.765), (0.38, -0.880), (0.19, -0.960), (0.06, -0.993), (0.0, -1.0)]
BASE_RM, BASE_L = 0.0205, 0.050      # morango de referência (para a textura)
TEX_PELE = 1024
COR_PELE = (168, 42, 52)     # foto: mediana 174,48,60 (p20 154,37,49; p80 188,59,71)
ROUGH_PELE = 0.42
PELE_GAIN = (0.32, 0.19, 0.20)    # calibrado no render padrão (luz forte): albedo final ~ (95,12,16) sRGB
CORTE_GAIN = (0.32, 0.17, 0.15)
SPEC_LVL = 0.22


def _catmull(pts, n=2000):
    P = np.array(pts, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, 40, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    out = np.array(out)
    out[:, 0] = np.maximum(out[:, 0], 0)
    return out


_C = _catmull(PROF)


def perfil(Rm=BASE_RM, L=BASE_L):
    """devolve (v, r, z) em metros, v = comprimento de arco normalizado 0..1"""
    r = _C[:, 0] * Rm; z = _C[:, 1] * L
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r), np.diff(z)))])
    return s / s[-1], r, z, s[-1]


def srgb(c):
    c = np.asarray(c, float) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _img_from(arr, name, colorspace='sRGB', path=None):
    h, w = arr.shape[:2]
    img = bpy.data.images.get(name)
    if img:
        bpy.data.images.remove(img)
    if colorspace == 'sRGB':   # cores calculadas em linear -> grava em sRGB
        arr = np.where(arr <= 0.0031308, arr * 12.92, 1.055 * np.power(np.clip(arr, 0, 1), 1 / 2.4) - 0.055)
    tmp = bpy.data.images.new(name + "_tmp", w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[:, :, :3] = np.clip(arr, 0, 1)
    tmp.pixels[:] = rgba.ravel()
    path = path or (TEX_DIR + f"/{name}.png")
    tmp.filepath_raw = path; tmp.file_format = 'PNG'; tmp.save()
    bpy.data.images.remove(tmp)
    img = bpy.data.images.load(path, check_existing=False); img.name = name
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def _blur(a, s):
    rad = max(1, int(3 * s)); x = np.arange(-rad, rad + 1); k = np.exp(-0.5 * (x / s) ** 2); k /= k.sum()
    out = a
    for ax, mode in ((0, 'edge'), (1, 'wrap')):
        pad = [(0, 0)] * a.ndim; pad[ax] = (rad, rad)
        ap = np.pad(out, pad, mode=mode); acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim; sl[ax] = slice(i, i + out.shape[ax]); acc += w * ap[tuple(sl)]
        out = acc
    return out


def sementes(Rm=BASE_RM, L=BASE_L, passo=0.0034, seed=7):
    """posições 3D das sementes numa retícula alternada (como no morango real)."""
    rnd = random.Random(seed)
    v, r, z, S = perfil(Rm, L)
    out = []
    s_abs = v * S
    s0 = s_abs[int(np.argmax(r >= 0.0062))]  # começa fora da área do cálice
    k = 0
    s_cur = s0
    while s_cur < S - 0.0015:
        rr = np.interp(s_cur, s_abs, r); zz = np.interp(s_cur, s_abs, z)
        n = int(round(2 * math.pi * rr / passo))
        if n >= 3:
            off = (k % 2) * 0.5
            for q in range(n):
                ph = 2 * math.pi * (q + off + rnd.uniform(-0.12, 0.12)) / n
                ds = rnd.uniform(-0.12, 0.12) * passo
                r2 = np.interp(s_cur + ds, s_abs, r); z2 = np.interp(s_cur + ds, s_abs, z)
                out.append((r2 * math.cos(ph), r2 * math.sin(ph), z2))
        elif rr < 0.002:
            out.append((0.0, 0.0, zz))
        s_cur += passo * 0.87
        k += 1
    return np.array(out)


def textura_pele(res=TEX_PELE, tex_dir=None):
    """cor + normal map da casca, no espaço UV (u = ângulo, v = arco do cálice até a ponta)."""
    v, r, z, S = perfil()
    sd = sementes()
    uu = (np.arange(res) + 0.5) / res
    vv = (np.arange(res) + 0.5) / res
    ph = 2 * math.pi * uu
    rv = np.interp(vv, v, r); zv = np.interp(vv, v, z)
    X = rv[:, None] * np.cos(ph)[None, :]; Y = rv[:, None] * np.sin(ph)[None, :]; Z = np.repeat(zv[:, None], res, 1)
    P = np.stack([X, Y, Z], -1).reshape(-1, 3)
    dmin = np.full(len(P), 1.0)
    for i in range(0, len(P), 4096):
        d = np.linalg.norm((P[i:i + 4096, None, :] - sd[None, :, :]).astype(np.float32), axis=2)
        dmin[i:i + 4096] = d.min(1)
    d = dmin.reshape(res, res)    # [linha v, coluna u]
    # relevo: covinha (raio ~1,15 mm, 0,45 mm de fundo) com a semente dentro
    rd, rs = 0.00115, 0.00042
    h = -0.00045 * np.exp(-(d / rd) ** 2) + 0.00030 * np.sqrt(np.clip(1 - (d / rs) ** 2, 0, 1))
    # perto do cálice a casca é mais lisa
    lisa = np.clip((rv - 0.003) / 0.004, 0, 1)[:, None]
    h = h * lisa
    # cor
    # cor amostrada nos morangos da foto e compensada pela luz forte do render padrão (~1,5x em linear)
    # (mediana 181,48,63; p25 171,41,55; p75 192,56,71)
    g = np.asarray(globals().get("PELE_GAIN_OVR", PELE_GAIN), float)
    base = srgb(COR_PELE) * g
    ponta = srgb(COR_PELE) * g * np.array([0.90, 0.86, 0.88])
    ombro = srgb(COR_PELE) * g * np.array([1.06, 1.10, 1.02])
    t = vv[:, None, None]
    col = base[None, None, :] * np.ones((res, res, 3))
    col = np.where(t < 0.25, ombro + (base - ombro) * (t / 0.25), base + (ponta - base) * np.clip((t - 0.55) / 0.45, 0, 1))
    col = col * np.ones((res, res, 3))
    # variação suave (manchas largas), sem ruído fino
    rng = np.random.default_rng(3)
    nlow = _blur(rng.normal(0, 1, (res, res)), 40); nlow /= (np.abs(nlow).max() + 1e-9)
    col *= (1 + 0.12 * nlow)[:, :, None]
    # fundo da covinha mais escuro (sombra), semente amarelada pequena
    cov = np.exp(-(d / rd) ** 2)[:, :, None] * lisa[:, :, None]
    col *= (1 - 0.22 * cov)
    sem = np.clip(1 - (d / rs) ** 2, 0, 1)[:, :, None] * lisa[:, :, None]
    col = col * (1 - 0.75 * sem) + srgb((176, 128, 58)) * 0.75 * sem
    # normal map (tangente: x = +u, y = +v)
    du = (2 * math.pi * np.maximum(rv, 1e-4) / res)[:, None]   # metros por texel em u
    dv = S / res
    hx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * du)
    hy = (np.vstack([h[1:], h[-1:]]) - np.vstack([h[:1], h[:-1]])) / (2 * dv)
    hx = np.clip(hx, -3, 3); hy = np.clip(hy, -3, 3)
    n = np.stack([-hx, -hy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    nmap = n * 0.5 + 0.5
    # perto dos polos o u fica degenerado: normal plana
    flat = np.clip((rv - 0.0015) / 0.002, 0, 1)[:, None, None]
    nmap = nmap * flat + np.array([0.5, 0.5, 1.0]) * (1 - flat)
    ci = _img_from(col.astype(np.float32), "morango_pele_cor", 'sRGB', tex_dir and tex_dir + "/morango_pele_cor.png")
    ni = _img_from(nmap.astype(np.float32), "morango_pele_normal", 'Non-Color', tex_dir and tex_dir + "/morango_pele_normal.png")
    return ci, ni


def _r_borda(zq, Rm=BASE_RM, L=BASE_L):
    v, r, z, S = perfil(Rm, L)
    out = np.zeros_like(zq)
    for i in range(len(r) - 1):
        z0, z1 = z[i], z[i + 1]
        lo, hi = min(z0, z1), max(z0, z1)
        m = (zq >= lo) & (zq <= hi) & (hi > lo)
        tt = (zq[m] - z0) / (z1 - z0 + 1e-12)
        out[m] = np.maximum(out[m], r[i] + (r[i + 1] - r[i]) * tt)
    return out


def textura_corte(res=512, tex_dir=None):
    """face do corte: polpa vermelho-alaranjada, borda mais escura, miolo claro alongado."""
    a = (np.arange(res) + 0.5) / res
    b = (np.arange(res) + 0.5) / res
    X = (a - 0.5) * 2 * BASE_RM * 1.02
    Zc = (b - 1.0) * BASE_L * 1.02 + 0.001
    XX, ZZ = np.meshgrid(X, Zc)          # [linha b, coluna a]
    rb = _r_borda(ZZ.ravel()).reshape(ZZ.shape)
    rel = np.abs(XX) / np.maximum(rb, 1e-5)
    tz = np.clip(-ZZ / BASE_L, 0, 1)     # 0 cálice .. 1 ponta
    # cores da face cortada da foto (mediana 218,89,67; p25 210,61,50; p75 224,107,81)
    gc = np.asarray(globals().get("CORTE_GAIN_OVR", CORTE_GAIN), float)
    polpa = srgb((190, 52, 42)) * gc
    clara = srgb((204, 84, 64)) * gc
    miolo = srgb((214, 138, 116)) * gc
    borda = srgb((160, 32, 40)) * gc
    rng = np.random.default_rng(11)
    col = np.ones(XX.shape + (3,)) * polpa
    # clareia em direção ao centro
    k = np.clip(1 - rel / 0.75, 0, 1) ** 1.3
    col = col + (clara - polpa) * (0.75 * k)[:, :, None]
    # estrias radiais suaves (feixes que vão do miolo às sementes)
    ang = np.arctan2(ZZ + BASE_L * 0.35, XX)
    est = (0.5 + 0.5 * np.cos(ang * 26 + 2 * _blur(rng.normal(0, 1, XX.shape), 6) * 6)) ** 6
    est *= np.clip((rel - 0.25) / 0.3, 0, 1) * np.clip((0.92 - rel) / 0.2, 0, 1)
    col = col + (clara - col) * (0.45 * est)[:, :, None]
    # miolo claro (mais largo perto do cálice, some antes da ponta)
    w = 0.20 + 0.10 * np.clip(1 - tz / 0.35, 0, 1)
    core = np.clip(1 - rel / w, 0, 1) ** 0.8 * np.clip((0.78 - tz) / 0.25, 0, 1)
    col = col + (miolo - col) * (0.85 * core)[:, :, None]
    # área branca junto ao cálice
    top = np.clip(1 - tz / 0.10, 0, 1) ** 1.5 * np.clip(1 - rel / 0.8, 0, 1)
    col = col + (miolo - col) * (0.6 * top)[:, :, None]
    # borda (casca) escura e fina
    e = np.clip((rel - 0.90) / 0.08, 0, 1)
    col = col + (borda - col) * e[:, :, None]
    col *= (1 + 0.05 * _blur(rng.normal(0, 1, XX.shape), 3) * 4)[:, :, None]
    col = np.clip(col, 0, 1)
    return _img_from(col.astype(np.float32), "morango_corte_cor", 'sRGB', tex_dir and tex_dir + "/morango_corte_cor.png")


def textura_folha(w=128, h=256, tex_dir=None):
    u = (np.arange(w) + 0.5) / w; v = (np.arange(h) + 0.5) / h
    U, V = np.meshgrid(u, v)                    # v: 0 base .. 1 ponta
    base = srgb((112, 140, 58)); meio = srgb((70, 112, 42)); escuro = srgb((46, 82, 30)); seco = srgb((96, 92, 44))
    col = base + (meio - base) * np.clip(V / 0.35, 0, 1)[:, :, None]
    col = col + (escuro - col) * (np.abs(U - 0.5) * 2)[:, :, None] ** 2 * 0.6
    nerv = np.exp(-((U - 0.5) / 0.035) ** 2)
    col = col + (srgb((140, 165, 85)) - col) * (0.55 * nerv * (1 - V * 0.6))[:, :, None]
    col = col + (seco - col) * (np.clip((V - 0.85) / 0.15, 0, 1) * 0.5)[:, :, None]
    rng = np.random.default_rng(5)
    col *= (1 + 0.06 * _blur(rng.normal(0, 1, (h, w)), 2) * 3)[:, :, None]
    return _img_from(np.clip(col, 0, 1).astype(np.float32), "morango_folha_cor", 'sRGB', tex_dir and tex_dir + "/morango_folha_cor.png")


def _mat(name, img, rough, normal=None, coat=0.0, double=False, metal=0.0, nstr=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(p.outputs[0], out.inputs[0])
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img
    nt.links.new(t.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Specular IOR Level"].default_value = globals().get("SPEC_LVL_OVR", SPEC_LVL)
    if normal is not None:
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = normal
        nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = nstr
        nt.links.new(tn.outputs[0], nm.inputs["Color"]); nt.links.new(nm.outputs[0], p.inputs["Normal"])
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.10
    m.use_backface_culling = not double
    return m


def materiais(tex_dir=None):
    ci, ni = textura_pele(tex_dir=tex_dir)
    cc = textura_corte(tex_dir=tex_dir)
    fc = textura_folha(tex_dir=tex_dir)
    return {
        # rodada 3: material físico normal (dielétrico), brilho suave de fruta fresca, sem clearcoat
        "pele": _mat("morango_pele", ci, ROUGH_PELE, normal=ni, metal=0.0, nstr=0.85),
        "corte": _mat("morango_corte", cc, 0.50, metal=0.0),
        "folha": _mat("morango_folha", fc, 0.60, double=True, metal=0.0),
    }


def construir(nome, M, L=0.050, Rm=0.0205, metade=False, seed=1, nfolhas=9, cabo=True,
              NT=40, NP=44, irreg=0.05, achatar=0.94):
    rnd = random.Random(seed)
    v, r, z, S = perfil(Rm, L)
    vs = np.linspace(0, 1, NT + 1)
    # amostragem mais densa perto dos polos
    vs = 0.5 - 0.5 * np.cos(np.pi * vs) * 0.35 + (vs - 0.5) * 0.65
    vs = np.clip(vs, 0, 1); vs[0], vs[-1] = 0, 1
    rr = np.interp(vs, v, r); zz = np.interp(vs, v, z)
    np_ = NP // 2 if metade else NP
    phis = [math.pi * j / np_ for j in range(np_ + 1)] if metade else [2 * math.pi * j / NP for j in range(NP)]
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    so = seed * 1.7
    # rodada 3: cada morango diferente (ombro, ponta, alongamento, curvatura, torção, lóbulos)
    f_sh = rnd.uniform(0.90, 1.08)        # ombro mais largo ou mais estreito
    k_tip = rnd.uniform(-0.22, 0.12)      # ponta mais fina (neg) ou mais romba (pos)
    el = rnd.uniform(0.93, 1.07)          # alongamento
    bx = rnd.uniform(-0.09, 0.09) * L     # ponta desviada para o lado
    by = 0.0 if metade else rnd.uniform(-0.07, 0.07) * L
    tw = 0.0 if metade else rnd.uniform(-0.45, 0.45)   # leve torção
    l2a, l2p = rnd.uniform(0.02, 0.05), rnd.uniform(0, 6.28)
    l3a, l3p = rnd.uniform(0.01, 0.035), rnd.uniform(0, 6.28)
    zz = zz * el

    def pos(i, ph):
        t = min(1.0, max(0.0, -zz[i] / (L * el)))
        phw = ph + tw * t
        e = 1 + irreg * noise.noise(Vector((math.cos(phw) * 1.2 + so, math.sin(phw) * 1.2, vs[i] * 2.5))) \
              + l2a * math.sin(2 * phw + l2p) * t + l3a * math.sin(3 * phw + l3p)
        sh = 1 + (f_sh - 1) * max(0.0, 1 - abs(t - 0.22) / 0.30)
        tp = 1 + k_tip * max(0.0, (t - 0.45) / 0.55) ** 1.5
        rad = rr[i] * e * sh * tp
        return Vector((rad * math.cos(ph) + bx * t * t, rad * math.sin(ph) * achatar + by * t * t, zz[i]))

    top = bm.verts.new((0, 0, zz[0]))
    tip = bm.verts.new((0, 0, zz[-1]))
    rows = []
    for i in range(1, NT):
        rows.append([bm.verts.new(pos(i, ph)) for ph in phis])
    nb = len(phis)
    cols = range(nb - 1) if metade else range(nb)

    def U(j):
        return (phis[j] / (2 * math.pi)) if j < nb else 1.0

    faces_pele = []
    for i in range(len(rows) - 1):
        for j in cols:
            j2 = j + 1 if metade else (j + 1) % nb
            f = bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j2], rows[i][j2]))
            uj2 = U(j + 1) if not metade else phis[j2] / (2 * math.pi)
            for l, (uu, vv) in zip(f.loops, ((U(j), vs[i + 1]), (U(j), vs[i + 2]), (uj2, vs[i + 2]), (uj2, vs[i + 1]))):
                l[uvl].uv = (uu, vv)
            faces_pele.append(f)
    for j in cols:
        j2 = j + 1 if metade else (j + 1) % nb
        uj2 = U(j + 1) if not metade else phis[j2] / (2 * math.pi)
        f = bm.faces.new((top, rows[0][j], rows[0][j2]))
        for l, (uu, vv) in zip(f.loops, (((U(j) + uj2) / 2, 0.0), (U(j), vs[1]), (uj2, vs[1]))):
            l[uvl].uv = (uu, vv)
        faces_pele.append(f)
        f = bm.faces.new((rows[-1][j], tip, rows[-1][j2]))
        for l, (uu, vv) in zip(f.loops, ((U(j), vs[-2]), ((U(j) + uj2) / 2, 1.0), (uj2, vs[-2]))):
            l[uvl].uv = (uu, vv)
        faces_pele.append(f)
    for f in faces_pele:
        f.material_index = 0
    if metade:
        loop = [top] + [row[0] for row in rows] + [tip] + [row[-1] for row in reversed(rows)]
        f = bm.faces.new(loop)
        f.material_index = 1
        for l in f.loops:
            co = l.vert.co
            l[uvl].uv = (co.x / (2 * BASE_RM * 1.02) * (BASE_RM / Rm) + 0.5,
                         1.0 + (co.z - 0.001) / (BASE_L * 1.02) * (BASE_L / L))
        bmesh.ops.triangulate(bm, faces=[f], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    # cálice: sépalas finas (grade 8 x 4), deitadas sobre os ombros, pontas levantando
    def zsurf(rad):
        k = np.argmax(r >= rad) if (r >= rad).any() else len(r) - 1
        k = min(k, int(np.argmax(r)))
        return z[k]
    folhas = []
    a0 = rnd.uniform(0, 6.28)
    for k in range(nfolhas):
        a = a0 + 2 * math.pi * k / nfolhas + rnd.uniform(-0.18, 0.18)
        d = Vector((math.cos(a), math.sin(a) * achatar, 0)).normalized()
        if metade and d.y < 0.05:
            continue
        side = Vector((-d.y, d.x, 0))
        Lf = rnd.uniform(0.62, 0.95) * Rm
        Wf = rnd.uniform(0.17, 0.24) * Rm
        lift = rnd.uniform(0.15, 0.55) * Rm
        NU, NV = 8, 4
        grid = []
        for iu in range(NU + 1):
            u = iu / NU
            w = Wf * (math.sin(math.pi * min(u * 0.95 + 0.05, 1.0)) ** 0.75) * (1 - 0.45 * u)
            rad = Lf * u
            zz0 = zsurf(min(rad, Rm * 0.85)) + 0.0009 + lift * max(0.0, u - 0.45) ** 2
            rowv = []
            for iv in range(NV + 1):
                s = iv / NV * 2 - 1
                p = d * rad + side * (s * w) + Vector((0, 0, zz0 + 0.0007 * (1 - abs(s)) * (1 - u)))
                vv_ = bm.verts.new(p)
                rowv.append((vv_, (iv / NV, u)))
            grid.append(rowv)
        for iu in range(NU):
            for iv in range(NV):
                f = bm.faces.new((grid[iu][iv][0], grid[iu][iv + 1][0], grid[iu + 1][iv + 1][0], grid[iu + 1][iv][0]))
                f.material_index = 2
                for l, g in zip(f.loops, (grid[iu][iv], grid[iu][iv + 1], grid[iu + 1][iv + 1], grid[iu + 1][iv])):
                    l[uvl].uv = g[1]
    # cabinho curto
    if cabo:
        ang = rnd.uniform(0, 6.28); ln = rnd.uniform(0.006, 0.011)
        rings = []
        for iz in range(5):
            u = iz / 4
            c = Vector((0.0025 * math.cos(ang) * u * u, 0.0025 * math.sin(ang) * u * u, zz[0] + 0.0005 + ln * u))
            rad = 0.0017 * (1 - 0.25 * u)
            rings.append([bm.verts.new(c + Vector((rad * math.cos(b), rad * math.sin(b), 0))) for b in [2 * math.pi * q / 8 for q in range(8)]])
        for iz in range(4):
            for q in range(8):
                q2 = (q + 1) % 8
                f = bm.faces.new((rings[iz][q], rings[iz][q2], rings[iz + 1][q2], rings[iz + 1][q]))
                f.material_index = 2
                for l, uv_ in zip(f.loops, ((0.45, iz / 4 * 0.3), (0.55, iz / 4 * 0.3), (0.55, (iz + 1) / 4 * 0.3), (0.45, (iz + 1) / 4 * 0.3))):
                    l[uvl].uv = uv_
        cap = bm.faces.new(rings[-1]); cap.material_index = 2
        for l in cap.loops:
            l[uvl].uv = (0.5, 0.3)
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me); bm.free()
    me.materials.append(M["pele"]); me.materials.append(M["corte"]); me.materials.append(M["folha"])
    for p in me.polygons:
        p.use_smooth = p.material_index != 1
    return me
