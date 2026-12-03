import bpy, numpy as np
img = bpy.data.images.load(TEXP := r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/modelos/teste-sam/src/tex/bolo_lateral_raw.png", check_existing=False)
a = np.array(img.pixels[:], dtype=np.float32).reshape(1024, 1024, 4)[:, :, :3] * 255  # bottom-up rows (v)
hs = 0.4232725711528957
for name, v0 in (("A", 0.515), ("B", 0.03)):
    r0, r1 = int(v0 * 1024), int((v0 + hs) * 1024)
    print("strip", name, r0, r1)
    for rr in range(r0, r1, 6):
        f = (rr - r0) / (r1 - r0)
        m = np.median(a[rr, 10:1014], 0)
        print("  f=%.3f %s" % (f, m.round(0)))
bpy.data.images.remove(img)
