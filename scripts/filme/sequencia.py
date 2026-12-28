#!/usr/bin/env python3
"""O disco em movimento. sequencia.py agulha|maio|virada saida.mp4 LARGURA AMOSTRAS QUADROS [so=0,20,40 pasta]"""
import sys, subprocess as sp
from multiprocessing import Pool
import numpy as np
from PIL import Image
from disco import *
FUNDO = np.array([7, 8, 12], np.float32) / 255; ROT = "video/public/filme/rotulo-"
suave = lambda x: (lambda t: t * t * (3 - 2 * t))(float(np.clip(x, 0, 1)))
mix = lambda a, b, t: tuple(np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t)

def agulha_em(t):
    """A agulha desce e encosta aos 78% do caminho; a câmera chega perto e a luz atravessa os sulcos."""
    C = dict(CENAS["agulha"]); d = suave((t - .1) / .68); alto = 1.5 * (1 - d) + .012
    C["agulha"] = (0, alto, 0); C["olho"] = mix((-12.5, 3.9, -19), (-7.2, 2.5, -13.2), suave(t)); C["alvo"] = mix((-5.6, 2.3, 0), (-2.9, 1.45, 0), suave(t)); C["foco"] = 22.5 - 7.6 * suave(t)
    l = 1.0 - t; C["luzes"] = [caixa_de_luz((-.62 + .5 * t, .12, 1), .55, .08, VIOLETA, 1.5, .9), caixa_de_luz((.95 - .62 * suave(t * 1.15), .13, 1), .30, .06, CORAL, .25 + 1.15 * suave(t * 1.3), .9), caixa_de_luz((-1, .9, -.2), .4, .4, BRANCO, .7, .8), caixa_de_luz((.2, .55, 1), .4, .03, AMBAR, 1.1, .8)]
    return C

EIXO = uni((.20, 1., .10))
def gira(v, g):
    v = np.asarray(v, F); c, s = np.cos(g), np.sin(g); return (v * c + np.cross(EIXO, v) * s + EIXO * (EIXO @ v) * (1 - c)).astype(F)
def virada_em(t):
    """Meia-volta: demora para sair, passa de perfil num estalo e chega no Lado B."""
    e = t ** 2.6 / (t ** 2.6 + (1 - t) ** 2.0 * .55 + 1e-9); g = np.radians(-24 + 228 * e); n0 = uni((0, .30, -1)); x0 = np.array([1, 0, 0], F); y0 = uni(np.cross(x0, n0)) * 1.; y0 = y0 if y0[1] > 0 else -y0
    n, x, y = gira(n0, g), gira(x0, g), gira(y0, g); frente = n[2] < 0; C = dict(CENAS["virada"]); C["normal"] = tuple(n if frente else -n)
    C["T1"], C["T2"] = (-x, y) if frente else (x, y); C["rotulo"] = ROT + ("a.png" if frente else "b.png"); C["giro"] = 0
    C["olho"] = (0, 0, -560 + 130 * suave(t)); fim = gira(n0, np.radians(204)); fim = -fim; ini = gira(n0, np.radians(-24)); vz = (0, 0, 1)
    C["luzes"] = [leque(vz, fim, (-1, .5, 0), .34, .2, .45, CORAL, 3.4, .9), leque(vz, fim, (1, -.5, 0), .34, .2, .45, VIOLETA, 4.0, .9), leque(vz, ini, (-1, .8, 0), .34, .14, .4, CORAL, 2.6 * (1 - t), .9), leque(vz, ini, (1, -.8, 0), .34, .14, .4, BRANCO, 1.6 * (1 - t), .9), caixa_de_luz((-.5, .3, -1), .5, .5, BRANCO, .8, .8)]
    return C

def maio_em(t):
    """O motor desliga: o rótulo gira cada vez mais devagar e para; a luz cai junto."""
    C = dict(CENAS["maio"]); C["rotulo"] = ROT + "a.png"; C["rot_luz"] = .03; C["giro"] = 150 - 330 * (1 - min(1, t / .62)) ** 2.4; f = 1 - .45 * suave((t - .3) / .6)
    C["luzes"] = [l[:5] + (l[5] * f, l[6]) for l in C["luzes"]]; z = suave(t) * 26; C["olho"] = (40 - z * .3, 150 - z * .45, -330 + z); return C
EM = dict(agulha=agulha_em, virada=virada_em, maio=maio_em)

def um(a):
    nome, t, W, K = a; H = W * 9 // 16; C = EM[nome](t); im, al = pinta(C, W, H, K, 1); im = im + FUNDO * (1 - al[..., None]); g = np.random.default_rng(int(t * 1e5)).normal(0, .006, im.shape[:2])[..., None]; return (np.clip(im + g, 0, 1) * 255 + .5).astype(np.uint8)

if __name__ == "__main__":
    nome, saida, W, K, N = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]); H = W * 9 // 16
    if len(sys.argv) > 6:
        q = [int(x) for x in sys.argv[6].split(",")]
        with Pool(2) as p: r = p.map(um, [(nome, i / (N - 1), W, K) for i in q], 1)
        Image.fromarray(np.concatenate(r, 1)).save(saida); sys.exit()
    e = sp.Popen(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-vf", "scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", "12", saida], stdin=sp.PIPE)
    with Pool(4) as p:
        for i, f in enumerate(p.imap(um, [(nome, i / (N - 1), W, K) for i in range(N)], 1)): e.stdin.write(f.tobytes())
    e.stdin.close(); e.wait()
