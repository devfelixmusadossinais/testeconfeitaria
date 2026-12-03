# Gera a textura da lateral do bolo a partir da própria foto de referência.
# Desenrola o cilindro visto na foto (modelo de elipses por altura), apaga o
# barbante (que vira geometria 3D) e completa os 360 graus espelhando a frente.
#
# Uso (Python do sistema, com numpy, Pillow e OpenCV):
#   python tex_lateral.py            -> gera tex/lateral.png e tex/lateral_rough.png
#   python tex_lateral.py --debug    -> também salva as imagens de conferência
import sys, os, math
import numpy as np
import cv2
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", "..", ".."))
FOTO = os.path.join(RAIZ, "referencias", "bolo-referencia.png")
OUT = os.path.join(AQUI, "tex")
DEBUG = "--debug" in sys.argv
os.makedirs(OUT, exist_ok=True)

# --- geometria do bolo na foto (pixels), medida na própria imagem -------------
XC = 248.0                       # centro horizontal do bolo
def r_px(u):  return 215.0 + 14.0 * u          # raio aparente (perspectiva)
def y0(u):    return 428.0 - 263.0 * u         # centro da elipse na altura u
def b_px(u):  return 126.0 - 41.0 * u          # meio eixo vertical da elipse
TH_MAX = math.radians(72)        # faixa lida da foto (as bordas só entram nas emendas)

W, H = 1024, 512                 # textura final: 360 graus x altura do bolo


def amostra(img, th, u):
    x = XC + r_px(u) * np.sin(th)
    y = y0(u) + b_px(u) * np.cos(th)
    return cv2.remap(img, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC,
                     borderMode=cv2.BORDER_REPLICATE)


def main():
    pil = Image.open(FOTO).convert("RGBA")
    rgba = np.array(pil).astype(np.float32)
    rgb = rgba[..., :3]
    alpha = rgba[..., 3]

    # faixa desenrolada da frente: colunas = ângulo, linhas = altura (topo em cima)
    NW = 400
    th = np.linspace(-TH_MAX, TH_MAX, NW)
    u = np.linspace(1.0, 0.0, H)
    TH, U = np.meshgrid(th, u)
    strip = amostra(rgb, TH, U)
    a = amostra(alpha, TH, U)

    # 1) laço e pontas caindo (juta clara e amarelada) na região central de baixo
    lum = strip.mean(-1)
    blur = cv2.GaussianBlur(lum, (0, 0), 5)
    R, G, B = strip[..., 0], strip[..., 1], strip[..., 2]
    juta = ((lum - blur) > 6) & ((G - B) > 18) & (((R + G) / 2 - B) > 32)
    regiao = (TH < math.radians(36)) & (TH > -math.radians(64)) & (U < 0.56)
    fibra = ((lum - blur) > 14) & (U > 0.12) & (U < 0.42)   # fiapos claros sobre o chocolate
    mask = ((juta & regiao) | fibra).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    mask = cv2.dilate(mask, np.ones((3, 3), np.uint8), iterations=3)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    # fundo recortado na base: estica a última cor válida para baixo
    fundo = (a < 200).astype(np.uint8) * 255
    # chantilly que desce na lateral perto do topo (o 3D cobre essa faixa)
    chant = (lum > 175) & (R > G) & (G > B) & ((R - B) > 25) & (U > 0.86)
    chant = cv2.dilate(chant.astype(np.uint8) * 255, np.ones((5, 5), np.uint8), iterations=2)
    mask_total = cv2.bitwise_or(cv2.bitwise_or(mask, fundo), chant)
    s8 = np.clip(strip, 0, 255).astype(np.uint8)
    limpo = cv2.inpaint(s8, mask_total, 9, cv2.INPAINT_TELEA).astype(np.float32)

    # 2) as voltas do barbante ficam numa faixa só de massa (linhas r0..r1):
    #    troca a faixa pelo espelho da massa limpa logo abaixo, com transição suave
    r0, r1 = int(0.484 * H), int(0.626 * H)   # (topo da faixa, base da faixa) em linhas
    hgt = r1 - r0
    LIMPA = int(0.090 * H)                    # massa limpa disponível abaixo da faixa
    ys = (r1 + (r1 - np.arange(r0, r1)) * (LIMPA / hgt)).astype(np.float32)
    mapy = np.tile(ys[:, None], (1, limpo.shape[1]))
    mapx = np.tile(np.arange(limpo.shape[1], dtype=np.float32)[None, :], (hgt, 1))
    src = cv2.remap(limpo, mapx, mapy, cv2.INTER_LINEAR)
    wv = np.ones(hgt, np.float32)
    f = 16
    wv[:f] = np.linspace(0, 1, f)
    limpo[r0:r1] = limpo[r0:r1] * (1 - wv[:, None, None]) + src * wv[:, None, None]
    # devolve um pouco de granulação na área pintada para não ficar borrada
    rng = np.random.default_rng(3)
    grao = cv2.GaussianBlur(rng.normal(0, 1, limpo.shape[:2]).astype(np.float32), (0, 0), 0.8) * 7
    m = cv2.GaussianBlur(mask_total.astype(np.float32) / 255, (0, 0), 1.5)[..., None]
    limpo = limpo + grao[..., None] * m

    # topo: linhas cobertas pelo chantilly viram cópia da massa um pouco abaixo
    topo = int(0.035 * H)
    limpo[:topo] = limpo[topo:2 * topo][::-1]

    # corrige o escurecimento das bordas (ângulos grandes) por coluna
    col = cv2.GaussianBlur(limpo.mean(-1).mean(0, keepdims=True), (0, 0), 25)
    ref = col[0, NW // 2 - 60:NW // 2 + 60].mean()
    ganho = np.clip(ref / np.maximum(col, 1), 0.9, 1.25)
    limpo = limpo * ganho[..., None]

    # --- monta os 360 graus: frente no centro, espelho dos dois lados, emenda atrás
    deg = np.degrees(np.linspace(-math.pi, math.pi, W, endpoint=False))  # azimute (0 = frente)
    out = np.zeros((H, W, 3), np.float32)
    lim = math.degrees(TH_MAX)

    def col_de(t_deg):
        # posição na faixa (em colunas) para o ângulo t da foto
        return (t_deg + lim) / (2 * lim) * (NW - 1)

    def pega(t_deg_arr):
        xs = col_de(t_deg_arr).astype(np.float32)
        mapx = np.tile(xs[None, :], (H, 1))
        mapy = np.tile(np.arange(H, dtype=np.float32)[:, None], (1, len(xs)))
        return cv2.remap(limpo, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

    # mapa de azimute -> ângulo da foto (dobra nas bordas = espelho contínuo)
    # 3 cópias de 120 graus (frente = foto de -60 a +60), emendas em +60, 180 e -60
    # misturadas em +-12 graus usando a sobra da faixa (foto até +-72 graus)
    P, tL, WB = 120.0, -60.0, 12.0
    d = np.mod(deg - tL, P)                 # 0..120 dentro da cópia
    t_a = tL + d                             # conteúdo normal
    near_end = d > P - WB                    # perto do fim: mistura com o começo da próxima
    near_ini = d < WB                        # perto do começo: mistura com o fim da anterior
    t_b = np.where(near_end, t_a - P, np.where(near_ini, t_a + P, t_a))
    dist = np.where(near_end, P - d, np.where(near_ini, d, WB))   # 0 na emenda
    w = 0.5 * (1 - dist / WB)                # 0.5 na emenda, 0 longe dela
    w = np.clip(w, 0, 0.5)
    A = pega(t_a)
    Bq = pega(t_b)
    out = A * (1 - w[None, :, None]) + Bq * w[None, :, None]

    out = np.clip(out, 0, 255).astype(np.uint8)
    Image.fromarray(out).save(os.path.join(OUT, "lateral.png"))
    Image.fromarray(out).save(os.path.join(OUT, "lateral.jpg"), quality=90)

    # rugosidade (glTF: G = roughness, B = metallic): creme mais liso, massa fosca
    o = out.astype(np.float32)
    lumo = o.mean(-1)
    chroma = o.max(-1) - o.min(-1)
    creme = np.clip((lumo - 150) / 45, 0, 1) * np.clip((40 - chroma) / 25 + 0.6, 0, 1)
    morango = np.clip(((o[..., 0] - o[..., 1]) - 60) / 40, 0, 1)
    rough = 0.86 - 0.36 * creme - 0.42 * morango
    rough = cv2.GaussianBlur(rough.astype(np.float32), (0, 0), 1.2)
    mr = np.zeros((H, W, 3), np.uint8)
    mr[..., 1] = np.clip(rough * 255, 0, 255).astype(np.uint8)
    Image.fromarray(mr).resize((512, 256), Image.LANCZOS).save(os.path.join(OUT, "lateral_rough.png"))

    # máscara de morango (para dar um leve volume na geometria)
    Image.fromarray((np.clip(morango, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, "lateral_morango.png"))

    if DEBUG:
        Image.fromarray(np.clip(strip, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "_dbg_strip.png"))
        Image.fromarray(mask_total).save(os.path.join(OUT, "_dbg_mask.png"))
        Image.fromarray(np.clip(limpo, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "_dbg_limpo.png"))
        # grade do modelo sobre a foto
        dbg = np.ascontiguousarray(np.array(pil.convert("RGB")))
        for uu in np.linspace(0, 1, 15):
            tt = np.linspace(-math.pi / 2, math.pi / 2, 200)
            pts = np.stack([XC + r_px(uu) * np.sin(tt), y0(uu) + b_px(uu) * np.cos(tt)], 1).astype(np.int32)
            cv2.polylines(dbg, [pts], False, (0, 255, 0), 1)
        Image.fromarray(dbg).save(os.path.join(OUT, "_dbg_grade.png"))
    print("OK lateral", out.shape)


if __name__ == "__main__":
    main()
