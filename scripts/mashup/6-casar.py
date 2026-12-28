"""Que voz canta sobre que base. casar.py ALVO base,base,... voz,voz,... -> casa-ALVO.json
Nota = harmonia compasso a compasso (média descontada) + presença da voz + começo e fim em respiro."""
import json, sys, numpy as np, librosa
from concurrent.futures import ProcessPoolExecutor
alvo = int(sys.argv[1]); bases = sys.argv[2].split(","); vozes = sys.argv[3].split(","); BAR = 240 / alvo; SR = 22050
def carrega(a):
    n, k = a; d = json.load(open(f"sB/{n}.json")); y, _ = librosa.load(f"sB/{n}-{k}.wav", sr=SR); o = d["antes"]; m = int((len(y) / SR - o) / BAR)
    S = np.abs(librosa.stft(y, n_fft=8192, hop_length=1024)) ** 2; S[: int(70 * 8192 / SR)] = 0; c = librosa.feature.chroma_stft(S=S, sr=SR, n_fft=8192, norm=None, tuning=0); H = BAR / 2; C = []; r = []
    for i in range(2 * m):
        a_, b_ = o + i * H, o + (i + 1) * H; x = c[:, int(a_ * SR / 1024): max(int(b_ * SR / 1024), int(a_ * SR / 1024) + 1)].mean(1); x = np.sqrt(x / (x.sum() + 1e-9)); x = x - x.mean(); C.append(x / (np.linalg.norm(x) + 1e-9)); s = y[int(a_ * SR): int(b_ * SR)]; r.append(float(np.sqrt((s ** 2).mean() + 1e-12)))
    e = np.sqrt(np.convolve(y ** 2, np.ones(int(.08 * SR)) / int(.08 * SR), "same")); return n, k, np.array(C).T, np.array(r), e, o, m, d
def nota(a, oa, b, ob, n, s):
    v, i = V[a], B[b]; A = np.roll(v[2][:, 2 * oa: 2 * (oa + n)], s, 0); I = i[2][:, 2 * ob: 2 * (ob + n)]
    if A.shape[1] < 2 * n or I.shape[1] < 2 * n: return None
    r = v[3][2 * oa: 2 * (oa + n)]; ref = np.percentile(v[3], 80); w = np.minimum(r / ref, 1); q = (A * I).sum(0); harm = float((q * w).sum() / (w.sum() + 1e-9)); pres = float((r > .3 * ref).mean())
    e, o = v[4], v[5]; m = e[e > 0].mean(); f = lambda t: float(min(e[int(max(0, t - .3 * BAR / 4 * 2) * SR): int((t + .02) * SR)].min() / m, 1.) if t > 0 else 0); resp = f(o + oa * BAR) + f(o + (oa + n) * BAR)
    return harm + .35 * min(pres, .85) - .1 * resp - .02 * abs(s) - .5 * max(0, abs(np.log(v[7]["razao"])) - .1) + .08 * float(np.sort(q)[: n // 2].mean()), harm, pres
if __name__ == "__main__":
    with ProcessPoolExecutor(3) as ex: R = list(ex.map(carrega, [(n, "i") for n in bases] + [(n, "v") for n in vozes]))
    B = {r[0]: r for r in R if r[1] == "i"}; V = {r[0]: r for r in R if r[1] == "v"}; o = []
    for b in bases:
        for ob in range(0, max(1, B[b][6] - 7), 4):
            for a in vozes:
                if a == b: continue
                l = []
                for p in (0, 4):
                    for oa in range(0, max(0, V[a][6] - 4) + 1, 2):
                        for s in range(-3, 4):
                            r = nota(a, oa, b, ob + p, 4, s)
                            if r: l.append((round(r[0], 3), b, ob, p, a, oa, s, round(r[1], 2), round(r[2], 2)))
                l.sort(reverse=True); vistos = set()
                for x in l:
                    if x[3] in vistos: continue
                    vistos.add(x[3]); o.append(x)
    o.sort(reverse=True); json.dump(o, open(f"casa-{alvo}.json", "w"))
    for n in bases: print("base", n, B[n][7]["cam"], "energia", round(20 * np.log10(np.sqrt((B[n][3] ** 2).mean())), 1), "comp", B[n][6])
    for x in o[:45]: print(*x)
