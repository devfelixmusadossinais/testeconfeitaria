# Corpo do bolo: aproveita a textura do SAM (camadas, cores, brilho) transferindo-a
# por bake para uma parede cilíndrica limpa, sem prato, sem topo deformado.
# Requer config.py já executado no mesmo namespace.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector

os.makedirs(TEX_DIR, exist_ok=True)


def limpar_cena():
    if bpy.context.window is not None:
        sc0 = bpy.context.window.scene
    for sc in list(bpy.data.scenes):
        if sc != bpy.context.scene:
            bpy.data.scenes.remove(sc)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves,
                 bpy.data.lights, bpy.data.cameras, bpy.data.worlds, bpy.data.node_groups):
        for d in list(coll):
            if d.users == 0 or True:
                try:
                    coll.remove(d)
                except Exception:
                    pass
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def importar_sam():
    before = set(bpy.data.objects.keys())
    bpy.ops.import_scene.gltf(filepath=SAM_GLB)
    novos = [bpy.data.objects[n] for n in set(bpy.data.objects.keys()) - before]
    sam = [o for o in novos if o.type == 'MESH'][0]
    for o in novos:
        if o is not sam:
            bpy.data.objects.remove(o, do_unlink=True)
    sam.name = "sam_fonte"
    me = sam.data
    co = np.array([v.co[:] for v in me.vertices])
    r = np.hypot(co[:, 0] - SAM_CX, co[:, 1] - SAM_CY)
    z = co[:, 2]
    parede = (z > -0.245) & (z < SAM_ZT - 0.01) & ~((z > -0.18) & (z < -0.08)) & (r > 0.3) & (r < 0.37)
    r_sam = float(np.median(r[parede]))
    s = R / r_sam
    sz = H / (SAM_ZT - SAM_ZB)
    # remove prato (fora do raio da parede ou abaixo da base) antes de escalar
    bm = bmesh.new(); bm.from_mesh(me)
    rm = []
    for f in bm.faces:
        cs = [v.co for v in f.verts]
        rr = [math.hypot(c.x - SAM_CX, c.y - SAM_CY) for c in cs]
        zz = [c.z for c in cs]
        zc = sum(zz) / len(zz)
        if min(rr) > r_sam * 1.075 or max(zz) < SAM_ZB + 0.004 or zc > SAM_ZT + 0.002 \
                or (zc < SAM_ZB + 0.012 and min(rr) > r_sam * 1.02):
            rm.append(f)
    bmesh.ops.delete(bm, geom=rm, context='FACES')
    for v in bm.verts:
        v.co = Vector(((v.co.x - SAM_CX) * s, (v.co.y - SAM_CY) * s, (v.co.z - SAM_ZB) * sz))
    bm.to_mesh(me); bm.free()
    print("SAM: r_sam=%.4f escala xy=%.4f z=%.4f (fator vertical relativo %.3f)" % (r_sam, s, sz, sz / s))
    return sam


def criar_parede(nt=192, nz=28):
    """Cilindro com UV em duas faixas (meia volta cada) num atlas 1024."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    th0 = 0.0   # emendas nas laterais (x+ e x-): theta medido a partir de +X
    rows = []
    for j in range(nz + 1):
        zz = H * j / nz
        rows.append([bm.verts.new((R * math.cos(th0 + 2 * math.pi * i / nt), R * math.sin(th0 + 2 * math.pi * i / nt), zz)) for i in range(nt)])
    hs = (H / (math.pi * R)) * 0.985   # altura de cada faixa em UV (mesma densidade de px que na largura)
    hs = min(hs, 0.46)
    v_off = (0.515, 0.03)
    m = 4 / 1024
    for j in range(nz):
        for i in range(nt):
            i2 = (i + 1) % nt
            f = bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
            strip = 0 if i < nt // 2 else 1
            k = i - strip * (nt // 2)
            for l, (dk, dj) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                u = m + (1 - 2 * m) * (k + dk) / (nt // 2)
                v = v_off[strip] + hs * (j + dj) / nz
                l[uv].uv = (u, v)
    bm.normal_update()
    me = bpy.data.meshes.new("bolo_corpo")
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new("bolo_corpo", me)
    bpy.context.scene.collection.objects.link(o)
    return o, hs, v_off


def mat_emissao_fonte(sam):
    m = sam.data.materials[0]
    nt = m.node_tree
    tex = [n for n in nt.nodes if n.type == 'TEX_IMAGE'][0]
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tex.outputs[0], em.inputs[0])
    nt.links.new(em.outputs[0], out.inputs[0])
    return tex.image


def bake_parede(sam, parede, nome="bolo_lateral_raw", res=1024):
    img = bpy.data.images.new(nome, res, res, alpha=False)
    img.colorspace_settings.name = 'sRGB'
    m = bpy.data.materials.new("bake_alvo"); m.use_nodes = True
    tn = m.node_tree.nodes.new("ShaderNodeTexImage"); tn.image = img
    m.node_tree.nodes.active = tn
    parede.data.materials.clear(); parede.data.materials.append(m)
    mat_emissao_fonte(sam)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 8
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.cage_extrusion = 0.012 * K
    sc.render.bake.max_ray_distance = 0.03 * K
    sc.render.bake.margin = 8
    sc.render.bake.target = 'IMAGE_TEXTURES'
    for o in sc.objects:
        o.select_set(False)
    sam.select_set(True); parede.select_set(True)
    bpy.context.view_layer.objects.active = parede
    bpy.ops.object.bake(type='EMIT')
    path = TEX_DIR + f"/{nome}.png"
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return img, path
