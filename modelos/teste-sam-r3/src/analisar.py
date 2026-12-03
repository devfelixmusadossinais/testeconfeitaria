import bpy, math, os
import numpy as np
ROOT = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria"
SCR = r"C:/Users/Lk_Lu/AppData/Local/Temp/claude/s/188369618792/scratchpad"
# limpa tudo
for sc in list(bpy.data.scenes)[1:]:
    bpy.data.scenes.remove(sc)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves, bpy.data.lights, bpy.data.cameras):
    for d in list(coll): coll.remove(d)
bpy.ops.import_scene.gltf(filepath=ROOT + "/modelos/bolo-naked-cake.glb")
for o in bpy.data.objects:
    print(o.name, o.type, tuple(round(x,3) for x in o.location), tuple(round(x,3) for x in o.rotation_euler), tuple(round(x,3) for x in o.scale), o.parent.name if o.parent else None)
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data
    co = np.array([o.matrix_world @ v.co for v in me.vertices])
    print("mesh", me.name, len(me.vertices), len(me.polygons), "mats", [m.name for m in me.materials], "uv", [u.name for u in me.uv_layers])
    print("min", co.min(0).round(4), "max", co.max(0).round(4))
    np.save(SCR + "/sam_co.npy", co)
    r = np.hypot(co[:,0]-co[:,0].mean()*0, co[:,1])
    zs = np.linspace(co[:,2].min(), co[:,2].max(), 41)
    for i in range(40):
        m = (co[:,2]>=zs[i])&(co[:,2]<zs[i+1])
        if m.sum(): print("z %.3f-%.3f n=%4d rmin=%.3f rmed=%.3f rmax=%.3f" % (zs[i], zs[i+1], m.sum(), r[m].min(), np.median(r[m]), r[m].max()))
for img in bpy.data.images:
    print("img", img.name, img.size[:], img.filepath)
    img.filepath_raw = SCR + "/sam_tex.png"; img.file_format = 'PNG'; img.save()
for m in bpy.data.materials:
    if m.node_tree:
        print("mat", m.name, [(n.type, n.name) for n in m.node_tree.nodes])
        p = m.node_tree.nodes.get("Principled BSDF")
        if p:
            for k in ("Roughness","Metallic","Specular IOR Level"):
                i = p.inputs.get(k)
                if i: print(" ", k, i.default_value, i.is_linked)
