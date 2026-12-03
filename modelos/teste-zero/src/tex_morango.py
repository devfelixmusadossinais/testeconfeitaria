# Atlas de textura do morango (1024 x 1024), pintado em numpy e salvo como imagem
# (o GLB só leva imagem). Cores tiradas da foto de referência.
#   metade de cima      : casca (u = volta, v = do cálice até a ponta), sementes em covinhas
#   quarto de baixo/esq.: face do corte (metade cortada)
#   quarto de baixo/dir.: folha do cálice
# Gera tex/morango_cor.png e tex/morango_normal.png
import os, math
import numpy as np
from PIL import Image
import perfil_morango as pm

AQUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(AQUI, "tex")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

N = 1024
SW, SH = 1024, 512           # casca
cor = np.zeros((N, N, 3), np.float32)
alt = np.zeros((N, N), np.float32)


def ruido(h, w, escala, oit=4, seed=0, wrap_x=False):
    r = np.random.default_rng(seed)
    acc = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(oit):
        gh, gw = max(2, int(h / escala * 2 ** o)), max(2, int(w / escala * 2 ** o))
        g = r.normal(0, 1, (gh + 1, gw + 1)).astype(np.float32)
        if wrap_x:
            g[:, -1] = g[:, 0]
        img = np.array(Image.fromarray(g).resize((w, h), Image.BICUBIC))
        acc += amp * img
        tot += amp
        amp *= 0.5
    acc /= tot
    return (acc - acc.mean()) / (acc.std() + 1e-6)


def mix(a, b, k):
    k = np.asarray(k, np.float32)[..., None] if np.ndim(k) else k
    return a * (1 - k) + b * k


# ---------------------------------------------------------------- casca -------
ts = (np.arange(SH) + 0.5) / SH
us = (np.arange(SW) + 0.5) / SW
Rt = np.array([pm.R(t) for t in ts], np.float32)
dsdt = np.array([math.hypot(1.0, pm.dRdt(t)) for t in ts], np.float32)

VERM = np.array([172, 24, 33], np.float32)        # vermelho da foto (sem o brilho)
VERM_CLARO = np.array([205, 62, 58], np.float32)
OMBRO = np.array([214, 96, 78], np.float32)       # perto do cálice, mais claro
pele = np.tile(VERM, (SH, SW, 1))
n1 = ruido(SH, SW, 90, seed=1, wrap_x=True)
n2 = ruido(SH, SW, 25, seed=2, wrap_x=True)
pele = mix(pele, np.tile(VERM_CLARO, (SH, SW, 1)), np.clip(0.18 + 0.12 * n1, 0, 1))
pele *= (1 + 0.035 * n2)[..., None]
tt = np.tile(ts[:, None], (1, SW))
pele = mix(pele, np.tile(OMBRO, (SH, SW, 1)), np.clip((1 - tt / 0.13), 0, 1) ** 1.6 * 0.75)
# ponta levemente mais escura
pele *= (1 - 0.08 * np.clip((tt - 0.8) / 0.2, 0, 1))[..., None]
h_pele = np.zeros((SH, SW), np.float32)

# sementes: linhas ao longo do meridiano, em quincôncio
ESP = 0.058                     # espaçamento (fração do comprimento) ~3 mm num morango de 5,5 cm
RD = 0.018                      # raio da covinha
s = pm.arco(0.075)
fila = 0
sementes = []
while True:
    t = pm.t_de_arco(s)
    if t > 0.975:
        break
    esp = ESP * (1 - 0.25 * t)
    circ = 2 * math.pi * pm.R(t)
    n = int(round(circ / esp))
    if n >= 3:
        off = 0.5 * (fila % 2) + rng.uniform(0, 0.08)
        for q in range(n):
            u = (q + off + rng.uniform(-0.12, 0.12)) / n
            sementes.append((u % 1.0, t + rng.uniform(-0.004, 0.004), 1 - 0.3 * t))
    fila += 1
    s += esp * 0.86

SEM_COR = [np.array(c, np.float32) for c in ((200, 168, 90), (186, 146, 74), (170, 120, 60), (210, 182, 110), (160, 80, 50))]
for (u, t, sc) in sementes:
    ti = min(max(t, 0.0), 1.0)
    r = pm.R(ti)
    rd = RD * sc
    px_x = rd / max(2 * math.pi * r, 0.02) * SW       # raio em pixels (horizontal)
    px_y = rd / math.hypot(1.0, pm.dRdt(ti)) * SH     # raio em pixels (vertical)
    cx, cy = u * SW, t * SH
    x0, x1 = int(cx - px_x * 1.6) - 1, int(cx + px_x * 1.6) + 2
    y0, y1 = max(0, int(cy - px_y * 1.6) - 1), min(SH, int(cy + px_y * 1.6) + 2)
    if y1 <= y0:
        continue
    xs = np.arange(x0, x1)
    ys = np.arange(y0, y1)
    X, Y = np.meshgrid(xs, ys)
    dx = (X + 0.5 - cx) / px_x
    dy = (Y + 0.5 - cy) / px_y
    d2 = dx * dx + dy * dy
    cova = np.exp(-d2 * 1.6)                           # covinha
    grao = np.exp(-(dx * dx / 0.20 + dy * dy / 0.34))  # semente (alongada no meridiano)
    xm = np.mod(X, SW)
    h_pele[Y, xm] += -1.0 * cova + 0.75 * grao
    c = SEM_COR[rng.integers(len(SEM_COR))] * rng.uniform(0.85, 1.05)
    k = np.clip(grao * 1.25, 0, 1)[..., None]
    escuro = (1 - 0.30 * np.clip(cova - grao, 0, 1))[..., None]
    pele[Y, xm] = (pele[Y, xm] * escuro) * (1 - k) + c * k

cor[:SH, :] = pele
# normal da casca (unidades físicas: comprimento = 1)
DEP = 0.0065
hp = h_pele * DEP
dxp = np.maximum(2 * math.pi * Rt / SW, 0.0015)[:, None]
dyp = (dsdt / SH)[:, None]
gx = (np.roll(hp, -1, 1) - np.roll(hp, 1, 1)) / (2 * dxp)
gy = (np.vstack([hp[:1], hp[:-1]]) - np.vstack([hp[1:], hp[-1:]])) / (2 * dyp)   # derivada no sentido +v (linha para cima)
nrm_pele = np.dstack([-gx, -gy, np.ones_like(gx)])

# ---------------------------------------------------------------- corte -------
CW, CH = 512, 512
xs = ((np.arange(CW) + 0.5) / CW - 0.5) * 2.1 * pm.RMAX      # x físico
ts2 = (np.arange(CH) + 0.5) / CH
X, T = np.meshgrid(xs, ts2)
Rr = np.array([pm.R(t) for t in ts2], np.float32)[:, None]
rel = np.abs(X) / np.maximum(Rr, 1e-4)
nc = ruido(CH, CW, 40, seed=5)
nf = ruido(CH, CW, 10, seed=6)
POLPA = np.array([200, 40, 44], np.float32)
POLPA_CL = np.array([226, 98, 88], np.float32)
MIOLO = np.array([236, 176, 160], np.float32)
BORDA = np.array([165, 20, 30], np.float32)
c2 = np.tile(POLPA, (CH, CW, 1))
c2 = mix(c2, np.tile(POLPA_CL, (CH, CW, 1)), np.clip(1 - rel / 0.8, 0, 1) ** 0.9 * (0.8 + 0.12 * nc))
# miolo claro estreito e alongado
cw = 0.15 * np.clip(np.sin(np.pi * np.clip((T - 0.02) / 0.88, 0, 1)), 0, 1) ** 0.6
miolo = np.clip(1 - (rel - cw) / 0.16, 0, 1) * np.clip((0.92 - T) / 0.1, 0, 1)
miolo *= np.clip(0.9 + 0.1 * nf, 0, 1)
# fibras: feixes finos do miolo até a casca, inclinados para a ponta
fase = 22 * (T + 0.40 * rel ** 1.2)
fib = np.exp(-(np.sin(np.pi * fase) ** 2) / 0.025) * np.clip((rel - cw) / 0.15, 0, 1) * np.clip((0.88 - rel) / 0.15, 0, 1)
c2 = mix(c2, np.tile(np.array([232, 140, 124], np.float32), (CH, CW, 1)), fib * 0.35)
c2 = mix(c2, np.tile(MIOLO, (CH, CW, 1)), miolo * 0.85)
# perto do cálice: mais claro
c2 = mix(c2, np.tile(np.array([232, 190, 172], np.float32), (CH, CW, 1)), np.clip(1 - T / 0.06, 0, 1) ** 1.5 * 0.8)
# borda (casca) escura
c2 = mix(c2, np.tile(BORDA, (CH, CW, 1)), np.clip((rel - 0.91) / 0.07, 0, 1))
c2 *= (1 + 0.03 * nf)[..., None]
cor[512:, :512] = c2
h_cut = 0.3 * fib - 0.2 * miolo + 0.15 * nf * 0.2
gx = np.gradient(h_cut, axis=1) * 2.0
gy = -np.gradient(h_cut, axis=0) * 2.0
nrm_cut = np.dstack([-gx, -gy, np.ones_like(gx)])

# ---------------------------------------------------------------- folha -------
LW, LH = 512, 512
w = (np.arange(LW) + 0.5) / LW                 # 0..1 através da folha
sl = (np.arange(LH) + 0.5) / LH                # 0 base .. 1 ponta
Wd, S = np.meshgrid(w, sl)
nl = ruido(LH, LW, 30, seed=9)
VERDE = np.array([72, 104, 44], np.float32)
VERDE_ESC = np.array([44, 70, 28], np.float32)
VERDE_CL = np.array([118, 146, 70], np.float32)
c3 = mix(np.tile(VERDE_ESC, (LH, LW, 1)), np.tile(VERDE, (LH, LW, 1)), np.clip(S * 1.8, 0, 1))
nerv = np.exp(-((Wd - 0.5) / 0.035) ** 2)
lat = np.exp(-(np.sin(np.pi * (S * 7 - np.abs(Wd - 0.5) * 5)) ** 2) / 0.04) * (np.abs(Wd - 0.5) > 0.05) * 0.5
c3 = mix(c3, np.tile(VERDE_CL, (LH, LW, 1)), np.clip(nerv * 0.8 + lat * 0.3, 0, 1))
c3 = mix(c3, np.tile(np.array([92, 92, 46], np.float32), (LH, LW, 1)), np.clip((S - 0.85) / 0.15, 0, 1) * 0.5)  # pontinha seca
c3 *= (1 + 0.05 * nl)[..., None]
cor[512:, 512:] = c3
h_leaf = 0.6 * nerv + 0.2 * lat
gx = np.gradient(h_leaf, axis=1) * 1.5
gy = -np.gradient(h_leaf, axis=0) * 1.5
nrm_leaf = np.dstack([-gx, -gy, np.ones_like(gx)])

# ---------------------------------------------------------------- salva -------
nrm = np.zeros((N, N, 3), np.float32)
nrm[:SH] = nrm_pele
nrm[512:, :512] = nrm_cut
nrm[512:, 512:] = nrm_leaf
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
Image.fromarray(np.clip(cor, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "morango_cor.png"))
Image.fromarray(np.clip(cor, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "morango_cor.jpg"), quality=90)
Image.fromarray(np.clip((nrm * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "morango_normal.png"))
print("OK morango", len(sementes), "sementes")
