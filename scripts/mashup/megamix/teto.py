"""O teto de pico real, num lugar só (mixagem e trilha). Olha 5 ms à frente, desce sem estalo e volta em 150 ms: voltar rápido demais raspa o grave."""
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import resample_poly
def pico_real(m): return np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[: len(m)]
def teto(m, sr, db=-1.5, volta=.15, passo=32):
    alvo = 10 ** (db / 20); w = int(.005 * sr); pk = maximum_filter1d(pico_real(m), 2 * w + 1); g = np.minimum(1, alvo / np.maximum(pk, 1e-9)); n = -(-len(g) // passo); q = np.minimum.reduceat(g, np.arange(0, len(g), passo)); c = np.exp(-passo / (volta * sr)); o = np.empty(n); v = 1.
    for i in range(n): v = min(q[i], 1 - (1 - v) * c); o[i] = v
    o = np.minimum(o, np.r_[o[1:], 1]); o = np.minimum(o, np.r_[1, o[:-1]]); r = np.interp(np.arange(len(g)), np.arange(n) * passo + passo / 2, o); r = np.minimum(uniform_filter1d(r, w), 1); y = m * r[:, None]
    p = pico_real(y).max(); return (y * min(1, alvo / p), 20 * np.log10(r))
