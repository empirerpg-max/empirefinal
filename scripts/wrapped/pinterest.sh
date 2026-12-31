#!/usr/bin/env bash
# Baixa uma referência de vídeo do Pinterest e mede o que o motion precisa:
# onde estão os cortes, o ritmo da edição, a paleta e a curva de brilho.
#
# É a mesma leitura que fizemos nas 33 imagens de referência (seção 4 de
# docs/wrapped/analise-ffmpeg-referencias.md), agora em movimento: lá o salto
# de brilho entre cenas vizinhas disse onde há fusão e onde há corte seco; aqui
# o próprio vídeo diz, com tempo.
#
# Uso: scripts/wrapped/pinterest.sh <link do pin ou arquivo .mp4> [pasta]
#
# O vídeo baixado é material de fora, então cai numa pasta nova e só dele, e
# nenhum caminho dele vira comando: tudo passa como argumento.
set -euo pipefail

ALVO="${1:?uso: pinterest.sh <link do pin ou arquivo .mp4> [pasta]}"
PASTA="${2:-ref-$(date +%s)}"
NAV="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

mkdir -p -- "$PASTA"
VIDEO="$PASTA/video.mp4"

if [ -f "$ALVO" ]; then
  cp -- "$ALVO" "$VIDEO"
else
  # A página do pin só entrega o MP4 para quem se apresenta como navegador.
  curl -sL -A "$NAV" --max-time 60 -- "$ALVO" > "$PASTA/pin.html"
  # Dos vários tamanhos que a página lista, o maior: o Pinterest nomeia as
  # versões por altura (…_720w.mp4), e a última em ordem é a melhor.
  URL=$(grep -oE 'https://v1\.pinimg\.com/videos/[^"]+\.mp4' "$PASTA/pin.html" \
        | sed 's/\\u002F/\//g' | sort -u | sort -t_ -k2 -n | tail -1)
  [ -n "$URL" ] || { echo "nao achei MP4 nessa pagina (pin sem video, ou o HTML mudou)"; exit 1; }
  echo "mp4: $URL"
  curl -sL -A "$NAV" --max-time 300 -- "$URL" > "$VIDEO"
fi

LINHA=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -show_entries format=duration -of csv=p=0:s=x -- "$VIDEO" | tr '\n' 'x')
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 -- "$VIDEO")
echo "video: $LINHA"

# ONDE SÃO OS CORTES. O ffmpeg pontua cada quadro pelo quanto mudou do
# anterior; acima de 0,25 é corte, não movimento de câmera.
ffmpeg -nostdin -loglevel error -i "$VIDEO" \
  -vf "select='gt(scene,0.25)',metadata=print:file=$PASTA/cortes.txt" -f null - 2>/dev/null || true
TEMPOS=$(grep -oE 'pts_time:[0-9.]+' "$PASTA/cortes.txt" 2>/dev/null | cut -d: -f2 || true)
N=$(printf '%s\n' "$TEMPOS" | grep -c . || true)
echo "cortes: $N em ${DUR}s"
if [ "${N:-0}" -gt 1 ]; then
  printf '%s\n' "$TEMPOS" | awk 'NR>1{d=$1-p; s+=d; n++; if(d<mn||n==1)mn=d; if(d>mx)mx=d} {p=$1} \
    END{if(n)printf "ritmo: um corte a cada %.2fs (do mais rapido %.2fs ao mais lento %.2fs)\n", s/n, mn, mx}'
fi

# A FOLHA DE CONTATO: 16 quadros espalhados pela duração, para ler a edição
# inteira de uma vez.
PASSO=$(echo "scale=4; $DUR/16" | bc -l)
ffmpeg -nostdin -loglevel error -y -i "$VIDEO" \
  -vf "fps=1/$PASSO,scale=400:-1,tile=4x4" -frames:v 1 -q:v 3 -- "$PASTA/folha.jpg" 2>/dev/null || true

# A PALETA. reserve_transparent=0 é obrigatório: sem ele o palettegen guarda
# uma entrada para transparência e inventa um verde puro que não está no
# vídeo — foi o que aconteceu nas 33 imagens, e quase virou "acento verde".
ffmpeg -nostdin -loglevel error -y -i "$VIDEO" \
  -vf "fps=2,scale=320:-1,palettegen=max_colors=16:reserve_transparent=0" -- "$PASTA/paleta.png" 2>/dev/null || true

# A CURVA DE BRILHO, para ver se a referência abre escura e estoura no fim, ou
# se mantém o nível — é o que decide onde o texto pode entrar.
ffmpeg -nostdin -loglevel error -i "$VIDEO" -vf "fps=4,signalstats,metadata=print:file=$PASTA/brilho.txt" -f null - 2>/dev/null || true
grep -oE 'YAVG=[0-9.]+' "$PASTA/brilho.txt" 2>/dev/null | cut -d= -f2 \
  | awk '{v[NR]=$1; s+=$1; if($1>mx)mx=$1; if(NR==1||$1<mn)mn=$1} \
    END{if(NR)printf "brilho: medio %.0f, de %.0f a %.0f (comeca %.0f, termina %.0f)\n", s/NR, mn, mx, v[1], v[NR]}'

echo "em $PASTA: video.mp4, folha.jpg, paleta.png, cortes.txt, brilho.txt"
