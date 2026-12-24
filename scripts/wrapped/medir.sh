#!/bin/bash
# Mede cada cena com ffmpeg: luminância média (signalstats), e a cor de acento
# (palettegen de 8 cores sobre a faixa central, onde mora o texto).
cd "$(dirname "$0")/.."
echo "cena|y_med|y_min|y_max|sat_med"
for f in cenas/*.png; do
  n=$(basename "$f" .png)
  s=$(ffmpeg -nostdin -loglevel error -i "$f" -vf "signalstats,metadata=print:file=-" -f null - 2>/dev/null \
      | awk -F= '/YAVG/{y=$2} /YMIN/{mn=$2} /YMAX/{mx=$2} /SATAVG/{s=$2} END{printf "%.1f|%.0f|%.0f|%.1f", y, mn, mx, s}')
  echo "$n|$s"
done
