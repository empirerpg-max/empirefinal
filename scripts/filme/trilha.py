#!/usr/bin/env python3
"""A trilha inteira do filme de boas-vindas. trilha.py pasta-do-mashup saida.wav

A música é só o mashup (ladoA.wav e ladoB.wav, de scripts/mashup/megamix/5-mixar.py; final.wav, de 7-lado.py).
Aqui entram o disco (agulha, chiado, rasgo), o ar das passagens e o sono da Fama.
Os instantes vêm de video/src/filme/roteiro.ts.
"""
import json, subprocess as sp, sys
from pathlib import Path
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt, resample_poly
from scipy.ndimage import maximum_filter1d, uniform_filter1d
RAIZ = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(RAIZ / "scripts")); import sons as s
PASTA = Path(sys.argv[1]); SR = 44100; assert s.SR in (44100, 48000)
R = json.loads(sp.check_output(["bun", "-e", f'import * as R from "{RAIZ}/video/src/filme/roteiro"; console.log(JSON.stringify({{ A: R.LADO_A, FA: R.FIM_A, V: R.VIRA, B: R.LADO_B, FB: R.FIM_B, AB: R.ABERTURA / R.FPS, VO: R.VOLTA, T: R.TOTAL / R.FPS, ba: R.BATIDA_P, b1: R.BATIDA_A, falas: R.FALAS.map((f) => f.de) }}))']))
N = int(R["T"] * SR); rng = np.random.default_rng(2026); musica, ar = np.zeros((N, 2)), np.zeros((N, 2))
F = lambda t, f, y, o=2: sosfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
def som(x): x = resample_poly(x, 147, 160, axis=0) if s.SR == 48000 else x; return x if x.ndim == 2 else np.stack([x, x], 1) * .707
def poe(dst, onde, x, vol=1., lado=0.):
    x = som(x) if x.ndim == 1 else x; i = int(round(onde * SR)); j = max(0, -i); n = min(len(x) - j, N - i - j)
    if n > 0: dst[i + j: i + j + n] += x[j: j + n] * vol * np.array([1 - max(0, lado), 1 + min(0, lado)])
le = lambda n: sf.read(PASTA / n, always_2d=True)[0]
def fade(y, a, z): y = y.copy(); a, z = max(2, int(a * SR)), max(2, int(z * SR)); y[:a] *= np.linspace(0, 1, a)[:, None] ** .7; y[-z:] *= np.linspace(1, 0, z)[:, None] ** 1.4; return y
def abre(y, f0, f1, n=10):
    p = np.linspace(0, n - 1, len(y)); return sum(F("low", f, y) * np.clip(1 - abs(p - i), 0, 1)[:, None] for i, f in enumerate(np.geomspace(f0, f1, n)))
def sala(y, t60=2.6):
    from scipy.signal import fftconvolve
    n = int(t60 * SR); ir = F("low", 5200, F("high", 240, rng.normal(0, 1, (n, 2)))) * np.exp(-6.9 * np.arange(n) / SR / t60)[:, None]; ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(y[:, c], ir[:, c])[: len(y) + n] for c in (0, 1)], 1)
def chiado(d, forca=1.):
    """O disco girando sem música: um sopro fino, estalos soltos e a volta que se repete (33 rpm)."""
    n = int(d * SR); x = F("band", [900, 7000], rng.normal(0, 1, (n, 2))) * .010 + F("low", 90, rng.normal(0, 1, (n, 2))) * .05
    for t in np.r_[rng.uniform(0, d, int(d * 11)), np.arange(.3, d, 1.8), np.arange(.42, d, 1.8)]:
        i = int(t * SR); k = int(rng.uniform(.0006, .003) * SR); m = min(n, i + 6 * k); e = rng.normal(0, 1, (m - i, 1)) * np.exp(-np.arange(m - i) / k)[:, None]; x[i:m] += e * rng.exponential(.045) * rng.uniform(.4, 1, 2)
    return F("high", 60, x) * forca
def agulha():
    n = int(.5 * SR); t = np.arange(n) / SR; e = np.sin(2 * np.pi * 62 * t) * np.exp(-t * 16) * .5 + F("band", [300, 4200], rng.normal(0, 1, n)) * np.exp(-t * 95) * .9; e[int(.07 * SR):] += (F("band", [1200, 7000], rng.normal(0, 1, n)) * np.exp(-t * 130))[: n - int(.07 * SR)] * .5; return np.stack([e, e], 1)
def coracao(v=1.):
    t = np.arange(int(.4 * SR)) / SR; x = np.sin(2 * np.pi * np.cumsum(44 + 34 * np.exp(-t * 30)) / SR) * np.exp(-t * 11); return np.stack([x, x], 1) * v
def acorde(notas, d, corte, ataque=2.):
    t = np.arange(int(d * SR)) / SR; y = np.zeros((len(t), 2))
    for n in notas:
        for dt, l in ((-.004, .2), (.0, .5), (.004, .8)):
            f = 440 * 2 ** ((n - 69) / 12) * (1 + dt); f0 = rng.random(); x = sum(np.sin(2 * np.pi * (f * k * t + f0 * k)) / k / (1 + (f * k / corte) ** 4) for k in range(1, 9)); y += np.stack([x * np.sqrt(1 - l), x * np.sqrt(l)], 1)
    return y / len(notas) * (np.minimum(1, t / ataque) * np.minimum(1, (d - t) / 1.2))[:, None]

# O escuro, antes da agulha. Cada nome cai numa batida.
A, ba = R["A"], R["ba"]; ENCOSTA = 25 * ba
poe(ar, 0, acorde([36, 48, 55, 60], ENCOSTA + 1.2, 420), .17)
for k in range(0, 24, 2): poe(ar, k * ba, coracao(), .20 + .010 * k)
for k, f in enumerate(R["falas"]): poe(ar, f * ba, s.impacto(2.2), .16 + .03 * k); poe(ar, f * ba - .34, s.sopro(.5, .7, 200, 3500, 40 + k), .16, .4 if k % 2 else -.4)
poe(ar, ENCOSTA, agulha(), .55); poe(ar, ENCOSTA, fade(chiado(R["B"] - ENCOSTA), .05, .02), .62)
# A agulha encostou: o Lado A já toca, mas ainda dentro do sulco.
a = le("ladoA.wav"); d = A - ENCOSTA; ini = 8 * R["b1"] - d; pre = a[int(ini * SR): int(8 * R["b1"] * SR)]
poe(musica, ENCOSTA, fade(abre(pre, 260, 900) * 1.1, .08, .02)); poe(musica, A, a)
poe(ar, A - 1.9, s.subida(1.9), .22); poe(ar, A, s.impacto(2.2), .30); poe(ar, A + 6.55 * R["b1"] - .1, s.sopro(1.0, .8, 250, 7000, 61), .24)
# Maio: só o chiado. O silêncio também é do ano.
poe(ar, R["FA"] + 1.0, coracao(), .20); poe(ar, R["FA"] + 1.9, coracao(), .16)
# A virada: o disco sai, gira e o som volta rasgado.
V, B = R["V"], R["B"]; poe(ar, V + .25, s.sopro(1.5, .55, 160, 3000, 71), .30, -.5); poe(ar, V + 1.5, s.sopro(1.6, .6, 200, 4500, 72), .34, .5); poe(ar, V + 3.0, agulha(), .40)
b = le("ladoB.wav"); u = int(.0385 * SR); raspa = np.concatenate([b[int(4 * SR): int(4 * SR) + 6 * u][:: -1][: int(6 * u * q)] for q in (1, .75, .5, .5, .25, .25)]); m = int((B - V - 3.05) * SR); raspa = raspa[-m:] if len(raspa) >= m else raspa
poe(musica, B - len(raspa) / SR, fade(F("high", 260, raspa), .05, .004), .55); poe(ar, B - 2.4, s.subida(2.4), .42)
poe(ar, B, s.impacto(3.2), .52); poe(musica, B, b)
# A parede se enrola: a música para na pancada e o que sobra é a sala.
FB, AB, VO = R["FB"], R["AB"], R["VO"]; cauda = b[-int(.5 * SR):]; poe(ar, FB, sala(cauda, 3.2)[int(.5 * SR):], .20); poe(ar, FB, s.impacto(3.6), .62); poe(ar, FB - .1, s.sopro(2.4, .3, 150, 5000, 81), .30)
# O disco girando, ouvido de longe, a 120: nove compassos até a pancada da volta.
h = json.load(open(PASTA / "s120/hyun.json")); y = le("s120/hyun-i.wav"); o = int((h["antes"] - .024) * SR); y = y[o: o + 8 * SR]; y = np.r_[y, y]; longe = F("low", 620, F("high", 70, y)); k = np.interp(np.arange(len(longe)) / SR, [0, 2, 5, 11, 15.4, 16], [0, .0, 1, 1, 0, 0])[:, None]; g = pyln.Meter(SR).integrated_loudness(longe); longe = longe * 10 ** ((-25 - g) / 20) * k
poe(musica, FB, longe); poe(musica, FB, sala(longe, 2.4), .22); poe(ar, FB + .6, fade(chiado(AB - FB + .4), 1.5, 2.), .5); poe(ar, FB + 1, acorde([41, 53, 56, 60, 63], VO - FB - 2.2, 640, 3.), .15)
# O sono, o susto e a pancada.
ab = lambda t: AB + t - 1.5 - (6 if t > 6 else 0)
for t in (.5, 1.): poe(ar, AB + t - .5, coracao(), .30); poe(ar, AB + t - .28, coracao(), .18)
poe(ar, ab(2.5), s.impacto(1.4), .30); poe(ar, ab(2.5), s.brilho(1320), .12); poe(ar, ab(2.5), s.brilho(1980), .07); poe(ar, VO - 1.45, s.subida(1.45), .46); poe(ar, VO - .9, s.sopro(1.1, .8, 200, 7000, 12), .40)
f = le("final.wav"); f = f[: int((R["T"] - VO) * SR)]; f = f * np.interp(np.arange(len(f)) / SR, [0, ab(26.6) - VO, ab(27.9) - VO], [1, 1, 0])[:, None]; poe(musica, VO, f)
poe(ar, VO, s.impacto(3.), .55); poe(ar, ab(5.93) - .4, s.sopro(.8, .5, 300, 8000, 50), .26); [poe(ar, ab(x) - .34, s.sopro(.5, .62, 300, 8000, 51 + i), .24, .5 if i % 2 else -.5) for i, x in enumerate((12.5, 13, 13.5))]
poe(ar, ab(20) - 4.2, s.subida(4.), .36); poe(ar, ab(20), s.impacto(3.6), .70); poe(ar, ab(22) - .05, s.sopro(.9, .4, 250, 6000, 91), .22, -.4); poe(ar, ab(24.4), s.brilho(1568), .20, -.5); poe(ar, ab(26), s.impacto(2.), .34)
# A música respira um pouco debaixo de cada pancada, e o teto segura o pico.
e = uniform_filter1d(maximum_filter1d(np.abs(F("low", 200, ar)).max(1), 2205), 2205); tudo = musica * (1 - np.clip(e - .12, 0, .5) * .7)[:, None] + ar
tudo[int((R["T"] - .5) * SR):] *= np.linspace(1, 0, N - int((R["T"] - .5) * SR))[:, None]
teto = 10 ** (-1.6 / 20); p = maximum_filter1d(np.abs(resample_poly(tudo, 2, 1, axis=0)).max(1), 2 * 441)[::2][:N]; red = np.minimum(1, teto / np.maximum(p, 1e-9)); red = uniform_filter1d(np.minimum(red, uniform_filter1d(red, 441)), 441); tudo = tudo * red[:, None]; tudo = np.clip(tudo, -teto, teto)
sf.write(sys.argv[2], tudo, SR, subtype="PCM_16"); M = pyln.Meter(SR)
print("s", round(N / SR, 2), "LUFS", round(M.integrated_loudness(tudo), 1), "pico", round(20 * np.log10(np.abs(tudo).max()), 2), "teto", round(20 * np.log10(red.min()), 1)); m = [("escuro", 0, ENCOSTA), ("sulco", ENCOSTA, A), ("lado A", A, R["FA"]), ("maio", R["FA"], V), ("virada", V, B), ("lado B", B, FB), ("disco", FB, AB), ("sono", AB, VO), ("subida", VO, ab(20)), ("2026", ab(20), R["T"])]
print(*(f"{n}: {i:.2f}-{z:.2f} {M.integrated_loudness(tudo[int(i * SR): int(z * SR)]):.1f}" for n, i, z in m), sep="\n")
