#!/usr/bin/env python3
"""Acha as cenas inteiras (sem corte no meio) de um clipe.

  cenas.py indexar pasta/*.mp4 > cenas.json      clipes já cortados
  cenas.py baixar NOME ID TMP SAIDA              baixa, guarda o som e uma bobina com 14 cenas
"""
import json, os, subprocess as sp, sys
import numpy as np
MIDIA = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/media/video?id="
L, A, FPS = 96, 54, 15

def quadros(arq, de=0., dura=None):
    c = ["ffmpeg", "-nostdin", "-v", "error", "-ss", str(de)] + (["-t", str(dura)] if dura else []) + ["-i", arq, "-an", "-vf", f"fps={FPS},scale={L}:{A}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    b = np.frombuffer(sp.run(c, stdout=sp.PIPE).stdout, np.uint8); return b[: len(b) // (L * A * 3) * L * A * 3].reshape(-1, A, L, 3).astype(np.float32)

def partes(q):
    """Trechos entre cortes: [quadro inicial, tamanho, luz, movimento]."""
    if len(q) < 4: return []
    d = np.abs(np.diff(q, axis=0)).mean((1, 2, 3)); viz = np.array([np.median(d[max(0, i - 5): i + 6]) for i in range(len(d))])
    cortes = [0] + [i + 1 for i in range(len(d)) if d[i] > 6 and d[i] > 2.8 * viz[i] + 2.5] + [len(q)]
    return [(a, b - a, float(q[a:b].mean()), float(d[a: b - 1].mean()) if b - a > 1 else 0.) for a, b in zip(cortes, cortes[1:])]

def indexar(arqs):
    o = {}
    for f in arqs: o[os.path.basename(f)[:-4]] = [[round((a + 1) / FPS, 2), round((n - 2) / FPS, 2), round(l), round(m, 1)] for a, n, l, m in partes(quadros(f)) if n >= 9 and l > 16]
    return o

def baixar(nome, id_, tmp, saida, quantas=14):
    f = f"{tmp}/bruto/{nome}.bin"
    if os.path.exists(f"{saida}/{nome}.mp4"): return
    if not os.path.exists(f): sp.run(["curl", "-sSf", "--retry", "3", "-o", f + ".p", MIDIA + id_], check=True); os.rename(f + ".p", f)
    dura = float(sp.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], stdout=sp.PIPE, text=True).stdout)
    sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", f, "-vn", "-ar", "44100", "-ac", "2", "-t", "420", f"{tmp}/wav/{nome}.wav"], check=True)
    borda = sp.run(["ffmpeg", "-nostdin", "-ss", str(dura * .3), "-skip_frame", "nokey", "-i", f, "-an", "-frames:v", "30", "-vf", "cropdetect=24:2:0", "-f", "null", "-"], stderr=sp.PIPE, text=True).stderr
    corte = borda.split("crop=")[-1].split()[0] if "crop=" in borda else "iw:ih"
    ach = []
    for t in np.linspace(dura * .08, dura * .9, 26):
        for a, n, l, m in partes(quadros(f, t, 5)):
            if n >= 14 and l > 20: ach.append((min(n, 52) / 52 + min(m, 9) / 18 + min(l, 90) / 180, t + (a + 1) / FPS, min((n - 2) / FPS, 4.)))
    bons = []
    for nota, t, n in sorted(ach, reverse=True):
        if all(abs(t - u) > dura * .035 for _, u, _ in bons): bons.append((nota, t, n))
        if len(bons) == quantas: break
    bons.sort(key=lambda b: b[1]); idx, pos, ent, fil = [], 0., [], ""
    for i, (_, t, n) in enumerate(bons):
        n = round(n * 30) / 30; ent += ["-ss", f"{t:.3f}", "-t", f"{n:.3f}", "-i", f]; idx.append([round(pos, 3), round(n, 3), round(t, 1)]); pos += n
        fil += f"[{i}:v]crop={corte},scale=1920:1080:force_original_aspect_ratio=increase:flags=bicubic,crop=1920:1080,fps=30,setsar=1,format=yuv420p,trim=duration={n:.3f},setpts=PTS-STARTPTS[v{i}];"
    sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ent, "-filter_complex", fil + "".join(f"[v{i}]" for i in range(len(bons))) + f"concat=n={len(bons)}[v]", "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-g", "15", f"{saida}/{nome}.p.mp4"], check=True)
    json.dump(idx, open(f"{saida}/{nome}.json", "w")); os.rename(f"{saida}/{nome}.p.mp4", f"{saida}/{nome}.mp4"); os.remove(f); print(nome, corte, len(idx), round(dura), flush=True)

if __name__ == "__main__":
    if sys.argv[1] == "indexar": print(json.dumps(indexar(sys.argv[2:])))
    else: baixar(*sys.argv[2:])
