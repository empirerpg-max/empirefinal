#!/usr/bin/env python3
"""O disco do filme Lado A / Lado B, com luz simulada.

Cada sulco é uma valeta: a luz bate na inclinação dela e volta para a câmera. É
disso, e não de um degradê pintado, que nascem os dois leques de brilho do vinil.
Medidas em milímetros. Uso: disco.py CENA saida.png [largura] [amostras]
"""
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter

F = np.float32
VIOLETA, CORAL, AMBAR, BRANCO, AZUL = ([.50, .42, 1.0], [1.0, .45, .32], [1.0, .68, .25], [1, .97, .92], [.25, .45, 1.0])

def uni(v): v = np.asarray(v, F); return v / np.linalg.norm(v, axis=-1, keepdims=True)

def caixa_de_luz(centro, larg, alt, cor, forca, suave=.25, giro=0.):
    c = uni(centro); x = uni(np.cross([0, 1, 0], c)); y = np.cross(c, x); g = np.radians(giro)
    return c, x * np.cos(g) + y * np.sin(g), y * np.cos(g) - x * np.sin(g), larg, alt, np.asarray(cor, F) * forca, suave

def ceu(d, luzes, base):
    """O que um raio refletido enxerga: o escuro do estúdio e as caixas de luz."""
    o = np.zeros(d.shape, F) + np.asarray(base, F) * (.5 + .5 * np.clip(d[..., 1:2], 0, 1))
    for c, x, y, w, h, cor, s in luzes:
        z = d @ c; u = np.abs(d @ x) / np.maximum(z, 1e-3) / w; v = np.abs(d @ y) / np.maximum(z, 1e-3) / h
        m = np.clip((1 - u) / s + .5, 0, 1) * np.clip((1 - v) / s + .5, 0, 1) * (z > 0); m = m * m * (3 - 2 * m)
        o += m[..., None] * cor
    return o

def leque(vista, normal, lado, inclina, larg, alt, cor, forca, suave=.4):
    """Caixa de luz posta onde os sulcos virados para `lado` a refletem: é ela que abre um leque ali."""
    v = uni(vista); n = uni(normal); e = uni(np.asarray(lado, F) - n * np.dot(np.asarray(lado, F), n)); h = uni(n + e * inclina)
    return caixa_de_luz(v - 2 * np.dot(v, h) * h, larg, alt, cor, forca, suave)

def capsula(p, a, b, r):
    a, b = np.asarray(a, F), np.asarray(b, F); pa = p - a; ba = b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - r
def bloco(p, c, m, r):
    q = np.abs(p - np.asarray(c, F)) - np.asarray(m, F) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r

def agulha(p, C):
    """Cápsula, haste e diamante. O braço segue para trás, fora do foco."""
    q = p - np.asarray(C["agulha"], F); a = C.get("giro_agulha", 0.); ca, sa = np.cos(a), np.sin(a)
    q = np.stack([q[..., 0] * ca - q[..., 2] * sa, q[..., 1], q[..., 0] * sa + q[..., 2] * ca], -1)
    d = [capsula(q, (0, .28, 0), (0, 1.0, .12), .16), capsula(q, (0, .02, 0), (0, .35, 0), .05), capsula(q, (0, 1.0, -.25), (0, 3.4, 8.5), .30),
         bloco(q, (0, 7.6, 14), (4.1, 4.3, 7.5), .7), bloco(q, (0, 12.9, 17), (5.6, .8, 13.5), .5), capsula(q, (0, 13.2, 26), C.get("fim_braco", (6, 20, 210)), 2.6)]
    return np.stack(d, -1)

def marcha(o, d, C, n=70, tmax=600):
    t = np.zeros(d.shape[:-1], F); vivo = np.ones(t.shape, bool)
    for _ in range(n):
        s = agulha(o + d * t[..., None], C).min(-1); t = np.where(vivo, t + s * .95, t); vivo &= (s > .004) & (t < tmax)
        if not vivo.any(): break
    return t, (agulha(o + d * t[..., None], C).min(-1) < .03) & (t < tmax)

def rng2(r, a, k):
    return np.sin(r * 1.7 + k) * .5 + np.sin(r * 4.3 + a * 2 + k * 2) * .3 + np.sin(r * 11.1 - a * 3 + k) * .2

def faixa(args):
    C, W, H, y0, y1, K = args
    olho, alvo = np.asarray(C["olho"], F), np.asarray(C["alvo"], F); z = uni(alvo - olho); x = uni(np.cross(C.get("cima", [0, 1, 0]), z)); y = np.cross(z, x)
    f = np.tan(np.radians(C["fov"]) / 2); jj, ii = np.mgrid[y0:y1, 0:W].astype(F)
    u = (ii + .5 - W / 2) / (W / 2) * f; v = -(jj + .5 - H / 2) / (W / 2) * f
    d = uni(u[..., None] * x + v[..., None] * y + z).astype(F); px = 2 * f / W
    cor = ceu(d, [], C["base"]) * 0; alfa = np.zeros(u.shape, F); prof = np.full(u.shape, 900, F)
    luzes = C["luzes"]; cen = np.asarray(C["centro"], F); N = uni(C.get("normal", [0, 1, 0]))
    den = d @ N; t = ((cen - olho) @ N) / np.where(np.abs(den) < 1e-5, 1e-5, den); P = olho + d * t[..., None]; q = P - cen; r = np.linalg.norm(q, axis=-1)
    disco = (t > 0) & (r < 151) & (r > 3.6); lado = -np.sign(den)[..., None]
    rad = q / np.maximum(r, 1e-3)[..., None]; T1 = uni(np.cross(N, [0, 0, 1]) if abs(N[2]) < .9 else np.cross(N, [1, 0, 0])); T2 = np.cross(N, T1); T1, T2 = (np.asarray(C["T1"], F), np.asarray(C["T2"], F)) if "T1" in C else (T1, T2); ang = np.arctan2(q @ T2, q @ T1)
    # Sulcos, com as faixas lisas entre uma música e outra.
    passo = C["passo"]; pes = np.minimum(t * px / np.maximum(np.abs(np.einsum('...i,...i', d, N * 1.0)), .05) * np.abs((d * rad).sum(-1)) + t * px, 40)
    amp = C.get("amp", .55) * (.72 + .28 * rng2(r, ang, 1.0))
    for g in C.get("vaos", (62, 79, 97, 118, 133)): amp = amp * (1 - .93 * np.exp(-((r - g) / .75) ** 2))
    amp = np.where((r > 146.5) | (r < 56.5), .03, amp)
    lum = np.zeros(d.shape, F); g0 = np.random.default_rng(y0)
    for k in range(K):
        fase = 2 * np.pi * (r + (((k + g0.random(r.shape, F)) / K) - .5) * pes) / passo
        inc = amp * np.sin(fase + .25 * np.sin(fase)); ti = g0.normal(0, C.get("aspero", .012), r.shape).astype(F)
        n = uni(N * lado + (rad * inc[..., None] + np.cross(N, rad) * ti[..., None])); R = d - 2 * (d * n).sum(-1, keepdims=True) * n
        c = np.abs((d * n).sum(-1, keepdims=True)); lum += ceu(R, luzes, C["base"]) * (.10 + .90 * (1 - c) ** 5 + .10)
    lum = lum / K * C.get("ganho", 1.)
    if C.get("rotulo"):
        im = np.asarray(Image.open(C["rotulo"]).convert("RGB"), F) / 255; im = im ** 2.2; S = im.shape[0]; a = np.radians(C.get("giro", 0)); X = -(q @ T1) * (lado[..., 0]); Y = q @ T2
        X, Y = X * np.cos(a) - Y * np.sin(a), X * np.sin(a) + Y * np.cos(a)
        ix = np.clip(((X / 50 * .5 + .5) * S).astype(int), 0, S - 1); iy = np.clip(((.5 - Y / 50 * .5) * S).astype(int), 0, S - 1)
        dif = sum(np.maximum(0, (N * lado) @ l[0]) [..., None] * l[5] * l[3] * l[4] for l in luzes) * .55 + C.get("rot_luz", .10)
        lb = im[iy, ix] * dif; m = np.clip((50 - r) / np.maximum(t * px, .02) + .5, 0, 1)[..., None]; lum = lum * (1 - m) + lb * m
    borda = np.clip((150.4 - r) / np.maximum(pes, .05) + .5, 0, 1); cor = np.where(disco[..., None], lum * borda[..., None], cor); alfa = np.where(disco, borda, alfa); prof = np.where(disco, t, prof)
    if "agulha" in C:
        ta, ok = marcha(np.broadcast_to(olho, d.shape), d, C); ok &= ta < np.where(disco, t, 1e9)
        # A agulha espelhada e a sombra dela no vinil.
        Rm = d - 2 * den[..., None] * N; O = P + N * .02; o2, h2 = marcha(O, Rm, C, 40, 80); cor = np.where((h2 & disco & ~ok)[..., None], cor * .22, cor)
        w = agulha(P, C).min(-1); cor *= np.where(disco & ~ok, np.clip(.25 + w / 1.6, 0, 1), 1)[..., None]
        p = olho + d * ta[..., None]; e = .02; g = np.stack([agulha(p + np.eye(3, dtype=F)[i] * e, C).min(-1) - agulha(p - np.eye(3, dtype=F)[i] * e, C).min(-1) for i in range(3)], -1); n = uni(g + 1e-9)
        R = d - 2 * (d * n).sum(-1, keepdims=True) * n; c = np.abs((d * n).sum(-1, keepdims=True)); qual = agulha(p, C).argmin(-1)
        met = np.isin(qual, (0, 1, 2, 5))[..., None]; s = ceu(R, luzes, C["base"]) * np.where(met, .55 + .45 * (1 - c) ** 5, .05 + .95 * (1 - c) ** 5)
        s += sum(np.maximum(0, n @ l[0])[..., None] * l[5] * .012 for l in luzes) + np.where(met, .004, .002)
        cor = np.where(ok[..., None], s, cor); alfa = np.where(ok, 1, alfa); prof = np.where(ok, ta, prof)
    return cor.astype(F), alfa.astype(F), prof.astype(F)

def tom(x): x = np.maximum(x, 0); return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)

def desfoca(cor, prof, foco, forca):
    """Profundidade de campo: quanto mais longe do foco, maior o borrão."""
    from scipy.ndimage import gaussian_filter
    coc = np.clip(np.abs(1 / np.maximum(prof, 1) - 1 / foco) * foco * forca, 0, 26); niveis = [0, 1.6, 4, 9, 18, 26]; o = np.zeros_like(cor)
    cam = [cor] + [np.stack([gaussian_filter(cor[..., i], s) for i in range(3)], -1) for s in niveis[1:]]; coc = gaussian_filter(coc, 3)
    for i, s in enumerate(niveis):
        a = niveis[i - 1] if i else -1; b = niveis[i + 1] if i + 1 < len(niveis) else 1e9; w = np.where(coc < s, (coc - a) / (s - a), (b - coc) / (b - s)); o += cam[i] * np.clip(w, 0, 1)[..., None]
    return o

def pinta(C, W, H, K, procs=4):
    n = 24 if procs > 1 else 6; ys = np.linspace(0, H, n + 1).astype(int); fila = [(C, W, H, ys[i], ys[i + 1], K) for i in range(n)]
    if procs > 1:
        with Pool(procs) as p: r = p.map(faixa, fila, 1)
    else: r = [faixa(a) for a in fila]
    cor, alfa, prof = (np.concatenate([x[i] for x in r]) for i in range(3))
    if C.get("foco"): cor = desfoca(cor, prof, C["foco"], C["borrao"] * W / 1920)
    from scipy.ndimage import gaussian_filter
    brilho = np.maximum(cor - .7, 0); cor = cor + sum(np.stack([gaussian_filter(brilho[..., i], s * W / 1920) for i in range(3)], -1) for s in (6, 22, 60)) * .16
    return tom(cor * C.get("exposicao", 1.)), alfa

NV = (.42, .52, -.74)
ESCURO = [.004, .004, .007]
CENAS = {
    # 1. Rente ao vinil: a agulha a um fio de encostar.
    "agulha": dict(olho=(-8.5, 3.0, -16), alvo=(-3.6, 2.0, 0), fov=38, centro=(-88, 0, 72), passo=.30, amp=.5, base=ESCURO, agulha=(0, .22, 0), giro_agulha=.75, foco=17, borrao=26,
                   luzes=[caixa_de_luz((-.62, .12, 1), .55, .08, VIOLETA, 1.7, .9), caixa_de_luz((.42, .13, 1), .30, .06, CORAL, 1.35, .9), caixa_de_luz((-1, .9, -.2), .4, .4, BRANCO, .7, .8), caixa_de_luz((.2, .55, 1), .4, .03, AMBAR, 1.1, .8)]),
    # 3. Maio: o disco parado, visto de longe, um fio de luz.
    "maio": dict(olho=(40, 150, -330), alvo=(28, 6, 0), fov=52, centro=(70, 0, 0), passo=.42, amp=.5, base=ESCURO, agulha=(28, .02, 38), giro_agulha=-.55, fim_braco=(-20, 24, 260), luzes=[caixa_de_luz((-.35, .42, 1), .10, .30, AZUL, 5.0, .6), caixa_de_luz((.9, .5, .2), .05, .2, BRANCO, 1.2, .6)]),
    # De cima, para sair da capa e para o final.
    "cima": dict(olho=(0, 600, 0), alvo=(0, 0, 0), cima=[0, 0, 1], fov=2 * np.degrees(np.arctan(152 / 600)), centro=(0, 0, 0), passo=.42, amp=.55, base=ESCURO, aspero=.02, luzes=[caixa_de_luz((-.55, 1, .55), .20, .34, BRANCO, 4.5, .8), caixa_de_luz((.6, 1, -.5), .16, .3, VIOLETA, 4, .8)]),
    # 4. A virada: o disco no ar, quase de perfil.
    "virada": dict(olho=(0, 0, -430), alvo=(0, 0, 0), fov=52, centro=(0, 0, 0), normal=NV, passo=.42, amp=.55, base=ESCURO, luzes=[leque((0, 0, 1), NV, (-1, .6, 0), .36, .09, .40, CORAL, 3.2, .9), leque((0, 0, 1), NV, (1, -.6, 0), .36, .09, .40, VIOLETA, 3.6, .9), leque((0, 0, 1), NV, (-.2, -1, 0), .5, .06, .2, BRANCO, 1.0, .9), caixa_de_luz((-.5, .3, -1), .5, .5, BRANCO, .8, .8)]),
}
if __name__ == "__main__":
    nome, saida = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 1920; K = int(sys.argv[4]) if len(sys.argv) > 4 else 24
    C = dict(CENAS[nome]); H = W if nome == "cima" else W * 9 // 16
    for a in sys.argv[5:]: k, v = a.split("="); C[k] = v if k == "rotulo" else float(v)
    im, al = pinta(C, W, H, K); Image.fromarray((np.dstack([im, al]) * 255 + .5).astype(np.uint8), "RGBA").save(saida)
