# Retoque da textura lateral (só com pixels do próprio SAM, sem inventar padrão):
#  1) reproporciona as camadas na vertical para bater com a foto (chocolate mais alto etc.)
#  2) troca as duas faixas lisas "douradas" que o SAM criou no lugar do barbante por massa
#     (copiada da camada de massa de baixo do próprio SAM); o barbante 3D vai por cima
#  3) remove as listras verticais brancas (emendas do scan) na massa de cima
#  4) nitidez leve (unsharp mask)
import bpy
import numpy as np

# frações da altura (de baixo pra cima) medidas na textura do SAM e na foto
SRC_F = [0.0, 0.13, 0.285, 0.50, 0.79, 1.0]   # SAM: base | chocolate | meio | creme+morango | massa topo
DST_F = [0.0, 0.14, 0.38, 0.545, 0.805, 1.0]  # foto
MEIO_DST = (0.385, 0.553)    # faixa do meio (massa) no destino, a ser preenchida
MASSA_SRC = (0.03, 0.12)   # massa de baixo do SAM (fonte)


def _blur1d(a, s, axis, wrap):
    rad = max(1, int(3 * s))
    x = np.arange(-rad, rad + 1)
    k = np.exp(-0.5 * (x / s) ** 2); k /= k.sum()
    pad = [(0, 0)] * a.ndim
    pad[axis] = (rad, rad)
    ap = np.pad(a, pad, mode='wrap' if wrap else 'edge')
    out = np.zeros_like(a)
    for i, w in enumerate(k):
        sl = [slice(None)] * a.ndim
        sl[axis] = slice(i, i + a.shape[axis])
        out += w * ap[tuple(sl)]
    return out


def blur(a, s):
    return _blur1d(_blur1d(a, s, 1, True), s, 0, False)


def retocar(path_in, path_out, hs, v_off, res=1024, m_px=4):
    img = bpy.data.images.load(path_in, check_existing=False)
    A = np.array(img.pixels[:], dtype=np.float32).reshape(res, res, 4)
    rows = []
    for v0 in v_off:
        r0 = int(round(v0 * res)); r1 = int(round((v0 + hs) * res))
        rows.append((r0, r1))
    nr = min(r1 - r0 for r0, r1 in rows)
    c0, c1 = m_px, res - m_px
    # imagem cilíndrica: linhas de baixo pra cima, colunas = theta 0..2pi
    C = np.concatenate([A[r0:r0 + nr, c0:c1, :3] for r0, r1 in rows], axis=1)
    Hh, W = C.shape[:2]
    f = (np.arange(Hh) + 0.5) / Hh

    # 1) remapeamento vertical por camadas
    fs = np.interp(f, DST_F, SRC_F) * Hh - 0.5
    i0 = np.clip(np.floor(fs).astype(int), 0, Hh - 1); i1 = np.clip(i0 + 1, 0, Hh - 1)
    t = (fs - np.floor(fs))[:, None, None]
    Csrc = C.copy()
    C = Csrc[i0] * (1 - t) + Csrc[i1] * t

    # 2) faixa do meio: massa do próprio SAM (espelhada e deslocada para não repetir igual)
    d0, d1 = int(MEIO_DST[0] * Hh), int(MEIO_DST[1] * Hh)
    n = d1 - d0
    src_rows = np.linspace(MASSA_SRC[0] * Hh, MASSA_SRC[1] * Hh, n)   # estica a massa de baixo na vertical
    j0 = np.floor(src_rows).astype(int); tt = (src_rows - j0)[:, None, None]
    fill = np.roll(Csrc[j0] * (1 - tt) + Csrc[j0 + 1] * tt, W // 3, axis=1)
    w = np.ones(n)
    fe = max(4, int(0.02 * Hh))
    w[:fe] = np.linspace(0, 1, fe); w[-fe:] = np.linspace(1, 0, fe)
    C[d0:d1] = C[d0:d1] * (1 - w[:, None, None]) + fill * w[:, None, None]

    # 3) listras verticais claras na massa de cima
    # perfil médio de cada coluna na massa de cima; o que for mais claro que a vizinhança
    # (janela de 61 colunas) é listra: subtrai esse excesso coluna a coluna.
    from numpy.lib.stride_tricks import sliding_window_view
    z0, z1 = int(0.81 * Hh), int(0.975 * Hh)
    prof = C[z0:z1].mean(axis=0)                      # (W, 3)
    win = 61
    pp = np.concatenate([prof[-win:], prof, prof[:win]], axis=0)
    base = np.median(sliding_window_view(pp, win, axis=0), axis=-1)[win - win // 2: win - win // 2 + W]
    exc = prof - base
    exc = np.where(exc > 0, exc, 0.3 * exc)
    exc = _blur1d(exc[None], 1.0, 1, True)[0]
    print("listras: excesso max %.3f, colunas >0.02: %d" % (exc.mean(1).max(), int((exc.mean(1) > 0.02).sum())))
    # passa 2: excesso calculado por faixa de linhas (a listra muda de força na vertical)
    zz0 = int(0.70 * Hh)
    vw = np.clip((np.arange(zz0, Hh) - zz0) / (0.10 * Hh), 0, 1)
    keys = list(range(zz0, Hh, 4)) + [Hh - 1]
    E = []
    for zi in keys:
        p2 = C[max(0, zi - 8):zi + 9].mean(axis=0)
        q = np.concatenate([p2[-win:], p2, p2[:win]], axis=0)
        b2 = np.median(sliding_window_view(q, win, axis=0), axis=-1)[win - win // 2: win - win // 2 + W]
        e2 = p2 - b2
        E.append(np.where(e2 > 0, e2, 0.3 * e2))
    E = np.array(E)
    for zi, wv in zip(range(zz0, Hh), vw):
        k = np.interp(zi, keys, np.arange(len(keys)))
        k0 = int(k); k1 = min(k0 + 1, len(keys) - 1); tk = k - k0
        e = E[k0] * (1 - tk) + E[k1] * tk
        C[zi] = C[zi] - wv * _blur1d(e[None], 1.0, 1, True)[0]

    # 4) nitidez leve
    Cb = blur(C, 1.4)
    C = np.clip(C + 0.45 * (C - Cb), 0, 1)

    # devolve para as duas faixas + sangria nas margens
    half = W // 2
    for k, (r0, r1) in enumerate(rows):
        part = C[:, k * half:(k + 1) * half]
        A[r0:r0 + nr, c0:c1, :3] = part
        A[r0:r0 + nr, :c0, :3] = part[:, :1]
        A[r0:r0 + nr, c1:, :3] = part[:, -1:]
        for b in range(1, 10):
            if r0 - b >= 0:
                A[r0 - b, :, :3] = A[r0, :, :3]
            if r0 + nr - 1 + b < res:
                A[r0 + nr - 1 + b, :, :3] = A[r0 + nr - 1, :, :3]
    A[:, :, 3] = 1
    out = bpy.data.images.new("bolo_lateral_tmp", res, res, alpha=False)
    out.pixels[:] = A.ravel()
    out.filepath_raw = path_out; out.file_format = 'PNG'; out.save()
    bpy.data.images.remove(out); bpy.data.images.remove(img)
    return path_out
