"""Folha de contato das cenas: três instantes de cada, com número, duração e o quanto dança. folhas.py batidas.json saida.jpg nome..."""
import json, sys, subprocess as sp, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
G = json.load(open(sys.argv[1])); PUB = "/home/user/empirefinal/video/public/"; L = []
for n in sys.argv[3:]:
    if n not in G or "erro" in G[n]: print("sem", n); continue
    for i, c in enumerate(G[n]["cenas"]): L.append((n, i, c))
def f(a):
    n, i, c = a; o = []
    for t in (.12, .55, .92):
        b = sp.run(["ffmpeg", "-nostdin", "-v", "error", "-ss", f"{c[0] + c[1] * t:.2f}", "-i", PUB + G[n]["arq"], "-frames:v", "1", "-vf", "scale=128:72:force_original_aspect_ratio=increase,crop=128:72", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=sp.PIPE).stdout
        o.append(np.frombuffer(b, np.uint8).reshape(72, 128, 3).copy() if len(b) == 72 * 128 * 3 else np.zeros((72, 128, 3), np.uint8))
    q = np.vstack([np.hstack(o), np.zeros((15, 384, 3), np.uint8)]); cv2.putText(q, f"{n[:30]} #{i} {c[1]:.1f}s d{int(c[5] * 100)} m{c[4]:.0f}", (2, 84), cv2.FONT_HERSHEY_SIMPLEX, .38, (255, 255, 255), 1, cv2.LINE_AA); return q
with ThreadPoolExecutor(3) as e: R = list(e.map(f, L))
R += [np.zeros_like(R[0])] * (-len(R) % 5); cv2.imwrite(sys.argv[2], np.vstack([np.hstack(R[i: i + 5]) for i in range(0, len(R), 5)]), [cv2.IMWRITE_JPEG_QUALITY, 85]); print(len(L), "cenas")
