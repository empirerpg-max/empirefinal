# As 33 referências, medidas com ffmpeg — guia de motion da cerimônia

Análise das 33 cenas de referência que o dono trouxe (1080×1920 cada, formato
vertical de story), feita com ffmpeg para servir de base ao vídeo da premiação.
Os números aqui não são impressão: saíram de `signalstats`, `palettegen`,
`blend=difference` e `crop` rodados sobre os 33 arquivos.

Como reproduzir: as cenas foram recortadas do canvas em 1:1 com
`crop=1080:1920:<x>:<y>`; os scripts estão descritos ao fim.

## 1. A régua de luminância: faixa de TV, não de PC

| medida | valor |
|---|---|
| Y médio das 33 | **74,6** (de 0 a 255) |
| cena mais escura | 47,6 (`listening-place`) |
| cena mais clara | 97,5 (`playlist-3`) |
| Y mínimo, em quase todas | **16** |
| Y máximo, em quase todas | **235** |

Dois fatos que mandam no vídeo:

**O material já está em faixa limitada (16–235).** Nada de preto 0 nem branco
255. Ao montar, manter `-color_range tv` e não deixar o encoder "esticar" para
0–255: o preto absoluto quebra a aurora e cria banding nos gradientes. Em
filtros que convertem, passar `scale=...:in_range=tv:out_range=tv`.

**A faixa de luminância é estreita (47 a 97 numa escala de 255).** Isso é
proposital: cenas vizinhas têm brilho parecido, então um corte seco não dá
"flash" no olho. É o que permite cortar rápido sem cansar — e é o que se perde
se uma cena nova for clara demais.

## 2. A paleta: fundo neutro, acento que gira

32 cores dominantes nas 33 cenas (`palettegen=max_colors=32:stats_mode=full`,
com `reserve_transparent=0` — sem isso o filtro reserva uma entrada verde pura
que não existe na imagem e contamina a leitura).

**Fundos** (luminância abaixo de 0,02): `#04060a` `#111213` `#18191a` `#1b1b1c`
`#1d1d1e` `#212123`. Quase pretos, levemente frios. Nunca preto puro.

**Quatro famílias de acento**, e cada cena escolhe uma:

| família | matiz | cenas | exemplos medidos |
|---|---|---|---|
| coral / vermelho | 4°–25° | **11** | `#ed957f` `#ce7459` `#d7451d` |
| azul / violeta | 211°–255° | **10** | `#a8a7fb` `#9eacea` `#666ec4` |
| âmbar / oliva | 41°–54° | **8** | `#f7c242` `#f2e462` `#f5da6b` |
| verde | 75°–120° | **4** | `#a8c37d` `#d5ed8f` |

No Figma isso é uma variável só, `--accent`, trocada por cena (confirmado:
`artist-1` tem `--accent: #a8a7fb`). **É o mecanismo central da identidade** —
um fundo neutro constante e um acento que gira. O título, o número e o rodapé
de cada cena usam esse acento; o resto é branco quase puro.

A proporção importa: **coral e violeta somam 21 das 33**. Âmbar e verde são
pontuação, não base.

## 3. Onde o conteúdo mora: terços

Luminância média por faixa horizontal, média das 33 cenas:

| faixa (de 1920) | Y | o que vive ali |
|---|---|---|
| 0–852 (44% de cima) | 85–94 | aurora e imagem — a parte clara |
| 852–1065 | 79 | transição |
| 1065–1704 | 53–62 | **texto, sobre o escuro** |
| 1704–1920 | 59 | rodapé |

A composição é sempre a mesma: **massa clara em cima, texto embaixo no escuro**.
Para o vídeo isso quer dizer que legenda e crédito têm casa fixa (abaixo de
~1065) e nunca brigam com a imagem.

## 4. A regra de edição, tirada dos saltos entre cenas

`blend=all_mode=difference` entre cada par consecutivo diz quanto a tela muda:

| | salto | o que fazer |
|---|---|---|
| salto médio das 32 passagens | 30,8 | — |
| `artist-4 → artist-5` | **7,4** | menor de todos |
| `artist-2 → artist-3` | 9,7 | |
| `artist-3 → artist-4` | 12,1 | |
| `my-2023 → my-2022` | 13,4 | |
| `artist-1 → artist-2` | 14,1 | |
| `first-song → top-songs` | 45,7 | |
| `top-album → top-artists` | 49,1 | |
| `top-song → top-albums` | 52,6 | |
| `artist-5 → top-playlists` | 54,3 | |
| `connected → summary-overview` | **59,2** | maior de todos |

O padrão é limpo e vira regra:

- **Dentro de uma série** (as cinco cartas de artista, os anos seguidos), o salto
  fica entre 7 e 14: a cena é a mesma, só o conteúdo muda. Aqui o corte seco
  parece engasgo — pede **encadeamento curto** (fusão de 6 a 10 quadros, ou um
  deslize lateral), porque o olho está comparando itens de uma lista.
- **Na virada de seção** o salto pula para 45–59. Aí o corte seco é o certo: a
  mudança é o conteúdo da mensagem. Pôr fusão aqui só amolece a virada.

Em números de montagem, a 30 fps: fusão de 8 quadros dentro de série, corte seco
na virada, e nada de transição "criativa" (wipe, zoom, giro) — não há uma única
no material de referência.

## 4b. A aurora: é uma rampa de cor, não um borrão

O efeito de fundo das referências — a mancha iridescente de "mancha de óleo" —
não é o que parece. A primeira tentativa aqui foi sobrepor manchas coloridas
borradas com transparência, e saiu lama cinza. Medindo as cenas por nível de
luminância, a estrutura aparece: **cada nível do campo tem uma cor fixa**. É uma
rampa aplicada sobre um campo escalar suave, e é por isso que as faixas são
nítidas em vez de se misturarem.

A rampa, medida pela cor dominante de cada nível em seis cenas (a média não
serve: ela apaga as faixas finas, e o coral vivo vira um bege):

| nível | cor | o que é |
|---|---|---|
| 0,00 | `#0a0a0c` | preto |
| 0,13 | `#101016` | quase preto |
| 0,19 | `#2e1f52` | violeta escuro |
| 0,26 | `#2f4020` | verde escuro |
| 0,36 | `#506020` | oliva |
| 0,44 | `#847233` | âmbar |
| **0,50** | **`#f06050`** | **coral vivo — a faixa fina, a assinatura do efeito** |
| 0,57 | `#9080f0` | violeta |
| 0,68 | `#a0b0f0` | azul |
| 0,80 | `#a0d0f0` | azul claro |
| 0,88 | `#a4f0f0` | ciano |
| 1,00 | `#f2f6f8` | branco |

O campo é soma de senos com **distorção de domínio** (seno dentro de seno). O
warp é o que cria as ramificações e as bolhas aninhadas; sem ele saem listras
regulares, que não se parecem com nada do material.

**O gerador**: `scripts/wrapped/aurora.sh`, em PNG ou em vídeo com loop
perfeito. O mesmo arquivo serve o app (`public/wrapped/aurora.webp`, 12 KB) e os
vídeos da cerimônia — a premiação e a tela mostram a mesma aurora, e não duas
imitações que divergem.

```bash
scripts/wrapped/aurora.sh                    # PNG 1080x1920
scripts/wrapped/aurora.sh video              # MP4, loop de 48s
MATIZ=196 SEMENTE=2 scripts/wrapped/aurora.sh video
```

Três coisas que custaram tentativa e vale não repetir:

**Loop perfeito exige velocidade múltipla.** Cada velocidade é um múltiplo
inteiro de `2π/duração`, então todo componente fecha um número inteiro de ciclos
e o último quadro encaixa no primeiro. Medido: a emenda do loop muda **menos**
que um par de quadros comum (1,51 contra 1,25 de diferença média), ou seja, a
repetição é invisível.

**Campo que satura vira mancha chapada.** Com as amplitudes somando 163 sobre um
deslocamento de 84, o campo ia de −79 a 247 e era cortado nas duas pontas. Onde
corta, a derivada é zero: nascem manchas brancas e pretas grandes e lisas, que
de longe parecem defeito de renderização. Encolher a soma para 99 matou o corte
e também o alcance — a aurora ficou toda em tom médio, sem o preto das
referências. O equilíbrio é **soma 120 sobre deslocamento 128**: alcança as duas
pontas e nunca é cortado.

**O grão custa caro no vídeo.** Ele é parte da identidade, mas é ruído por
definição e arruína a compressão: com grão em 10, oito segundos em 540×960
pesavam 22 MB; com grão 6 e CRF 20, 976 KB. Em montagem costuma sair melhor
gerar o fundo limpo (`GRAO=0`) e aplicar o grão uma vez, no fim da cadeia, por
cima da cena inteira.

## 5. A carta de artista, medida

O componente mais elaborado (`ArtistCard`, 900×1260 — proporção 1:1,4, de carta
colecionável). Medidas em cima da largura do card, para escalar:

| peça | medida | % da largura |
|---|---|---|
| card | 900×1260 | — |
| margem interna | 45 | 5% |
| foto | 602×602, em (69,5 / 70) | 67% |
| nome | 169,6 px, entrelinha 1,2, tracking −2 | 18,8% |
| rótulo de métrica | 25,7 px | 2,9% |
| valor de métrica | 81,8 px | 9,1% |
| segunda coluna começa em | x = 342 | 38% |
| inclinação do card | **2,4°** | — |

Detalhes que fazem o card e que são fáceis de perder:

1. **Textura granulada** cobrindo o card inteiro (uma imagem, não um filtro CSS).
2. **Aba lateral destacável** à direita, separada por uma linha vertical, com o
   texto **girado 90°** — ano e colocação ("1ST TOP ARTIST") — em cor escura
   (`#111`) sobre a parte clara do gradiente, não em branco.
3. **Número de série** girado 90° no pé da aba.
4. **Aro metálico** em volta da foto circular.
5. O card é **inclinado**, nunca reto.
6. O gradiente vai de violeta saturado (pé) a creme claro (topo da aba) — é o que
   dá o ar holográfico, e é o que faz o texto da aba precisar ser escuro.

## 6. O que levar para a cerimônia

- **Fundo**: quase preto frio (`#0c0e14` na faixa dos medidos), nunca `#000`.
- **Um acento por bloco**, girando entre coral, violeta, âmbar e verde, na
  proporção 11/10/8/4. O acento pinta título, número grande e rodapé.
- **Número é o herói**: nas cenas de dado, o número ocupa de 15% a 19% da largura
  da tela.
- **Composição em terços**: imagem em cima, texto no escuro embaixo.
- **Corte seco na virada, fusão de 8 quadros dentro de série.**
- **Faixa de TV (16–235)** do começo ao fim da cadeia de encode.
- **Nada de transição decorativa.**

## 7. Scripts

Todos rodaram sobre `cenas/*.png`, recortadas do canvas:

```bash
ffmpeg -i canvas.png -vf "crop=1080:1920:<x>:<y>" cenas/<nn>-<nome>.png
```

| o quê | filtro |
|---|---|
| folha de contato | `scale=270:480,tile=6x6:margin=8:padding=6` |
| paleta | `palettegen=max_colors=32:stats_mode=full:reserve_transparent=0` |
| luminância e saturação | `signalstats,metadata=print` |
| salto entre cenas | `[0:v][1:v]blend=all_mode=difference,signalstats` |
| faixa horizontal | `crop=1080:213:0:<faixa*213>,signalstats` |

**Armadilha do `palettegen`**: sem `reserve_transparent=0` ele guarda uma entrada
`#00ff00` que não está na imagem. Com o filtro padrão, as 33 cenas "têm" acento
verde puro — resultado falso que custou uma rodada inteira de análise aqui.

## 8. As referências guardadas

Quatro cenas ficam em `docs/wrapped/referencias/` como alvo visual:

| arquivo | o que mostra |
|---|---|
| `folha-de-contato.jpg` | as 33 numa grade, para ver o sistema de uma vez |
| `carta-artista.jpg` | a carta, com aba girada, grão e aro metálico |
| `lista.jpg` | a cena de lista numerada |
| `numero-heroi.jpg` | o número grande como protagonista |

Os scripts de medição estão em `scripts/wrapped/` (`medir.sh`, `acentos.py`,
`motion.py`) e rodam sobre uma pasta `cenas/` com os recortes.


## 9. A referência de vídeo da cerimônia

`scripts/wrapped/pinterest.sh` faz com um vídeo o que a seção 4 fez com as 33
imagens: lê a edição em vez de assistir a ela.

```bash
scripts/wrapped/pinterest.sh "<link do pin>" bloco-01
scripts/wrapped/pinterest.sh video-que-eu-tenho.mp4 bloco-02
```

Devolve, na pasta pedida: o MP4, uma folha de contato de 16 quadros, a paleta
em 16 cores, os tempos de cada corte e a curva de brilho. E imprime o que
decide montagem — **quantos cortes, e o ritmo**: "um corte a cada 0,8s (do mais
rápido 0,3s ao mais lento 2,1s)" diz mais sobre o bloco que qualquer descrição.

Conferido num vídeo montado de propósito com cortes em 2s, 4s e 6s: achou os
três, nos três tempos, e o ritmo em 2,00s. O brilho médio que ele mediu nessas
cenas (70) caiu na faixa das referências paradas (74,6), que é a confirmação
cruzada de que as duas leituras medem a mesma coisa.

Duas armadilhas já pagas e evitadas no script: `reserve_transparent=0` no
`palettegen` (sem ele o filtro guarda uma entrada de transparência e inventa um
verde puro que não está no vídeo — nas 33 imagens isso quase virou um "acento
verde" em todas as cenas), e o User-Agent de navegador no `curl` (a página do
pin não entrega o MP4 sem ele).
