"""Espera da cerimônia: 15 min de tapete vermelho com "Tocando agora:".

Uso (com numpy e opencv): tapete-vermelho.py quadros PASTA DE ATE saida.mp4
                          tapete-vermelho.py trilha PASTA
                          tapete-vermelho.py montar PASTA saida.mp4
PASTA tem fundo.png (o salão limpo), as músicas em wav e os letreiros em png.
O salão é um laço de 60 s: tudo o que se mexe dá um número inteiro de voltas.
Só entram músicas que não tocam nem aparecem na premiação.
"""
import subprocess, sys
import numpy as np

FPS, LACO, TOTAL, TROCA = 30, 60, 900, 5
# (arquivo, título, de, até) em segundos da música
MUSICAS = [
    ("grace", "grace", 4, 143), ("yo", "Yo Tambien Caí", 0, 155), ("jugular", "MY JUGULAR", 0, 139),
    ("one", "One Road", 2, 194), ("told", "told you so", 0, 111), ("tied", "TIED TO THE DEVIL", 0, 189),
]

def entradas():
    t, r = 0, []
    for m in MUSICAS:
        r.append(t); t += m[3] - m[2] - TROCA
    return r, t + TROCA

def quadros(pasta, de, ate, saida):
    import cv2
    cv2.setNumThreads(1)
    W, H = 1920, 1080
    base = cv2.resize(cv2.imread(pasta + "/fundo.png"), (W * 2, H * 2), interpolation=cv2.INTER_LANCZOS4)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    # escuro embaixo, para a letra ler, e um pouco em cima
    s = np.clip(1 - .85 * np.clip((y - 640) / 440, 0, 1) ** 1.25 - .38 * np.clip(1 - y / 330, 0, 1), 0, 1)[..., None]
    luz = np.exp(-(((x - 965) / 420) ** 2 + ((y - 190) / 330) ** 2))[..., None] * np.float32([70, 130, 200])
    rng = np.random.default_rng(26)
    def nuvem(sx, sy):
        n = rng.standard_normal((H // 4, W // 4)).astype(np.float32)
        n = np.real(np.fft.ifft2(np.fft.fft2(n) * np.exp(-2 * np.pi ** 2 * ((np.fft.fftfreq(H // 4)[:, None] * sy) ** 2 + (np.fft.fftfreq(W // 4) * sx) ** 2))))
        return ((n - n.min()) / (n.max() - n.min())).astype(np.float32)
    n1, n2 = nuvem(46, 22), nuvem(28, 16)
    onde = (np.exp(-(((x - 960) / 760) ** 2 + ((y - 430) / 260) ** 2)))[..., None] * np.float32([60, 105, 150])
    po = rng.random((70, 6))
    fl = [(rng.uniform(.5, LACO - .5), rng.choice([rng.uniform(380, 700), rng.uniform(1230, 1560)]), rng.uniform(430, 560), rng.uniform(.35, 1)) for _ in range(44)]
    g = np.arange(-150, 151, dtype=np.float32); gx, gy = np.meshgrid(g, g); d = np.hypot(gx, gy)
    estrela = np.exp(-(d / 5) ** 2) + .30 * np.exp(-d / 26) + .5 * np.exp(-np.abs(gy) / 1.6 - np.abs(gx) / 34) + .35 * np.exp(-np.abs(gx) / 1.6 - np.abs(gy) / 22)
    estrela = (estrela * np.clip(1 - d / 150, 0, 1))[..., None] * np.float32([255, 244, 232])
    gp = np.arange(-9, 10, dtype=np.float32); px, py = np.meshgrid(gp, gp)
    def soma(q, sp, cx, cy, f):
        r = sp.shape[0] // 2; ix, iy = int(round(cx)), int(round(cy))
        x0, x1, y0, y1 = max(ix - r, 0), min(ix + r + 1, W), max(iy - r, 0), min(iy + r + 1, H)
        if x0 < x1 and y0 < y1: q[y0:y1, x0:x1] += f * sp[y0 - iy + r:y1 - iy + r, x0 - ix + r:x1 - ix + r]
    def vidro(q, f):
        """O vidro canelado da premiação: f=1 fechado, f=0 limpo."""
        L = 96; u = ((np.arange(W) % L) / L - .5) * 2
        b = cv2.resize(cv2.GaussianBlur(cv2.resize(q, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), .1 + 6.5 * f), (W, H), interpolation=cv2.INTER_CUBIC)
        b = b + (q - b) * np.clip(1 - f * 6, 0, 1)
        mx = np.tile((np.arange(W) - u * L * 1.1 * f).astype(np.float32), (H, 1))
        b = cv2.remap(b, mx, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        return b * (1 - f * (.42 * np.abs(u) ** 6))[None, :, None].astype(np.float32)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-threads", "1", "-c:v", "libx264", "-preset", "veryfast", "-crf", "13", saida], stdin=subprocess.PIPE)
    v = 2 * np.pi / LACO
    graos = [rng.random((H, W, 1), np.float32) * 1.6 - .3 for _ in range(12)]
    for i in range(de, ate):
        t = i / FPS; k = t % LACO
        z = 1.02 + .05 * (1 - np.cos(3 * v * k)) / 2
        m = np.float32([[2 / z, 0, 1930 * (1 - 1 / z)], [0, 2 / z, 1100 * (1 - 1 / z)]])
        q = cv2.warpAffine(base, m, (W, H), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
        q += luz * (.10 * np.sin(4 * v * k) + .05 * np.sin(11 * v * k + 1) + .02)
        h4 = n1.shape[1]
        def anda(n, voltas):
            c = (k / LACO * voltas * h4) % h4
            return cv2.warpAffine(np.hstack([n, n]), np.float32([[1, 0, c], [0, 1, 0]]), (h4, n.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        q += (cv2.resize(anda(n1, 1) * anda(n2, 2), (W, H), interpolation=cv2.INTER_LINEAR)[..., None] - .2) * onde * 1.5
        for a, b, c, e, f, j in po:
            yy = (b - k / LACO * (1 + int(c * 2))) % 1
            xx = a + .03 * np.sin(v * k * (1 + int(e * 3)) + f * 6.28)
            r = 1.2 + 2.6 * j
            br = np.sin(np.pi * yy) * (.55 + .45 * np.sin(v * k * (3 + int(f * 6)) + a * 6.28)) * .55
            cx, cy = 180 + xx * 1560, 120 + yy * 620
            sp = np.exp(-((px - (cx - round(cx))) ** 2 + (py - (cy - round(cy))) ** 2) / r ** 2)[..., None] * np.float32([110, 170, 225])
            soma(q, sp, cx, cy, br)
        for quando, cx, cy, forca in fl:
            dt = k - quando
            if -.034 < dt < .5: soma(q, estrela, cx, cy, forca * (.5 if dt < 0 else np.exp(-dt / .085)))
        q *= s
        if t < 4.5:
            f = np.clip((t - 1.2) / 3, 0, 1); f = 1 - f * f * (3 - 2 * f)
            q = vidro(q, f) if f > 0 else q
            q *= np.clip(t / 1.8, 0, 1) ** 1.6
        if t > TOTAL - 9:
            f = np.clip((t - (TOTAL - 9)) / 4, 0, 1); f = f * f * (3 - 2 * f)
            q = vidro(q, f) if f > 0 else q
            q *= (1 - np.clip((t - (TOTAL - 6.5)) / 5, 0, 1)) ** 1.6
        q += graos[i * 7 % 12]
        enc.stdin.write(np.clip(q, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close(); assert enc.wait() == 0

def trilha(pasta):
    r = 48000; ini, fim = entradas(); assert abs(fim - TOTAL) < .01, fim
    out = np.zeros((TOTAL * r, 2), np.float32)
    for n, ((arq, _, de, ate), t) in enumerate(zip(MUSICAS, ini)):
        b = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(de), "-t", str(ate - de), "-i", f"{pasta}/{arq}.wav", "-af", f"loudnorm=I=-17.5:TP=-2:LRA=20:linear=true,aresample={r}", "-ac", "2", "-f", "f32le", "-"], capture_output=True).stdout
        x = np.frombuffer(b, np.float32).reshape(-1, 2).copy()[: (ate - de) * r]
        c = np.sin(np.linspace(0, np.pi / 2, TROCA * r, dtype=np.float32))[:, None]
        x[:TROCA * r] *= c if n else np.minimum(c * 2.2, 1)
        x[-TROCA * r:] *= c[::-1]
        a = int(t * r); out[a:a + len(x)] += x
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(r), "-ac", "2", "-i", "-", "-af", "alimiter=limit=0.8:level=false", "-c:a", "aac", "-b:a", "256k", f"{pasta}/trilha.m4a"], stdin=subprocess.PIPE)
    p.communicate(out.tobytes()); assert p.returncode == 0

def montar(pasta, saida, extra=()):
    ini, _ = entradas(); n = len(MUSICAS)
    e = ["-i", f"{pasta}/inicio.mp4", "-stream_loop", "-1", "-i", f"{pasta}/laco.mp4", "-i", f"{pasta}/fim.mp4", "-i", f"{pasta}/trilha.m4a", "-loop", "1", "-r", "30", "-i", f"{pasta}/l-rotulo.png"]
    for a, *_ in MUSICAS: e += ["-loop", "1", "-r", "30", "-i", f"{pasta}/l-{a}.png"]
    f = [f"[1:v]trim=5:{TOTAL - 10},setpts=PTS-STARTPTS[m]", "[0:v][m][2:v]concat=n=3:v=1[v0]",
         f"[4:v]format=yuva420p,fade=in:st=5:d=1:alpha=1,fade=out:st={TOTAL - 10}:d=1:alpha=1[r]", "[v0][r]overlay=80:850:eof_action=pass[q0]"]
    for i in range(n):
        a = 5.4 if i == 0 else ini[i] + TROCA / 2
        b = TOTAL - 10 if i == n - 1 else ini[i + 1] + TROCA / 2 - .7
        f += [f"[{5 + i}:v]trim=0:{b - a + .8},format=yuva420p,fade=in:st=0:d=0.7:alpha=1,fade=out:st={b - a}:d=0.6:alpha=1,setpts=PTS+{a}/TB[t{i}]",
              f"[q{i}][t{i}]overlay=80:'892+26*pow(1-min(max((t-{a})/.9,0),1),3)':eof_action=pass:enable='between(t,{a},{b + .7})'[q{i + 1}]"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *e, "-filter_complex", ";".join(f), "-map", f"[q{n}]", "-map", "3:a", "-t", str(TOTAL), "-r", "30",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
        "-c:a", "copy", "-map_metadata", "-1", "-movflags", "+faststart", *extra, saida], check=True)

if __name__ == "__main__":
    o, *a = sys.argv[1:]
    if o == "quadros": quadros(a[0], int(a[1]), int(a[2]), a[3])
    if o == "trilha": trilha(a[0])
    if o == "montar": montar(*a)
