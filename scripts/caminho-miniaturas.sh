#!/usr/bin/env bash
# Imagem pequena de cada clipe do caminho, para o telão e para as paredes ao longe:
# com a imagem inteira em cada uma o render passava de 12 GB.
set -euo pipefail
cd "$(dirname "$0")/.."
bun -e 'import { entregues } from "./video/src/caminho/categorias"; const { telao, paredes } = entregues(); console.log([...new Set([...telao, ...paredes].map((e) => e.clipe + (e.velado ? "-luz" : "")))].join("\n"))' |
  xargs -P 4 -I{} ffmpeg -nostdin -v error -y -i "video/public/categorias/{}.jpg" -vf "scale=480:-2" -q:v 3 "video/public/corredor/{}-mini.jpg"
