#!/usr/bin/env python3
"""A montagem do filme, na batida. montagem.py plano.json batidas.json saida.mp4 [quadro,quadro,...  imagem.jpg]

plano: {"alvo": bpm, "batidas": total, "quadros": [janela]}
janela: {"de": batida, "ate": batida, "clipe", "cena": n, "caixas": [[batida, x, y, w, h], ...], "desloca": batidas, "zoom"}
Uma janela é um clipe numa caixa que pode andar. A última da lista fica por cima.
A cena toca em alvo/bpm da música do clipe e começa numa batida dela: o passo cai no tempo.
"""
import json, os, subprocess as sp, sys
from multiprocessing import Pool
import cv2, numpy as np
cv2.setNumThreads(1); W, H, FPS = 1920, 1080, 30; PUB = "/home/user/empirefinal/video/public/"; FUNDO = (7, 8, 12)
LEGENDA = {"emma-babylon", "max-gorghan-alchimia"}  # clipe com legenda queimada: corta a faixa de baixo
P, G = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])); BT = 60 / P["alvo"]; f_de = lambda b: int(round(b * BT * FPS)); N = f_de(P["batidas"])

def conforma(j):
    """De onde e a que velocidade tocar a cena para a batida dela cair na do filme."""
    g = G[j["clipe"]]; c = g["cenas"][j["cena"]]; fat = min((.5, 1, 2), key=lambda f: abs(np.log(P["alvo"] / g["bpm"] / f)) + (.12 if f != 1 else 0)); v = P["alvo"] / (g["bpm"] * fat); v = j.get("vel", v)
    p = 60 / g["bpm"]; dura = (j["ate"] - j["de"]) * BT * v; folga = c[1] - dura; t = c[2] + j.get("pula", 0); k = np.ceil((t - g["f0"]) / p - .02); ini = g["f0"] + k * p + j.get("desloca", 0) * p
    if ini - c[2] > folga + .02: ini = min(ini, c[2] + max(0, folga)) if folga < p else c[2] + ((ini - c[2]) % p)
    if ini < c[2]: ini = c[2]
    if dura > c[1] - (ini - c[2]): v = max(.45, (c[1] - (ini - c[2]) - .03) / ((j["ate"] - j["de"]) * BT))
    return PUB + g["arq"], c[0] + (ini - c[2]), v, c[1] - (ini - c[2])

def io(x): x = np.clip(x, 0, 1); return 1 - (1 - x) ** 4
def caixa_em(j, f):
    k = j.get("caixas") or [[j["de"], 0, 0, W, H]]; r = np.array(k[0][1:], float)
    for a in k[1:]:
        r = r + (np.array(a[1:], float) - r) * io((f - f_de(a[0])) / 11)
    return r
def carrega(j):
    arq, ini, v, tem = conforma(j); n = f_de(j["ate"]) - f_de(j["de"]); mx = max([W] if not j.get("caixas") else [c[3] for c in j["caixas"]]); mh = max([H] if not j.get("caixas") else [c[4] for c in j["caixas"]]); w, h = int(mx) // 2 * 2, int(mh) // 2 * 2
    c = ["ffmpeg", "-nostdin", "-v", "error", "-ss", f"{max(0, ini):.3f}", "-t", f"{n / FPS * v + .1:.3f}", "-i", arq, "-an", "-vf", ("crop=iw*.84:ih*.84:iw*.08:0," if j["clipe"] in LEGENDA else "") + f"fps=30,scale={w}:{h}:force_original_aspect_ratio=increase:flags=bicubic,crop={w}:{h}:(iw-ow)/2:(ih-oh)*{j.get('alto', .4)}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    q = np.frombuffer(sp.run(c, stdout=sp.PIPE).stdout, np.uint8); q = q[: len(q) // (w * h * 3) * w * h * 3].reshape(-1, h, w, 3); return q, v

MASC = {}
def mascara(w, h, r):
    k = (w, h, r)
    if k not in MASC:
        S = 2; m = np.zeros((h * S, w * S), np.uint8); R = r * S; cv2.rectangle(m, (R, 0), (w * S - R - 1, h * S - 1), 255, -1); cv2.rectangle(m, (0, R), (w * S - 1, h * S - R - 1), 255, -1); [cv2.circle(m, p, R, 255, -1) for p in ((R, R), (w * S - R - 1, R), (R, h * S - R - 1), (w * S - R - 1, h * S - R - 1))]
        m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; dentro = cv2.erode(m, np.ones((3, 3))); fio = (m - dentro)[..., None] * np.interp(np.arange(h), [0, h * .38, h], [.62, .2, .07])[:, None, None].astype(np.float32)
        if len(MASC) > 400: MASC.clear()
        MASC[k] = m[..., None], fio
    return MASC[k]

def bloco(a):
    f0, f1, so = a; J = [j for j in P["quadros"] if f_de(j["de"]) < f1 and f_de(j["ate"]) > f0]; mem = {}; out = []
    for f in (so or range(f0, f1)):
        tela = np.empty((H, W, 3), np.uint8); tela[:] = FUNDO[::-1]
        for i, j in enumerate(J):
            a0, a1 = f_de(j["de"]), f_de(j["ate"])
            if not a0 <= f < a1:
                if f >= a1: mem.pop(i, None)
                continue
            if i not in mem: mem[i] = carrega(j)
            q, v = mem[i]
            if len(q) == 0: continue
            k = f - a0; idx = min(int(round(k * v)), len(q) - 1)
            if j.get("para"): m = a1 - a0; idx = min(int(round(v * m * (.42 * (1 - (1 - k / m) ** 2.25)))), len(q) - 1)
            im = q[idx]; x, y, w, h = caixa_em(j, f); cheio = w >= W - 1 and h >= H - 1; z = j.get("zoom", 1.0); s = 1 + .035 * z * k / max(40, a1 - a0) + .05 * z * np.exp(-k / 3.2)
            if j.get("pulsa"): fase = (f / FPS / BT) % 1; s += .018 * np.exp(-fase * 5)
            if not cheio and k < 7 and j.get("nasce", True): e = .82 + .18 * io(k / 6); x, y, w, h = x + w * (1 - e) / 2, y + h * (1 - e) / 2, w * e, h * e
            wi, hi = max(8, int(round(w))), max(8, int(round(h))); e = max(wi / im.shape[1], hi / im.shape[0]) * s; T = np.array([[e, 0, wi / 2 - e * im.shape[1] / 2], [0, e, hi / 2 - e * im.shape[0] * .47 - (.03 * hi * 0)]]); T[1, 2] = min(0, max(hi - e * im.shape[0], T[1, 2]))
            fig = cv2.warpAffine(im, T, (wi, hi), flags=cv2.INTER_AREA if e < .6 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            xi, yi = int(round(x)), int(round(y)); xa, ya, xb, yb = max(0, xi), max(0, yi), min(W, xi + wi), min(H, yi + hi)
            if xb <= xa or yb <= ya: continue
            if cheio: tela[ya:yb, xa:xb] = fig[ya - yi: yb - yi, xa - xi: xb - xi]; continue
            m, fio = mascara(wi, hi, max(4, int(round(wi * .031 + 4)))); s_ = np.s_[ya - yi: yb - yi, xa - xi: xb - xi]; tela[ya:yb, xa:xb] = (tela[ya:yb, xa:xb] * (1 - m[s_]) + fig[s_] * m[s_] * (1 - fio[s_]) + 255 * fio[s_]).astype(np.uint8)
        out.append(tela)
    return out

def bobina(a):
    i, f0, f1 = a; saida = f"{sys.argv[3]}.{i:03d}.mp4"
    e = sp.Popen(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "13", "-g", "15", saida], stdin=sp.PIPE)
    for g in range(f0, f1, 15):
        for q in bloco((g, min(f1, g + 15), None)): e.stdin.write(q.tobytes())
    e.stdin.close(); e.wait(); return saida

if __name__ == "__main__":
    if len(sys.argv) > 4:
        fs = [int(x) for x in sys.argv[4].split(",")]
        with Pool(3) as p: r = p.map(bloco, [(f, f + 1, [f]) for f in fs], 1)
        t = [cv2.resize(x[0], (480, 270), interpolation=cv2.INTER_AREA) for x in r]; t += [np.zeros_like(t[0])] * (-len(t) % 5); cv2.imwrite(sys.argv[5], np.vstack([np.hstack(t[i: i + 5]) for i in range(0, len(t), 5)])); sys.exit()
    # Cada processo faz um pedaço que começa num corte de janela.
    cortes = sorted({f_de(j["de"]) for j in P["quadros"]} | {0, N}); ped = [0]
    for c in cortes:
        if c - ped[-1] >= 90 or c == N: ped.append(c)
    with Pool(int(os.environ.get("P", 3))) as p: v = p.map(bobina, [(i, a, b) for i, (a, b) in enumerate(zip(ped, ped[1:])) if b > a], 1)
    open(sys.argv[3] + ".txt", "w").write("".join(f"file '{os.path.abspath(x)}'\n" for x in v)); sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", sys.argv[3] + ".txt", "-c", "copy", sys.argv[3]], check=True); [os.remove(x) for x in v + [sys.argv[3] + ".txt"]]; print("quadros", N)
