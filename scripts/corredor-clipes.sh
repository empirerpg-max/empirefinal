#!/usr/bin/env bash
# Versão leve dos clipes para o corredor (de longe, 960 px bastam), a luz que
# cada um joga na parede e o trecho final da música do ano, que é ao mesmo tempo
# a parede do fundo e a trilha.
#   scripts/corredor-clipes.sh <clipe inteiro da música do ano.mp4>
set -euo pipefail
cd "$(dirname "$0")/../video/public"
mkdir -p corredor
leve() {
  local n; n=$(basename "$1" .mp4)
  [ -s "corredor/$n.mp4" ] && return 0
  ffmpeg -nostdin -v error -y -i "$1" -an -t 14 -vf "scale=960:-2" -c:v libx264 -preset veryfast -crf 20 -g 10 -pix_fmt yuv420p -f mp4 "corredor/$n.parte"
  mv "corredor/$n.parte" "corredor/$n.mp4"
}
# A mancha de cor do clipe, já com a borda sumindo.
halo() {
  local n; n=$(basename "$1" -luz.jpg)
  [ -s "corredor/$n-halo.png" ] && return 0
  ffmpeg -nostdin -v error -y -i "$1" -vf "scale=480:300,eq=saturation=1.5,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*pow(max(0,1-hypot((X-240)/240,(Y-150)/150)),1.3)'" -frames:v 1 "corredor/$n-halo.png"
}
export -f leve halo
printf '%s\0' categorias/*.mp4 | xargs -0 -P 3 -I{} bash -c 'leve "$1"' _ {}
printf '%s\0' categorias/*-luz.jpg | xargs -0 -P 4 -I{} bash -c 'halo "$1"' _ {}
# 191,50 a 221,50 s: 0,3 s antes do refrão, para a imagem já estar andando.
ffmpeg -nostdin -v error -y -ss 191.5 -i "$1" -t 30 -an -vf "crop=1920:720:0:180" -r 30 -c:v libx264 -preset veryfast -crf 17 -g 15 -pix_fmt yuv420p corredor/fundo.mp4
