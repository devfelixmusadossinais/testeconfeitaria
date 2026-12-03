# utilitario: recorta/amplia imagem dentro do Blender (sem PIL no python do sistema)
import bpy, numpy as np
def crop(src, dst, x0, y0, x1, y1, scale=2, grid=0):
    img = bpy.data.images.load(src, check_existing=False)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]  # top-down
    c = a[y0:y1, x0:x1]
    c = np.repeat(np.repeat(c, scale, 0), scale, 1).copy()
    if grid:
        for yy in range(0, c.shape[0]):
            if ((yy // scale) + y0) % grid == 0: c[yy, :, :3] = [0, 0, 1]
        for xx in range(0, c.shape[1]):
            if ((xx // scale) + x0) % grid == 0: c[:, xx, :3] = [0, 0, 1]
    H, W = c.shape[:2]
    out = bpy.data.images.new("crop_tmp", W, H, alpha=True)
    out.pixels[:] = c[::-1].ravel()
    out.filepath_raw = dst; out.file_format = 'PNG'; out.save()
    bpy.data.images.remove(out); bpy.data.images.remove(img)
    print("crop", w, h, "->", W, H)
