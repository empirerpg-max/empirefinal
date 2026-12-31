"""Busca no clipe o instante exato em que cada voz é cantada, para a boca acompanhar. 8-buscar-imagem.py mix.json... (na pasta do mashup)
Só o trecho usado é lido, pelo link do app. Cada trecho confere sozinho com o som da música: desvio acima de um quadro aparece no aviso."""
import json, os, subprocess as sp, sys, numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[3]; SAI = RAIZ / "video/public/filme/mm"; SAI.mkdir(parents=True, exist_ok=True); ID = json.load(open(RAIZ / "scripts/mashup/megamix/clipes.json")); U = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/media/video?id="
FFM = ["ffmpeg", "-nostdin", "-v", "error", "-y"]; M = [m for a in sys.argv[1:] for m in json.load(open(a))["marcas"]]; ped = {(m["voz"], round(m["fonte"] - .3, 2), round(m["dura"] * m["vel"] + 1.2, 2)) for m in M}; ped = {max(p for p in ped if p[:2] == k) for k in {p[:2] for p in ped}}; BORDA = {"tori": "iw*.86:ih*.86:iw*.07:0", "red": "iw*.555:ih*.555:iw*.2225:ih*.22"}  # recorte à mão: tira a letra gravada na imagem
def baixa(n):
    """O clipe inteiro, num arquivo passageiro: ler aos pedaços pela rede trava no meio."""
    o = f"mm/bruto/{n}.bin"; os.makedirs("mm/bruto", exist_ok=True)
    if not os.path.exists(o): sp.run(["curl", "-sSf", "--retry", "6", "--retry-all-errors", "--speed-limit", "20000", "--speed-time", "20", "-o", o + ".p", U + ID[n]], check=True); os.rename(o + ".p", o)
    return o
def musica(n):
    L = sorted(p for p in ped if p[0] == n)
    if any(not (SAI / f"{a}-{t:.2f}.mp4").exists() for a, t, _ in L):
        try: baixa(n)
        except sp.CalledProcessError: print(n, "SEM ARQUIVO", flush=True); return [(a, t, "FALHOU") for a, t, _ in L]
    r = [um(p) for p in L]
    if os.path.exists(f"mm/bruto/{n}.bin"): os.remove(f"mm/bruto/{n}.bin")
    print(n, r, flush=True); return r
def borda(n, t):
    if n not in BORDA:
        r = sp.run(["ffmpeg", "-nostdin", "-ss", str(t), "-t", "12", "-i", f"mm/bruto/{n}.bin", "-an", "-vf", "fps=3,cropdetect=24:2:0", "-f", "null", "-"], stderr=sp.PIPE, text=True).stderr; BORDA[n] = r.split("crop=")[-1].split()[0] if "crop=" in r else "iw:ih"
    return BORDA[n]
def um(a):
    n, t, d = a; o = SAI / f"{n}-{t:.2f}.mp4"
    if not o.exists():
        c = borda(n, t); p = str(o)[:-4] + ".p.mp4"; r = sp.run(FFM + ["-ss", f"{max(0, t):.3f}", "-t", f"{d:.3f}", "-i", f"mm/bruto/{n}.bin", "-vf", f"crop={c},scale=1920:1080:force_original_aspect_ratio=increase:flags=bicubic,crop=1920:1080,fps=30,setsar=1,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-g", "10", "-c:a", "aac", "-b:a", "128k", p], stderr=sp.PIPE, text=True)
        if r.returncode: return n, t, "FALHOU " + r.stderr[-160:]
        os.rename(p, o)
    y = np.frombuffer(sp.run(FFM[:4] + ["-i", str(o), "-vn", "-ac", "1", "-ar", "11025", "-f", "f32le", "-"], stdout=sp.PIPE).stdout, np.float32); sr = sf.info(f"full/{n}.wav").samplerate; i = max(0, int((t - 1) * sr)); x = sf.read(f"full/{n}.wav", start=i, frames=int((d + 2) * sr), always_2d=True)[0].mean(1); x = np.interp(np.arange(int(len(x) / sr * 11025)) / 11025, np.arange(len(x)) / sr, x); m = min(len(y), int(3 * 11025)); y = y[:m]
    if m < 5000: return n, t, 0, 0.
    N = 1 << 17; c = np.fft.irfft(np.fft.rfft(x, N) * np.conj(np.fft.rfft(y, N)))[: len(x) - m + 1]; k = int(np.argmax(np.abs(c))); return n, t, round((i / sr + k / 11025 - t) * 1000), round(float(abs(c[k]) / (np.linalg.norm(y) * np.linalg.norm(x[k: k + m]) + 1e-9)), 2)
with ThreadPoolExecutor(4) as ex: R = [r for l in ex.map(musica, sorted({p[0] for p in ped})) for r in l]
json.dump({f"{r[0]}-{r[1]:.2f}": r[2:] for r in R}, open("mm/imagem.json", "w")); print(len(R), "trechos;", "fora do lugar:", [r for r in R if not isinstance(r[2], int) or abs(r[2]) > 34 or r[3] < .5])
