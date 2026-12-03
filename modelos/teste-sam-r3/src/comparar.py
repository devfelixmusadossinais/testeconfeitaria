# Monta a comparação lado a lado: foto de referência x render padrão (frente), mesma altura, com amostras de cor.
import sys
from PIL import Image, ImageDraw
import numpy as np
foto, render, out = sys.argv[1], sys.argv[2], sys.argv[3]
f = Image.open(foto).convert("RGBA"); bg = Image.new("RGBA", f.size, (255, 255, 255, 255)); f = Image.alpha_composite(bg, f).convert("RGB")
r = Image.open(render).convert("RGB")
H = 700
f = f.resize((int(f.width * H / f.height), H), Image.LANCZOS)
r = r.resize((int(r.width * H / r.height), H), Image.LANCZOS)
im = Image.new("RGB", (f.width + r.width + 30, H + 40), (255, 255, 255))
im.paste(f, (0, 40)); im.paste(r, (f.width + 30, 40))
d = ImageDraw.Draw(im)
d.text((10, 10), "FOTO (referencias/bolo-referencia.png)", fill=(0, 0, 0))
d.text((f.width + 40, 10), "RENDER PADRAO r3 (45 graus)", fill=(0, 0, 0))
im.save(out); print("ok", out, im.size)
