#!/bin/bash
# Gera o fundo do Wrapped — a aurora iridescente das 33 referências — como PNG
# ou como vídeo em loop, para a cerimônia.
#
# POR QUE ASSIM. A aurora das referências não é um borrão de manchas coloridas
# sobrepostas: é uma RAMPA DE COR aplicada sobre um campo suave. Medindo as
# cenas por nível de luminância (ver docs/wrapped/analise-ffmpeg-referencias.md,
# seção da aurora), cada nível tem uma cor fixa, nesta ordem, do escuro para o
# claro: preto → violeta escuro → verde → oliva → âmbar → CORAL VIVO (uma faixa
# fina, a assinatura do efeito) → violeta → azul → ciano → branco.
#
# Sobrepor cores com transparência, que é o reflexo, dá lama cinza e foi o
# primeiro erro aqui. Mapear níveis é o que produz as bandas nítidas.
#
# O campo é soma de senos com DISTORÇÃO DE DOMÍNIO (seno dentro de seno) — é o
# warp que cria as ramificações e as bolhas aninhadas; sem ele saem listras.
#
# Uso:
#   scripts/wrapped/aurora.sh                      # PNG 1080x1920
#   scripts/wrapped/aurora.sh video                # MP4 em loop de 48s
#   MATIZ=120 scripts/wrapped/aurora.sh            # gira a família de cor
#   L=1080 A=1920 DUR=24 scripts/wrapped/aurora.sh video
#
# Variáveis: L largura, A altura, DUR duração do loop, FPS, MATIZ (graus),
# BRILHO (deslocamento do campo; mais alto = mais núcleo claro), SAIDA.
set -euo pipefail

L=${L:-1080}; A=${A:-1920}; DUR=${DUR:-48}; FPS=${FPS:-30}
MATIZ=${MATIZ:-0}; BRILHO=${BRILHO:-128}
# GRAO=0 desliga o grão. Ele é parte da identidade, mas é ruído por definição e
# por isso é caríssimo de comprimir: com grão em 10 o vídeo fica ~5x maior. Em
# montagem costuma sair melhor gerar o fundo limpo e aplicar o grão uma vez, no
# fim da cadeia, por cima da cena inteira.
GRAO=${GRAO:-6}; CRF=${CRF:-20}
# As amplitudes somam 120 sobre um deslocamento de 128: no alinhamento mais
# extremo o campo vai a [8, 248] e NUNCA é cortado, mas ainda alcança o preto e
# o branco da rampa. Esse equilíbrio custou duas tentativas: com 163 sobre 84 o
# campo saía da faixa e era cortado, e onde ele é cortado a derivada vira zero e
# nasce uma mancha chapada — o fundo ganhava manchas brancas e pretas grandes,
# que de longe pareciam defeito de renderização. Encolher a soma para 99 matou o
# corte mas também o alcance, e a aurora ficou toda em tom médio, sem o preto
# dominante das referências.
# SEMENTE desloca o campo: o padrão é infinito, então mudar a origem dá outro
# trecho dele, com as mesmas cores e a mesma textura. Serve para fugir de um
# recorte ruim — o primeiro fundo do app tinha um pico branco estourado sempre
# no mesmo canto, e de longe parecia defeito de renderização.
SEMENTE=${SEMENTE:-0}
SAIDA=${SAIDA:-aurora}
MODO=${1:-png}

# O campo é calculado pequeno e ampliado: ele é suave por construção, então
# ampliar não perde nada e corta o custo do geq, que é o passo caro.
CL=$(( L / 3 )); CA=$(( A / 3 ))

# Loop perfeito: cada velocidade é um múltiplo inteiro de 2*PI/DUR, então todo
# componente fecha um número inteiro de ciclos na duração e o último quadro
# encaixa no primeiro. Velocidade solta faz o vídeo "pular" ao repetir.
b() { echo "scale=6; 2*4*a(1)*$1/$DUR" | bc -l; }
v1=$(b 2); v2=$(b 3); v3=$(b 2); v4=$(b 1); v5=$(b 1); v6=$(b 2); v7=$(b 3); v8=$(b 1); v9=$(b 1)

DX=$(( SEMENTE * 137 )); DY=$(( SEMENTE * 211 ))
CAMPO="$BRILHO\
+41*sin((X+$DX+150*sin((Y+$DY)/104+T*$v1)+70*sin((Y+$DY)/47-T*$v2))/150+T*$v3)\
+34*sin((Y+$DY+140*sin((X+$DX)/96-T*$v4))/96-T*$v5)\
+19*sin((X+$DX+Y+$DY)/104+T*$v6)\
+12*sin((X+$DX-Y-$DY)/58-T*$v7)\
+7*sin((X+$DX)/29+T*$v8)\
+7*sin((Y+$DY)/33-T*$v9)"

# A rampa medida nas referências, nível → cor. Esta tabela é a identidade do
# efeito; o resto do script é maquinário. As expressões que o ffmpeg precisa são
# GERADAS dela, e não escritas à mão: são onze trechos de interpolação aninhados
# por canal, e contar parênteses à mão já custou uma rodada aqui.
RAMPA="0.00:0a0a0c 0.13:101016 0.19:2e1f52 0.26:2f4020 0.36:506020 0.44:847233 0.50:f06050 0.57:9080f0 0.68:a0b0f0 0.80:a0d0f0 0.88:a4f0f0 1.00:f2f6f8"

expr_canal() {
  python3 -I -c '
import sys
rampa = [(float(p.split(":")[0]), p.split(":")[1]) for p in sys.argv[1].split()]
i = int(sys.argv[2])
trechos = []
for (p0, c0), (p1, c1) in zip(rampa, rampa[1:]):
    v0 = int(c0[i*2:i*2+2], 16); v1 = int(c1[i*2:i*2+2], 16)
    a0, a1 = p0 * 255, p1 * 255
    trechos.append((a1, "({}+({})*(val-{:.1f})/{:.1f})".format(v0, v1 - v0, a0, a1 - a0)))
e = str(int(rampa[-1][1][i*2:i*2+2], 16))
for lim, t in reversed(trechos):
    e = "if(lt(val,{:.1f}),{},{})".format(lim, t, e)
print(e)
' "$RAMPA" "$1"
}
RAMPA_R=$(expr_canal 0); RAMPA_G=$(expr_canal 1); RAMPA_B=$(expr_canal 2)

COMUM="geq=lum='$CAMPO':cb=128:cr=128,format=gbrp,pseudocolor=c0='$RAMPA_G':c1='$RAMPA_B':c2='$RAMPA_R',format=rgb24,scale=${L}:${A}:flags=bicubic,gblur=sigma=3"
[ "$MATIZ" != "0" ] && COMUM="$COMUM,hue=h=${MATIZ}"
# O grão das referências: fecha as faixas do gradiente e tira o ar de degradê
# liso. `allf=t+u` o faz mudar a cada quadro, como grão de filme.
[ "$GRAO" != "0" ] && COMUM="$COMUM,noise=alls=${GRAO}:allf=t+u"

if [ "$MODO" = "video" ]; then
  ffmpeg -nostdin -loglevel error -y -f lavfi -i "color=c=gray:s=${CL}x${CA}:d=${DUR}:r=${FPS}" \
    -vf "$COMUM" -c:v libx264 -preset slow -crf ${CRF} -pix_fmt yuv420p -color_range tv \
    -movflags +faststart "${SAIDA}.mp4"
  echo "${SAIDA}.mp4 — ${L}x${A}, loop de ${DUR}s a ${FPS}fps, $(du -h "${SAIDA}.mp4" | cut -f1)"
else
  ffmpeg -nostdin -loglevel error -y -f lavfi -i "color=c=gray:s=${CL}x${CA}:d=0.04:r=25" \
    -vf "$COMUM" -frames:v 1 "${SAIDA}.png"
  echo "${SAIDA}.png — ${L}x${A}"
fi
