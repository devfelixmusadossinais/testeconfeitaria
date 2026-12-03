"""Recalibra so as cores do GLB aprovado da rodada 3 para a luz do model-viewer (neutral, exposure 1.05).
Nao toca geometria: copia todos os bufferViews de acessores byte a byte; so troca baseColorFactor do
chantilly e re-encoda as texturas de cor da pele e do corte do morango com ganho por canal em espaco linear.
Uso: python recor.py ENTRADA.glb SAIDA.glb  (parametros em CFG abaixo)"""
import json, struct, sys, io
import numpy as np
from PIL import Image

CFG = {
    "chantilly_srgb": "#B89888",          # base color final (sRGB) do chantilly (topo + bicos)
    "chantilly_rough": 0.65,
    "pele_ganho": (2.35, 7.2, 5.6),        # ganho linear R,G,B na textura da pele
    "corte_ganho": (1.8, 4.6, 6.5),       # ganho linear R,G,B na textura do corte
    "morango_rough": None,                # None = manter
}

def s2l(c): c = np.asarray(c, float); return np.where(c <= 0.04045, c/12.92, ((c+0.055)/1.055)**2.4)
def l2s(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c*12.92, 1.055*c**(1/2.4)-0.055)

def ler(path):
    d = open(path, 'rb').read()
    jl = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+jl])
    o = 20+jl; bl = struct.unpack('<I', d[o:o+4])[0]; b = d[o+8:o+8+bl]
    return j, b

def escrever(path, j, views):
    # views: lista de bytes por bufferView, na ordem; reempacota com alinhamento de 4
    buf = bytearray()
    for i, v in enumerate(views):
        while len(buf) % 4: buf += b'\0'
        j['bufferViews'][i]['byteOffset'] = len(buf); j['bufferViews'][i]['byteLength'] = len(v); buf += v
    while len(buf) % 4: buf += b'\0'
    j['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(buf))
    out += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out)

def ganho_img(data, g):
    im = Image.open(io.BytesIO(data)).convert('RGB')
    a = s2l(np.asarray(im, float)/255.0) * np.array(g)[None, None, :]
    im2 = Image.fromarray((l2s(a)*255+0.5).astype(np.uint8))
    bio = io.BytesIO(); im2.save(bio, 'JPEG', quality=93, subsampling=0); return bio.getvalue()

def main(src, dst):
    j, b = ler(src)
    views = [b[v.get('byteOffset', 0): v.get('byteOffset', 0)+v['byteLength']] for v in j['bufferViews']]
    mats = {m['name']: m for m in j['materials']}
    h = CFG['chantilly_srgb'].lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    pb = mats['chantilly']['pbrMetallicRoughness']
    pb['baseColorFactor'] = [float(x) for x in s2l(c)] + [1]; pb['roughnessFactor'] = CFG['chantilly_rough']; pb['metallicFactor'] = 0
    for nome, g in (('morango_pele', CFG['pele_ganho']), ('morango_corte', CFG['corte_ganho'])):
        m = mats[nome]; ti = m['pbrMetallicRoughness']['baseColorTexture']['index']
        img = j['images'][j['textures'][ti]['source']]
        views[img['bufferView']] = ganho_img(views[img['bufferView']], g)
        if CFG['morango_rough'] is not None: m['pbrMetallicRoughness']['roughnessFactor'] = CFG['morango_rough']
    escrever(dst, j, views)

if __name__ == '__main__':
    if len(sys.argv) > 3: CFG.update(json.loads(sys.argv[3]))
    main(sys.argv[1], sys.argv[2])
