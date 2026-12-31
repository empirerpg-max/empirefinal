# Referência de motion — as 33 cenas do Wrapped

Análise das 33 telas do projeto do Figma (`ZKuIhnZAyOEO7YBzME2GKu`, página *Stories*),
feita com ffmpeg para servir de base aos vídeos da premiação (etapa 4).

Arquivos desta pasta:

- `wrapped-referencia-folha-contato.jpg` — as 33 numeradas, numa folha 6×6.
- `wrapped-referencia-analise.json` — luz, saturação, paleta e perfil vertical de cada cena.

## Como foi medido (reproduzível)

```bash
# 1. a página inteira do Figma numa imagem (via MCP get_screenshot, nodeId 0:1, maxDimension 8192)
# 2. recorte das 33 cenas (grade de 11 colunas x 3 linhas, passo 1280x2200 em 1080x1920)
ffmpeg -i canvas.png -vf crop=637:1133:$X:$Y cena.png

# 3. luz e saturação médias
ffmpeg -i cena.png -vf signalstats,metadata=print -f null -

# 4. paleta dominante
ffmpeg -i cena.png -vf palettegen=max_colors=6:stats_mode=single pal.png

# 5. perfil vertical (10 faixas, topo -> base)
ffmpeg -i cena.png -vf scale=1:10,format=rgb24 -f rawvideo -

# 6. folha de contato numerada
ffmpeg -pattern_type glob -i 'cenas/*.png' \
  -vf "scale=212:377,drawtext=text='%{eif\:n+1\:d}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6,tile=6x6:margin=4:padding=4" \
  -frames:v 1 folha-contato.jpg
```

## O que a análise mostrou

**A mancha iridescente é fundo de tela inteira, não um elemento do topo.** O perfil
vertical mostra cor em todas as faixas; o que varia é a intensidade. A faixa mais
saturada é a 1ª (31% em média) e a mais quieta é a 9ª (15%) — logo acima do rodapé,
que volta a 26% por causa da assinatura colorida. **A faixa de 80 a 90% da altura é a
zona calma da tela**: é onde um elemento em movimento não briga com o fundo.

Luz média do conjunto: **74.7** de 255 — o deck é escuro.
Saturação média: **13.5** — a cor é concentrada, não espalhada.

**O deck tem seis movimentos de cor**, e não uma paleta só. Isso é o mapa para o motion:

| Cenas | Bloco | Dominante | Luz média | Saturação média |
|---|---|---|---|---|
| 1–8 | Abertura e listas | azul e verde | 76 | 10.1 |
| 9–14 | Cartões de artista | violeta | 85 | 19.8 |
| 15–20 | Playlists | verde-limão | 81 | 15.3 |
| 21–26 | Retrospectiva ano a ano | vermelho e azul | 61 | 11.7 |
| 27–30 | Telas de texto | escuras, quase sem cor | 58 | 7.3 |
| 31–33 | Fechamento | quentes e claras | 87 | 18.7 |

**O deck tem um arco de luz, e ele é dramatúrgico.** A luz média por bloco vai de
76 → 85 → 81 → **61 → 58** → **87**: a apresentação escurece progressivamente até o
ponto mais apagado (as telas de texto, 27–30) e então salta para o mais claro do deck
no fechamento (31–33). Não é acidente de conteúdo, é construção de clímax — e a
cerimônia em blocos de vídeo deve reproduzir esse arco: quanto mais perto do prêmio
principal, mais escuro e silencioso, para o fechamento estourar.

Os cartões de artista (9–14) são o único desenho próprio do deck: cartão vertical de
cantos arredondados, foto circular, selo "2026 WRAPPED" vertical na borda direita e
estatísticas na base. São também as cenas mais saturadas depois do fechamento.

## Cena a cena

| # | Cena | Node | Luz | Saturação | Paleta dominante |
|---|---|---|---|---|---|
| 1 | listening-age | `9:2` | 67.9 | 9.9 | `#1a1b1b` `#272734` `#5d6c9d` `#9da2ee` `#a5c0e9` |
| 2 | minutes | `9:4` | 78.2 | 10.4 | `#1e1e1e` `#313526` `#a17b49` `#af96d6` `#ccebb5` |
| 3 | top-genres | `9:6` | 59.3 | 5.9 | `#1e1e1e` `#242523` `#3b4328` `#997c5a` `#d3cc9c` |
| 4 | first-song | `9:14` | 78.9 | 11.0 | `#1a1919` `#2e2525` `#674a47` `#9aa8a9` `#d1e8f3` |
| 5 | top-songs | `9:17` | 65.8 | 8.4 | `#1e1e1e` `#292424` `#4b3232` `#877787` `#b3c1c0` |
| 6 | top-song | `9:24` | 82.8 | 11.1 | `#1e1d1e` `#312626` `#796c70` `#89a5a5` `#b9cedf` |
| 7 | top-albums | `9:27` | 80.6 | 9.6 | `#1a1a1a` `#212026` `#644e66` `#b1a9ab` `#f0f2f0` |
| 8 | top-album | `9:34` | 93.8 | 14.8 | `#1c1c1f` `#454475` `#8e867b` `#bfbab3` `#e5e7e3` |
| 9 | top-artists | `9:37` | 74.3 | 15.8 | `#1d1c22` `#2c2946` `#4f3c7d` `#6c6db1` `#c4c8c6` |
| 10 | artist-1 | `9:54` | 96.5 | 25.0 | `#1a1a1f` `#2d2a4a` `#615bad` `#b9cbdf` `#f2ce54` |
| 11 | artist-2 | `9:59` | 85.9 | 23.5 | `#242335` `#5546ad` `#7489bf` `#8f3c4d` `#cad4d6` |
| 12 | artist-3 | `10:16` | 90.2 | 18.8 | `#1a1a1f` `#2c2948` `#5c56a1` `#868fb3` `#d1d7d7` |
| 13 | artist-4 | `10:21` | 80.7 | 17.8 | `#1c1d24` `#494672` `#4e3ea5` `#717cb9` `#c4cfd4` |
| 14 | artist-5 | `10:26` | 81.4 | 17.7 | `#151416` `#252332` `#4e418a` `#747ebf` `#ced7da` |
| 15 | top-playlists | `10:31` | 80.1 | 16.4 | `#1f201f` `#3b3d2c` `#5f5f46` `#b87974` `#d2bdac` |
| 16 | playlist-1 | `10:38` | 81.5 | 19.0 | `#212120` `#424232` `#6d6154` `#c17673` `#dcbb9c` |
| 17 | playlist-2 | `10:41` | 83.0 | 13.2 | `#21221f` `#3d472e` `#596c58` `#a18693` `#bac1c5` |
| 18 | playlist-3 | `10:44` | 97.5 | 17.8 | `#222320` `#4b5a2a` `#b0b2ff` `#bd8998` `#cfecac` |
| 19 | playlist-4 | `10:47` | 68.7 | 11.7 | `#0e1017` `#20201f` `#333726` `#85734c` `#cebab1` |
| 20 | playlist-5 | `10:50` | 77.3 | 13.6 | `#1b1b1a` `#2b2f23` `#465528` `#b0847b` `#bce08d` |
| 21 | my-2025 | `10:53` | 61.5 | 7.4 | `#1c1d1b` `#25311f` `#384b26` `#84735c` `#ccd7b8` |
| 22 | my-2024 | `10:57` | 57.8 | 12.6 | `#1c1b1e` `#3d2629` `#61363d` `#73525b` `#bb9b9a` |
| 23 | my-2023 | `10:60` | 60.9 | 14.0 | `#201f29` `#2c2651` `#3c327e` `#6a6b82` `#aaa7c2` |
| 24 | my-2022 | `10:63` | 57.5 | 11.1 | `#1e1e1b` `#26311e` `#434722` `#885527` `#d0956c` |
| 25 | my-2021 | `10:66` | 62.0 | 9.2 | `#1d1a1a` `#412627` `#6a3635` `#8a756b` `#d9bebc` |
| 26 | my-2020 | `10:69` | 66.7 | 15.9 | `#211f2c` `#2f275b` `#48458a` `#a686b8` `#cab1df` |
| 27 | sound-status | `10:72` | 52.6 | 8.5 | `#191919` `#222126` `#372f58` `#6f5a7d` `#a49ce3` |
| 28 | listening-place | `10:74` | 47.7 | 7.8 | `#0b1117` `#1a2428` `#2e3c39` `#46544e` `#978fb8` |
| 29 | audio-twin | `10:76` | 59.9 | 4.5 | `#202120` `#292b28` `#383c2d` `#605d4d` `#c3ceac` |
| 30 | connected | `10:78` | 73.1 | 8.3 | `#181818` `#222221` `#383629` `#81655f` `#c4d2d6` |
| 31 | summary-overview | `10:84` | 96.0 | 26.0 | `#1e1e1e` `#57b29f` `#5f3a33` `#c17751` `#f4d761` |
| 32 | summary-identity | `10:87` | 75.9 | 14.7 | `#1d1d1d` `#333326` `#7e4921` `#ab796d` `#bad0cd` |
| 33 | summary-tops | `10:90` | 89.2 | 15.4 | `#1e1e1e` `#38345b` `#7a828e` `#a5bde4` `#dfcc7e` |

## Para a etapa 4

- Os vídeos da premiação devem nascer escuros (luz ~75/255) e guardar a cor para o
  fundo e a assinatura, não para o texto.
- A troca de bloco é uma troca de família de cor: serve de marcação natural de ato
  na cerimônia.
- Texto e elementos em movimento ficam melhor entre 80% e 90% da altura, a faixa
  mais quieta de todas as 33 cenas.
- As referências de vídeo do Pinterest que o dono vai trazer passam pela mesma
  medição (signalstats, tblend=difference para movimento, palettegen), para casarem
  com esses números em vez de serem escolhidas no olho.
