"""Confere a mixagem: volume por compasso, buracos, batida e desvio medido em cada música. 6-conferir.py mix.wav casado.json"""
import json, sys, numpy as np, librosa
y, sr = librosa.load(sys.argv[1], sr=22050); P = json.load(open(sys.argv[2])); PR = json.load(open("mm/prep.json")); on = librosa.onset.onset_strength(y=y, sr=sr, hop_length=128); t = np.arange(len(on)) * 128 / sr; t0 = 0
print("desvio da batida (ms):", " ".join(f"{n}{PR[n]['des'] * 1000:+.0f}" for n in sorted(PR)))
for S in P["secoes"]:
    B = 240 / S["alvo"]; r = [20 * np.log10(np.sqrt((y[int((t0 + i * B) * sr): int((t0 + (i + 1) * B) * sr)] ** 2).mean()) + 1e-6) for i in range(S["compassos"])]; print(S["nome"], "dB por compasso", " ".join(f"{x:.0f}" for x in r))
    for b in S["blocos"]:
        q = t0 + b["c"] * B + np.arange(b["k"] * 4) * B / 4; g = np.arange(-.08, .08, .002); p = [np.interp(q + o, t, on).mean() for o in g]; print("  ", b["base"], "ataque a", round(g[int(np.argmax(p))] * 1000), "ms, nitidez", round(max(p) / np.mean(p), 2))
    t0 += S["compassos"] * B
e = librosa.feature.rms(y=y, hop_length=512)[0]; b = e < .12 * np.percentile(e, 80); i = 0
while i < len(b):
    j = i
    while j < len(b) and b[j]: j += 1
    if j - i > .30 * sr / 512: print("buraco em", round(i * 512 / sr, 2), "dura", round((j - i) * 512 / sr, 2))
    i = j + 1
