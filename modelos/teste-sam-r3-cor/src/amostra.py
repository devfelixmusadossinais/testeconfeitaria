import bpy, numpy as np
REF = r"C:/Users/Lk_Lu/OneDrive/Área de Trabalho/Confeitaria/referencias/bolo-referencia.png"
img = bpy.data.images.load(REF, check_existing=False)
w, h = img.size
a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1] * 255
P = {
 "chantilly_borda": (120, 205, 300, 250),
 "creme_topo_centro": (195, 112, 260, 128),
 "morango3_pele": (255, 130, 340, 190),
 "metade2_corte": (120, 130, 210, 175),
 "folhas": (330, 85, 400, 170),
 "massa_topo": (100, 262, 400, 292),
 "creme_camada": (100, 305, 400, 330),
 "massa_meio": (250, 405, 450, 428),
 "chocolate": (100, 450, 400, 490),
 "massa_base": (100, 515, 400, 540),
}
for k, (x0, y0, x1, y1) in P.items():
    c = a[y0:y1, x0:x1, :3].reshape(-1, 3)
    al = a[y0:y1, x0:x1, 3].reshape(-1)
    c = c[al > 128]
    if k == "folhas":
        c = c[(c[:,1] > c[:,0]) & (c[:,1] > c[:,2])]
    if k.startswith("morango") or k.startswith("metade"):
        c = c[(c[:,0] > c[:,1] * 1.6)]
    print(k, len(c), "med", np.median(c, 0).round(0), "p25", np.percentile(c, 25, 0).round(0), "p75", np.percentile(c, 75, 0).round(0))
# barbante: pixels dourados (amarelados) na faixa do barbante
c = a[320:440, 0:498, :3].reshape(-1, 3)
m = (c[:,0] > 150) & (c[:,1] > 110) & (c[:,2] < c[:,1] * 0.75) & (c[:,0] - c[:,2] > 70)
print("barbante", m.sum(), np.median(c[m], 0).round(0), np.percentile(c[m], 25, 0).round(0), np.percentile(c[m], 75, 0).round(0))
bpy.data.images.remove(img)
