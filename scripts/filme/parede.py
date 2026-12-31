#!/usr/bin/env python3
"""A parede com todos os clipes do ano, que se enrola e vira o disco. parede.py batidas.json saida.mp4 [quadros folha.jpg]

0 a 8 batidas (137 bpm): a câmera recua um degrau por batida, de 3x3 até 9x9.
Depois cada clipe voa do seu lugar na parede para o seu lugar no sulco.
O caminho do disco (centro e tamanho) está repetido em video/src/filme/roteiro.ts.
"""
import json, os, subprocess as sp, sys
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import cv2, numpy as np
cv2.setNumThreads(1); W, H, FPS = 1920, 1080, 30; PUB = "/home/user/empirefinal/video/public/"; BPM = 137; BT = 60 / BPM * FPS; G = json.load(open(sys.argv[1]))
CENTRO = "ted-oliver"
A = "paul-carter-christmas-time-again paul-carter-end-of-an-era ted-bremm-only-option ted-prize-of-the-year eva-hot-lens-70mm-b kyeh-loreena-garoto-do-carnaval raven-lucky-strike rayna-paul-carter-kids-are-alright marco-haunting skorpion-solar-rio loreena-ganas-de-venganza ted-simulacra skorpion-rio ted-capital raven-relic matthew-phantom rose-thompson-marilyn-monroe paul-carter-lions-den rayna-boys-b ted-behind-the-curtains".split()
B = "alexxa-hills-deal-with-it dagny-july mark-anne-gray-sailing marco-home rayna-nowhere-road rayna-who-would-i-be-without-you loreena-yo-tambien-cai loreena-el-nino loreena-hasta-la-vista emma-babylon sa5m-wisdom-tooth samantha-cooper-cursed-blessed hyun-backstreetboy loreena-mi-nombre-en-su-boca max-gorghan-fuori-rotta annibal-paris-bad-friend rose-thompson-boulangerie zoe-lane-zoe-osbourne emma-abaddon eva-bahia cowboy-fresh-el-club alexxa-hills-dance-till-you-die samantha-cooper-fucked-up marco-housewarm max-gorghan-follia matthew-reckoning dagny-july-mtv angela-stamp-on-it brida-bastarda rayna-i-am-hollywood loreena-alerta-rojo max-gorghan-alchimia ted-nostalgic-traveller alexxa-hills-doppelganger lisa-okeeffe-stay-here-with-me brida-bastarda-remix cowboy-fresh-el-baile-de-los-muertos hayley-wonderwall-beautiful-distortion dagny-bad-advice marco-arthur-morgan brida-funkitalia hyun-ducati tori-bellini-bussola eduarda-papper-theatrical samantha-cooper-its-over brida-al-la-al-larme tainted-ratchet-fight-song angela-man-i-need ashley-spring-clean rayna-dancing-with-a-stranger max-gorghan-paradise-artificiale kyeh-close dagny-tied-to-the-devil ted-oliver marco-one-road clara-kant-thorns annibal-paris-l-au-dela ted-speakers ted-told-you-so".split()
# A cena de cada clipe na parede; sem escolha à mão, vale a que mais dança.
CENA = {"alexxa-hills-deal-with-it": 5, "samantha-cooper-fucked-up": 3, "rose-thompson-boulangerie": 1, "marco-haunting": 4, "eva-hot-lens-70mm-b": 8, "max-gorghan-fuori-rotta": 0, "raven-relic": 1, "ted-capital": 4, "ted-oliver": 0, "loreena-el-nino": 4, "ted-nostalgic-traveller": 1, "alexxa-hills-dance-till-you-die": 0, "angela-man-i-need": 4, "matthew-phantom": 3, "rose-thompson-marilyn-monroe": 1, "loreena-ganas-de-venganza": 7, "paul-carter-end-of-an-era": 1, "ted-prize-of-the-year": 10,
    "emma-babylon": 13, "max-gorghan-alchimia": 11, "alexxa-hills-doppelganger": 12, "brida-funkitalia": 2, "brida-bastarda-remix": 10, "marco-arthur-morgan": 7, "kyeh-close": 8, "clara-kant-thorns": 12, "ashley-spring-clean": 4, "dagny-tied-to-the-devil": 8, "ted-speakers": 4, "ted-told-you-so": 2, "marco-one-road": 3, "annibal-paris-l-au-dela": 6, "loreena-yo-tambien-cai": 7, "loreena-mi-nombre-en-su-boca": 10, "loreena-hasta-la-vista": 12, "max-gorghan-paradise-artificiale": 2, "dagny-bad-advice": 3, "mark-anne-gray-sailing": 6, "rayna-nowhere-road": 5, "matthew-reckoning": 11, "zoe-lane-zoe-osbourne": 8, "eva-bahia": 3, "cowboy-fresh-el-club": 13, "dagny-july": 7, "dagny-july-mtv": 5, "rayna-i-am-hollywood": 13, "loreena-alerta-rojo": 4, "hyun-ducati": 11, "tainted-ratchet-fight-song": 12, "brida-al-la-al-larme": 6, "samantha-cooper-its-over": 1, "hyun-backstreetboy": 3, "tori-bellini-bussola": 0, "lisa-okeeffe-stay-here-with-me": 1, "red-3am": 2, "sebastian-dont-look-back-in-anger": 0}
if os.path.exists(os.path.join(os.path.dirname(__file__), "cenas-escolhidas.json")): CENA |= json.load(open(os.path.join(os.path.dirname(__file__), "cenas-escolhidas.json")))
VOLTA = 96
def melhor(n):
    c = G[n]["cenas"]; return CENA.get(n, max(range(len(c)), key=lambda i: (c[i][1] > 1.2) * 1.0 + c[i][5] + min(c[i][4], 18) / 30 + (45 < c[i][3] < 170) * .5))
def carrega(a):
    n, w, h = a; g = G[n]; c = g["cenas"][melhor(n)]; fat = min((.5, 1, 2), key=lambda f: abs(np.log(BPM / g["bpm"] / f))); v = BPM / (g["bpm"] * fat); d = min(c[1] - .05, VOLTA / FPS * v)
    q = np.frombuffer(sp.run(["ffmpeg", "-nostdin", "-v", "error", "-ss", f"{c[0] + .02:.3f}", "-t", f"{d:.3f}", "-i", PUB + g["arq"], "-an", "-vf", ("crop=iw*.84:ih*.84:iw*.08:0," if n in ("emma-babylon", "max-gorghan-alchimia") else "") + f"setpts=PTS/{v:.4f},fps=30,scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}:(iw-ow)/2:(ih-oh)*.35", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=sp.PIPE).stdout, np.uint8).reshape(-1, h, w, 3)
    return q if len(q) else np.zeros((1, h, w, 3), np.uint8)
def lista():
    r = [x for x in A + B if x in G and "erro" not in G[x] and G[x]["cenas"]]; falta = [x for x in A + B if x not in r]; r.remove(CENTRO); rng = np.random.default_rng(26); rng.shuffle(r); extra = [x for x in ("red-3am", "sebastian-dont-look-back-in-anger", "rayna-paul-carter-kids-are-alright-c", "ted-simulacra", "max-gorghan-follia", "angela-stamp-on-it", "hyun-backstreetboy-b", "brida-bastarda") if x in G]
    n = len(set(r)) + 1; r += extra[: 80 - len(r)]; r += r[: max(0, 80 - len(r))]; r.insert(40, CENTRO); print("clipes diferentes:", n, "faltam:", falta); return r[:81]
io = lambda x: 1 - (1 - np.clip(x, 0, 1)) ** 4
suave = lambda x: (lambda t: t * t * t * (t * (6 * t - 15) + 10))(np.clip(x, 0, 1))
ESC = [3, 2.45, 2.05, 1.75, 1.52, 1.34, 1.2, 1.09, 1.0]
def zoom(f):
    b = f / BT; i = int(min(7, b)); return ESC[i] + (ESC[i + 1] - ESC[i]) * io((b - i) * BT / 9) if b < 8 else 1.0
VIRA = int(round(8 * BT)); MERGULHA = VIRA + 330; FIM = VIRA + 465
def disco_em(f):
    """Centro x, y e raio do disco."""
    m = suave((f - MERGULHA) / 84); return 600 + 360 * m, 540, 470 * (1 + 7.5 * m ** 2.2)
def giro(f): x = max(0, f - VIRA + 26); return .55 * x / FPS + .9 * suave(x / 70)
ANEIS = [(113, 148, 36), (82, 111, 26), (53, 80, 19)]
LUGARES = [(r0 / 150.4, r1 / 150.4, n, i) for r0, r1, n in ANEIS for i in range(n)]
def quina(k, f):
    """Os quatro cantos do clipe k: na parede, no disco, ou no caminho."""
    c, l = k % 9, k // 9; z = zoom(f); w, h = W / 9 * z, H / 9 * z; x, y = W / 2 + (c - 4.5) * w, H / 2 + (l - 4.5) * h; g = 2.4 * z ** .5
    P = np.array([[x + g, y + g], [x + w - g, y + g], [x + w - g, y + h - g], [x + g, y + h - g]], np.float32)
    if f < VIRA: return P, 0.
    j = ORDEM[k]; r0, r1, n, i = LUGARES[j]; atraso = (np.hypot(c - 4, (l - 4)) / 5.7) * 14; t = suave((f - VIRA - 14 + atraso) / 34); X, Y, R = disco_em(f); p = 2 * np.pi / n; a0 = i * p + giro(f) + (r0 * 9); ga = 1.1 / (150.4 * (r0 + r1) / 2)
    a = lambda t_, r: [X + np.sin(t_) * r * R, Y - np.cos(t_) * r * R]; g2 = .5 / 150.4
    D = np.array([a(a0 + ga, r1 - g2), a(a0 + p - ga, r1 - g2), a(a0 + p - ga, r0 + g2), a(a0 + ga, r0 + g2)], np.float32)
    if t >= 1: return D, 1.
    cp, cd = P.mean(0), D.mean(0); da = ((a0 + p / 2 + np.pi) % (2 * np.pi)) - np.pi; an = da * t; rot = lambda v, q: np.stack([v[:, 0] * np.cos(q) - v[:, 1] * np.sin(q), v[:, 0] * np.sin(q) + v[:, 1] * np.cos(q)], 1); forma = (P - cp) * (1 - t) + rot(D - cd, -da) * t; meio = cp + (cd - cp) * t + np.array([0, -90 * np.sin(np.pi * t)]); return (rot(forma, an) * (1 - .16 * np.sin(np.pi * t)) + meio).astype(np.float32), t
ORDEM = np.argsort(np.argsort([np.arctan2(k % 9 - 4, 4 - k // 9) for k in range(81)])); _p = np.argsort([(i + .5) / n for _, _, n, i in LUGARES]); ORDEM = _p[ORDEM]
CIMA = None
def quadro(f):
    global CIMA
    if CIMA is None: CIMA = cv2.imread(PUB + "filme/cima.png", cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    tela = np.zeros((H, W, 3), np.float32); tela[:] = np.array([12, 8, 7]) / 255; L = None
    if f >= VIRA:
        X, Y, R = disco_em(f); e = suave((f - VIRA - 8) / 30); s = 2 * R * 152 / 150.4 / CIMA.shape[1] * (.7 + .3 * e); T = np.array([[s, 0, X - s * CIMA.shape[1] / 2], [0, s, Y - s * CIMA.shape[0] / 2]]); L = cv2.warpAffine(CIMA, T, (W, H), flags=cv2.INTER_AREA if s < .6 else cv2.INTER_LINEAR); a = L[..., 3:] * e; tela = tela * (1 - a) + L[..., :3] * .55 * a
    for k in range(81):
        P, t = quina(k, f); x0, y0 = np.floor(P.min(0)).astype(int) - 1; x1, y1 = np.ceil(P.max(0)).astype(int) + 2; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        if x1 <= x0 or y1 <= y0: continue
        q = T_[k]; n = len(q); i = f % (2 * n - 2) if n > 2 else 0; im = q[i if i < n else 2 * n - 2 - i]; larg = (np.linalg.norm(P[1] - P[0]) + np.linalg.norm(P[2] - P[3])) / 2; alt = np.linalg.norm(P[3] - P[0]); h, w = im.shape[:2]; cw = min(w, h * larg / max(alt, 1)); ch = min(h, w * alt / max(larg, 1)); xa, ya = int((w - cw) / 2), int((h - ch) * .35); im = im[ya: ya + max(2, int(ch)), xa: xa + max(2, int(cw))]
        e = larg * 1.15 / im.shape[1]
        if e < .8: im = cv2.resize(im, (max(2, int(im.shape[1] * e)), max(2, int(im.shape[0] * e))), interpolation=cv2.INTER_AREA)
        h, w = im.shape[:2]; M = cv2.getPerspectiveTransform(np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32) - np.float32(.5), (P - [x0, y0]).astype(np.float32)); M = M.astype(np.float64); r = cv2.warpPerspective(im, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255
        S = 4; m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillConvexPoly(m, np.round((P - [x0, y0]) * 2 ** S).astype(np.int32), 255, cv2.LINE_AA, S); m = (m.astype(np.float32) / 255)[..., None]
        if t > 0 and L is not None: l = L[y0:y1, x0:x1, :3]; r = r * (1 - t) + (r * (.86 + .75 * l) + .10 * l) * t
        tela[y0:y1, x0:x1] = tela[y0:y1, x0:x1] * (1 - m) + r * m
    if f >= MERGULHA: tela *= 1 - suave((f - MERGULHA - 26) / 62)
    return (np.clip(tela, 0, 1) * 255 + .5).astype(np.uint8)
if __name__ == "__main__":
    Ls = lista(); perto = {30, 31, 32, 39, 40, 41, 48, 49, 50}
    with ThreadPoolExecutor(4) as e: T_ = list(e.map(carrega, [(n, *((640, 360) if k in perto else (320, 180))) for k, n in enumerate(Ls)]))
    if len(sys.argv) > 3:
        with Pool(4) as p: r = p.map(quadro, [int(x) for x in sys.argv[3].split(",")], 1)
        t = [cv2.resize(x, (640, 360), interpolation=cv2.INTER_AREA) for x in r]; t += [np.zeros_like(t[0])] * (-len(t) % 3); cv2.imwrite(sys.argv[4], np.vstack([np.hstack(t[i: i + 3]) for i in range(0, len(t), 3)])); sys.exit()
    e = sp.Popen(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "13", "-g", "15", sys.argv[2]], stdin=sp.PIPE)
    with Pool(4) as p:
        for q in p.imap(quadro, range(FIM), 2): e.stdin.write(q.tobytes())
    e.stdin.close(); e.wait(); print("quadros", FIM)
