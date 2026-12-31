"""Confirma o primeiro tempo: as partes de uma música mudam nele, a caixa cai no 2 e no 4, o acorde troca nele. 2-primeiro-tempo.py nome..."""
import json, sys, numpy as np, librosa
from concurrent.futures import ProcessPoolExecutor
SR = 22050; H = 512
def f(n):
    d = json.load(open(f"mm/{n}.json")); y, _ = librosa.load(f"full/{n}.wav", sr=SR); p = 60 / d["bpm"]; b0 = d["barras"][0] % p; B = np.arange(b0, len(y) / SR - 2 * p, p)
    S = librosa.feature.melspectrogram(y=y, sr=SR, n_fft=2048, hop_length=H, n_mels=48); D = librosa.power_to_db(S, ref=np.max); X = np.stack([D[:, int(x * SR / H): int((x + p) * SR / H)].mean(1) for x in B], 1)
    # 1) mudança de parte: 8 batidas antes contra 8 depois
    N = len(B); nov = np.zeros(N)
    for i in range(8, N - 8): nov[i] = np.linalg.norm(X[:, i:i + 8].mean(1) - X[:, i - 8:i].mean(1))
    pk = [i for i in range(8, N - 8) if nov[i] == nov[i - 3:i + 4].max()]; pk = sorted(pk, key=lambda i: -nov[i])[:16]; v1 = np.zeros(4)
    for i in pk: v1[i % 4] += nov[i]
    # 2) caixa: ataque agudo (2-5 kHz) forte nas batidas 2 e 4
    fr = librosa.mel_frequencies(n_mels=48, fmax=SR / 2); hi = np.maximum(0, np.diff(D[(fr > 1500) & (fr < 6000)].mean(0), prepend=0)); sn = np.array([hi[max(0, int((x - .03) * SR / H)): int((x + .06) * SR / H) + 1].max() for x in B]); a = np.array([sn[i::4].mean() for i in range(4)]); v2 = np.array([a[(i + 1) % 4] + a[(i + 3) % 4] - a[i] - a[(i + 2) % 4] for i in range(4)]) / (a.mean() + 1e-9)
    # 3) prato de entrada: o agudo longo estoura no primeiro tempo
    C = librosa.feature.chroma_stft(y=y, sr=SR, n_fft=4096, hop_length=H); c = np.stack([C[:, int(x * SR / H): int((x + p) * SR / H)].mean(1) for x in B], 1); c /= np.linalg.norm(c, axis=0) + 1e-9; m = np.r_[0, 1 - (c[:, 1:] * c[:, :-1]).sum(0)]; v3 = np.array([m[i::4].mean() for i in range(4)])
    nz = lambda v: v / (v.sum() + 1e-9); t = 1.6 * nz(v1) + .22 * np.clip(v2, -1, 1) + .8 * nz(v3); k0 = int(round((d["barras"][0] - b0) / p)) % 4; k = int(t.argmax()); o = np.sort(t)
    if k != k0:
        s = ((k - k0 + 2) % 4 - 2) * p; bb = [x + s for x in d["barras"]]; d["barras"] = [x for x in bb if x >= 0]; d["gancho"] = max(0, d["gancho"] - (len(bb) - len(d["barras"])))
    d["certeza"] = float(o[-1] - o[-2]); json.dump(d, open(f"mm/{n}.json", "w")); return f"{n} fase {k0}->{k} certeza {o[-1]-o[-2]:.2f} partes {nz(v1).round(2)} caixa {v2.round(2)} acorde {nz(v3).round(2)}"
if __name__ == "__main__":
    with ProcessPoolExecutor(4) as x: [print(r, flush=True) for r in x.map(f, sys.argv[1:])]
