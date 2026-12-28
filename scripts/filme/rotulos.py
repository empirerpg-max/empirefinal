"""Rótulos dos dois lados e o disco feito dos clipes. Uso: rotulos.py fonte.ttf cima.png"""
import glob, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SAI = "video/public/filme/"; CORES = {"a": (237, 149, 127), "b": (150, 128, 251)}
for l, cor in CORES.items():
    S = 1600; im = Image.new("RGB", (S, S), cor); d = ImageDraw.Draw(im); tinta = (12, 10, 18)
    def fonte(t, p): f = ImageFont.truetype(sys.argv[1], t); f.set_variation_by_axes([p]); return f
    d.text((S / 2, S * .27), f"Lado {l.upper()}", font=fonte(250, 750), fill=tinta, anchor="mm")
    d.text((S / 2, S * .74), "Wrapped Empire", font=fonte(104, 650), fill=tinta, anchor="mm"); d.text((S / 2, S * .81), "2026", font=fonte(104, 650), fill=tinta, anchor="mm")
    d.ellipse([18, 18, S - 18, S - 18], outline=tinta, width=5); im.save(f"{SAI}rotulo-{l}.png")
# O disco de clipes: cada foto entortada na curva da própria faixa.
f = [x for x in sorted(glob.glob("video/public/categorias/*.jpg")) if not re.search(r"-luz\.jpg$|-[b-z]\.jpg$|palco", x)]
np.random.default_rng(11).shuffle(f); N = 2160; R = 152; y, x = np.mgrid[0:N, 0:N].astype(np.float32); X = (x + .5) / N * 2 * R - R; Y = (y + .5) / N * 2 * R - R; r = np.hypot(X, Y); a = np.arctan2(X, -Y) % (2 * np.pi)
luz = np.asarray(Image.open(sys.argv[2]).convert("RGB").resize((N, N), Image.LANCZOS), np.float32) / 255; out = luz * .5; k = 0; px = 2 * R / N
total = len(f); aneis = [(53, 80, 14), (82, 111, 23), (113, 148, total - 37)]
for r0, r1, n in aneis:
    passo = 2 * np.pi / n; gira = passo * .37 * (r0 % 3); b = (a + gira) % (2 * np.pi); i = (b // passo).astype(int); u = b / passo - i; v = (r1 - r) / (r1 - r0)
    larg = r * passo; borda = np.minimum(np.minimum(u, 1 - u) * larg - .55, np.minimum(r - r0, r1 - r)); m = np.clip(borda / px + .5, 0, 1); prop = (r0 + r1) / 2 * passo / (r1 - r0)
    for j in range(n):
        g = Image.open(f[k]).convert("RGB"); k += 1; W, H = g.size; w = min(W, H * prop); h = w / prop; t = np.asarray(g, np.float32) / 255; q = (i == j) & (m > 0)
        cx = np.clip((W - w) / 2 + u[q] * w, 0, W - 1.01); cy = np.clip((H - h) * .35 + v[q] * h, 0, H - 1.01); ix, iy = cx.astype(int), cy.astype(int); fx, fy = (cx - ix)[:, None], (cy - iy)[:, None]
        c = (t[iy, ix] * (1 - fx) + t[iy, ix + 1] * fx) * (1 - fy) + (t[iy + 1, ix] * (1 - fx) + t[iy + 1, ix + 1] * fx) * fy
        L = luz[q]; out[q] = out[q] * (1 - m[q][:, None]) + (c * (.82 + .8 * L) + .12 * L) * m[q][:, None]
al = np.clip((150.4 - r) / px + .5, 0, 1); Image.fromarray((np.dstack([np.clip(out, 0, 1), al]) * 255 + .5).astype(np.uint8), "RGBA").save(SAI + "disco-de-clipes.png"); print("clipes no disco:", k)
