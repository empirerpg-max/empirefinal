#!/usr/bin/env bash
# O som do caminho até a Música do Ano: salto alto num corredor vazio, as
# lâmpadas caindo e um fundo grave. Sem música, para não entregar quem ganhou.
# Tudo sintetizado, nos instantes de video/src/caminho/planta.ts.
#   scripts/caminho-trilha.sh
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
bun -e '
import * as P from "'"$aqui"'/../video/src/caminho/planta";
console.log(JSON.stringify({ total: P.TOTAL / P.FPS, passos: Array.from({ length: P.PASSOS + 1 }, (_, j) => P.passoEm(j)), vai: P.VAI, acende: P.ACENDE, escuro: P.ESCURO, chega: P.CHEGA, corta: P.CORTA, ultima: P.ULTIMA, varre: P.VARRE,
  apaga: Array.from({ length: P.PARES }, (_, k) => P.apagaEm(k)), telas: Array.from({ length: 53 }, (_, i) => P.telaApagaEm(i, 53)) }));' > "$tmp/t.json"
PYTHONPATH="$aqui" python3 - "$tmp" <<'P'
import json, sys, wave
import numpy as np, sons as s
d = sys.argv[1]; T = json.load(open(f"{d}/t.json")); SR = s.SR
n = int(T["total"] * SR); t = np.arange(n) / SR
def faixa(ev):
    m = np.zeros((n, 2))
    for q, som, v, lado in ev:
        i = int(q * SR); k = min(len(som), n - i)
        if k > 0: m[i:i + k] += som[:k, None] * v * np.array([np.sqrt((1 - lado) / 2), np.sqrt((1 + lado) / 2)]) * 1.414
    return m
passos = [(q, s.salto(j), 1.0 if j < len(T["passos"]) - 1 else 0.8, 0.22 * (1 if j % 2 else -1)) for j, q in enumerate(T["passos"])]
# Os dois últimos já vão longe: mais baixos, quase só sala.
longe = [(q, s.salto(60 + j), 0.5 - 0.2 * j, 0.1) for j, q in enumerate(T["vai"])]
luzes = [(T["acende"], s.lampada(1), 0.75, 0), (T["acende"] + 0.12, s.lampada(4, 1.1), 0.4, 0.4)]
for k, q in enumerate(T["apaga"]):
    luzes += [(q, s.lampada(10 + k, 0.92 - 0.02 * k), 0.62 + 0.03 * k, -0.35 if k % 2 else 0.35)]
luzes += [(T["escuro"], s.apagao(), 0.55, 0)]
# As telas: um clique cada; quando disparam, viram um rufo.
telas = [(q, s.catraca(), 0.42 if i < 8 else 0.26, ((i * 29 + 11) % 53 % 9 - 4) / 6) for i, q in enumerate(T["telas"])]
fim = [(T["ultima"], s.lampada(40, 1.15), 0.9, 0), (T["ultima"], s.impacto(3.2), 0.34, 0), (T["ultima"] + 0.5, s.sopro(1.1, 0.45, 160, 2600), 0.22, 0), (T["corta"], s.lampada(41, 0.8), 0.95, 0), (T["corta"], s.apagao(), 0.5, 0)]
# O fundo: duas notas graves que batem entre si, abrindo até o telão, e o zumbido
# das lâmpadas, que cai junto com elas.
sobe = np.interp(t, [0, 1.5, T["escuro"], T["chega"], T["varre"] + 3, T["ultima"] - 0.6, T["ultima"], T["corta"], T["corta"] + 0.05], [0, 0.35, 0.5, 0.85, 1.0, 0.0, 0.5, 0.7, 0])
grave = sum(a * np.sin(2 * np.pi * h * t + p) for h, a, p in ((43.65, 0.6, 0), (44.1, 0.5, 1), (65.4, 0.28, 2), (87.7, 0.16, 0.5), (130.8, 0.07, 1.3)))
ar = s._faixa(s._ruido(n, 77), 180, 900) * (0.10 + 0.05 * np.sin(2 * np.pi * 0.11 * t))
tensao = np.interp(t, [T["escuro"], T["varre"], T["varre"] + 3, T["varre"] + 3.05], [0, 0.35, 1, 0]) * sum(np.sin(2 * np.pi * h * t + 2 * np.sin(2 * np.pi * 0.21 * t)) for h in (523.3, 554.4, 784)) * 0.028
acesas = np.interp(t, [T["acende"], T["acende"] + 0.05] + sum(([q, q + 0.04] for q in T["apaga"]), []), [0, 1] + sum(([1 - k / 11, 1 - (k + 1) / 11] for k in range(11)), []))
zumbe = acesas * sum(np.sin(2 * np.pi * 120 * k * t) / k for k in (1, 2, 3, 5)) * 0.022
fundo = (0.085 * grave * sobe + ar * sobe * 0.35 + tensao + zumbe)[:, None]
m = s.sala(faixa(passos), 2.4, 0.5)[:n] * 0.8 + s.sala(faixa(longe), 3.2, 1.3, 90)[:n] * 0.4
m += s.sala(faixa(luzes), 1.8, 0.4, 80)[:n] * 0.5 + s.sala(faixa(telas), 1.2, 0.3, 85)[:n] * 0.6 + s.sala(faixa(fim), 2.6, 0.35, 95)[:n] * 0.55 + fundo
m *= np.interp(t, [0, 0.05, T["total"] - 0.35, T["total"]], [0, 1, 1, 0])[:, None]
m = np.tanh(m * 1.1); m /= np.abs(m).max() * 1.05
with wave.open(f"{d}/f.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype(np.int16).tobytes())
P
# Aqui o silêncio faz parte: sobe o volume inteiro, sem apertar o fraco contra o forte.
ganho=$(ffmpeg -nostdin -hide_banner -i "$tmp/f.wav" -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2} END{print -19-v}')
ffmpeg -nostdin -v error -y -i "$tmp/f.wav" -af "volume=${ganho}dB,alimiter=limit=0.8:attack=1:release=60:level=false" -ar 48000 -c:a aac -b:a 192k "$aqui/../video/public/corredor/caminho.m4a"
