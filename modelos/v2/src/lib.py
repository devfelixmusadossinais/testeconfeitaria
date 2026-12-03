# Biblioteca comum para gerar os modelos v2 (Blender 5.x, headless).
# Tudo é construído por código: geometria limpa + materiais procedurais que são
# "assados" (bake) em texturas pequenas para o glTF.
import bpy, bmesh, math, os, random, tempfile
from mathutils import Vector, Matrix, Euler, Quaternion, noise

TAU = math.tau
BAKE_DIR = os.path.join(tempfile.gettempdir(), "confeitaria_bake")
os.makedirs(BAKE_DIR, exist_ok=True)
BAKE = {}  # nome do material -> {"color": socket, "normal": bool}


# ---------------------------------------------------------------- cena
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    return sc


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_from_bm(name, bm, mats=None, smooth=True):
    if smooth:
        for f in bm.faces:
            f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    for m in (mats or []):
        me.materials.append(m)
    return link(ob)


def select_only(objs):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def join(objs, name):
    select_only(objs)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob


def apply_transform(ob):
    select_only([ob])
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def instance(src, loc, rot=(0, 0, 0), scale=1.0, name=None):
    ob = src.copy()  # compartilha a malha (vira 1 mesh no glTF)
    ob.name = name or src.name
    ob.location = loc
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = rot if isinstance(rot, Quaternion) else Euler(rot).to_quaternion()
    ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return link(ob)


# ---------------------------------------------------------------- perfis 2D
def fillet(pts, rad, n=5):
    """Arredonda os cantos internos de uma polilinha 2D (r, z)."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        a, b = (p0 - p1), (p2 - p1)
        la, lb = a.length, b.length
        r = min(rad, la * 0.45, lb * 0.45)
        if r < 1e-6:
            out.append(pts[i]); continue
        a.normalize(); b.normalize()
        s, e = p1 + a * r, p1 + b * r
        for k in range(n + 1):
            t = k / n
            # bezier quadrática s -> p1 -> e
            q = s * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + e * t * t
            out.append((q.x, q.y))
    out.append(pts[-1])
    return out


def lathe_bm(profile, segs=96, rot0=0.0):
    """Sólido de revolução em torno de Z. profile = [(r, z)] de baixo p/ cima."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    rings = []
    for (r, z) in profile:
        if r < 1e-7:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(rot0 + TAU * i / segs), r * math.sin(rot0 + TAU * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return bm


def jitter(bm, amp, freq, seed=0.0, axis_mask=(1, 1, 1), radial_only=False):
    """Deforma levemente os vértices com ruído (aspecto feito à mão)."""
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    for v in bm.verts:
        n = noise.noise(v.co * freq + off)
        if radial_only:
            d = Vector((v.co.x, v.co.y, 0))
            if d.length > 1e-6:
                v.co += d.normalized() * n * amp
        else:
            v.co += Vector((v.normal.x * axis_mask[0], v.normal.y * axis_mask[1], v.normal.z * axis_mask[2])) * n * amp
    bm.normal_update()


# ---------------------------------------------------------------- formas
def kiss_bm(R=0.03, H=0.045, points=8, ridge=0.22, twist=1.2, rings=16, segs=48,
            lean=0.0, stretch=1.0, bulge=0.15, curl=0.0):
    """Bico de confeitar (bico pitanga/estrela): seção em estrela, afina e torce."""
    bm = bmesh.new()
    rows = []
    for k in range(rings + 1):
        t = k / rings
        rp = R * max(0.0, 1 - t ** 1.25) ** 0.85 * (1 + bulge * math.sin(math.pi * min(1, t * 1.2)))
        z = H * t
        cx = lean * H * t * t + curl * H * max(0, t - 0.6) ** 2 * 6
        if k == rings:
            rows.append([bm.verts.new((cx, 0, z))])
            continue
        row = []
        for i in range(segs):
            ph = TAU * i / segs
            rr = rp * (1 + ridge * (1 - 0.55 * t) * math.cos(points * (ph + twist * t)))
            row.append(bm.verts.new((cx + rr * math.cos(ph) * stretch, rr * math.sin(ph), z)))
        rows.append(row)
    base = bm.verts.new((0, 0, 0))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((base, rows[0][j], rows[0][i]))
    for a, b in zip(rows, rows[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            if len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return bm


def strawberry_profile(L=0.11, Rmax=0.046, n=26):
    pts = []
    for k in range(n + 1):
        t = k / n
        r = Rmax / 0.80 * (t ** 0.62) * max(0.0, 1 - t ** 7) ** 0.5
        if k == 0 or k == n:
            r = 0.0
        pts.append((r, L * t))
    return pts


def strawberry_body_bm(L=0.11, Rmax=0.046, segs=40, seed=1.0):
    bm = lathe_bm(strawberry_profile(L, Rmax), segs)
    # leve achatamento lateral + irregularidade orgânica
    for v in bm.verts:
        v.co.x *= 1.04
        v.co.y *= 0.96
    jitter(bm, 0.0035, 22.0, seed)
    return bm


def calyx_bm(R=0.04, n=7, seed=2.0, z0=0.0, zsurf=None):
    """Sépalas verdes (folhinhas) + cabinho. zsurf(d): altura da fruta no raio d."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    for i in range(n):
        a = TAU * i / n + rnd.uniform(-0.15, 0.15)
        L = R * rnd.uniform(0.8, 1.1)
        steps = 7
        left, right = [], []
        lift = rnd.uniform(0.002, 0.008)
        for s in range(steps + 1):
            t = s / steps
            w = 0.011 * math.sin(math.pi * min(1, t * 1.0 + 0.06)) * (1 - 0.3 * t) + 0.0006
            d = L * t
            if zsurf:
                z = zsurf(d) + 0.0022 + lift * t ** 2.5
            else:
                z = z0 + 0.003 + 0.010 * t - 0.022 * t * t
            c = Vector((math.cos(a) * d, math.sin(a) * d, z))
            pv = Vector((-math.sin(a), math.cos(a), 0)) * w
            left.append(bm.verts.new(c + pv))
            right.append(bm.verts.new(c - pv))
        for s in range(steps):
            bm.faces.new((left[s], right[s], right[s + 1], left[s + 1]))
    # cabinho
    st = lathe_bm([(0, 0), (0.0035, 0), (0.0035, 0.018), (0.0025, 0.024), (0, 0.024)], 10)
    for v in st.verts:
        v.co.z += z0
        v.co.x += 0.002 * v.co.z / 0.024
    me = bpy.data.meshes.new("tmp"); st.to_mesh(me); st.free()
    bm.from_mesh(me); bpy.data.meshes.remove(me)
    bm.normal_update()
    return bm


def sweep_bm(pts, rfun, segs=9, closed=False, twist=0.0, lobes=0, lobe_amt=0.0,
             flat=1.0, normal_hint=None, caps=True):
    """Tubo ao longo de pts. rfun(t)->raio. lobes/twist: corda torcida (barbante)."""
    n = len(pts)
    P = [Vector(p) for p in pts]
    T = []
    for i in range(n):
        if closed:
            d = P[(i + 1) % n] - P[i - 1]
        else:
            d = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
        T.append(d.normalized())
    # frames por transporte paralelo
    if normal_hint is not None:
        N = [ (Vector(normal_hint) - T[i] * T[i].dot(Vector(normal_hint))).normalized() for i in range(n)]
    else:
        up = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
        N = [(up - T[0] * T[0].dot(up)).normalized()]
        for i in range(1, n):
            v = N[-1] - T[i] * T[i].dot(N[-1])
            N.append(v.normalized())
    s = [0.0]
    for i in range(1, n):
        s.append(s[-1] + (P[i] - P[i - 1]).length)
    Ltot = s[-1] + ((P[0] - P[-1]).length if closed else 0)
    if closed and twist:
        k = max(1, round(twist * Ltot / TAU * (lobes or 1))) / (lobes or 1)
        twist = k * TAU / Ltot
    bm = bmesh.new()
    rings = []
    for i in range(n):
        B = T[i].cross(N[i])
        t = i / (n - 1) if not closed else i / n
        r = rfun(t)
        fl = flat(t) if callable(flat) else flat
        ring = []
        for j in range(segs):
            ph = TAU * j / segs
            rr = r * (1 + lobe_amt * math.cos(lobes * ph)) if lobes else r
            a = ph + twist * s[i]
            ring.append(bm.verts.new(P[i] + N[i] * (math.cos(a) * rr * fl) + B * (math.sin(a) * rr)))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], rings[0]))
    for a, b in pairs:
        for j in range(segs):
            k = (j + 1) % segs
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if caps and not closed:
        for ring, p in ((rings[0], P[0]), (rings[-1], P[-1])):
            c = bm.verts.new(p)
            for j in range(segs):
                k = (j + 1) % segs
                try:
                    bm.faces.new((ring[j], ring[k], c))
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return bm


# ---------------------------------------------------------------- materiais
def principled(mat):
    nt = mat.node_tree
    for n in nt.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            return n
    out = None
    for n in nt.nodes:
        if n.type == 'OUTPUT_MATERIAL':
            out = n
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
    p = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(p.outputs[0], out.inputs['Surface'])
    return p


def new_mat(name, color=(1, 1, 1), rough=0.5, metal=0.0, coat=0.0, coat_rough=0.05,
            sss=0.0, sss_radius=(0.5, 0.25, 0.15), spec=0.5, double=False):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    p = principled(m)
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = coat_rough
    p.inputs['Subsurface Weight'].default_value = sss
    p.inputs['Subsurface Radius'].default_value = sss_radius
    p.inputs['Subsurface Scale'].default_value = 0.01
    p.inputs['Specular IOR Level'].default_value = spec
    m.use_backface_culling = not double
    m.diffuse_color = (*color, 1)
    return m


class NB:
    """Ajudante curto para montar nós."""
    def __init__(s, mat):
        s.mat = mat
        s.nt = mat.node_tree
        s.p = principled(mat)

    def node(s, typ, *args, **kw):
        nd = s.nt.nodes.new(typ)
        for k, v in kw.items():
            if k.startswith('_'):
                setattr(nd, k[1:], v)
        for i, v in enumerate(args):
            s.set(nd.inputs[i], v)
        for k, v in kw.items():
            if not k.startswith('_'):
                s.set(nd.inputs[k], v)
        return nd

    def set(s, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            s.nt.links.new(v, sock)
        else:
            sock.default_value = v

    def coord(s, kind='Object'):
        return s.node('ShaderNodeTexCoord').outputs[kind]

    def math(s, op, a, b=0.0, c=0.0, clamp=False):
        nd = s.node('ShaderNodeMath', _operation=op, _use_clamp=clamp)
        s.set(nd.inputs[0], a); s.set(nd.inputs[1], b); s.set(nd.inputs[2], c)
        return nd.outputs[0]

    def vmath(s, op, a, b=(0, 0, 0)):
        nd = s.node('ShaderNodeVectorMath', _operation=op)
        s.set(nd.inputs[0], a); s.set(nd.inputs[1], b)
        return nd.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else nd.outputs['Vector']

    def sep(s, v):
        nd = s.node('ShaderNodeSeparateXYZ'); s.set(nd.inputs[0], v)
        return nd.outputs

    def noise(s, v, scale, detail=3.0, rough=0.5, distort=0.0):
        nd = s.node('ShaderNodeTexNoise', Vector=v, Scale=scale, Detail=detail, Roughness=rough, Distortion=distort)
        return nd.outputs['Fac']

    def voronoi(s, v, scale, rnd=1.0, feature='F1'):
        nd = s.node('ShaderNodeTexVoronoi', _feature=feature, Vector=v, Scale=scale, Randomness=rnd)
        return nd

    def ramp(s, fac, stops):
        nd = s.node('ShaderNodeValToRGB')
        s.set(nd.inputs[0], fac)
        el = nd.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (pos, col) in zip(el, stops):
            e.position = pos
            e.color = (*col, 1) if len(col) == 3 else col
        return nd.outputs['Color']

    def maprange(s, v, a, b, c=0.0, d=1.0, interp='SMOOTHSTEP'):
        nd = s.node('ShaderNodeMapRange', _interpolation_type=interp)
        s.set(nd.inputs['Value'], v); nd.inputs['From Min'].default_value = a; nd.inputs['From Max'].default_value = b
        nd.inputs['To Min'].default_value = c; nd.inputs['To Max'].default_value = d
        return nd.outputs['Result']

    def mix(s, fac, a, b):
        nd = s.node('ShaderNodeMix', _data_type='RGBA')
        s.set(nd.inputs[0], fac); s.set(nd.inputs[6], a if not isinstance(a, tuple) or len(a) == 4 else (*a, 1))
        s.set(nd.inputs[7], b if not isinstance(b, tuple) or len(b) == 4 else (*b, 1))
        return nd.outputs[2]

    def bump(s, height, strength=0.5, distance=0.002):
        nd = s.node('ShaderNodeBump', Strength=strength, Distance=distance, Height=height)
        return nd.outputs['Normal']

    def finish(s, color, normal=None, rough=None):
        s.set(s.p.inputs['Base Color'], color)
        if normal is not None:
            s.set(s.p.inputs['Normal'], normal)
        if rough is not None:
            s.set(s.p.inputs['Roughness'], rough)
        BAKE[s.mat.name] = {"color": color, "normal": normal is not None}


# ---------------------------------------------------------------- materiais procedurais
def mat_strawberry(name="morango", L=0.11):
    m = new_mat(name, (0.5, 0.02, 0.02), rough=0.34, coat=0.15, coat_rough=0.2, sss=0.15, sss_radius=(0.9, 0.15, 0.1))
    b = NB(m)
    co = b.coord()
    z = b.sep(co)['Z']
    tz = b.math('DIVIDE', z, L)
    # cor base: ponta mais escura, ombro mais claro e alaranjado perto das sépalas
    n1 = b.noise(co, 30.0, 4, 0.6)
    tzn = b.math('ADD', tz, b.math('MULTIPLY', b.math('SUBTRACT', n1, 0.5), 0.18))
    base = b.ramp(tzn, [(0.0, (0.30, 0.008, 0.012)), (0.35, (0.48, 0.012, 0.016)), (0.80, (0.62, 0.035, 0.03)), (0.93, (0.66, 0.08, 0.05)), (1.0, (0.70, 0.18, 0.09))])
    # sementes num padrão uniforme sobre a superfície: Voronoi 2D em coordenadas cilíndricas
    xyz = b.sep(co)
    ang = b.math('ARCTAN2', xyz['Y'], xyz['X'])
    cyl = b.node('ShaderNodeCombineXYZ')
    b.set(cyl.inputs[0], b.math('MULTIPLY', ang, 34 / TAU))
    b.set(cyl.inputs[1], b.math('DIVIDE', z, 0.0088))
    vor = b.node('ShaderNodeTexVoronoi', _voronoi_dimensions='2D', _feature='F1', Vector=cyl.outputs[0], Scale=1.0, Randomness=0.55)
    d = vor.outputs['Distance']
    topfade = b.maprange(tz, 0.95, 0.86)
    seed_m = b.math('MULTIPLY', b.maprange(d, 0.19, 0.12), topfade)   # 1 dentro da semente
    pit_m = b.math('MULTIPLY', b.maprange(d, 0.38, 0.15), topfade)    # covinha ao redor
    seedcol = b.mix(b.maprange(vor.outputs['Color'], 0.0, 1.0), (0.78, 0.55, 0.18), (0.55, 0.32, 0.08))
    col = b.mix(b.math('MULTIPLY', pit_m, 0.35), base, (0.16, 0.004, 0.008))
    col = b.mix(seed_m, col, seedcol)
    h = b.math('ADD', b.math('MULTIPLY', pit_m, -1.0), b.math('MULTIPLY', seed_m, 0.9))
    nrm = b.bump(h, 0.55, 0.0025)
    b.finish(col, nrm)
    return m


def mat_strawberry_cut(name="morango_corte", L=0.11, Rmax=0.046):
    m = new_mat(name, (0.8, 0.2, 0.18), rough=0.38, coat=0.12, coat_rough=0.25, sss=0.2, sss_radius=(0.9, 0.2, 0.15))
    b = NB(m)
    co = b.coord()
    xyz = b.sep(co)
    # distância "elíptica" ao miolo (miolo alongado no eixo Z)
    zc = b.math('DIVIDE', b.math('SUBTRACT', xyz['Z'], L * 0.6), L * 0.62)
    xr = b.math('DIVIDE', xyz['X'], Rmax * 1.0)
    rho = b.math('SQRT', b.math('ADD', b.math('MULTIPLY', xr, xr), b.math('MULTIPLY', zc, zc)))
    nz = b.noise(co, 60.0, 3, 0.5)
    rho = b.math('ADD', rho, b.math('MULTIPLY', b.math('SUBTRACT', nz, 0.5), 0.10))
    # miolo claro alongado (estreito em X, comprido em Z)
    core_m = b.maprange(b.math('SQRT', b.math('ADD', b.math('MULTIPLY', b.math('MULTIPLY', xr, 3.2), b.math('MULTIPLY', xr, 3.2)), b.math('MULTIPLY', zc, zc))), 0.75, 0.35)
    # fibras finas e discretas saindo do miolo
    ang = b.math('ARCTAN2', xr, zc)
    wn = b.noise(co, 25.0, 2, 0.5)
    stri = b.math('SINE', b.math('ADD', b.math('MULTIPLY', ang, 22.0), b.math('MULTIPLY', wn, 4.0)))
    stri = b.math('MULTIPLY', b.maprange(stri, 0.86, 1.0), b.maprange(rho, 0.25, 0.8, 0.0, 0.22))
    flesh = b.ramp(rho, [(0.0, (0.72, 0.16, 0.12)), (0.55, (0.66, 0.06, 0.05)), (0.82, (0.55, 0.02, 0.025)), (0.95, (0.38, 0.008, 0.012))])
    col = b.mix(b.math('MULTIPLY', core_m, 0.75), flesh, (0.82, 0.45, 0.38))
    col = b.mix(stri, col, (0.85, 0.5, 0.42))
    h = b.math('MULTIPLY', nz, 0.6)
    nrm = b.bump(h, 0.25, 0.002)
    b.finish(col, nrm)
    return m


def mat_sponge(name="massa", base=(0.19, 0.052, 0.036), dark=(0.085, 0.022, 0.016), cream=(0.74, 0.64, 0.56), smear=0.26):
    m = new_mat(name, base, rough=0.88)
    b = NB(m)
    co = b.coord()
    n_big = b.noise(co, 9.0, 3, 0.55)
    n_fine = b.noise(co, 180.0, 3, 0.7)
    col = b.ramp(b.math('ADD', b.math('MULTIPLY', n_big, 0.5), b.math('MULTIPLY', n_fine, 0.5)), [(0.28, dark), (0.5, base), (0.72, tuple(min(1, c * 1.5) for c in base))])
    pores = b.voronoi(co, 320.0, 1.0)
    pm = b.maprange(pores.outputs['Distance'], 0.36, 0.14)
    pm = b.math('MULTIPLY', pm, b.maprange(b.noise(co, 40.0, 2), 0.35, 0.6))
    col = b.mix(b.math('MULTIPLY', pm, 0.85), col, tuple(c * 0.3 for c in dark))
    # creme raspado na lateral (naked cake): manchas esticadas na horizontal
    sc = b.vmath('MULTIPLY', co, (16.0, 16.0, 70.0))
    sm = b.noise(sc, 1.0, 5, 0.6, 0.4)
    smm = b.maprange(sm, 0.58, 0.72, 0.0, smear)
    smm = b.math('MULTIPLY', smm, b.maprange(b.noise(co, 6.0, 2), 0.35, 0.6))
    col = b.mix(smm, col, cream)
    h = b.math('SUBTRACT', b.math('MULTIPLY', n_fine, 0.6), b.math('MULTIPLY', pm, 1.0))
    h = b.math('ADD', h, b.math('MULTIPLY', smm, 0.6))
    nrm = b.bump(h, 0.85, 0.0025)
    b.finish(col, nrm)
    return m


def mat_cream(name="creme", color=(0.86, 0.83, 0.76), rough=0.5, var=0.06, scale=40.0):
    m = new_mat(name, color, rough=rough, sss=0.1, sss_radius=(0.6, 0.5, 0.4))
    b = NB(m)
    co = b.coord()
    sc = b.vmath('MULTIPLY', co, (1.0, 1.0, 3.0))
    n = b.noise(sc, scale, 4, 0.6)
    lo = tuple(max(0, c - var) for c in color)
    col = b.ramp(n, [(0.3, lo), (0.7, color)])
    nrm = b.bump(n, 0.5, 0.004)
    b.finish(col, nrm)
    return m


def mat_leaf(name="folha"):
    m = new_mat(name, (0.06, 0.20, 0.025), rough=0.55, sss=0.1, sss_radius=(0.2, 0.6, 0.1), double=True)
    b = NB(m)
    co = b.coord()
    n = b.noise(co, 90.0, 3, 0.6)
    col = b.ramp(n, [(0.3, (0.035, 0.12, 0.015)), (0.7, (0.10, 0.28, 0.04))])
    b.finish(col)
    return m


def make_strawberries(prefix="morango", L=0.115, R=0.048, seed=3.0, tex=1024, ntex=512):
    """Devolve (inteiro, metade): malhas-mestras com textura assada, para instanciar."""
    prof = strawberry_profile(L, R)
    top = [(r, z) for (r, z) in prof if z > L * 0.6]

    def zsurf(d):
        for (r0, z0), (r1, z1) in zip(top, top[1:]):
            if r1 <= d <= r0:
                k = (d - r1) / max(1e-9, r0 - r1)
                return z1 + (z0 - z1) * k
        return top[0][1]

    m_skin = mat_strawberry(prefix + "_pele", L)
    m_leaf = mat_leaf(prefix + "_folha")
    m_cut = mat_strawberry_cut(prefix + "_corte", L, R)
    body = mesh_from_bm(prefix + "_inteiro", strawberry_body_bm(L, R, 40, seed), [m_skin])
    cal = mesh_from_bm(prefix + "_cal", calyx_bm(R * 1.0, 7, seed, z0=L * 0.985, zsurf=zsurf), [m_leaf])
    whole = join([body, cal], prefix + "_inteiro")
    smart_uv(whole, 0.006)
    bake(whole, tex, ntex, name=prefix + "_inteiro")
    # metade
    bm = strawberry_body_bm(L, R, 40, seed)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_inner=True)
    before = set(bm.faces)
    bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)
    new = [f for f in bm.faces if f not in before]
    for f in bm.faces:
        f.smooth = True
    for f in new:
        f.material_index = 1
    tri = bmesh.ops.triangulate(bm, faces=new)
    for f in bm.faces:
        if f.material_index == 1:
            f.smooth = False
            for e in f.edges:
                if any(lf.material_index == 0 for lf in e.link_faces):
                    e.smooth = False
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    half = mesh_from_bm(prefix + "_metade", bm, [m_skin, m_cut], smooth=False)
    smart_uv(half, 0.006)
    bake(half, tex, ntex, name=prefix + "_metade", props={"Roughness": 0.45, "Coat Weight": 0.08})
    return whole, half


# ---------------------------------------------------------------- UV, bake e troca de material
def smart_uv(ob, margin=0.01, angle=66):
    select_only([ob])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def use_gpu(sc):
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
                devs = [d for d in prefs.devices if d.type == kind]
                if devs:
                    for d in prefs.devices:
                        d.use = d.type == kind
                    sc.cycles.device = 'GPU'
                    print("Cycles device:", kind)
                    return
            except Exception:
                pass
    except Exception as e:
        print("GPU indisponivel", e)
    sc.cycles.device = 'CPU'


def basis_quat(z_dir, y_dir):
    """Rotação que leva o eixo local Z para z_dir e (aprox.) Y para y_dir."""
    z = Vector(z_dir).normalized()
    y = Vector(y_dir)
    y = (y - z * z.dot(y)).normalized()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed().to_quaternion()


def bake(ob, size=1024, normal_size=None, samples=4, name=None, props=None):
    """Assa a cor (via emissão) e a normal (bump) do material procedural de ob
    em imagens e troca o material por um Principled com texturas."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    use_gpu(sc)
    sc.cycles.samples = samples
    mats = list(ob.data.materials)
    mat = mats[0]
    select_only([ob])
    res = {}
    base = name or mat.name
    img = bpy.data.images.new(f"{base}_cor", size, size, alpha=False)
    want_n = any(BAKE.get(m.name, {}).get("normal") for m in mats)
    nimg = None
    if want_n:
        ns = normal_size or size
        nimg = bpy.data.images.new(f"{base}_normal", ns, ns, alpha=False)
        nimg.colorspace_settings.name = 'Non-Color'
    st = []
    for m in mats:
        nt = m.node_tree
        p = principled(m)
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
        nt.nodes.active = tn
        em = nt.nodes.new('ShaderNodeEmission')
        info = BAKE.get(m.name)
        if info:
            nt.links.new(info["color"], em.inputs['Color'])
        else:
            em.inputs['Color'].default_value = p.inputs['Base Color'].default_value
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        st.append((nt, p, out, tn, em))
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True)
    img.filepath_raw = os.path.join(BAKE_DIR, img.name + ".png"); img.file_format = 'PNG'; img.save()
    res["color"] = img
    for nt, p, out, tn, em in st:
        nt.links.new(p.outputs[0], out.inputs['Surface'])
        nt.nodes.remove(em)
    if nimg is not None:
        for nt, p, out, tn, em in st:
            tn.image = nimg
            nt.nodes.active = tn
        sc.cycles.samples = 1
        bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', margin=6, use_clear=True)
        nimg.filepath_raw = os.path.join(BAKE_DIR, nimg.name + ".png"); nimg.file_format = 'PNG'; nimg.save()
        res["normal"] = nimg
    for nt, p, out, tn, em in st:
        nt.nodes.remove(tn)
    p = principled(mat)
    # material final, só com o que o glTF entende
    fm = bpy.data.materials.new(base + "_gltf")
    try:
        fm.use_nodes = True
    except Exception:
        pass
    fp = principled(fm)
    for key in ('Roughness', 'Metallic', 'Coat Weight', 'Coat Roughness', 'Specular IOR Level', 'Subsurface Weight', 'Subsurface Radius', 'Subsurface Scale'):
        fp.inputs[key].default_value = p.inputs[key].default_value
    for key, val in (props or {}).items():
        fp.inputs[key].default_value = val
    ci = fm.node_tree.nodes.new('ShaderNodeTexImage'); ci.image = res["color"]
    fm.node_tree.links.new(ci.outputs['Color'], fp.inputs['Base Color'])
    if "normal" in res:
        ni = fm.node_tree.nodes.new('ShaderNodeTexImage'); ni.image = res["normal"]
        nm = fm.node_tree.nodes.new('ShaderNodeNormalMap')
        fm.node_tree.links.new(ni.outputs['Color'], nm.inputs['Color'])
        fm.node_tree.links.new(nm.outputs['Normal'], fp.inputs['Normal'])
    fm.use_backface_culling = all(m.use_backface_culling for m in mats)
    ob.data.materials.clear()
    ob.data.materials.append(fm)
    for poly in ob.data.polygons:
        poly.material_index = 0
    fm.name = base
    return fm


# ---------------------------------------------------------------- render
def studio(sc, floor_color=(0.97, 0.88, 0.88)):
    w = bpy.data.worlds.new("mundo")
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = [n for n in w.node_tree.nodes if n.type == 'BACKGROUND']
    bg = bg[0] if bg else w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs['Color'].default_value = (1.0, 0.86, 0.86, 1)
    bg.inputs['Strength'].default_value = 0.9
    # a câmera vê o fundo claro; a luz ambiente que chega no objeto é mais fraca (mais contraste)
    nt = w.node_tree
    out = [n for n in nt.nodes if n.type == 'OUTPUT_WORLD']
    out = out[0] if out else nt.nodes.new('ShaderNodeOutputWorld')
    bg2 = nt.nodes.new('ShaderNodeBackground')
    bg2.inputs['Color'].default_value = (1.0, 0.95, 0.94, 1)
    bg2.inputs['Strength'].default_value = 0.35
    lp = nt.nodes.new('ShaderNodeLightPath')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0])
    nt.links.new(bg2.outputs[0], mx.inputs[1])
    nt.links.new(bg.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    sc.world = w
    # chão que só recebe sombra (fundo continua liso)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=20)
    fl = mesh_from_bm("_chao", bm, [new_mat("_chao", floor_color, rough=0.8)])
    fl.location.z = -0.0005
    fl.is_shadow_catcher = True
    def light(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color
        ob = bpy.data.objects.new(name, ld); ob.location = loc
        d = Vector((0, 0, 0.25)) - Vector(loc)
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        link(ob)
    light("_key", (-1.6, -2.0, 2.6), 250, 1.6, (1.0, 0.97, 0.93))
    light("_fill", (2.2, -1.2, 1.2), 80, 2.5, (0.95, 0.96, 1.0))
    light("_rim", (0.6, 2.4, 1.9), 160, 1.2)


def render_views(prefix, target=(0, 0, 0.25), radius=0.65, res=900, samples=96, views=None):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    use_gpu(sc)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'
    try:
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.look = 'None'
    except Exception:
        pass
    cd = bpy.data.cameras.new("_cam"); cd.lens = 60
    cam = link(bpy.data.objects.new("_cam", cd))
    sc.camera = cam
    half = math.atan(cd.sensor_width / 2 / cd.lens)
    dist = radius / math.sin(half) * 1.02
    views = views or [("frente", 0, 8), ("45", 45, 30), ("topo", 0, 89.5)]
    tgt = Vector(target)
    for nm, az, el in views:
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = tgt + d * dist
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f"{prefix}_{nm}.png"
        bpy.ops.render.render(write_still=True)
        print("render:", sc.render.filepath)


def export_glb(path):
    for o in bpy.context.scene.objects:
        o.select_set(not o.name.startswith('_') and o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_image_format='JPEG',
                              export_jpeg_quality=88, export_materials='EXPORT',
                              export_texcoords=True, export_normals=True)
    print("GLB:", path, os.path.getsize(path))


def bbox_report(objs=None):
    objs = objs or [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('_')]
    mn = Vector((1e9,) * 3); mx = -mn
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    print("BBOX min", tuple(round(v, 4) for v in mn), "max", tuple(round(v, 4) for v in mx), "size", tuple(round(v, 4) for v in mx - mn))
    return mn, mx
