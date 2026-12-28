"""Mixa as seções casadas. 5-mixar.py casado.json saida.wav   (na pasta do mashup)
Camadas: bateria e harmonia da base, voz principal, voz que responde, efeitos. -11 LUFS no fim."""
import json, os, subprocess as sp, sys, hashlib, numpy as np, soundfile as sf, pyloudnorm as pl
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, welch
from teto import teto
SR = 44100; ME = pl.Meter(SR); rng = np.random.default_rng(2026); P = json.load(open(sys.argv[1])); PR = P["prep"]; os.makedirs("mm/r3", exist_ok=True)
F = lambda t, f, y, o=2: sosfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
FF = lambda t, f, y, o=2: sosfiltfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
FAIXA = {}
def anota(n, k, S, s, oa, kk): p = 240 / PR[n]["bpm"]; a = PR[n]["antes"]; c = FAIXA.setdefault((n, k, S["alvo"], s), [1e9, 0]); c[0] = min(c[0], max(0, a + oa * p - 1.6)); c[1] = max(c[1], a + (oa + kk) * p + 1.6)
for S_ in P["secoes"]:
    for b in S_["blocos"]:
        anota(b["base"], "i", S_, b["sb"], b["ob"], b["k"]); b.get("propria") and anota(b["base"], "x", S_, b["sb"], b["ob"], b["vozes"][0]["k"]); b.get("meio") and anota(b["meio"]["base"], "i", S_, b["meio"]["sb"], b["meio"]["ob"], b["k"] - b["meio"]["em"])
        for v in b["vozes"] + b["resp"]: anota(v["voz"], "v", S_, v["s"], v["oa"], v["k"])
def faz(n, k, alvo, raz, s):
    """k: v voz, i instrumental inteiro, x a gravação original. Motor fino (R3); instrumental e original andam numa peça só, sem separar bateria."""
    lo, hi = FAIXA[(n, k, alvo, s)]; o = f"mm/r3/{n}-{k}-{alvo:g}{s:+d}-{lo:.1f}-{hi:.1f}.wav"
    if os.path.exists(o): return o
    f = f"mm/fino/{n}-{k}.wav"; ped = o + ".e.wav"
    if k == "v": x, _ = sf.read(f if os.path.exists(f) else f"mm/st/{n}-v.wav"); x = limpa(x)
    else:
        v, _ = sf.read(f"mm/fino/{n}-v.wav" if os.path.exists(f"mm/fino/{n}-v.wav") else f"mm/st/{n}-v.wav"); d = json.load(open(f"mm/{n}.json")); x, _ = sf.read(f"full/{n}.wav", start=int(max(0, d["sep_ini"]) * SR), frames=len(v)); x = np.r_[x, np.zeros((len(v) - len(x), 2))] if len(x) < len(v) else x; x = x - v if k == "i" else x
    a, z = int(lo * SR), int(hi * SR); tam = int(len(x) / raz); sf.write(ped, x[a:z], SR, subtype="FLOAT"); sp.run(["rubberband", "-q", "-3", "-T", str(raz), "-p", str(s)] + (["-F"] if k == "v" else []) + [ped, o + ".s.wav"], check=True, stderr=sp.DEVNULL); os.remove(ped); y, _ = sf.read(o + ".s.wav"); os.remove(o + ".s.wav"); t = np.zeros((max(tam, int(a / raz) + len(y)), 2)); t[int(a / raz): int(a / raz) + len(y)] = y; sf.write(o + ".s.wav", t, SR, subtype="FLOAT"); os.rename(o + ".s.wav", o); return o
def limpa(y):
    """O resto que a separação deixa entre as palavras é o que soa de robô: some com ele sem cortar a respiração."""
    e = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(882) / 882, "same")); r = np.percentile(e, 90) + 1e-9; a = np.clip((20 * np.log10(e / r + 1e-9) + 42) / 14, 0, 1); a = np.maximum.accumulate(np.lib.stride_tricks.sliding_window_view(np.r_[np.zeros(2646), a, np.zeros(2646)][::441], 13).max(1)[:, None], 1)[:, 0]; g = np.interp(np.arange(len(y)), np.arange(len(a)) * 441, a); return y * (.06 + .94 * FF("low", 12, g, 1))[:, None]
def pega(n, k, S, s): x, _ = sf.read(faz(n, k, S["alvo"], S["raz"][n][0], s)); return x, PR[n]["antes"] / S["raz"][n][0]
def lufs(y): 
    v = ME.integrated_loudness(y) if len(y) > .45 * SR else -70; return v if np.isfinite(v) else -70
def nivel(y, a): v = lufs(y); return y * 10 ** (np.clip(a - v, -30, 18) / 20) if v > -60 else y
def fade(y, a, z):
    y = y.copy(); a, z = max(2, int(a * SR)), max(2, int(z * SR)); a, z = min(a, len(y) // 2), min(z, len(y) // 2); y[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None]; y[-z:] *= np.cos(np.linspace(0, np.pi / 2, z))[:, None]; return y
def comprime(y, lim=-20., raz=2.5, at=.006, so=.12):
    e = np.sqrt((y ** 2).mean(1)); ca, cs = np.exp(-32 / (at * SR)), np.exp(-32 / (so * SR)); q = e[::32]; o = np.zeros_like(q); v = 0.
    for i, x in enumerate(q): c = ca if x > v else cs; v = c * v + (1 - c) * x; o[i] = v
    db = 20 * np.log10(o + 1e-9); g = np.where(db > lim, (lim - db) * (1 - 1 / raz), 0); return y * 10 ** (np.interp(np.arange(len(y)), np.arange(len(g)) * 32, g) / 20)[:, None]
CENTRO = {"corpo": (200, 1000), "presenca": (1000, 2500), "aspera": (2500, 5000), "s": (5000, 10000), "ar": (10000, 16000)}
def firme(y, w=1323): y = y[: len(y) // w * w]; e = np.sqrt((y ** 2).mean(1).reshape(-1, w).mean(1)); return 20 * np.log10(np.percentile(e, 95) + 1e-9) if len(e) else -90
def segura(y, faixa, teto, forca, ref):
    """Compressor de uma faixa só: abaixa o s ou a aspereza quando passa do teto, e só nesse instante."""
    b = FF("band", faixa, y, 3); e = np.sqrt(FF("low", 45, (b ** 2).mean(1), 1).clip(1e-12)); g = np.minimum(1, (10 ** ((ref + teto) / 20) / e) ** forca); return y + b * (FF("low", 60, g, 1).clip(.35, 1) - 1)[:, None]
def timbre(y):
    """Leva cada voz para perto de uma mesma cor: a separação deixou umas abafadas e outras chiando. Correção parcial e com limite, para o artista continuar sendo ele."""
    if len(y) < SR // 2: return y
    r = firme(FF("band", CENTRO["corpo"], y, 3)); x = {k: firme(FF("band", f, y, 3)) - r for k, f in CENTRO.items()}
    if x["ar"] < -20:  # abafada: harmônicos feitos da própria voz devolvem o brilho que a separação levou
        b = FF("band", [2600, 6200], y, 3); pk = np.percentile(np.abs(b), 99.5) + 1e-9; h = FF("band", [6200, 15000], np.tanh(b / pk * 2.2) + .35 * (b / pk) ** 2, 3); falta = min(-19.5, x["ar"] + 11); y = y + h * 10 ** ((r + falta - firme(FF("band", CENTRO["ar"], h, 3))) / 20); x = {k: firme(FF("band", f, y, 3)) - r for k, f in CENTRO.items()}
    q = {"presenca": (-3.2, .6, -2.5, 3.5), "aspera": (-8.2, .6, -3.5, 3), "s": (-11, .6, -5, 3.5), "ar": (-16.5, .5, -5, 4)}; g = [0, 0] + [float(np.clip(f * (a - x[k]), lo, hi)) for k, (a, f, lo, hi) in q.items()]
    n = 2047; f = np.fft.rfftfreq(n + 1, 1 / SR); ir = np.fft.fftshift(np.fft.irfft(10 ** (np.interp(np.log2(f.clip(20)), np.log2([20, 500, 1600, 3500, 7000, 12500]), g) / 20))) * np.hanning(n + 1); y = np.stack([fftconvolve(y[:, c], ir)[n // 2 + 1:][: len(y)] for c in (0, 1)], 1)
    return segura(segura(y, [5000, 11000], -11.5, .7, r), [2500, 5000], -7, .45, r)
def sala(y, t60, pre, claro):
    n = int(t60 * 1.2 * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-6.9 * np.arange(n) / SR / t60)[:, None]; ir = F("low", claro, F("high", 260, ir)); ir /= np.sqrt((ir ** 2).sum(0)); r = np.stack([fftconvolve(y[:, c], ir[:, c])[: len(y)] for c in (0, 1)], 1); p = int(pre * SR); return np.r_[np.zeros((p, 2)), r[: len(r) - p]]
def varre(y, f0, f1, tipo="low", n=9):
    fs = np.geomspace(f0, f1, n); p = np.linspace(0, n - 1, len(y)); o = np.zeros_like(y)
    for i, f in enumerate(fs): o += F(tipo, min(f, 20000), y) * np.clip(1 - abs(p - i), 0, 1)[:, None]
    return o
def quieto(y, t, antes, depois):
    e = np.convolve((y ** 2).mean(1), np.ones(int(.03 * SR)) / int(.03 * SR), "same"); a, z = max(0, int((t - antes) * SR)), min(len(e) - 1, int((t + depois) * SR)); return a + int(np.argmin(e[a:z])) if z > a else int(max(0, t) * SR)
def grao(d, f, k): x = np.arange(int(d * SR)); return F("high", f, rng.normal(0, 1, (len(x), 2))) * np.exp(-x / SR * k)[:, None]
tar = {(n, k, S["alvo"], S["raz"][n][0], s) for S in P["secoes"] for b in S["blocos"] for n, k, s in [(b["base"], "i", b["sb"])] + ([(b["base"], "x", b["sb"])] if b.get("propria") else []) + ([(b["meio"]["base"], "i", b["meio"]["sb"])] if b.get("meio") else []) + [(v["voz"], "v", v["s"]) for v in b["vozes"] + b["resp"]]}
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda t: faz(*t), tar))
TOTAL = sum(S["compassos"] * 240 / S["alvo"] for S in P["secoes"]); N = int((TOTAL + 3) * SR); base, cheio, voz, res, fx = (np.zeros((N, 2)) for _ in range(5)); t0 = 0.
def poe(y, i, dst):
    i = int(i); j = max(0, -i); n = min(len(y) - j, len(dst) - i - j)
    if n > 0: dst[i + j: i + j + n] += y[j: j + n]
def altura(q, i):
    """A voz fica sempre na mesma distância da base, medida onde a voz mora (400 a 4000 Hz)."""
    i = max(0, i); b = (base + cheio)[i: i + len(q)]; d = lambda y: 10 * np.log10((FF("band", [400, 4000], y, 3) ** 2).mean() + 1e-9); return float(np.clip(.75 * (ACIMA - d(q) + d(b)), -3.5, 3)) if len(b) > SR // 2 else 0
ACIMA = 7.6
for iS, S in enumerate(P["secoes"]):
    BAR = 240 / S["alvo"]; b_ = lambda c: int(round((t0 + c * BAR) * SR)); d_ = lambda c: int(round(c * BAR * SR))
    for ib, B in enumerate(S["blocos"]):
        c, k = B["c"], B["k"]; z = lambda y, m: np.r_[y, np.zeros((m - len(y), 2))] if len(y) < m else y; alvoH = -21 if B.get("calmo") else -13.2 if B.get("bate") else -13.8
        def base_de(n, s, ob, kk, q="i", a=None): h, o = pega(n, q, S, s); i = int(o * SR) + d_(ob); return nivel(z(h[i: i + d_(kk)], d_(kk)), a or alvoH)
        H = base_de(B["base"], B["sb"], B["ob"], k); so = d_(B["vozes"][0]["k"]) if B.get("propria") else 0; x_ = int(.012 * SR); r_ = np.linspace(0, 1, x_)[:, None]
        if so: H[:so] = 0; H[so: so + x_] *= r_ * (not (B.get("meio") and d_(B["meio"]["em"]) == so))  # a base entra subindo de zero depois do refrão original, senão estala
        if B.get("meio"): q = B["meio"]; m = d_(q["em"]); h2 = base_de(q["base"], q["sb"], q["ob"], k - q["em"])[: len(H) - m]; H[m: m + x_] = H[m: m + x_] * (1 - r_) + h2[:x_] * r_; H[m + x_: m + len(h2)] = h2[x_:]
        # Refrão com a própria base: toca a gravação original, sem separar nada.
        if so: X = base_de(B["base"], B["sb"], B["ob"], B["vozes"][0]["k"], "x", -10.3); poe(fade(X, .004, .012), b_(c), cheio)
        if B.get("entra"): m = d_(min(4, k)); H[:m] = varre(H[:m], 350, 16000)
        if B.get("sobe"):
            m = d_(2); w = np.linspace(0, 1, m)[:, None]; H[-m:] = H[-m:] * (1 - w) + FF("high", 420, H[-m:]) * w; H[-d_(.25):] = 0
            for g in [i / 2 for i in range(8)] + [4 + i / 4 for i in range(8)] + [6 + i / 8 for i in range(8)]:
                q = g / 8; poe(FF("band", [500 + 1500 * q, 3500 + 6000 * q], grao(.11, 400, 34)) * (.02 + .10 * q ** 1.6), b_(c + k - 2 + g / 4), fx)
        elif ib + 1 < len(S["blocos"]) or iS + 1 < len(P["secoes"]): u = d_(.25); H[-u:] = varre(H[-u:], 16000, 1200)
        poe(fade(H, .004, .012), b_(c), base)
        n = d_(1); poe(F("high", 1500, rng.normal(0, 1, (n, 2))) * (np.linspace(0, 1, n)[:, None] ** 3.2) * (.08 if B.get("sobe") else .03), b_(c + k - 1), fx)
        x = np.arange(int(1.1 * SR)) / SR; g = np.sin(2 * np.pi * (41 * x + 60 * (1 - np.exp(-x * 24)) / 24)) * np.exp(-x * 4.2); forte = B.get("bate", 0) or (ib == 0 and iS > 0); poe((g[:, None] * (.42 if forte else .12) + F("high", 4200, rng.normal(0, 1, (len(x), 2))) * np.exp(-x * 3)[:, None] * (.08 if forte else .02)), b_(c), fx)
        pos = 0
        for j, v in enumerate(B["vozes"]):
            y, o = pega(v["voz"], "v", S, v["s"]); bt = BAR / 4; t = o + v["oa"] * BAR; a = quieto(y, t, bt * 1., .03); e = quieto(y, t + v["k"] * BAR, bt * .9, bt * .3); q = F("high", 110, y[a:e], 3); q = timbre(comprime(nivel(q, -18), -20, 2.2)); q = nivel(q, -13.6 + v.get("ganho", 0)); q = fade(q, .010, .045); i = b_(c + pos) + a - int(t * SR); q = teto(q * 10 ** (altura(q, i) / 20), SR, -1.5, .09)[0]  # sílaba que salta é segurada aqui, e não derruba a música inteira
            if B.get("propria") and j == 0: q = q[: max(int(.03 * SR), b_(c) - i)]
            if B.get("sobe") and j == len(B["vozes"]) - 1:
                # A última sílaba forte vira ritmo: colcheias, semicolcheias, silêncio.
                lim = b_(c + k - 1) - i; q = q[: max(lim, int(.2 * SR))]; g = q[-d_(1.2):]; ee = np.convolve((g ** 2).mean(1), np.ones(int(.09 * SR)), "valid"); p0 = int(np.argmax(ee)); 
                for gg, dd in [(0, .125), (.125, .125), (.25, .125), (.375, .125), (.5, .0625), (.5625, .0625), (.625, .0625), (.6875, .0625)]: poe(fade(g[p0: p0 + d_(dd)], .004, .012) * (.75 + .3 * gg), b_(c + k - 1 + gg), voz)
                q = fade(q, .01, .03)
            poe(q, i, voz); cau = q[-d_(.25):]
            for g in range(1, 5): poe(fade(F("low", 5200 / g ** .7, F("high", 300, cau)), .01, .03) * .30 ** (g * .8) * (np.array([1.15, .6]) if g % 2 else np.array([.6, 1.15])), i + len(q) - len(cau) + d_(.1875 * g), fx)
            pos += v["k"]
        for r in B["resp"]:
            y, o = pega(r["voz"], "v", S, r["s"]); bt = BAR / 4; t = o + r["oa"] * BAR; a = quieto(y, t, bt, .03); e = quieto(y, t + r["k"] * BAR, bt * .9, bt * .3); q = F("high", 260, y[a:e], 3); q = nivel(timbre(comprime(nivel(q, -18), -24, 3)), -20.5); m = q.mean(1, keepdims=True); dl = int(.013 * SR); q = np.c_[m[:, 0], np.r_[np.zeros(dl), m[:-dl, 0]]]; poe(fade(q, .02, .08), b_(c + r["em"]) + a - int(t * SR), res)
    t0 += S["compassos"] * BAR
# A resposta só aparece quando a principal respira; a principal abre espaço na base; o bumbo respira na harmonia.
env = lambda y, f: F("low", f, np.abs(y).max(1), 1); g = np.clip(env(voz, 6) / .09, 0, 1)[:, None]; res *= 1 - .62 * g; base -= FF("band", [400, 3600], base, 1) * g * .30
fx += sala(voz, 1.4, .02, 7000) * .15 + sala(res, 1.8, .03, 6000) * .35 + sala(voz, .4, .008, 8500) * .10
b = base + cheio; gr = FF("low", 120, b); b += gr.mean(1, keepdims=True) - gr; L = int((TOTAL + P.get("cauda", 0)) * SR); m = (b + voz + res + fx)[:L]; m = FF("high", 28, m); m = comprime(m, -12, 1.4, .02, .16)
# Masterização: a curva do megamix de referência (por oitava, 31 Hz a 16 kHz), 60% do caminho e no máximo 2 dB; teto de pico real.
REF = np.array([-6.5, -7., -9.3, -8.8, -8., -10., -13.9, -17.6, -20.3]); OIT = 31.25 * 2. ** np.arange(9)
f, p = welch(m.T, SR, nperseg=8192); p = p.mean(0); e = np.array([10 * np.log10(p[(f >= a) & (f < 2 * a)].sum()) for a in OIT]); e -= 10 * np.log10((10 ** (e / 10)).sum()); g = np.clip(.6 * (REF - e), -2, 2); n = 8191; f = np.fft.rfftfreq(n + 1, 1 / SR); ir = np.fft.fftshift(np.fft.irfft(10 ** (np.interp(np.log2(f.clip(20)), np.log2(OIT * 1.41), g) / 20))) * np.hanning(n + 1); m = np.stack([fftconvolve(m[:, c], ir)[n // 2 + 1:][: len(m)] for c in (0, 1)], 1); print("curva", g.round(1).tolist())
t0 = 0; pts = []  # cada bloco perto do volume da sua passagem (menos o trecho calmo, que é calmo de propósito)
for S in P["secoes"]:
    B_ = 240 / S["alvo"] * SR; L_ = [(int(t0 + b["c"] * B_), int(t0 + (b["c"] + b["k"]) * B_), lufs(m[int(t0 + b["c"] * B_): int(t0 + (b["c"] + b["k"]) * B_)])) for b in S["blocos"]]; md = 10 * np.log10(np.mean([10 ** (l / 10) for *_, l in L_])); t0 += S["compassos"] * B_
    for a_, z_, l in L_: q = float(np.clip(.75 * (md - l), -1, 1.5)); pts += [(a_ + 900, q), (z_ - 900, q)]
m *= 10 ** (np.interp(np.arange(len(m)), [x for x, _ in pts], [q for _, q in pts]) / 20)[:, None]; print("blocos", [round(q, 1) for _, q in pts[::2]])
for _ in range(3): m *= 10 ** ((P.get("lufs", -11) - lufs(m)) / 20); m, gn = teto(m, SR); print("segurou no pior ponto", round(gn.min(), 1), "dB; acima de 3 dB em", f"{(gn < -3).mean():.1%}")
if os.environ.get("PISTAS"): [sf.write(f"{os.environ['PISTAS']}-{k}.wav", y[:L].astype(np.float32), SR, subtype="FLOAT") for k, y in dict(voz=voz, resp=res, base=base, cheio=cheio, fx=fx).items()]
sf.write(sys.argv[2], m, SR, subtype="FLOAT"); print(f"{TOTAL:.1f}s LUFS {lufs(m):.1f} pico {20 * np.log10(np.abs(m).max()):.1f} limite {gn.min():.1f} dB"); print("voz", round(lufs(voz), 1), "base", round(lufs(b), 1), "resp", round(lufs(res), 1), "fx", round(lufs(fx), 1))
