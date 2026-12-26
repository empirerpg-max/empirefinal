#!/usr/bin/env python3
"""Confere, nos vídeos prontos, se a música de cada colocado é a do clipe dele
(caso EVA, 25/12: clipe certo com a música errada).

Uso: python3 scripts/conferir-som.py [número do vídeo ...]     ex.: 50 51
Compara 4 s do som de cada posição com o clipe cortado; abaixo de 0,8 acusa.
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SR = 8000
LISTA = """
import { CATEGORIAS, daCategoria } from "./video/src/categoria/dados";
import { clipeDe, trechoDe } from "./video/src/categoria/clipes";
import { roteiroDaCategoria } from "./video/src/categoria/tempos";
console.log(JSON.stringify(CATEGORIAS.flatMap((c, n) => {
  const itens = daCategoria(c.categoria, "Geral").itens.slice(0, 5);
  return roteiroDaCategoria(itens.length).filter((b) => b.pos > 0).map((b) => {
    const i = itens.find((x) => x.pos === b.pos);
    return [n + 1, b.pos, i.rotulo, trechoDe(c.categoria, clipeDe(c.categoria, i.rotulo)), b.de / 30];
  });
})));"""


def som(arquivo, de, dura):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(de), "-i", arquivo, "-t", str(dura), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32)


def parecido(trecho, clipe):
    """A maior correlação do trecho com qualquer ponto do clipe (1 = o mesmo som)."""
    L, sobra = len(trecho), len(clipe) - len(trecho)
    if sobra <= 0:
        return 0.0
    n = 1 << int(np.ceil(np.log2(len(clipe) + L)))
    r = np.fft.irfft(np.fft.rfft(clipe, n) * np.conj(np.fft.rfft(trecho, n)), n)[:sobra]
    soma = np.concatenate([[0], np.cumsum(clipe.astype(float) ** 2)])
    energia = np.sqrt(np.maximum(soma[L : L + sobra] - soma[:sobra], 1e-9) * (trecho.astype(float) ** 2).sum())
    return float((r / np.maximum(energia, 1e-9)).max())


def um(linha):
    n, pos, rotulo, clipe, de = linha
    nota = parecido(som(videos[n], de + 3, 4), som(f"{RAIZ}/video/public/categorias/{clipe}.mp4", 0, 45))
    return f"{n:02d}  {pos}º  {nota:.2f}  {clipe}  ({rotulo})", nota


pasta = f"{RAIZ}/saida/premiacao/"
videos = {int(a[:2]): pasta + a for a in os.listdir(pasta) if a[:2].isdigit() and a.endswith(".mp4") and ".parte" not in a}
so = {int(a) for a in sys.argv[1:]}
lista = json.loads(subprocess.run(["bun", "-e", LISTA], cwd=RAIZ, capture_output=True, check=True, text=True).stdout)
lista = [l for l in lista if l[0] in videos and (not so or l[0] in so)]
with ThreadPoolExecutor(4) as e:
    notas = list(e.map(um, lista))
ruins = [t for t, n in notas if n < 0.8]
print("\n".join(t for t, _ in notas) if so else "\n".join(ruins))
print(f"{len(notas) - len(ruins)} de {len(notas)} certos")
sys.exit(1 if ruins or not notas else 0)
