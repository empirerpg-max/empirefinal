"""Mixa as seções casadas. 5-mixar.py casado.json saida.wav   (na pasta do mashup)
Camadas: bateria e harmonia da base, voz principal, voz que responde, efeitos. -11 LUFS no fim."""
import json, os, subprocess as sp, sys, hashlib, numpy as np, soundfile as sf, pyloudnorm as pl
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR = 44100; ME = pl.Meter(SR); rng = np.random.default_rng(2026); P = json.load(open(sys.argv[1])); PR = json.load(open("mm/prep.json")); os.makedirs("mm/r", exist_ok=True)
F = lambda t, f, y, o=2: sosfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
FF = lambda t, f, y, o=2: sosfiltfilt(butter(o, f, t, fs=SR, output="sos"), y, axis=0)
def faz(n, k, alvo, raz, s):
    o = f"mm/r/{n}-{k}-{alvo:g}{s:+d}.wav"
    if not os.path.exists(o):
        # Voz conserva o timbre; a bateria não muda de tom.
        f = f"rubberband=tempo={raz}:pitch={2 ** ((0 if k == 'd' else s) / 12)}:pitchq=quality:formant={'preserved' if k == 'v' else 'shifted'}" + (":transients=crisp" if k == "d" else "")
        sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", f"mm/st/{n}-{k}.wav", "-af", f, "-ar", "44100", "-c:a", "pcm_f32le", o + ".tmp.wav"], check=True); os.rename(o + ".tmp.wav", o)
    return o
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
def sala(y, t60, pre, claro):
    n = int(t60 * 1.2 * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-6.9 * np.arange(n) / SR / t60)[:, None]; ir = F("low", claro, F("high", 260, ir)); ir /= np.sqrt((ir ** 2).sum(0)); r = np.stack([fftconvolve(y[:, c], ir[:, c])[: len(y)] for c in (0, 1)], 1); p = int(pre * SR); return np.r_[np.zeros((p, 2)), r[: len(r) - p]]
def varre(y, f0, f1, tipo="low", n=9):
    fs = np.geomspace(f0, f1, n); p = np.linspace(0, n - 1, len(y)); o = np.zeros_like(y)
    for i, f in enumerate(fs): o += F(tipo, min(f, 20000), y) * np.clip(1 - abs(p - i), 0, 1)[:, None]
    return o
def quieto(y, t, antes, depois):
    e = np.convolve((y ** 2).mean(1), np.ones(int(.03 * SR)) / int(.03 * SR), "same"); a, z = max(0, int((t - antes) * SR)), min(len(e) - 1, int((t + depois) * SR)); return a + int(np.argmin(e[a:z])) if z > a else int(max(0, t) * SR)
def grao(d, f, k): x = np.arange(int(d * SR)); return F("high", f, rng.normal(0, 1, (len(x), 2))) * np.exp(-x / SR * k)[:, None]
CHI = [grao(.09, 7500, 60) for _ in range(4)]; PAL = [sum(np.r_[np.zeros((int(a * SR), 2)), FF("band", [1100, 5200], grao(.2, 900, 26))][: int(.2 * SR)] * g for a, g in ((0, .6), (.011, .6), (.023, 1.))) for _ in range(3)]
tar = {(n, k, S["alvo"], S["raz"][n][0], s) for S in P["secoes"] for b in S["blocos"] for n, k, s in [(b["base"], "d", 0), (b["base"], "h", b["sb"])] + ([(b["bateria"], "d", 0)] if b.get("bateria") else []) + ([(b["meio"]["base"], "h", b["meio"]["sb"])] if b.get("meio") else []) + [(v["voz"], "v", v["s"]) for v in b["vozes"] + b["resp"]]}
with ThreadPoolExecutor(2) as ex: list(ex.map(lambda t: faz(*t), tar))
TOTAL = sum(S["compassos"] * 240 / S["alvo"] for S in P["secoes"]); N = int((TOTAL + 3) * SR); base, bat, voz, res, fx = (np.zeros((N, 2)) for _ in range(5)); marcas = []; t0 = 0.
def poe(y, i, dst):
    i = int(i); j = max(0, -i); n = min(len(y) - j, len(dst) - i - j)
    if n > 0: dst[i + j: i + j + n] += y[j: j + n]
for iS, S in enumerate(P["secoes"]):
    BAR = 240 / S["alvo"]; b_ = lambda c: int(round((t0 + c * BAR) * SR)); d_ = lambda c: int(round(c * BAR * SR))
    for ib, B in enumerate(S["blocos"]):
        c, k = B["c"], B["k"]; h, o = pega(B["base"], "h", S, B["sb"]); d, od = pega(B["base"], "d", S, 0); obd = B["ob"]
        if B.get("bateria"): d, od = pega(B["bateria"], "d", S, 0); obd = 4
        a = int(o * SR) + d_(B["ob"]); H = h[a: a + d_(k)]; a = int(od * SR) + d_(obd); D = d[a: a + d_(k)]
        z = lambda y: np.r_[y, np.zeros((d_(k) - len(y), 2))] if len(y) < d_(k) else y; H, D = z(H), z(D); alvoH = -21 if B.get("calmo") else -15.6 if B.get("bate") else -16.4; H = nivel(H, alvoH); D = nivel(D, -15.4 if B.get("bate") else -16) if lufs(D) > -45 else D
        if B.get("meio"): q = B["meio"]; h2, o2 = pega(q["base"], "h", S, q["sb"]); a = int(o2 * SR) + d_(q["ob"]); m = d_(q["em"]); h2 = nivel(z(h2[a: a + d_(k) - m])[: d_(k) - m], alvoH); x_ = int(.012 * SR); r_ = np.linspace(0, 1, x_)[:, None]; H[m: m + x_] *= 1 - r_; H[m + x_:] = 0; h2[:x_] *= r_; H[m:] += h2[: len(H) - m]
        if B.get("calmo"): D = F("high", 300, D) * .35
        if B.get("entra"): m = d_(min(4, k)); H[:m] = varre(H[:m], 350, 14000); D[:m] *= np.linspace(.0, .8, m)[:, None]
        if B.get("sobe"):
            # Dois últimos compassos: o grave sai, a voz gagueja, um tempo de silêncio e a pancada.
            m = d_(2); w = np.linspace(0, 1, m)[:, None]; H[-m:] = H[-m:] * (1 - w) + FF("high", 500, H[-m:]) * w; D[-m:] = FF("high", 260, D[-m:]) * (1 - .3 * w); u = d_(.25); H[-u:] = 0; D[-u:] = 0
            for g in [i / 2 for i in range(8)] + [4 + i / 4 for i in range(8)] + [6 + i / 8 for i in range(8)]:
                q = g / 8; poe(FF("band", [500 + 1500 * q, 3500 + 6000 * q], grao(.11, 400, 34)) * (.03 + .14 * q ** 1.6), b_(c + k - 2 + g / 4), fx)
        elif ib + 1 < len(S["blocos"]) or iS + 1 < len(P["secoes"]):
            u = d_(.25); H[-u:] = varre(H[-u:], 14000, 900)
        poe(fade(H, .004, .012), b_(c), base); poe(fade(D, .002, .006), b_(c), bat)
        n = d_(1); poe(F("high", 1500, rng.normal(0, 1, (n, 2))) * (np.linspace(0, 1, n)[:, None] ** 3.2) * (.09 if B.get("sobe") else .04), b_(c + k - 1), fx)
        x = np.arange(int(1.1 * SR)) / SR; g = np.sin(2 * np.pi * (41 * x + 60 * (1 - np.exp(-x * 24)) / 24)) * np.exp(-x * 4.2); forte = B.get("bate", 0) or (ib == 0 and iS > 0); poe((g[:, None] * (.5 if forte else .2) + F("high", 4200, rng.normal(0, 1, (len(x), 2))) * np.exp(-x * 3)[:, None] * (.09 if forte else .03)), b_(c), fx)
        if not B.get("calmo"):
            for i in range(4 * k - (1 if B.get("sobe") else 0)): poe(CHI[i % 4] * .05, b_(c + (i + .5) / 4), fx); (i % 2) and poe(PAL[i % 3] * .075, b_(c + i / 4), fx)
        pos = 0
        for j, v in enumerate(B["vozes"]):
            y, o = pega(v["voz"], "v", S, v["s"]); bt = BAR / 4; t = o + v["oa"] * BAR; a = quieto(y, t, bt * 1., .03); e = quieto(y, t + v["k"] * BAR, bt * .9, bt * .3); q = F("high", 110, y[a:e], 3); q = q + .4 * F("band", [2500, 7000], q, 1); q = comprime(nivel(q, -18), -22, 3.2); q = nivel(q, -13.6 + v.get("ganho", 0)); q = fade(q, .010, .045); i = b_(c + pos) + a - int(t * SR); marcas.append(dict(t=round(t0 + (c + pos) * BAR, 3), dura=round(v["k"] * BAR, 3), voz=v["voz"], base=B["meio"]["base"] if B.get("meio") and pos >= 4 else B["base"], secao=S["nome"]))
            if B.get("sobe") and j == len(B["vozes"]) - 1:
                # A última sílaba forte vira ritmo: colcheias, semicolcheias, silêncio.
                lim = b_(c + k - 1) - i; q = q[: max(lim, int(.2 * SR))]; g = q[-d_(1.2):]; ee = np.convolve((g ** 2).mean(1), np.ones(int(.09 * SR)), "valid"); p0 = int(np.argmax(ee)); 
                for gg, dd in [(0, .125), (.125, .125), (.25, .125), (.375, .125), (.5, .0625), (.5625, .0625), (.625, .0625), (.6875, .0625)]: poe(fade(g[p0: p0 + d_(dd)], .004, .012) * (.75 + .3 * gg), b_(c + k - 1 + gg), voz)
                q = fade(q, .01, .03)
            poe(q, i, voz); cau = q[-d_(.25):]
            for g in range(1, 5): poe(fade(F("low", 5200 / g ** .7, F("high", 300, cau)), .01, .03) * .30 ** (g * .8) * (np.array([1.15, .6]) if g % 2 else np.array([.6, 1.15])), i + len(q) - len(cau) + d_(.1875 * g), fx)
            pos += v["k"]
        for r in B["resp"]:
            y, o = pega(r["voz"], "v", S, r["s"]); bt = BAR / 4; t = o + r["oa"] * BAR; a = quieto(y, t, bt, .03); e = quieto(y, t + r["k"] * BAR, bt * .9, bt * .3); q = F("high", 260, y[a:e], 3); q = nivel(comprime(nivel(q, -18), -24, 3), -20.5); m = q.mean(1, keepdims=True); dl = int(.013 * SR); q = np.c_[m[:, 0], np.r_[np.zeros(dl), m[:-dl, 0]]]; poe(fade(q, .02, .08), b_(c + r["em"]) + a - int(t * SR), res); marcas.append(dict(t=round(t0 + (c + r["em"]) * BAR, 3), dura=round(r["k"] * BAR, 3), voz=r["voz"], base=B["base"], secao=S["nome"], resposta=True))
    t0 += S["compassos"] * BAR
# A resposta só aparece quando a principal respira; a principal abre espaço na base; o bumbo respira na harmonia.
env = lambda y, f: F("low", f, np.abs(y).max(1), 1); g = np.clip(env(voz, 6) / .09, 0, 1)[:, None]; res *= 1 - .62 * g; base -= FF("band", [350, 3800], base, 1) * g * .42; k_ = env(FF("low", 110, bat), 14); base *= 1 - .45 * np.clip(k_ / (np.percentile(k_, 95) + 1e-6), 0, 1)[:, None]
fx += sala(voz, 1.4, .02, 7000) * .15 + sala(res, 1.8, .03, 6000) * .35 + sala(voz, .4, .008, 8500) * .10
b = base + bat; gr = FF("low", 120, b); b += gr.mean(1, keepdims=True) - gr; L = int((TOTAL + P.get("cauda", 0)) * SR); m = (b + voz + res + fx)[:L]; m = FF("high", 28, m); m = comprime(m, -15, 1.8, .015, .14)
m *= 10 ** ((P.get("lufs", -10.8) - lufs(m)) / 20); m = np.tanh(m * 1.1) / 1.1; pk = np.abs(m).max(1); w = int(.004 * SR); mx = np.lib.stride_tricks.sliding_window_view(np.r_[np.zeros(w), pk, np.zeros(w)], 2 * w + 1).max(1); gn = np.minimum(1, .86 / np.maximum(mx, 1e-9)); gn = np.minimum(gn, FF("low", 28, gn, 1)); m = np.clip(m * gn[:, None], -.88, .88)
sf.write(sys.argv[2], m, SR, subtype="FLOAT"); json.dump(dict(marcas=marcas, dura=TOTAL), open(sys.argv[2][:-4] + ".json", "w"), indent=0); print(f"{TOTAL:.1f}s LUFS {lufs(m):.1f} pico {20 * np.log10(np.abs(m).max()):.1f} limite {20 * np.log10(gn.min()):.1f} dB | musicas {len({x['voz'] for x in marcas} | {x['base'] for x in marcas})}"); print("voz", round(lufs(voz), 1), "base", round(lufs(b), 1), "resp", round(lufs(res), 1), "fx", round(lufs(fx), 1))
