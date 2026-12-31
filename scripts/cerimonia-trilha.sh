#!/usr/bin/env bash
# A trilha do encerramento: a música do ano, começando na ponte, para o último
# refrão entrar no quadro em que a câmera chega a quem levou mais prêmios.
#   scripts/cerimonia-trilha.sh <clipe-inteiro.mp4> <segundo do refrão> <segundo da chegada> <duração>
set -euo pipefail
de=$(awk "BEGIN{print $2-$3}")
ffmpeg -nostdin -v error -y -ss "$de" -i "$1" -t "$4" -vn -af "loudnorm=I=-15:TP=-1.5:LRA=14,volume=-3dB" -ar 48000 -c:a aac -b:a 192k \
  "$(dirname "$0")/../video/public/categorias/trilha-final.m4a"
