#!/usr/bin/env bash
# O material da abertura: um vídeo só com todos os clipes lado a lado (a parede
# é recortada dele) e, em alta, os clipes em que a câmera para.
# Precisa de scripts/corredor-clipes.sh já rodado.
set -euo pipefail
raiz=$(cd "$(dirname "$0")/.." && pwd); cd "$raiz/video/public"; mkdir -p abertura
bun -e '
import { readdirSync, writeFileSync } from "node:fs";
import * as R from "'"$raiz"'/video/src/despertar/roteiro";
const nomes = readdirSync("corredor").filter((n) => n.endsWith(".mp4") && n !== "fundo.mp4").map((n) => n.slice(0, -4)).sort();
writeFileSync("'"$raiz"'/video/src/despertar/clipes.json", JSON.stringify(nomes, null, 1) + "\n");
const INI = R.ABRE - 0.5, DURA = R.DURACAO - INI, V = "setsar=1,fps=30";
// Cada clipe começa num ponto diferente, para não recomeçarem todos juntos; os
// das paradas ficam em dia com a versão em alta.
const fase = (n, i) => { const p = R.PARADAS.find((x) => x.clipe === n); return p ? (((p.de - p.chega + INI) % 14) + 14) % 14 : (i * 5.3) % 13; };
const COL = 7, linhas = Math.ceil(nomes.length / COL);
for (let l = 0; l < linhas; l++) {
  const fila = nomes.slice(l * COL, l * COL + COL);
  const filtros = fila.map((n, i) => `[${i}:v]${V},trim=start=${fase(n, l * COL + i).toFixed(3)}:duration=${DURA},setpts=PTS-STARTPTS,scale=480:270:force_original_aspect_ratio=increase,crop=480:270[v${i}]`);
  while (filtros.length < COL) filtros.push(`color=black:s=480x270:r=30:d=${DURA}[v${filtros.length}]`);
  console.log(["fila" + l, ...fila.flatMap((n) => ["-stream_loop", "3", "-i", `corredor/${n}.mp4`]), "-filter_complex", filtros.join(";") + ";" + Array.from({ length: COL }, (_, i) => `[v${i}]`).join("") + `hstack=${COL}`].join("\t"));
}
for (const [i, p] of R.PARADAS.entries()) {
  const ate = R.PARADAS[i + 1] ? R.PARADAS[i + 1].chega + 0.6 : R.RECUA + 3.6;
  const de = p.chega - 0.5;
  console.log(["parada" + i, "-ss", (p.de - 0.5).toFixed(3), "-t", (ate - de).toFixed(3), "-i", `categorias/${p.clipe}.mp4`, "-vf", `${V},scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080`].join("\t"));
}' > abertura/lista.tsv
um() {
  IFS=$'\t' read -r -a a <<< "$1"
  ffmpeg -nostdin -v error -y -threads 2 "${a[@]:1}" -an -c:v libx264 -preset veryfast -crf 19 -g 15 -pix_fmt yuv420p "abertura/${a[0]}.mp4"
}
export -f um
tr '\n' '\0' < abertura/lista.tsv | xargs -0 -P 3 -I{} bash -c 'um "$1"' _ {}
rm abertura/lista.tsv
ffmpeg -nostdin -v error -y $(for l in 0 1 2 3 4 5; do echo "-i abertura/fila$l.mp4"; done) -filter_complex "vstack=6" -an -c:v libx264 -preset veryfast -crf 20 -g 15 -pix_fmt yuv420p -f mp4 abertura/parede.parte
mv abertura/parede.parte abertura/parede.mp4
rm abertura/fila?.mp4
