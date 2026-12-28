"""Exame do som. 10-exame.py mix.wav pistas casado.json [referencia.wav]   (pistas = prefixo gravado com PISTAS= no 5-mixar)
Voz por voz: quanto fica acima da base, chiado do s, aspereza, brilho. No todo: volume por passagem, pico real, fase, mono, cliques e equilíbrio."""
import json, sys, numpy as np, soundfile as sf, pyloudnorm as pl
from scipy.signal import butter, sosfiltfilt, resample_poly, welch
m, SR = sf.read(sys.argv[1]); P = json.load(open(sys.argv[3])); V, B, C = (sf.read(f"{sys.argv[2]}-{k}.wav")[0] for k in ("voz", "base", "cheio")); ME = pl.Meter(SR); db = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-12)
FX = {"corpo": (200, 1000), "presenca": (1000, 2500), "aspera": (2500, 5000), "s": (5000, 10000), "ar": (10000, 16000)}; F = lambda y, f: sosfiltfilt(butter(3, f, "band", fs=SR, output="sos"), y, axis=0); vb = {k: F(V, f) for k, f in FX.items()}; fala = F(V, (400, 4000)); fb = F(B + C, (400, 4000)); t0 = 0; L = []
def p95(y, w=1323): e = np.sqrt((y[: len(y) // w * w] ** 2).mean(1).reshape(-1, w).mean(1)); return 20 * np.log10(np.percentile(e, 95) + 1e-9)
for S_ in P["secoes"]:
    bar = 240 / S_["alvo"]
    for b in S_["blocos"]:
        c = b["c"]
        for j, v in enumerate(b["vozes"]):
            a, z = int((t0 + c * bar) * SR), int((t0 + (c + v["k"]) * bar) * SR); c += v["k"]
            if b.get("propria") and j == 0: continue
            r = p95(vb["corpo"][a:z]); L.append((v["voz"], a / SR, v["s"], db(fala[a:z]) - db(fb[a:z]), *[p95(vb[k][a:z]) - r for k in ("presenca", "aspera", "s", "ar")]))
    t0 += S_["compassos"] * bar
A = np.array([l[3:] for l in L]); md, sd = np.median(A, 0), np.std(A, 0); print(f"{'voz':32s}{'s':>7s} tom  acima  pres  aspe     s    ar   (mediana {' '.join(f'{x:.1f}' for x in md)} | espalho {' '.join(f'{x:.1f}' for x in sd)})")
for l in L: print(f"{l[0][:31]:32s}{l[1]:7.1f} {l[2]:+d} " + " ".join(f"{x:6.1f}{'*' if abs(x - a) > 1.6 * s else ' '}" for x, a, s in zip(l[3:], md, sd)))
t0 = 0
for S_ in P["secoes"]: d = S_["compassos"] * 240 / S_["alvo"]; y = m[int(t0 * SR): int((t0 + d) * SR)]; print(S_["nome"], "LUFS", round(ME.integrated_loudness(y), 1), "| por bloco", " ".join(f"{ME.integrated_loudness(y[int(b['c'] * 240 / S_['alvo'] * SR): int((b['c'] + b['k']) * 240 / S_['alvo'] * SR)]):.1f}" for b in S_["blocos"])); t0 += d
pr = 20 * np.log10(np.abs(resample_poly(m, 4, 1, axis=0)).max()); c = np.corrcoef(m[:, 0], m[:, 1])[0, 1]; mono = m.mean(1, keepdims=True); d = np.abs(np.diff(m, 2, axis=0)).max(1); q = np.convolve(d, np.ones(441) / 441, "same"); k = np.where((d > .25) & (d > 14 * q))[0]; k = k[np.r_[True, np.diff(k) > 2205]] if len(k) else k
print(f"pico real {pr:.2f} dBTP | fase {c:.2f} | amostras no teto {int((np.abs(m) > .985 * np.abs(m).max()).sum())} | crista {20 * np.log10(np.abs(m).max()) - db(m):.1f} dB | cliques {[round(x / SR, 2) for x in k][:20]}")
OIT = [(31, 62), (62, 125), (125, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
def esp(y): f, p = welch(y.T, SR, nperseg=8192); p = p.mean(0); r = np.array([10 * np.log10(p[(f >= a) & (f < z)].sum()) for a, z in OIT]); return r - 10 * np.log10(p[(f > 31) & (f < 16000)].sum())
print("faixa   ", " ".join(f"{a:6d}" for a, _ in OIT)); print("nosso   ", " ".join(f"{x:6.1f}" for x in esp(m))); print("mono-est", " ".join(f"{10 * np.log10(1):6.1f}" if False else f"{x:6.1f}" for x in (lambda e, g: g - e)(np.array([db(F(m[:SR * 60], (a, min(z, 16000)))) for a, z in OIT]), np.array([db(F(np.repeat(mono[:SR * 60], 2, 1), (a, min(z, 16000)))) for a, z in OIT]))))
if len(sys.argv) > 4: r, sr = sf.read(sys.argv[4], always_2d=True); r = resample_poly(r, 441, sr // 100, axis=0) if sr != SR else r; print("refer.  ", " ".join(f"{x:6.1f}" for x in esp(r)), "LUFS", round(ME.integrated_loudness(r), 1), "canais", r.shape[1], "crista", round(20 * np.log10(np.abs(r).max()) - db(r), 1))
