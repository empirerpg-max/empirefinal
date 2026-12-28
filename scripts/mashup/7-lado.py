"""Mixa um lado inteiro do disco. 7-lado.py plano.json saida.wav   (na pasta do mashup)

plano: {"alvo": 112, "abre": 2, "fecha": 1, "partes": [{"base", "ob", "sb", "forca", "vozes": [[nome, oa, sv], ...],
        "cola": 0..1 percussão comum, "rufo": 1 cresce até a próxima parte, "mudo": batidas de silêncio no fim}]}
A pasta das separações vem de SB (sB a 112/130, s120 a 120).
Uma base por vez, uma voz por vez. A voz entra e sai em respiro, nunca no meio da palavra.
"""
import json, os, subprocess as sp, sys
import numpy as np, soundfile as sf, pyloudnorm as pl
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SB = os.environ.get("SB", "sB"); SR = 44100; M = pl.Meter(SR); rng = np.random.default_rng(2026)
P = json.load(open(sys.argv[1])); ALVO = P["alvo"]; BAR = 240 / ALVO; b = lambda x: int(round(x * BAR * SR))
AJ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ajuste.json")))
def tom(n, k, s):
    d = json.load(open(f"{SB}/{n}.json")); o = f"{SB}/{n}-{k}{'%+d' % s if s else ''}.wav"
    if not os.path.exists(o): sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", f"{SB}/{n}-{k}0.wav", "-af", f"rubberband=tempo={d['razao']}:pitch={2 ** (s / 12)}:pitchq=quality:formant={'preserved' if k == 'v' else 'shifted'}", "-ar", "44100", "-c:a", "pcm_f32le", o], check=True)
    x, _ = sf.read(o); return x, d["antes"] + AJ.get(n, 0) / 1000
comp = lambda p: 4 * len(p["vozes"]) + p.get("mais", 0)
F = lambda t, f, y, o=2: sosfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
FF = lambda t, f, y, o=2: sosfiltfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
def nivel(y, alvo): return y * 10 ** ((alvo - M.integrated_loudness(y)) / 20)
def fade(y, a, z):
    y = y.copy(); a, z = max(2, int(a * SR)), max(2, int(z * SR)); y[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None]; y[-z:] *= np.cos(np.linspace(0, np.pi / 2, z))[:, None]; return y
def comprime(y, lim=-20., raz=2.5, at=.006, so=.12):
    e = np.sqrt((y ** 2).mean(1)); from_ = np.zeros_like(e); ca, cs = np.exp(-1 / (at * SR / 32)), np.exp(-1 / (so * SR / 32)); q = e[::32]; o = np.zeros_like(q); v = 0.
    for i, x in enumerate(q): v = (ca if x > v else cs) * v + (1 - (ca if x > v else cs)) * x; o[i] = v
    db = 20 * np.log10(o + 1e-9); g = np.where(db > lim, (lim - db) * (1 - 1 / raz), 0); return y * 10 ** (np.interp(np.arange(len(y)), np.arange(len(g)) * 32, g) / 20)[:, None]
def sala(y, t60, pre, claro):
    n = int(t60 * 1.2 * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-6.9 * np.arange(n) / SR / t60)[:, None]; ir = F("low", claro, F("high", 260, ir)); ir /= np.sqrt((ir ** 2).sum(0)); r = np.stack([fftconvolve(y[:, c], ir[:, c])[: len(y)] for c in (0, 1)], 1); p = int(pre * SR); return np.r_[np.zeros((p, 2)), r[: len(r) - p]]
def varre(y, f0, f1, n=9):
    fs = np.geomspace(f0, f1, n); p = np.linspace(0, n - 1, len(y)); o = np.zeros_like(y)
    for i, f in enumerate(fs): o += F("low", min(f, 20000), y) * np.clip(1 - abs(p - i), 0, 1)[:, None]
    return o
def quieto(y, t, antes, depois):
    """O instante mais calado em volta de t: é ali que se corta uma voz."""
    e = np.convolve((y ** 2).mean(1), np.ones(int(.03 * SR)) / int(.03 * SR), "same"); a, z = max(0, int((t - antes) * SR)), min(len(e) - 1, int((t + depois) * SR)); return a + int(np.argmin(e[a:z])) if z > a else int(t * SR)

n_c = P["abre"] + sum(comp(p) for p in P["partes"]) + P["fecha"]; L = b(n_c); base = np.zeros((L + b(2), 2)); voz = np.zeros_like(base); fx = np.zeros_like(base); marcas = []
def poe(y, i, dst):
    j = max(0, -i); n = min(len(y) - j, len(dst) - i - j); dst[i + j: i + j + n] += y[j: j + n]
c = P["abre"]
for k, p in enumerate(P["partes"]):
    n = comp(p); y, o = tom(p["base"], "i", p.get("sb", 0)); f = p.get("forca", 0)
    s = int(o * SR) + b(p["ob"]); fecha = P["fecha"] if k == len(P["partes"]) - 1 else 0; q = y[max(0, s): s + b(n)]
    if len(q) < b(n): q = np.r_[q, y[max(0, s): max(0, s) + b(n) - len(q)]]
    q = nivel(q, -16 + f); fim = b(n) - b(.5)
    if p.get("calmo"):
        # Metade da parte sem o grave e mais baixa: é o descanso que faz a volta parecer grande.
        m4 = b(4); r0 = nivel(FF("low", 4200, FF("high", 170, q)), -21.5); w = np.clip((np.arange(len(q)) - m4 + 400) / 400, 0, 1)[:, None]; q = r0 * (1 - w) + q * w
    if k == 0 and P["abre"]:
        a = y[max(0, s): s + b(P["abre"])]; a = nivel(a, -18 + f); poe(fade(varre(a, 260, 12000), .4, .004), 0, base)
    if not fecha:
        # Virada: a base fecha e a última batida gagueja, para a próxima entrar limpa.
        q[fim:] = varre(q[fim:], 16000, 700); u = b(.25); cel = q[b(n) - 2 * u: b(n) - 2 * u + u // 2].copy(); cel = fade(cel, .002, .006)
        q[b(n) - u:] = np.r_[cel, cel, np.zeros((u, 2))][: u] * .9
    if p.get("mudo"): q[b(n) - b(p["mudo"] / 4):] *= 0
    poe(fade(q, .003, .008), b(c), base)
    if fecha and P.get("sobe"):
        # Fecha subindo: o grave sai, o resto abre e tudo para na pancada.
        r = y[s + b(n): s + b(n + fecha)]; r = r if len(r) >= b(fecha) * .98 else y[s: s + b(fecha)]; r = nivel(r, -16 + f); w = np.linspace(0, 1, len(r))[:, None]; r = r * (1 - w) + FF("high", 700, r) * w * 1.1; u = b(.125); cel = r[b(fecha - .5): b(fecha - .5) + u].copy(); cel = fade(cel, .002, .01); r[b(fecha - .5):] = 0
        for g in range(4): t0 = b(fecha - .5) + g * u; h = min(u, len(r) - t0); r[t0: t0 + h] = cel[:h] * (.7 + .1 * g)
        poe(fade(r, .003, .02), b(c + n), base)
        for i in [i / 2 for i in range(8)] + [4 + i / 4 for i in range(8)] + [6 + i / 8 for i in range(16)]: z = i / 8; poe(FF("band", [500 + 1500 * z, 3500 + 6000 * z], F("high", 400, rng.normal(0, 1, (int(.11 * SR), 2))) * np.exp(-np.arange(int(.11 * SR)) / SR * 34)[:, None]) * (.02 + .11 * z ** 1.6), b(c + n + (fecha * 4 - 8 + i) / 4), fx)
    elif fecha:
        # O disco para: a rotação cai e leva o tom junto.
        r = y[s + b(n): s + b(n + fecha)]; r = r if len(r) >= b(fecha) * .9 else y[s: s + b(fecha)]; r = nivel(r, -16 + f); m = b(fecha); vel = np.clip(1 - (np.arange(m) / (m * .92)), 0, 1) ** 1.25; pos = np.minimum(np.cumsum(vel), len(r) - 2); ip = pos.astype(int); fr = (pos - ip)[:, None]; r2 = r[ip] * (1 - fr) + r[ip + 1] * fr; poe(fade(r2 * np.clip(vel * 2.2, 0, 1)[:, None], .003, .05), b(c + n), base)
    for j, (nome, oa, sv) in enumerate(p["vozes"]):
        y, o = tom(nome, "v", sv); t = o + oa * BAR; bt = BAR / 4; a = quieto(y, t, bt * 1.0, .03); z = quieto(y, t + 4 * BAR, bt * .9, bt * .35); v = y[a:z]
        v = F("high", 120, v, 3); v = v + .35 * F("band", [2500, 6500], v, 1); v = nivel(comprime(nivel(v, -18)), -14.6 + p.get("voz", 0)); v = fade(v, .012, .05); i = b(c + 4 * j) + a - int(t * SR); poe(v, i, voz); marcas.append((round((c + 4 * j) * BAR, 2), nome, p["base"], round((a / SR - t) * 1000), round((z / SR - t - 4 * BAR) * 1000)))
        # O fim da frase ecoa na batida e some por baixo da próxima voz.
        cau = v[-b(.25):]; e = i + len(v)
        for g in range(1, 5): poe(fade(F("low", 5200 / g ** .7, F("high", 300, cau)), .01, .03) * .34 ** (g * .8) * (np.array([1.15, .7]) if g % 2 else np.array([.7, 1.15])), e - len(cau) + b(.1875 * g), fx)
    c += n
fx += sala(voz, 1.5, .022, 6500) * .20 + sala(voz, .5, .008, 8000) * .10
# Troca de parte: ruído que sobe, um respiro e a pancada no primeiro tempo.
c = P["abre"]
for k, p in enumerate(P["partes"]):
    n = b(1); r = F("high", 1500, rng.normal(0, 1, (n, 2))) * (np.linspace(0, 1, n)[:, None] ** 3.2) * .06; r[-b(.03):] *= 0; poe(r, b(c - 1), fx)
    x = np.arange(int(1.1 * SR)) / SR; g = np.sin(2 * np.pi * (41 * x + 60 * (1 - np.exp(-x * 24)) / 24)) * np.exp(-x * 4.2) * P.get("pancada", .34); ch = F("high", 4200, rng.normal(0, 1, (len(x), 2))) * np.exp(-x * 4)[:, None] * .05; poe(g[:, None] + ch, b(c), fx); c += comp(p)
# A percussão comum cola músicas diferentes: chimbal no contratempo, palma no 2 e no 4.
def grao(d, f, k): x = np.arange(int(d * SR)); return F("high", f, rng.normal(0, 1, (len(x), 2))) * np.exp(-x / SR * k)[:, None]
CHI = [grao(.09, 7500, 60) for _ in range(4)]; PAL = [sum(np.r_[np.zeros((int(a * SR), 2)), FF("band", [1100, 5200], grao(.2, 900, 26))][: int(.2 * SR)] * g for a, g in ((0, .6), (.011, .6), (.023, 1.))) for _ in range(3)]
c = P["abre"]; bt = 1 / 4
for k, p in enumerate(P["partes"]):
    n = comp(p); u = p.get("cola", 0); fimp = n * 4 - p.get("mudo", 0)
    if u:
        for i in range(n * 4):
            if i >= fimp: break
            poe(CHI[i % 4] * .050 * u, b(c + (i + .5) * bt), fx)
            if i % 2: poe(PAL[i % 3] * .085 * u, b(c + i * bt), fx)
            if n * 4 > 8 and i >= 8: poe(CHI[(i + 1) % 4] * .022 * u, b(c + (i + .25) * bt), fx); poe(CHI[(i + 2) % 4] * .022 * u, b(c + (i + .75) * bt), fx)
    if p.get("rufo"):
        # Dois compassos: colcheias, semicolcheias e fusas, cada vez mais agudo.
        pos = [i / 2 for i in range(8)] + [4 + i / 4 for i in range(8)] + [6 + i / 8 for i in range(16)]
        for i in pos:
            z = i / 8
            if n * 4 - 8 + i < fimp: poe(FF("band", [500 + 1500 * z, 3500 + 6000 * z], grao(.11, 400, 34)) * (.02 + .10 * z ** 1.6), b(c + (n * 4 - 8 + i) * bt), fx)
    c += n
# A voz abre espaço no meio da base; o grave fica no centro.
env = F("low", 5, np.abs(voz).max(1), 1); g = np.clip(env / .10, 0, 1)[:, None]; base -= FF("band", [380, 3600], base, 1) * g * .36
gr = FF("low", 120, base); base += gr.mean(1, keepdims=True) - gr
m = (base + voz + fx)[: L + b(P.get("cauda", 0))]; m = comprime(m, -14, 1.7, .02, .16); m = m * 10 ** ((-13.2 - M.integrated_loudness(m)) / 20); m = np.tanh(m * 1.08) / 1.08
pk = np.abs(m).max(1); w = int(.004 * SR); mx = np.lib.stride_tricks.sliding_window_view(np.r_[np.zeros(w), pk, np.zeros(w)], 2 * w + 1).max(1); gn = np.minimum(1, .84 / np.maximum(mx, 1e-9)); gn = np.minimum(gn, FF("low", 28, gn, 1)); m = np.clip(m * gn[:, None], -.87, .87)
sf.write(sys.argv[2], m, SR, subtype="FLOAT"); json.dump(dict(marcas=marcas, dura=len(m) / SR), open(sys.argv[2][:-4] + ".json", "w"))
print("LUFS", round(M.integrated_loudness(m), 1), "pico", round(20 * np.log10(np.abs(m).max()), 2), "s", round(len(m) / SR, 2), "limite", round(20 * np.log10(gn.min()), 1), "dB"); [print(*x) for x in marcas]
c = P["abre"]
for p in P["partes"]: n = comp(p); a, z = b(c), b(c + n); print(p["base"], "voz", round(M.integrated_loudness(voz[a:z]), 1), "base", round(M.integrated_loudness(base[a:z]), 1), "tudo", round(M.integrated_loudness(m[a:z]), 1)); c += n
