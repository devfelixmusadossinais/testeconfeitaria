import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise

H = 0.13        # altura do corpo
RM = 0.050      # raio máximo


def prof(t):
    # raio em função de t (0 = lado do cálice, 1 = ponta)
    t = min(max(t, 0.0), 1.0)
    return math.sin(math.pi * t ** 0.62) ** 0.85 * (1 - t) ** 0.15


_norm = max(prof(i / 200) for i in range(201))


def R(t):
    return RM * prof(t) / _norm


def mat(name, col, rough, coat=0.0, vcol=False, two=False, sss=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(p.outputs[0], out.inputs[0])
    p.inputs["Roughness"].default_value = rough
    p.inputs["Base Color"].default_value = col
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.12
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (0.6, 0.15, 0.1)
        p.inputs["Subsurface Scale"].default_value = 0.01
    if vcol:
        a = nt.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    m.use_backface_culling = False
    return m


M_BODY = mat("morango_corpo", (0.5, 0.02, 0.03, 1), 0.34, coat=0.22, vcol=True)
M_SEED = mat("morango_semente", (0.50, 0.30, 0.04, 1), 0.55)
M_LEAF = mat("morango_folha", (0.06, 0.20, 0.03, 1), 0.5, vcol=True)
M_CUT = mat("morango_corte", (0.8, 0.1, 0.1, 1), 0.5, coat=0.08, vcol=True)


def P(t, phi, rng_seed, bend):
    r = R(t)
    e = 1.0 + 0.07 * noise.noise(Vector((math.cos(phi) * 1.3 + rng_seed, math.sin(phi) * 1.3, t * 2.2)))
    z = H * (1 - t) - 0.007 * max(0.0, 1 - t / 0.10)
    x = r * math.cos(phi) * e + bend * t * t
    y = r * math.sin(phi) * (2 - e)
    return Vector((x, y, z))


_TS = [i / 400 * 0.34 for i in range(401)]
_RZ = [(R(t), H * (1 - t) - 0.007 * max(0.0, 1 - t / 0.10)) for t in _TS]


def surf_z(rad):
    for (r, z) in _RZ:
        if r >= rad:
            return z
    return _RZ[-1][1]


def lerp(a, b, k):
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))


def body_color(t, jitter):
    top = (0.52, 0.02, 0.025)
    mid = (0.82, 0.045, 0.05)
    tip = (0.92, 0.17, 0.06)
    if t < 0.3:
        c = lerp(top, mid, t / 0.3)
    else:
        c = lerp(mid, tip, (t - 0.3) / 0.7)
    return (c[0] + jitter * 0.05, c[1], c[2], 1.0)


def build(seed, half=False, bend=0.0, nseeds=120):
    rnd = random.Random(seed)
    rs = seed * 3.7
    bm = bmesh.new()
    NT, NP = 56, 60
    phis = [(math.pi * j / (NP // 2)) if half else (2 * math.pi * j / NP) for j in range(NP // 2 + 1 if half else NP)]
    cols = bm.loops.layers.color.new("Col")
    rows = []
    # cálice-lado: ponto central rebaixado
    center = bm.verts.new((0, 0, H - 0.007))
    cen_t = 0.0
    for i in range(NT + 1):
        t = i / NT
        row = [bm.verts.new(P(max(t, 0.006), ph, rs, bend)) for ph in phis]
        rows.append((t, row))
    tipv = None
    nb = len(phis)
    wrap = not half
    for i in range(NT):
        ra, rb = rows[i][1], rows[i + 1][1]
        for j in range(nb if wrap else nb - 1):
            j2 = (j + 1) % nb
            if i == NT - 1:
                pass
            try:
                f = bm.faces.new((ra[j], ra[j2], rb[j2], rb[j]))
                f.material_index = 0
            except ValueError:
                pass
    # tampa do lado do cálice
    for j in range(nb if wrap else nb - 1):
        j2 = (j + 1) % nb
        try:
            f = bm.faces.new((center, rows[0][1][j2], rows[0][1][j]))
            f.material_index = 0
        except ValueError:
            pass
    bm.verts.ensure_lookup_table()
    # cores por vértice
    tmap = {}
    for t, row in rows:
        for v in row:
            tmap[v.index] = t
    tmap[center.index] = 0.0
    jit = {v.index: (noise.noise(v.co * 40 + Vector((rs, 0, 0)))) for v in bm.verts}
    for f in bm.faces:
        for l in f.loops:
            l[cols] = body_color(tmap.get(l.vert.index, 0.5), jit[l.vert.index])
    # sementes em retícula (losangos), como num morango de verdade
    seeds = []
    arc = 0.0105
    ts = np.linspace(0.07, 0.985, 400)
    acc = 0.0
    last = P(ts[0], 0, rs, bend)
    row_t = [ts[0]]
    for tt in ts[1:]:
        p = P(tt, 0, rs, bend)
        acc += (p - last).length
        last = p
        if acc >= arc:
            row_t.append(tt)
            acc = 0.0
    for ri, t in enumerate(row_t):
        r = R(t)
        n_ring = max(0, int(2 * math.pi * r / arc))
        if n_ring < 3:
            continue
        off = (ri % 2) * 0.5
        for q in range(n_ring):
            phi = 2 * math.pi * (q + off) / n_ring
            if half and phi > math.pi:
                continue
            phi += rnd.uniform(-0.04, 0.04)
            p0 = P(t, phi, rs, bend)
            dt, dp = 0.004, 0.01
            pt = (P(min(t + dt, 1), phi, rs, bend) - P(t - dt, phi, rs, bend))
            pp = (P(t, phi + dp, rs, bend) - P(t, phi - dp, rs, bend))
            n = pp.cross(pt)
            if n.length < 1e-9:
                continue
            n.normalize()
            if n.dot(Vector((math.cos(phi), math.sin(phi), 0))) < 0:
                n = -n
            seeds.append((p0, n, t))
    for p0, n, t in seeds:
        tx = n.cross(Vector((0, 0, 1)))
        if tx.length < 1e-4:
            tx = Vector((1, 0, 0))
        tx.normalize()
        ty = n.cross(tx)
        mrot = Matrix(((tx.x, ty.x, n.x), (tx.y, ty.y, n.y), (tx.z, ty.z, n.z)))
        sc = 1.0 - 0.15 * t
        s = Matrix.Diagonal((0.0019 * sc, 0.0019 * sc, 0.0033 * sc)).to_4x4()
        T = Matrix.Translation(p0 - n * 0.0016) @ mrot.to_4x4() @ s
        g = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=T)
        for f in {f for v in g["verts"] for f in v.link_faces}:
            f.material_index = 1
            for l in f.loops:
                l[cols] = (1, 1, 1, 1)
    # cálice
    zc = H - 0.007
    nleaf = 9
    for k in range(nleaf):
        a = 2 * math.pi * k / nleaf + rnd.uniform(-0.15, 0.15)
        L = rnd.uniform(0.040, 0.058)
        W = rnd.uniform(0.011, 0.015)
        d = Vector((math.cos(a), math.sin(a), 0))
        if half and d.y < -0.15:
            continue
        side = Vector((-d.y, d.x, 0))
        lift = rnd.uniform(0.004, 0.012)
        grid = []
        NU, NV = 10, 3
        for iu in range(NU + 1):
            u = iu / NU
            w = W * (math.sin(math.pi * min(u * 0.92 + 0.04, 1)) ** 0.7) * (1 - 0.35 * u)
            rad = L * u
            zz = surf_z(rad) + 0.0035 + lift * math.sin(math.pi * u) * 0.6
            rowv = []
            for iv in range(NV + 1):
                v = (iv / NV) * 2 - 1
                pos = d * rad + side * (v * w) + Vector((0, 0, zz - 0.004 * abs(v)))
                rowv.append(bm.verts.new(pos))
            grid.append(rowv)
        for iu in range(NU):
            for iv in range(NV):
                f = bm.faces.new((grid[iu][iv], grid[iu][iv + 1], grid[iu + 1][iv + 1], grid[iu + 1][iv]))
                f.material_index = 2
                for l in f.loops:
                    u = grid[iu][0].co.length / 0.06
                    gcol = lerp((0.03, 0.14, 0.02), (0.12, 0.34, 0.05), min(1, u))
                    l[cols] = (gcol[0], gcol[1], gcol[2], 1)
    # cabinho
    ang = rnd.uniform(0, 6.28)
    st = []
    for iz in range(5):
        u = iz / 4
        c = Vector((0.006 * math.cos(ang) * u, 0.006 * math.sin(ang) * u, zc + 0.002 + 0.020 * u))
        ring = [bm.verts.new(c + Vector((0.0032 * (1 - 0.3 * u) * math.cos(b), 0.0032 * (1 - 0.3 * u) * math.sin(b), 0))) for b in [2 * math.pi * q / 8 for q in range(8)]]
        st.append(ring)
    for iz in range(4):
        for q in range(8):
            q2 = (q + 1) % 8
            f = bm.faces.new((st[iz][q], st[iz][q2], st[iz + 1][q2], st[iz + 1][q]))
            f.material_index = 2
            for l in f.loops:
                l[cols] = (0.10, 0.28, 0.04, 1)
    # face de corte da metade
    if half:
        gr = []
        NX = 14
        for i in range(NT + 1):
            t = i / NT
            r = R(t)
            rowv = []
            xs = [-r + 2 * r * q / NX for q in range(NX + 1)]
            for x in xs:
                rowv.append((x, t, r))
            gr.append(rowv)
        verts = []
        for i, rowv in enumerate(gr):
            vr = []
            for (x, t, r) in rowv:
                z = H * (1 - t)
                vr.append(bm.verts.new(Vector((x + bend * t * t, 0.0, z))))
            verts.append(vr)
        for i in range(NT):
            for q in range(NX):
                try:
                    f = bm.faces.new((verts[i][q], verts[i][q + 1], verts[i + 1][q + 1], verts[i + 1][q]))
                except ValueError:
                    continue
                f.material_index = 3
                for l in f.loops:
                    v = l.vert
                    t = 1 - v.co.z / H if H else 0
                    t = min(max(t, 0), 1)
                    r = max(R(t), 1e-4)
                    rel = abs(v.co.x - bend * t * t) / r
                    # miolo claro alongado + polpa que clareia perto do miolo + borda escura
                    cw = 0.34 * (1 - abs(t - 0.45) * 1.1)
                    core = max(0.0, min(1.0, 1 - rel / max(cw, 0.01))) if 0.08 < t < 0.88 else 0.0
                    streak = 0.5 + 0.5 * noise.noise(Vector((v.co.x * 90, v.co.z * 18, rs)))
                    near = max(0.0, 1 - rel / 0.65)
                    flesh = lerp((0.72, 0.06, 0.06), (0.88, 0.30, 0.24), near * (0.5 + 0.5 * streak))
                    edge = max(0.0, (rel - 0.86) / 0.14)
                    c = lerp(flesh, (0.42, 0.015, 0.02), edge)
                    c = lerp(c, (0.93, 0.66, 0.56), core * 0.85)
                    l[cols] = (c[0], c[1], c[2], 1)
    bm.normal_update()
    me = bpy.data.meshes.new(f"morango_{'metade' if half else 'inteiro'}_{seed}")
    bm.to_mesh(me)
    bm.free()
    for m in (M_BODY, M_SEED, M_LEAF, M_CUT):
        me.materials.append(m)
    for pl in me.polygons:
        pl.use_smooth = True
    # sementes nítidas? deixa lisas
    o = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


if __name__ == "__main__":
    pass
