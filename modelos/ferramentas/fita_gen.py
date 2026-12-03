import bpy, bmesh, math
import numpy as np
from mathutils import Vector


def mat_jute():
    m = bpy.data.materials.get("barbante_juta") or bpy.data.materials.new("barbante_juta")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(p.outputs[0], out.inputs[0])
    a = nt.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Col"
    nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.7
    p.inputs["Metallic"].default_value = 0.25
    return m


def frames(path):
    path = np.asarray(path, float)
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    ref = np.array([0.0, 0.0, 1.0])
    Nn = np.zeros_like(T)
    Bn = np.zeros_like(T)
    n0 = np.cross(T[0], ref)
    if np.linalg.norm(n0) < 1e-6:
        n0 = np.cross(T[0], np.array([1.0, 0, 0]))
    n0 /= np.linalg.norm(n0)
    Nn[0] = n0
    for i in range(1, len(T)):
        v = np.cross(T[i - 1], T[i])
        s = np.linalg.norm(v)
        if s < 1e-9:
            Nn[i] = Nn[i - 1]
        else:
            ang = math.asin(min(1, s))
            v /= s
            k = Nn[i - 1]
            Nn[i] = k * math.cos(ang) + np.cross(v, k) * math.sin(ang) + v * np.dot(v, k) * (1 - math.cos(ang))
    Bn = np.cross(T, Nn)
    return T, Nn, Bn


def cord(bm, cols, path, mi=0, strands=3, ro=0.0024, rs=0.0026, pitch=0.014, phase=0.0, seg=6, shade=1.0):
    path = np.asarray(path, float)
    seglen = np.linalg.norm(np.diff(path, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seglen)])
    T, N, B = frames(path)
    for k in range(strands):
        rows = []
        for i in range(len(path)):
            a = 2 * math.pi * k / strands + 2 * math.pi * s[i] / pitch + phase
            c = path[i] + ro * (math.cos(a) * N[i] + math.sin(a) * B[i])
            ring = []
            for q in range(seg):
                b = 2 * math.pi * q / seg
                off = rs * (math.cos(b) * N[i] + math.sin(b) * B[i])
                ring.append(bm.verts.new(Vector(c + off)))
            rows.append(ring)
        for i in range(len(path) - 1):
            for q in range(seg):
                q2 = (q + 1) % seg
                f = bm.faces.new((rows[i][q], rows[i][q2], rows[i + 1][q2], rows[i + 1][q]))
                f.material_index = mi
                for l in f.loops:
                    tone = 0.85 + 0.15 * math.sin(k * 2.1 + s[i] * 120) * 1.0
                    col = (0.62 * tone * shade, 0.42 * tone * shade, 0.14 * tone * shade, 1)
                    l[cols] = col


def build_fita(R=0.352, z0=-0.100, z1=-0.121, front=-math.pi / 2):
    bm = bmesh.new()
    cols = bm.loops.layers.color.new("Col")
    # duas voltas em espiral, terminando no centro da frente
    NS = 520
    th = np.linspace(front, front + 4 * math.pi, NS)
    z = z0 + (z1 - z0) * (th - th[0]) / (th[-1] - th[0])
    rr = R + 0.0008 * np.sin(th * 7.0)
    loop = np.stack([rr * np.cos(th), rr * np.sin(th), z], axis=1)
    cord(bm, cols, loop)
    # nó + laço, na frente
    kx, ky, kz = 0.0, -(R + 0.004), (z0 + z1) / 2
    yb = ky - 0.003
    # duas voltas do laço
    for s in (-1, 1):
        th2 = np.linspace(0, 2 * math.pi, 70)
        pts = []
        for t in th2:
            x = s * (0.030 - 0.030 * math.cos(t)) * 1.0
            zz = kz + 0.004 + 0.021 * math.sin(t) * (0.55 + 0.45 * math.sin(t / 2))
            y = yb - 0.010 * math.sin(t / 2) ** 2 - 0.004
            pts.append((kx + x, y, zz + 0.006 * (1 - math.cos(t)) * 0.3))
        cord(bm, cols, pts, ro=0.0019, rs=0.0021, pitch=0.011, phase=s)
    # pontas caindo
    for s, L, w in ((-1, 0.145, 0.014), (1, 0.12, 0.012)):
        pts = []
        for u in np.linspace(0, 1, 60):
            x = kx + s * (0.004 + w * u + 0.007 * math.sin(2.4 * math.pi * u))
            zz = kz - L * u
            y = yb - 0.003 - 0.012 * math.sin(math.pi * u * 0.9) - 0.004
            pts.append((x, y, zz))
        cord(bm, cols, pts, ro=0.0019, rs=0.0021, pitch=0.011, phase=s * 2)
    # nó central
    g = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
    from mathutils import Matrix
    T = Matrix.Translation((kx, yb - 0.002, kz + 0.002)) @ Matrix.Diagonal((0.0085, 0.0075, 0.0075)).to_4x4()
    bmesh.ops.transform(bm, matrix=T, verts=g["verts"])
    for v in g["verts"]:
        for f in v.link_faces:
            f.material_index = 0
            for l in f.loops:
                l[cols] = (0.5, 0.33, 0.11, 1)
    me = bpy.data.meshes.new("fita_barbante")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_jute())
    for pl in me.polygons:
        pl.use_smooth = True
    o = bpy.data.objects.new("fita_barbante", me)
    bpy.context.scene.collection.objects.link(o)
    return o
