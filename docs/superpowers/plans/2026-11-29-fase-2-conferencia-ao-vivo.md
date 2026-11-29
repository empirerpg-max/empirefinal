# Fase 2 — Conferência do "Ao vivo" dos Charts (Beta)

Conferência feita em 2026-11-29 contra a prévia `sala-tv` (dados de produção, só GET):
`/api/charts?action=getRealTime`, `/api/charts?action=getRealTimePaises` (o que o
`ChartsRealTime` mostra hoje) e `/api/empire-play/playlists` (painel que o Beta
passa a usar, via `PlaylistsInicio` + `TelaPlaylist`).

Resultado da comparação de dados: nas 3 plataformas (Top 100) e no Top 50 do Brasil
(Spotify), posição e valor cheio batem 1 a 1 com a resposta do Ao vivo atual (0
diferenças). O texto da faixa vem normalizado pelo catálogo ("Artista, Feat - Título"
em vez de "Artista - Título (feat. X)"), sem perda de informação.

| o que o Ao vivo de hoje mostra | onde aparece no painel | conferido (sim/FALTA) |
|---|---|---|
| Mundo por plataforma: Spotify, Apple Music, YouTube (3 cartões) | Prateleira "Charts globais": "Top 100 Spotify Global", "Top 100 Apple Music", "Top 100 YouTube Hits" (`ao-vivo:{plataforma}`) | sim |
| Mundo: lista completa de 100 faixas por plataforma | `TelaPlaylist` de `ao-vivo:{plataforma}` (100 faixas) | sim |
| Cartão com "#1 agora" (capa + título do #1) | Capa do cartão da prateleira e posição 1 no topo da lista; selo "Ao vivo" | sim |
| Contagem "N faixas" no cartão | Lista mostra todas as faixas (100/50); contagem aparece na tela da playlist | sim |
| Posição de cada linha (`p`/`pos`) | Número da posição na linha da faixa | sim |
| Capa da faixa (`c`) | Capa da faixa na linha | sim |
| Título (`t`) e artista | Título e artista na linha (normalizados pelo catálogo) | sim |
| Valor cheio (`s`, ex. "17.686.041") | Valor à direita da linha (`faixa.valor`), idêntico | sim |
| Barra proporcional ao maior valor | Não é dado da API (derivada do valor); o valor cheio segue visível | sim (derivado, sem campo próprio) |
| Por país: seletor de país (81 países) | Prateleira "Top 50 por país" com pills de plataforma (`pais:{plataforma}:{PAÍS}`, 81 por plataforma) | sim |
| Por país: Top 50 do país escolhido | `TelaPlaylist` de `pais:{plataforma}:{PAÍS}` ("Top 50 Brasil", 50 faixas) | sim |
| Por país: posição, capa, título, valor | Mesmos campos da linha de faixa (conferido no Brasil/Spotify: posição e valor idênticos) | sim |
| Atualização a cada 30 s | `ATUALIZAR_MS = 30_000` em `TelaPlaylist` + selo "Ao vivo · atualiza a cada 30 s" | sim |
| Estado vazio "Sem dados agora." | Cartão/lista vazia tratados pelo painel (sem erro) | sim |

Itens FALTA: nenhum.

Obs.: o painel acrescenta Tocar/Aleatório e "Adicionar à playlist" (faixas com
áudio); faixa sem áudio no catálogo continua na lista, marcada "Sem áudio no catálogo".
`ChartsRealTime` permanece no código para a versão anterior.
