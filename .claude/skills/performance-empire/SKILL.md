---
name: performance-empire
description: Use quando o dono pedir para editar uma performance em vídeo para o jogo — juntar um vídeo base (clipe, show, making-of) com uma música que não é a do vídeo, de forma que pareça a performance daquele artista. Também para refazer, ajustar ou trocar o áudio de uma performance já entregue.
---

# Performance do Empire

Juntar um vídeo base com uma música que não é a dele, e fazer parecer que
aquela pessoa está cantando aquilo. Já foi feito três vezes neste projeto.
O que está aqui é o que custou caro em cada uma.

## A regra que vem antes de tudo

**Ler o vídeo, escrever o roteiro, e só então editar.** Nesta ordem, sempre.

A primeira performance da Clara foi entregue bonita e devolvida: num corte
ela estava ao piano, no outro em pé, e nunca se via ela levantar. O catálogo
classificava os planos por "ela está cantando" ou "não está" e por quanto da
boca dava para ler — **nunca por onde ela estava**. O agendador não tinha
como saber que sentar ao piano e andar pelo convés são lugares diferentes.

Então: antes de qualquer corte, extrair 3 quadros de cada plano, montar
folhas de contato, olhar, e escrever um roteiro que responda:

- **Onde a pessoa está em cada plano**, e com que adereço (sentada ao
  instrumento, em pé no microfone de haste, andando com o microfone na mão).
- **Quais mudanças de lugar o vídeo mostra**, e em que segundo. Uma mudança
  que o vídeo não mostra não pode acontecer na peça.
- **O que muda sozinho ao fundo** (um navio navegando troca o cenário atrás
  da pessoa; o sol se põe; a plateia enche). Fundo é relógio: um plano com
  o fundo adiantado não pode vir antes de um com o fundo atrasado.
- **Quem mais aparece**, e o que isso implica. Se um músico assume o
  instrumento depois, a pessoa não volta a ele.

O roteiro vai para `docs/superpowers/specs/<data>-performance-<nome>-roteiro.md`
e é mostrado ao dono antes do render.

## O que perguntar ao dono, e quando

**Antes de medir** (as respostas mudam tudo o que vem depois):

1. **"A música é mais curta que o vídeo, ou mais longa?"** — não precisa
   perguntar, é medição; mas o que fazer com a diferença é dele: cortar a
   música, repetir cenas, ou estender. Ele já respondeu "pode repetir cenas,
   se quiser estender o vídeo e deixá-lo melhor" — vale como padrão.
2. **"Esse nome / essa marca pode aparecer?"** — uma por uma, com o quadro
   à vista. Ele liberou a marca de um piano e manteve fora o nome da empresa
   no casco e a cartela de fecho. Não decidir por ele: perguntar, mostrando.
3. **"Quem é quem?"** — quando o vídeo base tem mais de uma pessoa, qual é
   o artista do jogo e quem é figura. Já houve o caso do rosto do backdrop
   ser diferente do vocalista, e a resposta foi "usamos como imaginação
   mesmo, não se atenha ao realismo, é um jogo".
4. **"Tem instrumento tocado em cena que a música não tem?"** — um saxofone
   soprado numa música sem sopro denuncia a peça na hora. A resposta decide
   se aquele plano sai do catálogo ou se é agendado só onde o instrumento
   soa de verdade.

**Depois de ler o vídeo, antes de editar:**

5. **Mostrar o roteiro** e perguntar se a leitura da cena bate. É mais
   barato errar aqui do que depois de um render de 40 minutos.

**Depois da primeira peça:**

6. Entregar o MP4 e **perguntar o que está errado**, não se ficou bom.

## O processo

| Passo | O que faz | Onde |
|---|---|---|
| 1. Medir | planos, batidas, frases cantadas, cor | `scripts/performance/medir.py` |
| 2. Ler | 3 quadros por plano, folhas de contato, olhar | ver abaixo |
| 3. Roteiro | onde a pessoa está, o que muda, o que não volta | `docs/superpowers/specs/` |
| 4. Catálogo | tipo, boca, janela limpa, **momento** | `scripts/performance/catalogo.ts` |
| 5. Montar | frases + catálogo -> lista de cortes | `scripts/performance/montar.ts` |
| 6. Render | em blocos, com zoom na batida | `scripts/performance/render.ts` |

### 1. Medir, nunca olhar "no olho"

`medir.py` tem cinco comandos: `planos` (corta onde a imagem muda),
`separar` (voz e base, modelo ONNX, ~2 min por 4 min de música), `frases`
(onde a voz canta e onde cala), `ritmo` (BPM e batidas), `cor` (luz e
dominante por plano). Tudo vira JSON versionado em
`scripts/performance/dados/`. Medição não entra em comentário nem na
cabeça: entra em arquivo, com teste.

### 2. Ler o vídeo

```bash
# 3 quadros por plano (15%, 50%, 85%), rotulados
# depois: renumerar em sequencia e montar com tile=3x8
ffmpeg -nostdin -v error -y -ss $T -i base.mp4 -frames:v 1 \
  -vf "scale=620:-2,drawtext=text='p$I ${T}s':fontsize=28:fontcolor=yellow:x=10:y=10:box=1:boxcolor=black" quadro.png
ffmpeg -nostdin -v error -y -framerate 1 -i seq/%03d.png -vf "tile=3x8" -frames:v 1 folha.jpg
```

`tile` tem **uma** entrada só: rótulos `[0][1][2]` nele falham. Numerar os
PNGs em sequência e alimentar por `%03d.png`.

Quando um detalhe decide alguma coisa (de quem é a mão no teclado, se o
microfone está na haste ou na mão), recortar e ampliar aquele pedaço. Numa
folha de 24 quadros não dá para ver pulseira nem anel.

### 3 e 4. Roteiro e catálogo

O catálogo tem quatro eixos, e o quarto é o que faltava:

- `tipo`: `canto` (mostra a pessoa), `aoRedor` (mostra o lugar), `fora`.
- `boca`: quanto da articulação dá para ler. A música não é a do vídeo,
  então boca legível sobre sílaba rápida denuncia. `escondida` (perfil,
  microfone na frente), `ilegivel` (plano aberto), `sustentada` (só serve
  em nota longa), `media`.
- `janela`: o único trecho limpo do plano (marca que anda pelo quadro,
  fade de abertura, metade que pertence a outro momento).
- **`momento`**: onde a pessoa está. Ausente = plano sem ela, serve em
  qualquer parte. O plano em que ela muda de lugar ganha `vira: true`,
  não se parte em pedaços, e entra **uma vez só**.

**O filtro de momento mora fora das regras que se afrouxam.** O agendador
relaxa regra por regra quando o material aperta — continuidade não é uma
preferência que possa ser relaxada.

**Onde a virada cai sai de conta, não de gosto:** o ponto que iguala o
reuso dos dois lados, levado ao silêncio da voz mais próximo. Com `r` de
material sem a pessoa, `m1` e `m2` de cada momento,
`T = dur * (m1+r) / (m1+m2+2r)`. Os planos sem ela servem aos dois atos,
então o ato mais longo também repete os respiros — por isso `r` entra.

### 6. Render

- **Blocos de ~20 grupos, depois `concat` sem recodificar.** Um grafo único
  com 133 cortes e zoom animado pediu 13,4 GB e o kernel matou. Em blocos,
  o pico foi 3,08 GB.
- **`-ar 48000` antes de `-c:a aac`.** `loudnorm` reamostra por dentro e
  arrasta a taxa para a saída: sem isso o MP4 sai a 96 kHz. Aconteceu nas
  três peças.
- **`crop` avalia `w` e `h` uma vez só**, na montagem do filtro; só `x` e
  `y` são por quadro. Zoom animado precisa de `scale=...:eval=frame` e
  depois `crop` fixo.
- **`blend` em YUV destrói a cor**: `format=gbrp` nos **dois** fluxos.
- **Fusão só dentro do mesmo pedaço**, e mede o material que de fato sobrou
  depois do corte anterior. Supor a apara quebra em plano com janela própria,
  que não tem apara nenhuma.
- **`-map_metadata -1`** na saída.

## Conteúdo: o que nunca entra

Regra permanente do dono: **o nome do artista é o do jogo**. Qualquer outro
nome real, marca ou referência a outro programa é alterado ou excluído —
em arquivo, nome de arquivo, JSON, comentário, mensagem de commit e
metadado. O áudio do vídeo base é descartado inteiro. Quadros do material
de origem não entram no repositório.

O teste que protege isso é **invertido**: em vez de procurar uma lista de
nomes proibidos — o que exigiria escrevê-los —, exige que a lista de cortes
não tenha texto livre nenhum, só números.

Sobre marcas visíveis: **perguntar, mostrando o quadro**. Não decidir
sozinho nem por excesso (tira material bom do catálogo) nem por falta.

## Verificar antes de entregar

- Sincronia: correlacionar o áudio da peça com a música medida em três
  pontos (início, meio, fim). Deve dar desvio de 0 ms. **Não** usar envelope
  vocal: o método dá 82% comparando duas cópias idênticas, então não tem
  resolução para dizer nada.
- `ffprobe`: duração, fps, taxa do áudio (48000), LUFS, metadados vazios.
- Folha de contato **da peça**, amostrando em `corte.t + corte.dur/2` — e
  não do vídeo base, senão os rótulos não batem com as imagens.
- A suíte inteira, comparada com o main de hoje: o número de falhas não
  pode subir.
