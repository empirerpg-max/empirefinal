"""Folha de contato das cenas: três instantes de cada, com número, duração e o quanto dança. folhas.py batidas.json saida.jpg nome..."""
import json, sys, subprocess as sp, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
G = json.load(open(sys.argv[1])); PUB = "/home/user/empirefinal/video/public/"
def f(n):
    if n not in G or "erro" in G[n]: print("sem", n); return []
    # Uma leitura só por clipe: abrir o arquivo a cada quadro custava dez vezes mais.
    b = sp.run(["ffmpeg", "-nostdin", "-v", "error", "-threads", "1", "-i", PUB + G[n]["arq"], "-an", "-vf", "fps=8,scale=128:72:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=128:72", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=sp.PIPE).stdout; v = np.frombuffer(b, np.uint8).reshape(-1, 72, 128, 3); r = []
    for i, c in enumerate(G[n]["cenas"]):
        q = np.vstack([np.hstack([v[min(len(v) - 1, int((c[0] + c[1] * t) * 8))] for t in (.15, .55, .9)]), np.zeros((15, 384, 3), np.uint8)]); cv2.putText(q, f"{n[:30]} #{i} {c[1]:.1f}s d{int(c[5] * 100)} m{c[4]:.0f}", (2, 84), cv2.FONT_HERSHEY_SIMPLEX, .38, (255, 255, 255), 1, cv2.LINE_AA); r.append(q)
    return r
with ThreadPoolExecutor(2) as e: R = [q for r in e.map(f, sys.argv[3:]) for q in r]
R += [np.zeros_like(R[0])] * (-len(R) % 5); cv2.imwrite(sys.argv[2], np.vstack([np.hstack(R[i: i + 5]) for i in range(0, len(R), 5)]), [cv2.IMWRITE_JPEG_QUALITY, 85]); print(len(R), "cenas")
