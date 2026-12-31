"""Acerta a primeira batida de cada clipe pelo ataque ouvido (a medida bruta erra até 120 ms, quatro quadros). Rodar na pasta do mashup: afinar.py batidas.json"""
import json, os, sys, numpy as np, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter, sosfilt
def um(a):
    n, g = a; w = f"wav/{n if g['arq'].startswith('filme/cenas/') else 'c-' + n}.wav"
    if not os.path.exists(w): return n, None, "sem som"
    sr = sf.info(w).samplerate; ini = max(0, min(c[2] for c in g["cenas"]) - 1) if g["cenas"] else 0; fim = max(c[2] + c[1] for c in g["cenas"]) + 1 if g["cenas"] else 40; fim = min(fim, ini + 70)
    y = sf.read(w, start=int(ini * sr), frames=int((fim - ini) * sr), always_2d=True)[0].mean(1); h = 64 if sr < 50000 else 128; e = 0
    for fr in ([40, 150], [1500, 9000]):
        x = sosfilt(butter(2, fr, "band", fs=sr, output="sos"), y); q = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)); o = np.maximum(0, q[4:] - q[:-4]); e = e + o / (o.std() + 1e-9)
    t = ini + (np.arange(len(e)) + 2) * h / sr; e = np.convolve(e, np.ones(7) / 7, "same"); p = 60 / g["bpm"]; k0, k1 = np.ceil((ini - g["f0"]) / p) + 1, np.floor((fim - g["f0"]) / p) - 1; b = g["f0"] + np.arange(k0, k1) * p; ds = np.arange(-.13, .131, .004); v = [np.interp(b + d, t, e).mean() + .6 * np.interp(b + d + p / 2, t, e).mean() for d in ds]; i = int(np.argmax(v)); return n, float(ds[i]), round(max(v) / np.mean(v), 2)
if __name__ == "__main__":
    G = json.load(open(sys.argv[1])); r = []
    with ProcessPoolExecutor(3) as x:
        for n, d, nit in x.map(um, [(n, g) for n, g in G.items() if "erro" not in g and not g.get("fino")]):
            if d is not None and nit > 1.35 and abs(d) < .125: G[n]["f0"] = round(G[n]["f0"] + d, 3); G[n]["fino"] = nit
            elif d is not None: G[n]["f0"] = round(G[n]["f0"] - .03, 3); G[n]["fino"] = 1  # sem pulso claro: vale o atraso comum da medida
            r.append(f"{n[:26]} {'' if d is None else round(d * 1000)} {nit}")
    json.dump(G, open(sys.argv[1], "w")); print(" | ".join(r)); print("acertados", sum("fino" in g for g in G.values()), "de", len(G))
