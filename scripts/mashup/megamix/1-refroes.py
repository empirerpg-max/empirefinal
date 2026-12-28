"""Mede uma música inteira: andamento, primeiro tempo, tom e onde está o refrão (cheio E repetido). 1-refroes.py arquivo.wav... -> mm/<nome>.json"""
import json, os, sys, numpy as np, librosa
from concurrent.futures import ProcessPoolExecutor
MA = np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); MI = np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]); H = 256; SR = 22050
CAMA = [8,3,10,5,12,7,2,9,4,11,6,1]; CAMI = [5,12,7,2,9,4,11,6,1,8,3,10]
def mede(p):
    n = os.path.basename(p)[:-4]; y, _ = librosa.load(p, sr=SR); on = librosa.onset.onset_strength(y=y, sr=SR, hop_length=H); on = on - librosa.util.normalize(np.convolve(on, np.ones(200) / 200, "same")) * 0 - on.mean(); t = np.arange(len(on)) * H / SR
    F = lambda b, m, a=0, z=None: np.exp(-2j * np.pi * np.outer(np.atleast_1d(b) * m / 60, t[a:z])) @ on[a:z]
    # Soma por pedaços de 40 s: um clipe com fala no meio não estraga a conta.
    k = int(40 * SR / H); g = np.arange(78, 156, .1); s = np.zeros(len(g))
    for a in range(0, max(1, len(on) - k // 2), k): s += abs(F(g, 1, a, a + k)) + .8 * abs(F(g, 2, a, a + k)) + .5 * abs(F(g, 4, a, a + k))
    b = g[s.argmax()]; conf = float(s.max() / np.median(s)); g2 = np.arange(b - .15, b + .15, .005); s2 = sum(abs(F(g2, 1, a, a + 2 * k)) + abs(F(g2, 2, a, a + 2 * k)) for a in range(0, max(1, len(on) - k), k)); b = float(g2[s2.argmax()]); p_ = 60 / b
    # A batida é refeita a cada 20 s: há clipe com pausa no meio.
    S = np.abs(librosa.stft(y, n_fft=4096, hop_length=1024)) ** 2; fr = librosa.fft_frequencies(sr=SR, n_fft=4096); S[fr < 60] = 0; C = librosa.feature.chroma_stft(S=S, sr=SR, n_fft=4096, norm=None); M = librosa.feature.mfcc(y=y, sr=SR, n_mfcc=14, hop_length=1024)[1:]
    f0 = min(np.arange(0, p_, p_ / 64), key=lambda x: -sum(np.interp(np.arange(x, t[-1], p_), t, on))); B = np.arange(f0, t[-1] - p_, p_); q = lambda X, x, d: X[:, int(x * SR / 1024): max(int(x * SR / 1024) + 1, int((x + d) * SR / 1024))].mean(1)
    cb = np.stack([q(C, x, p_) for x in B], 1); cb = np.sqrt(cb / (cb.sum(0) + 1e-9)); cb /= np.linalg.norm(cb, axis=0) + 1e-9; mud = np.r_[0, 1 - (cb[:, 1:] * cb[:, :-1]).sum(0)]; lo = S[(fr < 130)].sum(0)[None]; gb = np.array([np.log(q(lo, x, p_ / 2)[0] + 1e-6) for x in B]); w = [mud[i::4].mean() + .03 * (gb[i::4].mean() - gb.mean()) for i in range(4)]; fase = int(np.argmax(w))
    bar = B[fase::4][:-1]; V = np.stack([np.r_[(lambda v: (v - v.mean()) / (np.linalg.norm(v - v.mean()) + 1e-9))(np.sqrt(q(C, x + h * p_, p_ / 2) + 1e-9)), ] for x in bar for h in np.arange(0, 4, .5)]).reshape(len(bar), 8, 12); mf = np.stack([q(M, x, 4 * p_) for x in bar]); mf = (mf - mf.mean(0)) / (mf.std(0) + 1e-9); mf /= np.linalg.norm(mf, axis=1, keepdims=True)
    sim = np.einsum("ihc,jhc->ij", V, V) / 8 * .7 + .3 * mf @ mf.T; e = np.array([20 * np.log10(np.sqrt((y[int(x * SR): int((x + 4 * p_) * SR)] ** 2).mean()) + 1e-5) for x in bar]); L = 8; N = len(bar) - L + 1; R = np.zeros(max(N, 1))
    for i in range(N):
        d = sorted([np.mean([sim[i + u, j + u] for u in range(L)]) for j in range(N) if abs(i - j) >= L], reverse=True); R[i] = np.mean(d[:2]) if d else 0
    E = np.array([e[i:i + L].mean() for i in range(N)]) if N > 0 else np.zeros(1); sc = (R - R.mean()) / (R.std() + 1e-9) + 1.2 * (E - E.mean()) / (E.std() + 1e-9); sc[:4] -= 2; h = int(sc.argmax())
    c = C[:, int(bar[h] * SR / 1024): int((bar[h] + 16 * 4 * p_) * SR / 1024)].mean(1); ks = sorted([(np.corrcoef(np.roll(MA, k), c)[0, 1], CAMA[k], "B") for k in range(12)] + [(np.corrcoef(np.roll(MI, k), c)[0, 1], CAMI[k], "A") for k in range(12)], reverse=True)
    d = dict(nome=n, dura=len(y) / SR, bpm=b, conf=conf, barras=[float(x) for x in bar], gancho=h, rep=float(R[h]), cam=ks[0][1], modo=ks[0][2], ct=float(ks[0][0]), cam2=ks[1][1], energia=[float(x) for x in e]); json.dump(d, open(f"mm/{n}.json", "w")); return f"{n} {b:.2f} x{conf:.1f} {ks[0][1]}{ks[0][2]} {ks[0][0]:.2f} (2o {ks[1][1]}{ks[1][2]}) gancho {bar[h]:.0f}s rep {R[h]:.2f} fase {[round(float(x), 3) for x in w]}"
if __name__ == "__main__":
    with ProcessPoolExecutor(4) as x: [print(r, flush=True) for r in x.map(mede, sys.argv[1:])]
