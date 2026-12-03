# Perfil do morango, compartilhado pela textura (tex_morango.py) e pela geometria
# (bolo_build.py). Unidades normalizadas: comprimento L = 1, t = 0 no cálice, t = 1 na ponta.
import math

RMAX = 1.0 / 2.75          # raio máximo relativo ao comprimento (morango gordinho, tipo coração)
T_OMBRO = 0.27             # onde fica o ombro (raio máximo)


def f(t):
    t = min(max(t, 0.0), 1.0)
    if t < T_OMBRO:
        return math.sin(0.5 * math.pi * t / T_OMBRO) ** 0.55
    x = (t - T_OMBRO) / (1 - T_OMBRO)
    return max(0.0, 1 - x ** 1.7) ** 0.72


def R(t):
    return RMAX * f(t)


def dRdt(t, h=1e-4):
    return (R(min(t + h, 1)) - R(max(t - h, 0))) / (min(t + h, 1) - max(t - h, 0))


def z_cal(t):
    # leve depressão onde entra o cálice
    return 0.035 * max(0.0, 1 - t / 0.09) ** 2


# tabela de comprimento de arco ao longo do meridiano (para espaçar sementes)
_N = 2000
_TS = [i / _N for i in range(_N + 1)]
_S = [0.0]
for i in range(1, _N + 1):
    t0, t1 = _TS[i - 1], _TS[i]
    dz = (t1 - t0)
    dr = R(t1) - R(t0)
    _S.append(_S[-1] + math.hypot(dz, dr))
S_TOTAL = _S[-1]


def arco(t):
    i = min(int(t * _N), _N - 1)
    k = t * _N - i
    return _S[i] + (_S[i + 1] - _S[i]) * k


def t_de_arco(s):
    lo, hi = 0, _N
    while lo < hi:
        m = (lo + hi) // 2
        if _S[m] < s:
            lo = m + 1
        else:
            hi = m
    return _TS[lo]
