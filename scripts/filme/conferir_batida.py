"""A trilha está na grade do filme? Desvio (ms) entre as batidas ouvidas e as da imagem, por trecho. conferir_batida.py trilha.wav"""
import json, sys, subprocess as sp, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import butter, sosfilt
RAIZ = Path(__file__).resolve().parents[2]; R = json.loads(sp.check_output(["bun", "-e", f'import * as R from "{RAIZ}/video/src/filme/roteiro"; console.log(JSON.stringify([...[[R.LADO_A, R.PASSA_A], [R.LADO_B, R.PASSA_B]].flatMap(([t, l]) => l.map((p) => {{ const a = t; t += p.compassos * 240 / p.alvo; return [a, t, 60 / p.alvo]; }})), [R.VOLTA, R.TOTAL / 30 - 1.5, .5]]))']))
y, sr = sf.read(sys.argv[1]); y = y.mean(1); h = 128; ruim = 0
def ataque(a, z):
    e = 0
    for f in ([30, 160], [160, 2000], [2000, 9000]):
        x = sosfilt(butter(2, f, "band", fs=sr, output="sos"), y[int(a * sr): int(z * sr)]); r = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)); d = np.maximum(0, np.diff(np.log(r + .003), prepend=0)); e = e + d / (d.std() + 1e-9)
    return e
for nome, (a, z, b) in zip(("A1", "A2", "B0", "B1", "B2", "B3", "Volta"), R):
    for i in range(int((z - a) / (16 * b) + .5)):
        t0 = a + i * 16 * b; t1 = min(z, t0 + 16 * b)
        if t1 - t0 < 6 * b: continue
        e = ataque(t0, t1); t = np.arange(len(e)) * h / sr; meia = b / 2; v = []
        ds = np.arange(-.11, .11, .003)
        for d in ds: v.append(np.interp(np.arange(0, t1 - t0 - .12, meia) + d, t, np.convolve(e, np.ones(5) / 5, "same"), left=0).sum())
        d = ds[int(np.argmax(v))] * 1000; nit = max(v) / np.mean(v); ruim += abs(d) > 40; print(f"{nome} compassos {4 * i + 1}-{4 * i + 4}: {d:+.0f} ms, nitidez {nit:.2f}")
print("fora da grade:", ruim)
