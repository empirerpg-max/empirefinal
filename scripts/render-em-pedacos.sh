#!/usr/bin/env bash
# Renderiza uma composição pesada em pedaços, um de cada vez, e junta no fim com a trilha.
# Pedaço pronto não é refeito: dá para interromper e continuar.
#   scripts/render-em-pedacos.sh <pacote> <Composição> <quadros> <trilha.m4a> <pasta dos pedaços> <saida.mp4> [quadros por pedaço]
set -euo pipefail
pacote=$1 nome=$2 total=$3 trilha=$4 pasta=$5 saida=$6 cada=${7:-44}
aqui=$(cd "$(dirname "$0")" && pwd); mkdir -p "$pasta"; : > "$pasta/lista.txt"
for ((de = 0; de < total; de += cada)); do
  ate=$((de + cada - 1)); [ $ate -ge "$total" ] && ate=$((total - 1))
  p=$(printf '%s/%05d.mp4' "$pasta" $de)
  for vez in 1 2 3; do
    [ -s "$p" ] && break
    (cd "$aqui/../video" && npx remotion render "$pacote" "$nome" "$p.parte.mp4" --frames=$de-$ate --concurrency=3 --muted --crf=18 --timeout=120000 --log=error --offthreadvideo-cache-size-in-bytes=600000000) && mv "$p.parte.mp4" "$p" || echo "de novo $de"
  done
  [ -s "$p" ] || { echo "falhou $de-$ate"; exit 1; }
  echo "file '$p'" >> "$pasta/lista.txt"; echo "$de-$ate $(date +%T)"
done
ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$pasta/lista.txt" -i "$trilha" -map 0:v -map 1:a -c copy -movflags +faststart "$saida"
[ "$(ffprobe -v error -select_streams v -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$saida" | tr -d ,)" = "$total" ] || { echo "faltou quadro em $saida"; exit 1; }
