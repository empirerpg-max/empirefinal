#!/usr/bin/env python3
"""Fecha o filme trocando só os pedaços que mudaram. costurar.py base.mp4 trilha.wav saida.mp4 quadros pedaço.mp4...   [CORTE=de-ate tira esses quadros da base]
Cada pedaço se chama "primeiro-último.mp4", nos quadros do filme pronto. Se dois se cruzam, vale o que vem depois na lista."""
import os, re, subprocess as sp, sys
base, som, sai, N = *sys.argv[1:4], int(sys.argv[4]); ped = [(p, *map(int, re.search(r"(\d+)-(\d+)\.mp4$", p).groups())) for p in sys.argv[5:]]
dono = [-1] * N
for i, (_, a, b) in enumerate(ped): dono[a: b + 1] = [i] * (min(b, N - 1) - a + 1)
T = []; [T.append([d, f, f]) if not T or T[-1][0] != d else T[-1].__setitem__(2, f) for f, d in enumerate(dono)]
usa = lambda i: sum(t[0] == i for t in T); c = os.environ.get("CORTE"); F = [(f"[0:v]select='not(between(n,{c.replace('-', ',')}))'," if c else "[0:v]") + f"setpts=N/30/TB,split={usa(-1)}" + "".join(f"[s-1_{k}]" for k in range(usa(-1)))]
F += [f"[{i + 1}:v]setpts=N/30/TB,split={usa(i)}" + "".join(f"[s{i}_{k}]" for k in range(usa(i))) for i in range(len(ped)) if usa(i)]; v = {}; L = ""
for j, (d, a, b) in enumerate(T):
    k = v.get(d, 0); v[d] = k + 1; o = ped[d][1] if d >= 0 else 0; F.append(f"[s{d}_{k}]trim=start_frame={a - o}:end_frame={b + 1 - o},setpts=PTS-STARTPTS[t{j}]"); L += f"[t{j}]"
F.append(f"{L}concat=n={len(T)}:v=1:a=0,setpts=N/30/TB[v]"); ent = [x for p in [base, *(q[0] for q in ped)] for x in ("-i", p)]
sys.exit(sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ent, "-i", som, "-filter_complex", ";".join(F), "-map", "[v]", "-map", f"{len(ped) + 1}:a", "-frames:v", str(N), "-r", "30", "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-maxrate", "12M", "-bufsize", "24M", "-color_range", "pc", "-colorspace", "bt470bg", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", sai]).returncode)
