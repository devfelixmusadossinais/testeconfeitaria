# Chantilly (tampa plana + conchinhas na borda) e barbante com laço. Requer config.py.
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix


def _lin(c):
    c = np.asarray(c, float) / 255.0
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1.0,)


def mat_flat(name, srgb_col, rough, metal=0.0, double=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    p.inputs["Base Color"].default_value = _lin(srgb_col)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    m.use_backface_culling = not double
    return m


# ---------------- chantilly ----------------
COR_CHANTILLY = (130, 106, 93)  # r3: alvo foto 226,187,168 (#E2BBA8); calibrado no render
_OLD_CH2 = (190, 148, 130)  # foto 228,189,172 compensada pela luz do render padrão (~1,6x em linear);  # mediana do chantilly da foto (p25 222,182,164; p75 232,195,178)
_OLD_CH = (206, 146, 124)   # salmão da foto (mediana 228,189,172 já com luz forte; base mais escura)


def tampa(M, z):
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=R * 0.985)
    for v in bm.verts:
        v.co.z = z
    me = bpy.data.meshes.new("chantilly_topo"); bm.to_mesh(me); bm.free()
    me.materials.append(M)
    o = bpy.data.objects.new("chantilly_topo", me); bpy.context.scene.collection.objects.link(o)
    return o


def concha(nome, M, n_total, twist0=0.0, NS=34, NB=48):
    """uma conchinha de bico pitanga, ao longo da borda, começando em theta=0 (frente = -Y)."""
    esp = 2 * math.pi / n_total
    span = esp * 1.6
    # foto: bicos de ~2,5 cm, ~25 na volta, passando ~0,5 cm da borda e caindo um pouco pela lateral
    A = 0.0102 * K
    rc = R - 0.0065 * K
    bm = bmesh.new()
    rows = []
    for i in range(NS + 1):
        s = i / NS
        # conchinha da foto: cabeça redonda e larga, cauda longa que some sob a próxima
        if s < 0.30:
            a = A * math.sin(0.5 * math.pi * s / 0.30) ** 0.40
        else:
            a = A * (0.08 + 0.92 * ((1 - s) / 0.70) ** 1.35)
        a = max(a, A * 0.02)
        th = -math.pi / 2 + span * s
        c = Vector((rc * math.cos(th), rc * math.sin(th), 0))
        nrm = Vector((math.cos(th), math.sin(th), 0))
        zc = H + 0.22 * a
        tw = twist0 + 3.0 * s
        ring = []
        for j in range(NB):
            b = 2 * math.pi * j / NB
            rho = 1 + 0.14 * (0.5 + 0.5 * math.cos(10 * (b + tw))) ** 1.5
            p = c + nrm * (a * rho * math.cos(b)) + Vector((0, 0, zc + 0.62 * a * rho * math.sin(b)))
            rr = math.hypot(p.x, p.y)
            if rr > R:
                p.z -= (rr - R) * 0.8
                p.z = max(p.z, H - 0.0065 * K)
            else:
                p.z = max(p.z, H - 0.0015 * K)
            ring.append(bm.verts.new(p))
        rows.append(ring)
    for i in range(NS):
        for j in range(NB):
            j2 = (j + 1) % NB
            bm.faces.new((rows[i][j], rows[i][j2], rows[i + 1][j2], rows[i + 1][j]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(M)
    return me


def borda_conchas(M, n=24):
    mes = [concha("concha_a", M, n, 0.0), concha("concha_b", M, n, 0.35)]
    objs = []
    for i in range(n):
        o = bpy.data.objects.new(f"concha_{i:02d}", mes[i % 2])   # instâncias (malha compartilhada)
        o.rotation_euler = (0, 0, 2 * math.pi * i / n + 0.06)
        bpy.context.scene.collection.objects.link(o)
        objs.append(o)
    return objs


# ---------------- barbante ----------------
def _frames(path):
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    N = np.zeros_like(T)
    n0 = np.cross(T[0], [0, 0, 1.0])
    if np.linalg.norm(n0) < 1e-6:
        n0 = np.cross(T[0], [1.0, 0, 0])
    N[0] = n0 / np.linalg.norm(n0)
    for i in range(1, len(T)):
        v = np.cross(T[i - 1], T[i]); s = np.linalg.norm(v)
        if s < 1e-9:
            N[i] = N[i - 1]
        else:
            ang = math.asin(min(1, s)); v /= s; k = N[i - 1]
            N[i] = k * math.cos(ang) + np.cross(v, k) * math.sin(ang) + v * np.dot(v, k) * (1 - math.cos(ang))
    return T, N, np.cross(T, N)


def _reamostra(path, passo):
    path = np.asarray(path, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    n = max(4, int(s[-1] / passo))
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, path[:, k]) for k in range(3)], 1)


def cordao(bm, path, passo=0.0022, r_cord=0.0011, pitch=0.0085, fase=0.0, seg=5):
    """barbante de 2 fios de juta torcidos + 1 fio dourado fino."""
    path = _reamostra(path, passo * K)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    T, N, B = _frames(path)
    rc = r_cord * K
    for k, (ro, rs, mi, sg) in enumerate(((0.55 * rc, 0.62 * rc, 0, seg), (0.55 * rc, 0.62 * rc, 0, seg), (0.62 * rc, 0.22 * rc, 1, 4))):
        rows = []
        for i in range(len(path)):
            a = 2 * math.pi * (k / 2.0 if k < 2 else 0.25) + 2 * math.pi * s[i] / (pitch * K) + fase
            c = path[i] + ro * (math.cos(a) * N[i] + math.sin(a) * B[i])
            rows.append([bm.verts.new(Vector(c + rs * (math.cos(2 * math.pi * q / sg) * N[i] + math.sin(2 * math.pi * q / sg) * B[i])))
                         for q in range(sg)])
        for i in range(len(path) - 1):
            for q in range(sg):
                q2 = (q + 1) % sg
                f = bm.faces.new((rows[i][q], rows[i][q2], rows[i + 1][q2], rows[i + 1][q]))
                f.material_index = mi


def barbante(Rb, z_no, x_no=0.003):
    """Rb = raio da superfície onde o barbante encosta. Laço na frente (-Y)."""
    rc = 0.0011 * K
    Rp = Rb + rc
    bm = bmesh.new()
    th_no = -math.pi / 2 + x_no / Rp

    def cil(x, z, lift=0.0):
        th = -math.pi / 2 + x / Rp
        return (math.cos(th) * (Rp + lift), math.sin(th) * (Rp + lift), z)

    # 3 voltas, cada uma sai do nó e volta a ele, com alturas diferentes atrás
    for k, (dz, ph) in enumerate(((0.012, 0.0), (0.0035, 1.3), (-0.006, 2.1))):
        pts = []
        for u in np.linspace(0, 1, 500):
            th = th_no + 2 * math.pi * u
            w = math.sin(math.pi * u) ** 0.6
            z = z_no + K * (dz * w + 0.0024 * math.sin(3 * th + ph) * w)
            rr = Rp + 0.0004 * K * math.sin(7 * th + ph)
            pts.append((rr * math.cos(th), rr * math.sin(th), z))
        cordao(bm, pts, fase=k * 1.1)
    # laço: duas alças + duas pontas compridas (coordenadas na frente: x lateral, z altura)
    def alca(sinal, comp, alt, queda):
        pts = []
        for t in np.linspace(0, 2 * math.pi, 90):
            x = x_no + sinal * comp * (0.5 - 0.5 * math.cos(t))
            z = z_no + alt * math.sin(t) * (0.6 + 0.4 * math.cos(t * 0.5)) - queda * (0.5 - 0.5 * math.cos(t))
            lift = (0.0025 + 0.004 * math.sin(t / 2)) * K
            pts.append(cil(x, z, lift))
        return pts
    cordao(bm, alca(-1, 0.042 * K, 0.013 * K, -0.014 * K), fase=0.3)   # alça esquerda subindo
    cordao(bm, alca(1, 0.046 * K, 0.011 * K, 0.024 * K), fase=1.7)     # alça direita caindo
    # pontas: uma desce quase reta, outra desce em diagonal para a esquerda
    for (x1, z1, curva, fs) in ((0.012 * K, 0.006 * K, 0.006 * K, 2.2), (-0.075 * K, 0.010 * K, -0.010 * K, 0.9)):
        pts = []
        for u in np.linspace(0, 1, 120):
            x = x_no + (x1 - x_no) * u + curva * math.sin(math.pi * u)
            z = z_no + (z1 - z_no) * (u ** 0.9)
            pts.append(cil(x, z, (0.0030 * (1 - u) + 0.0012) * K))
        cordao(bm, pts, fase=fs)
        # fiapos soltos na ponta (juta desfiada)
        end = Vector(pts[-1]); dirv = (Vector(pts[-1]) - Vector(pts[-6])).normalized()
        for q in range(6):
            a = 2 * math.pi * q / 6
            off = Vector((math.cos(a), 0.3 * math.sin(a), math.sin(a))) * 0.0018 * K
            fp = [end + dirv * (0.004 * K * t) + off * t for t in np.linspace(0, 1, 6)]
            fp = [tuple(p) for p in fp]
            path = _reamostra(fp, 0.0008 * K)
            T, N, B = _frames(path)
            rows = [[bm.verts.new(Vector(path[i] + 0.00025 * K * (math.cos(2 * math.pi * j / 3) * N[i] + math.sin(2 * math.pi * j / 3) * B[i]))) for j in range(3)] for i in range(len(path))]
            for i in range(len(path) - 1):
                for j in range(3):
                    f = bm.faces.new((rows[i][j], rows[i][(j + 1) % 3], rows[i + 1][(j + 1) % 3], rows[i + 1][j])); f.material_index = 0
    # nó
    g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    Tm = Matrix.Translation(cil(x_no, z_no, 0.0032 * K)) @ Matrix.Rotation(th_no + math.pi / 2, 4, 'Z') @ Matrix.Diagonal((0.0062 * K, 0.0045 * K, 0.0050 * K, 1))
    bmesh.ops.transform(bm, matrix=Tm, verts=g["verts"])
    me = bpy.data.meshes.new("barbante"); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat_flat("barbante_juta", (148, 110, 70), 0.9))
    me.materials.append(mat_flat("barbante_fio_dourado", (190, 145, 70), 0.45, metal=1.0))
    o = bpy.data.objects.new("barbante", me); bpy.context.scene.collection.objects.link(o)
    return o


# ---------------- rodada 3: bicos da foto ----------------
# Foto (recorte ampliado): ~8 bicos visíveis na metade da frente -> 18 na volta. Bico pitanga aberto,
# em forma de concha alta com cabeça redonda e cauda que some sob o próximo; estrias finas e curvas
# (8 pontas torcidas); cada um passa ~4 mm da borda e desce ~1 cm pela lateral; ~1,2 cm acima da massa.
def bico(nome, M, n_total, twist0=0.0, esc=1.0, NS=50, NB=110, NR=11):
    esp = 2 * math.pi / n_total
    span = esp * 1.60
    A = 0.0122 * K * esc
    rc = R - 0.0068 * K
    bm = bmesh.new()
    rows = []
    for i in range(NS + 1):
        s = i / NS
        if s < 0.34:
            a = A * math.sin(0.5 * math.pi * s / 0.34) ** 0.42
        else:
            a = A * (0.30 + 0.70 * ((1 - s) / 0.66) ** 1.4)
        if s > 0.90:
            a *= math.sqrt(max(0.0, 1 - ((s - 0.90) / 0.10) ** 2)) * 0.97 + 0.03   # cauda arredondada
        a = max(a, A * 0.02)
        th = -math.pi / 2 + span * s
        rcs = rc - 0.0012 * K * math.sin(math.pi * s)          # leve curva em "C" para dentro
        c = Vector((rcs * math.cos(th), rcs * math.sin(th), 0))
        nrm = Vector((math.cos(th), math.sin(th), 0))
        zc = H + 0.12 * a
        tw = twist0 + 1.7 * s
        ring = []
        for j in range(NB):
            b = 2 * math.pi * j / NB
            rho = 0.90 + 0.24 * (0.5 + 0.5 * math.cos(NR * (b + tw))) ** 1.6
            p = c + nrm * (a * rho * math.cos(b)) + Vector((0, 0, zc + 0.80 * a * rho * math.sin(b)))
            rr = math.hypot(p.x, p.y)
            if rr > R:
                p.z -= (rr - R) * 1.5
                p.z = max(p.z, H - 0.014 * K)
            else:
                p.z = max(p.z, H - 0.0015 * K)
            ring.append(bm.verts.new(p))
        rows.append(ring)
    for i in range(NS):
        for j in range(NB):
            j2 = (j + 1) % NB
            bm.faces.new((rows[i][j], rows[i][j2], rows[i + 1][j2], rows[i + 1][j]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(M)
    return me


def borda_bicos(M, n=20):
    mes = [bico("bico_a", M, n, 0.0, 1.0), bico("bico_b", M, n, 0.25, 0.96), bico("bico_c", M, n, 0.5, 1.03)]
    objs = []
    for i in range(n):
        o = bpy.data.objects.new(f"bico_{i:02d}", mes[(i * 2) % 3])
        o.rotation_euler = (0, 0, 2 * math.pi * i / n + 0.05 + 0.03 * math.sin(i * 2.3))
        bpy.context.scene.collection.objects.link(o)
        objs.append(o)
    return objs
