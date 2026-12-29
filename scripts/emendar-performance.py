"""Emenda o anúncio de performance com a performance enviada pelo jogador.

O vidro canelado que abre o anúncio volta no fim dele: fecha sobre o clipe, das
bordas para o meio, e abre do meio para as bordas já com a performance atrás. O
som da performance entra por baixo e o volume fica igual ao resto do evento.

  python scripts/emendar-performance.py <pasta das performances> <saida> [NN ...] [--so-transicao]

Precisa de numpy e opencv. As performances ficam fora do repositório, com os
nomes de ORIGENS.
"""
import json, os, subprocess, sys
import cv2
import numpy as np

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H, FPS = 1920, 1080, 30
CORTA = 330  # quadro do anúncio em que o clipe já ocupa a tela e ainda não escureceu
DURA = 75
ENTRA = 12  # quadros de vidro antes de a performance começar a correr
LAMINAS = 9
ALVO = -16.5  # LUFS

# fim: onde a performance acaba de verdade. recorte: sem a moldura da gravação de tela.
ORIGENS = {
    "01": dict(arq="01-max.mp4", clipe="max-gorghan-follia-palco", lufs=-12.5, recorte="1046:588:117:0"),
    "02": dict(arq="02-hayley.mp4", clipe="palco-hayley-wonderwall", lufs=-17.5),
    # Daqui em diante a tela é preta e só resta a plateia, bem baixa.
    "03": dict(arq="03-rayna.mp4", clipe="palco-rayna", lufs=-16.8, fim=275.5, some=3.0),
    "04": dict(arq="04-marco.mp4", clipe="palco-marco", lufs=-9.6, fim=353.2),
    # A vinheta amarela do canal entra em 187,8.
    "05": dict(arq="05-loreena.mp4", clipe="palco-loreena", lufs=-5.7, fim=187.55, some=0.6),
    "06": dict(arq="06-cowboy.mp4", clipe="palco-cowboy-fresh", lufs=-7.2),
    # 25 quadros por segundo não cabem em 30 sem tranco; em 60, cabem.
    "07": dict(arq="07-kyeh.mp4", clipe="palco-kyeh", lufs=-14.4, fps=60),
    "08": dict(arq="08-annibal.mp4", clipe="palco-annibal-paris", lufs=-13.6),
    "09": dict(arq="09-clara.mp4", clipe="palco-clara-kant", lufs=-13.6),
    "10": dict(arq="10-sa5m.mp4", clipe="palco-sa5m", lufs=-14.4),
    # A vinheta do editor entra em 194,27.
    "11": dict(arq="11-samantha.mp4", clipe="palco-samantha-cooper", lufs=-9.6, fim=194.2),
    # Filmada a 24 quadros: em 60 corre lisa.
    "12": dict(arq="12-eduarda.mp4", clipe="palco-eduarda-papper", lufs=-21.5, fps=60),
}


def encaixe(o):
    corta = f"crop={o['recorte']}," if o.get("recorte") else ""
    return f"{corta}scale={W}:{H}:force_original_aspect_ratio=decrease:flags=lanczos:out_color_matrix=bt709:out_range=tv,pad={W}:{H}:-1:-1,setsar=1"


def quadros(arq, filtro, de, quantos):
    """Lê `quantos` quadros a partir do quadro `de`, repetindo o último se faltar."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", arq, "-t", str((de + quantos + 4) / FPS), "-vf", f"{filtro},fps={FPS},trim=start_frame={de}:end_frame={de + quantos},scale=in_color_matrix=bt709:in_range=tv:out_range=pc", "-an", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE, check=True)
    a = np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3)
    return [a[min(i, len(a) - 1)] for i in range(quantos)]


def suave(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def mola(t, v=7.0):
    return 0.0 if t <= 0 else 1 - np.exp(-v * t) * (1 + v * t)


def vidro(f, i):
    """0 limpo, 1 canelado."""
    longe = abs(i - (LAMINAS - 1) / 2)
    fecha = suave((f - (4 - longe) * 2) / 12)
    return fecha * (1 - mola((f - 24 - longe * 3) / FPS))


def lamina(img, i, v):
    w = W / LAMINAS
    x0, x1 = round(i * w), round((i + 1) * w)
    if v < 0.004:
        return img[:, x0:x1].astype(np.float32)
    centro = i / (LAMINAS - 1) * W
    aperto = 1 - 0.62 * v
    folga = 48
    xs = centro + (np.arange(x0 - folga, x1 + folga, dtype=np.float32) - centro) / aperto
    mx = np.repeat(np.clip(xs, 0, W - 1)[None], H, 0).astype(np.float32)
    my = np.repeat(np.arange(H, dtype=np.float32)[:, None], mx.shape[1], 1)
    p = cv2.GaussianBlur(cv2.remap(img, mx, my, cv2.INTER_LINEAR), (0, 0), max(0.3, v * 16))
    p = p[:, folga:-folga].astype(np.float32) * (1 - 0.25 * v)
    # O volume do gomo: luz de um lado, sombra do outro.
    u = (np.arange(x1 - x0) + 0.5) / (x1 - x0)
    tom = np.interp(u, [0, 0.26, 0.62, 1], [0, 255, 255, 0])
    forca = np.interp(u, [0, 0.26, 0.62, 1], [0.42, 0.16, 0.03, 0.34]) * v
    return p * (1 - forca)[None, :, None] + (tom * forca)[None, :, None]


def transicao(o, pasta):
    clipe = f"{RAIZ}/video/public/categorias/{o['clipe']}.mp4"
    tela = json.load(open(f"{RAIZ}/video/src/categoria/clipes-cortados.json"))[o["clipe"]]
    alto = 0.28 if tela["w"] / tela["h"] < 1.35 else 0.5
    a = quadros(clipe, f"scale={W}:{H}:force_original_aspect_ratio=increase:out_color_matrix=bt709:out_range=tv,crop={W}:{H}:(iw-{W})/2:(ih-{H})*{alto},setsar=1", CORTA, 36)
    b = quadros(os.path.join(pasta, o["arq"]), encaixe(o), 0, DURA - ENTRA)
    for f in range(DURA):
        de, para = a[min(f, 35)], b[max(0, f - ENTRA)]
        saem = []
        for i in range(LAMINAS):
            v, m = vidro(f, i), suave((f - 14) / 10)
            x = lamina(de, i, v) if m < 1 else 0
            y = lamina(para, i, v) if m > 0 else 0
            saem.append(x * (1 - m) + y * m)
        yield np.clip(np.concatenate(saem, 1) + 0.5, 0, 255).astype(np.uint8)


def emenda(n, pasta, saida, so_transicao):
    o = ORIGENS[n]
    anuncio = next(os.path.join(RAIZ, "saida/entrega", f) for f in sorted(os.listdir(f"{RAIZ}/saida/entrega")) if f.startswith(f"3-performance-{n}-"))
    perf = os.path.join(pasta, o["arq"])
    fps = o.get("fps", FPS)
    fim = o.get("fim") or float(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", perf]).split(b"\n")[0].strip(b", \r"))
    some = o.get("some", 0.8)
    t0, jun = CORTA / FPS, (DURA - ENTRA) / FPS
    entra = t0 + ENTRA / FPS
    if so_transicao:
        fim = min(fim, 6)
    cor = "-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv".split()
    filtro = (
        f"[0:v]trim=end_frame={CORTA},setpts=PTS-STARTPTS,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,fps={fps}[a];"
        f"[1:v]scale=in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,fps={fps}[t];"
        f"[2:v]{encaixe(o)},fps={fps},trim=start={jun}:end={fim},setpts=PTS-STARTPTS,format=yuv420p,fade=t=out:st={fim - jun - min(some, 0.8)}:d={min(some, 0.8)}[p];"
        f"[a][t][p]concat=n=3:v=1:a=0[v];"
        f"[0:a]aresample=48000,aformat=channel_layouts=stereo[s0];"
        f"[2:a]aresample=48000,aformat=channel_layouts=stereo,atrim=end={fim},volume={ALVO - o['lufs']}dB,alimiter=limit=0.84:level=false,afade=t=in:d=0.5,afade=t=out:st={fim - some}:d={some},adelay={int(entra * 1000)}:all=1[s1];"
        f"[s0][s1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.84:level=false,aresample=48000[s]"
    )
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-i", anuncio, "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", perf, "-filter_complex", filtro, "-map", "[v]", "-map", "[s]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-maxrate", "9M", "-bufsize", "18M", "-pix_fmt", "yuv420p", *cor, "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", saida], stdin=subprocess.PIPE)
    for q in transicao(o, pasta):
        p.stdin.write(q.tobytes())
    p.stdin.close()
    if p.wait():
        raise SystemExit(f"falhou {n}")
    print("pronto", n, saida, flush=True)


if __name__ == "__main__":
    so = "--so-transicao" in sys.argv
    pasta, saida, *quais = [x for x in sys.argv[1:] if not x.startswith("--")]
    os.makedirs(saida, exist_ok=True)
    for n in quais or [k for k, o in ORIGENS.items() if os.path.exists(os.path.join(pasta, o["arq"]))]:
        emenda(n, pasta, os.path.join(saida, f"performance-{n}.mp4"), so)
