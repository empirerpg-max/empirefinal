#!/usr/bin/env bash
# Os sons do vídeo que explica o Wrapped, sem música, como no vídeo do Social.
# Os instantes saem de video/src/explica/roteiro.ts.
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
bun -e 'import * as R from "'"$aqui"'/../video/src/explica/roteiro"; console.log(JSON.stringify({ dura: R.DURACAO, sons: R.efeitos() }))' > "$tmp/t.json"
PYTHONPATH="$aqui" python3 - "$tmp" <<'P'
import json, sys
import numpy as np
import sons as s
d = sys.argv[1]; t = json.load(open(f"{d}/t.json"))
feitos = {}
def som(nome):
    if nome not in feitos:
        feitos[nome] = s.nota(int(nome[4:])) if nome.startswith("nota") else getattr(s, nome)()
        feitos[nome] = feitos[nome] / np.abs(feitos[nome]).max()
    return feitos[nome]
# Um ar grave bem baixo por baixo de tudo: sem ele, o silêncio entre os sons parece defeito.
n = int(t["dura"] * s.SR); x = np.arange(n) / s.SR
ar = s._faixa(s._ruido(n, 90), 60, 420); ar /= np.abs(ar).max()
ar *= 0.035 * (0.75 + 0.25 * np.sin(2 * np.pi * x / 9)) * np.minimum(1, x / 0.6) * np.minimum(1, (t["dura"] - x) / 1.2)
s.mixar(np.stack([ar, np.roll(ar, 700)], 1), [(q, som(nome), v, lado) for q, nome, v, lado in t["sons"]], f"{d}/f.wav")
P
ffmpeg -nostdin -v error -y -i "$tmp/f.wav" -af "loudnorm=I=-18:TP=-1.5:LRA=16" -ar 48000 -c:a aac -b:a 192k "$aqui/../video/public/explica/trilha.m4a"
