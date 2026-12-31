#!/usr/bin/env bash
# A trilha do corredor: a música do ano a partir de 138,90 s, com as lâmpadas,
# o apagão, a chegada e a volta por cima. Os instantes saem da planta.
#   scripts/corredor-trilha.sh <clipe inteiro da música do ano.mp4>
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
ffmpeg -nostdin -v error -y -ss 138.9 -i "$1" -t 84 -vn -af "loudnorm=I=-16:TP=-2:LRA=14,afade=t=in:d=0.4" -ar 48000 -ac 2 "$tmp/m.wav"
bun -e '
import * as P from "'"$aqui"'/../video/src/corredor/planta"; import { elenco } from "'"$aqui"'/../video/src/corredor/elenco";
const n = elenco().paredes.length;
console.log(JSON.stringify({ acende: Array.from({ length: n }, (_, i) => [P.acendeEm(i, n), P.ladoDoClipe(i)]), apaga: P.APAGA, estouro: P.ESTOURO, recua: P.RECUA, adeus: P.ADEUS }));' > "$tmp/t.json"
PYTHONPATH="$aqui" python3 - "$tmp" <<'P'
import json, sys
import sons as s
d = sys.argv[1]; t = json.load(open(f"{d}/t.json"))
ev = []
for i, (q, lado) in enumerate(t["acende"]):
    # No escuro cada lâmpada é um acontecimento; depois é só textura na batida.
    ev.append((q, s.lampada(i, 1 + 0.06 * (i % 3)), 0.5 if i < 2 else 0.26 if i < 6 else 0.1, 0.55 * lado))
ev += [(t["apaga"], s.apagao(), 0.42, 0), (t["estouro"] - 1.5, s.subida(1.5), 0.16, 0), (t["estouro"], s.impacto(), 0.5, 0)]
ev += [(t["recua"] + 0.2, s.sopro(5.6, 0.45, 160, 3800), 0.34, 0), (t["adeus"] + 5.2, s.apagao(), 0.2, 0)]
s.mixar(s.ler(f"{d}/m.wav"), ev, f"{d}/f.wav")
P
ffmpeg -nostdin -v error -y -i "$tmp/f.wav" -af "loudnorm=I=-16:TP=-1.5:LRA=14" -ar 48000 -c:a aac -b:a 192k "$aqui/../video/public/corredor/trilha.m4a"
