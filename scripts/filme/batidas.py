#!/usr/bin/env python3
"""A batida de cada clipe e as cenas dele que dançam nela.

Cada clipe foi dançado e cortado na batida da própria música. Sabendo onde ela
cai, dá para tocar a cena na velocidade do mashup e fazer o passo cair no tempo.
Uso: batidas.py PASTA_DOS_WAV saida.json nome...   (roda na pasta do mashup, com an.py e base.py)
"""
import glob, json, os, subprocess as sp, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf, librosa
sys.path[:0] = [os.getcwd(), os.path.dirname(os.path.abspath(__file__))]
import an, base
from cenas import quadros, partes, FPS
V = "/home/user/empirefinal/video/public/"

def grade(nome):
    d = sf.info(f"wav/{nome}.wav").duration; gd = librosa.get_duration
    an.librosa.get_duration = (lambda path: 0) if d < 60 else (lambda path: d)
    b = an.f(f"wav/{nome}.wav")[1]; an.librosa.get_duration = gd; base.BPM[nome] = b; bpm, B, k, *_ = base.grade(nome)
    return bpm, float(B[k])

def dança(q, bpm):
    """Quanto do movimento da cena pulsa na batida: 0 é parado ou solto, perto de 1 é marcado."""
    m = np.abs(np.diff(q, axis=0)).mean((1, 2, 3)); m = m - np.convolve(np.pad(m, 8, "edge"), np.ones(17) / 17, "same")[8:-8]; t = np.arange(len(m)) / FPS
    if len(m) < 12: return 0.
    P = [abs((m * np.exp(-2j * np.pi * t * bpm * f / 60)).sum()) ** 2 for f in (.5, 1, 2) if bpm * f / 60 < FPS / 2]; return float(np.sqrt(sum(P) * 2 / (len(m) * (m ** 2).sum() + 1e-9)))

def um(a):
    nome, arq, wav, idx = a
    try:
        if not os.path.exists(f"wav/{wav}.wav"): sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", arq, "-vn", "-ar", "44100", "-ac", "2", f"wav/{wav}.wav"], check=True)
        bpm, f0 = grade(wav); q = quadros(arq); cen = []
        if idx: brutos = [(p, n, t) for p, n, t in idx]
        else: brutos = [((x + 1) / FPS, (n - 2) / FPS, (x + 1) / FPS) for x, n, _, _ in partes(q) if n >= 10]
        for p, n, t in brutos:
            z = q[int(p * FPS) + 1: int((p + n) * FPS)]
            if len(z) < 7 or z.mean() < 14: continue
            cen.append([round(p, 3), round(n, 3), round(t, 3), round(float(z.mean())), round(float(np.abs(np.diff(z, axis=0)).mean()), 1), round(dança(z, bpm), 2)])
        return nome, dict(arq=arq.replace(V, ""), bpm=round(bpm, 3), f0=round(f0, 3), cenas=cen)
    except Exception as e: return nome, dict(erro=repr(e)[:150])

if __name__ == "__main__":
    W, saida, nomes = sys.argv[1], sys.argv[2], sys.argv[3:]; o = json.load(open(saida)) if os.path.exists(saida) else {}; fila = []
    for n in nomes:
        if n in o and "erro" not in o[n]: continue
        r = f"{V}filme/cenas/{n}.mp4"
        if os.path.exists(r):
            if not os.path.exists(f"wav/{n}.wav"): os.symlink(f"{W}/{n}.wav", f"wav/{n}.wav")
            fila.append((n, r, n, json.load(open(r[:-4] + ".json"))))
        elif os.path.exists(f"{V}categorias/{n}.mp4"): fila.append((n, f"{V}categorias/{n}.mp4", "c-" + n, None))
        else: print("sem arquivo", n)
    with ProcessPoolExecutor(int(os.environ.get("P", 2))) as e:
        for n, d in e.map(um, fila): o[n] = d; json.dump(o, open(saida, "w")); print(n, d.get("bpm"), d.get("erro") or [f"{c[1]}s d{c[5]}" for c in d["cenas"]][:9], flush=True)
