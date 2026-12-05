# Inventário do que aparece hoje (fase 2 + 3, Entrega 1) — nada pode sumir

Pedido do dono (05/12): **nada do que aparece hoje pode sumir** nas telas novas do Beta. Este arquivo
lista, com um id, cada dado, botão e ação das telas de hoje que a Entrega 1 substitui: Charts (as 8 abas,
com o "Ao vivo" de hoje, o `ChartsRealTime`), o painel de playlists (`PlaylistsInicio`, `TelaPlaylist`,
`VitrineClipes`), as listas do Catálogo (Músicas, Vídeos, Álbuns, Álbuns antigos, Artistas, Playlists,
carrossel e barra de abas) e a **lista** do Fórum. A página do lançamento, o `EditModal` e a Gestão Pre save
entram na Task 14 (ids `PL-*`, `ED-*`, `GP-*`).

O roteiro `scripts/navegador/inventario-2-3.mjs` lê as tabelas abaixo, abre a tela do Beta de cada id e confere
(id sem conferência reprova; "fica fora" só para o que é novo do protótipo, nunca para o que existe).

## Como ler as colunas

| Coluna | Conteúdo |
|---|---|
| id | `CH-<visão>-<n>` Charts (`ge` geral, `gl` visão Global, `pp` Por país, `pa` Paradas, `am` Artistas do mês), `AV-<n>` Ao vivo de hoje e painel, `CA-<tela>-<n>` Catálogo, `FO-<n>` lista do Fórum |
| o que aparece | o texto, número, botão ou ação, como é hoje |
| hoje | arquivo:linha da tela de hoje (versão anterior) |
| Beta | telas do Beta entre crases (o roteiro abre **cada uma**) e `T<n>` = task que entrega; `T0` = já existe no Beta; `DECISÃO` = sem lugar no desenho, espera o dono (reprova a Entrega 1 até resolver) |
| confere | passos separados por ` → `: `clicar <ref>` e a última é o que tem de aparecer (`ver <ref>`, ou só `<ref>`). `<ref>` = `#ID` (elemento com `data-inv="ID"`), `"regex"` (texto visível) ou `{css}`. Só `#ID` = o próprio id. `roteiro:<nome>` = comportamento ou estado que o roteiro `<nome>` confere sozinho e **registra** com uma linha `INV <id>` no log (o `inventario-2-3.mjs` lê o log da etapa) |

Regra de peça compartilhada: `TelaPlaylist`, `VitrineClipes`, `PlaylistsInicio`, `AddToPlaylistSheet` e `VideoPlayer`
**não são editadas**; ids dentro delas são conferidos por texto/seletor (`"regex"`/`{css}`), não por `data-inv`.

## Charts — geral (as 8 abas)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CH-ge-1 | Barra de abas rolável com setas: Ao vivo, Global 100, Paradas Oficiais, Spotify Global, Apple Music, YouTube, Álbuns, Sales; aba atual em destaque | charts.tsx:137-170 | `/charts` · T3 (rótulos curtos; nomes completos em CH-ge-2) | #CH-ge-1 |
| CH-ge-2 | Nome completo do chart no título da visão: "Global 100", "Spotify Global", "Apple Music", "YouTube", "Álbuns", "Sales" (com o ícone e a cor da plataforma) | charts.tsx:502-504, 49-66 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-ge-2 |
| CH-ge-3 | `?tab=` abre direto a aba pedida (links de notificação, home, banners); sem `tab` abre Ao vivo | charts.tsx:24-35, 85 | `/charts?tab=hot100` `/charts?tab=paradas` · T3 | roteiro:charts-2-3 |
| CH-ge-4 | Trocar de aba recomeça limpo: 1ª data, "Todos os estilos", busca vazia, visão Global | charts.tsx:421-427, 626-632 | `/charts?tab=spotify` · T5 | roteiro:charts-2-3 |
| CH-ge-5 | Pílulas de aba com ícone da plataforma (verde Spotify, rosa Apple, vermelho YouTube) | charts.tsx:149-166 | `/charts` · T3 | #CH-ge-5 |

## Charts — visão Global (Global 100, Spotify, Apple Music, YouTube, Álbuns, Sales)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CH-gl-1 | Fileira de datas (todas as datas que a API devolve), a mais recente marcada; trocar a data recarrega a lista | charts.tsx:506-518, 440-449 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-1 |
| CH-gl-2 | Busca "Buscar artista ou música..." (título e artista) com botão de limpar | charts.tsx:546-563, 468-475 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-2 |
| CH-gl-3 | Posição da linha (1, 2, 3…) | charts.tsx:574, 587 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-3 |
| CH-gl-4 | Movimento sob a posição: ▲ (verde), ▼ (vermelho), NEW (cor de destaque) ou = | charts.tsx:581-583, 588 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-4 |
| CH-gl-5 | Capa da música (ícone de nota se faltar ou falhar) | charts.tsx:575, 590, 173-185 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-5 |
| CH-gl-6 | Título completo (até 2 linhas, nunca cortado com reticências) | charts.tsx:576, 592 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-6 |
| CH-gl-7 | Artista abaixo do título | charts.tsx:577, 593 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-7 |
| CH-gl-8 | Valor da semana (pontos, streams, views, vendas ou unidades, o mesmo número de hoje) | charts.tsx:578, 596 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-8 |
| CH-gl-9 | Unidade do valor: "PTS SEMANA" (Global 100), "VIEWS SEMANA" (YouTube), "UNIDADES SEMANA" (Álbuns), "SEMANA" (Spotify, Apple, Sales) | charts.tsx:479-482, 597-599 | `/charts?tab=hot100` `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-9 |
| CH-gl-10 | Valor TOTAL (acumulado) sob o valor da semana, quando existe e não é 0; **não** no Global 100 | charts.tsx:580, 600-605 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` `/charts?tab=albums` `/charts?tab=sales` · T5 | #CH-gl-10 |
| CH-gl-11 | Fileira de estilos "Todos os estilos" + cada estilo (da API ou tirados das linhas), só em Global 100 e Álbuns; filtra a lista | charts.tsx:451-460, 520-544, 465-467 | `/charts?tab=hot100` `/charts?tab=albums` · T5 | #CH-gl-11 |
| CH-gl-12 | Carregando ("Carregando...", "Carregando chart...") e vazio ("Nenhuma data encontrada pra …", "Nenhum resultado encontrado.") | charts.tsx:484-498, 565-571 | `/charts?tab=hot100` `/charts?tab=spotify` · T5 | roteiro:charts-2-3 |
| CH-gl-13 | Pílulas de visão `Global · Por país · Artistas do mês` (só Spotify, Apple Music e YouTube) | charts.tsx:384-400 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | #CH-gl-13 |
| CH-gl-14 | Ordem das linhas = a que a API devolve (nada reordenado) | charts.tsx:572-573 | `/charts?tab=hot100` · T5 | roteiro:charts-2-3 |

## Charts — Por país (Spotify, Apple Music, YouTube)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CH-pp-1 | Fileira de datas do chart por país, a mais recente marcada | charts.tsx:698-702, 626-653 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar #CH-gl-13 → clicar "^Por país$" → #CH-pp-1 |
| CH-pp-2 | Busca "País, artista ou música..." (título, artista e país) com limpar | charts.tsx:704-718, 677-691 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Por país$" → #CH-pp-2 |
| CH-pp-3 | Seletor "Todos os países" + países em ordem alfabética | charts.tsx:719-730, 655-665 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Por país$" → #CH-pp-3 |
| CH-pp-4 | Linha: posição, capa, título, artista, valor, nome do país sob o valor | charts.tsx:751-763 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Por país$" → #CH-pp-4 |
| CH-pp-5 | Carregando e vazio ("Nenhuma data encontrada pra …", "Nenhum resultado encontrado.") | charts.tsx:693-694, 745-748 | `/charts?tab=spotify` · T5 | roteiro:charts-2-3 |

## Charts — Paradas Oficiais

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CH-pa-1 | Abre direto na lista (sem visões Global/Por país), datas da parada, a mais recente marcada | charts.tsx:383, 698-702 | `/charts?tab=paradas` · T5 | #CH-pa-1 |
| CH-pa-2 | Busca "Artista ou música..." com limpar | charts.tsx:704-718 | `/charts?tab=paradas` · T5 | #CH-pa-2 |
| CH-pa-3 | Rótulo "Parada" e fileira de paradas na ordem da planilha (campo `ordem`); sempre uma selecionada (a 1ª), sem "Todos" | charts.tsx:733-743, 655-670 | `/charts?tab=paradas` · T5 | #CH-pa-3 |
| CH-pa-4 | Descrição da parada selecionada abaixo da fileira | charts.tsx:672-675, 741 | `/charts?tab=paradas` · T5 | #CH-pa-4 |
| CH-pa-5 | Linha: posição, capa, título, artista, valor, nome da parada sob o valor | charts.tsx:751-763 | `/charts?tab=paradas` · T5 | #CH-pa-5 |
| CH-pa-6 | Carregando e vazio | charts.tsx:693-694, 745-748 | `/charts?tab=paradas` · T5 | roteiro:charts-2-3 |

## Charts — Artistas do mês (Spotify, Apple Music, YouTube)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CH-am-1 | Fileira de anos (carrega ao abrir a visão); "Nenhum dado mensal encontrado." se vazia | charts.tsx:794-799, 836-845 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Artistas do mês$" → #CH-am-1 |
| CH-am-2 | Escolher o ano mostra a fileira de meses ("Carregando meses…") | charts.tsx:801-812, 847-855 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → #CH-am-2 |
| CH-am-3 | Escolher o mês mostra o seletor "Selecionar artista" com os artistas do mês ("Carregando artistas…") | charts.tsx:814-824, 857-870 | `/charts?tab=spotify` `/charts?tab=apple` `/charts?tab=youtube` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → clicar #CH-am-2 → #CH-am-3 |
| CH-am-4 | Cartão do artista: capa grande de fundo, nome, "N ouvintes mensais" ("visualizações mensais" no YouTube) | charts.tsx:886-901 | `/charts?tab=spotify` `/charts?tab=youtube` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → clicar #CH-am-2 → clicar #CH-am-3 → #CH-am-4 |
| CH-am-5 | Selo "#rank em Mês Ano" (só se houver rank) | charts.tsx:888, 902-906 | `/charts?tab=spotify` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → clicar #CH-am-2 → clicar #CH-am-3 → #CH-am-5 |
| CH-am-6 | "Populares" ("Vídeos populares" no YouTube): até 5 itens com posição, capa, título e streams/views | charts.tsx:910-926 | `/charts?tab=spotify` `/charts?tab=youtube` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → clicar #CH-am-2 → clicar #CH-am-3 → #CH-am-6 |
| CH-am-7 | "Sobre": biografia do artista | charts.tsx:927-932 | `/charts?tab=spotify` · T5 | clicar "^Artistas do mês$" → clicar #CH-am-1 → clicar #CH-am-2 → clicar #CH-am-3 → #CH-am-7 |
| CH-am-8 | "Carregando perfil…" enquanto busca os números | charts.tsx:872-873 | `/charts?tab=spotify` · T5 | roteiro:charts-2-3 |

## Ao vivo — o "Ao vivo" de hoje dos Charts (`ChartsRealTime`)

Substituído pelo painel (spec 5.5.1). Cada campo de hoje com o lugar dele no painel; o que o painel não tem
e a spec não prevê está marcado `DECISÃO` (ver "Dúvidas" no relatório da Task 1).

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| AV-1 | Título "Ao vivo" com o ícone vermelho pulsante | charts.tsx:311-313 | `/charts` · T3 | #AV-1 |
| AV-2 | Três cartões, um por plataforma (Spotify, Apple Music, YouTube), com o nome | charts.tsx:315-329 | `/charts` · T3 (cartões "Top 100 Spotify Global", "Top 100 Apple Music", "Top 100 YouTube Hits" da prateleira Charts globais) | "Top 100 Spotify Global" |
| AV-3 | "N faixas" no cartão | charts.tsx:330-332 | `/charts` · T3 (no cabeçalho da playlist: "N músicas") | clicar "Top 100 Spotify Global" → "\d+ músicas" |
| AV-4 | "#1 agora": capa, rótulo e título da música #1 de cada plataforma | charts.tsx:337-343 | `/charts` · T3 (capa do cartão = capa da #1; título e valor da #1 = posição 1 da playlist, spec 5.5.1) | clicar "Top 100 Spotify Global" → {li:first-of-type, [role=button]} |
| AV-5 | Plataforma sem dados: cartão apagado e "Sem dados agora." | charts.tsx:324, 334-336 | `/charts` · T3 (prateleira sem cartões some; sem nenhum dado: "Sem dados agora.") | roteiro:charts-2-3 |
| AV-6 | Tocar no cartão abre o detalhe da plataforma | charts.tsx:321-323 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[aria-label="Tocar playlist"]} |
| AV-7 | Detalhe: "‹ Ao vivo" volta aos cartões; título da plataforma com ícone | charts.tsx:242-250 | `/charts` · T3 (seta Voltar e título da playlist) | clicar "Top 100 Spotify Global" → {[aria-label="Voltar"]} |
| AV-8 | Alternância "Mundo" e "Por país" | charts.tsx:251-254 | `/charts` · T3 (Mundo = Charts globais; Por país = prateleira Top 50 por país com as pílulas de plataforma) | "Top 50 por país" |
| AV-9 | Por país: pílulas com os países na ordem de peso da API | charts.tsx:255-273 | `/charts` · T3 (um cartão por país na prateleira Top 50 por país) | roteiro:charts-2-3 |
| AV-10 | Linha da lista: posição, capa, título, valor (streams) | charts.tsx:280-293 | `/charts` · T3 (linha da playlist: posição, capa, título, artista, valor) | clicar "Top 100 Spotify Global" → {[role=button] span.font-mono} |
| AV-11 | Barra de progresso sob cada linha, proporcional ao maior valor da lista | charts.tsx:239, 285, 294-299 | `/charts` · T3 (decisão do dono 05/12: manter; tela de playlist própria do Ao vivo no Beta, igual à de hoje + barra fina sob cada linha) | roteiro:charts-2-3 |
| AV-12 | Vazio do detalhe: "Sem dados agora." / "Sem dados por país agora." / "Carregando…" | charts.tsx:274-277 | `/charts` · T3 (Carregando playlist…, Sem dados agora.) | roteiro:charts-2-3 |
| AV-13 | "Carregando ao vivo…" ao abrir | charts.tsx:228, 353-359 | `/charts` · T3 (esqueleto do painel) | roteiro:charts-2-3 |
| AV-14 | Atualiza a cada 30 s (por país só quando a visão está aberta) | charts.tsx:207-224 | `/charts` · T3 (painel 30 s, pausa com aba escondida; roteiro `charts-2-3` mede) | roteiro:charts-2-3 |

## Ao vivo — o painel de playlists (`PlaylistsInicio`), hoje no Início do Catálogo

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| AV-20 | Destaque "Mais quente agora": ponto vermelho pulsante, rótulo, título da playlist em letras grandes, capa de fundo (e nítida no computador) | PlaylistsInicio.tsx:140-194 | `/charts` · T3 | "Mais quente agora" |
| AV-21 | Linha do destaque: "{música} subiu N posição(ões) desde o último chart · valor" ou "Ao vivo agora · valor" | PlaylistsInicio.tsx:148-151, 179-181 | `/charts` · T3 | "Ao vivo agora\|subiu \d+" |
| AV-22 | Botão "Ouvir playlist" do destaque; o destaque inteiro abre a playlist | PlaylistsInicio.tsx:153-156, 182-185 | `/charts` · T3 | "Ouvir playlist" |
| AV-23 | Prateleira "Charts globais" · "ao vivo" com cartões das playlists ao vivo e do Global 100 | PlaylistsInicio.tsx:109-111 | `/charts` · T3 | "Charts globais" |
| AV-24 | Prateleira "Top 50 por país" com as pílulas Spotify · Apple Music · YouTube (Spotify inicial) e um cartão por país | PlaylistsInicio.tsx:113-120, 355-404 | `/charts` · T3 | clicar {section:has(h2:text-is("Top 50 por país")) button:text-is("Apple Music")} → "Top 50 por país" |
| AV-25 | Prateleira "Paradas oficiais" · "semanal" | PlaylistsInicio.tsx:122-129 | `/charts` · T3 | "Paradas oficiais" |
| AV-26 | Prateleira "Por gênero" · "Global 100" | PlaylistsInicio.tsx:131-133 | `/charts` · T3 | "Por gênero" |
| AV-27 | Cartão: capa (a da #1; senão capa dinâmica da plataforma; senão degradê do tipo), selo "Ao vivo", título completo, subtítulo ("Ao vivo · atualiza a cada 30 s", "Da semana · fecha quinta"…) | PlaylistsInicio.tsx:256-306, 310-351 | `/charts` · T3 | "Ao vivo · atualiza a cada 30 s" |
| AV-28 | Setas e arrasto para rolar cada prateleira; pílulas de plataforma também rolam | PlaylistsInicio.tsx:222-237, 368-381 | `/charts` · T3 | {[class*="cursor-grab"]} |
| AV-29 | Vazio: "Sem dados agora." (painel todo ou prateleira) | PlaylistsInicio.tsx:90-96, 219-221 | `/charts` · T3 | roteiro:charts-2-3 |
| AV-30 | Esqueleto de carregamento (destaque + 2 prateleiras) | PlaylistsInicio.tsx:89, 408-427 | `/charts` · T3 | roteiro:charts-2-3 |
| AV-31 | Atualiza a cada 30 s só com a tela visível e nenhuma playlist aberta; atualiza na hora ao fechar a playlist e ao voltar a aba | PlaylistsInicio.tsx:18, 57-82 | `/charts` · T3 | roteiro:charts-2-3 |

## Ao vivo — a tela da playlist de áudio (`TelaPlaylist`)

Aberta por cima do painel: voltar do aparelho fecha só ela.

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| AV-40 | Cabeçalho: capa grande (ou capa dinâmica), "Playlist", selo "Ao vivo", título completo, subtítulo | TelaPlaylist.tsx:179-218 | `/charts` · T3 | clicar "Top 100 Spotify Global" → "Playlist" |
| AV-41 | Contagem "N músicas" e "· N sem áudio" | TelaPlaylist.tsx:219-225 | `/charts` · T3 | clicar "Top 100 Spotify Global" → "\d+ músicas" |
| AV-42 | Botão voltar (‹) e botão fechar (X) | TelaPlaylist.tsx:180-188, 253-261 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[aria-label="Fechar"]} |
| AV-43 | Botão verde "Tocar playlist": toca a 1ª com áudio e a fila só com as tocáveis, na ordem; desligado se nenhuma toca | TelaPlaylist.tsx:147-152, 232-242 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[aria-label="Tocar playlist"]} |
| AV-44 | Busca "Pesquisar nesta lista..." (título e artista); "Nenhum item encontrado nesta lista." | TelaPlaylist.tsx:154-160, 243-252, 279-282 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {input[placeholder="Pesquisar nesta lista..."]} |
| AV-45 | Linha: posição, capa (da faixa ou do chart; ícone se faltar), título e artista completos | TelaPlaylist.tsx:312-353 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[role=button] h4} |
| AV-46 | "Sem áudio no catálogo": linha apagada que não toca e é pulada na fila | TelaPlaylist.tsx:290-310, 354-359 | `/charts` · T3 | clicar "Top 100 Spotify Global" → "Sem áudio no catálogo" |
| AV-47 | "#N no Global 100" nas playlists de gênero | TelaPlaylist.tsx:354-359 | `/charts` · T3 | clicar {section:has(h2:text-is("Por gênero")) button} → "no Global 100" |
| AV-48 | Valor do chart à direita (fonte mono) | TelaPlaylist.tsx:362-367 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {span.font-mono.tabular-nums} |
| AV-49 | Tocar a linha (clique, Enter ou Espaço) toca com a fila; a faixa tocando fica destacada em verde | TelaPlaylist.tsx:285-310 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[role=button][tabindex="0"]} |
| AV-50 | ⋯ "Salvar / adicionar à playlist" por linha com áudio (abre `AddToPlaylistSheet`: Salvar em Suas Curtidas, suas playlists, "Nova playlist com essa faixa" + Criar) | TelaPlaylist.tsx:369-385, 392 | `/charts` · T3 | clicar "Top 100 Spotify Global" → {[aria-label="Salvar / adicionar à playlist"]} |
| AV-51 | Estados: "Carregando playlist...", "Não foi possível carregar a playlist." com "Tentar de novo", "Sem dados agora." | TelaPlaylist.tsx:265-282 | `/charts` · T3 | roteiro:charts-2-3 |
| AV-52 | Atualização a cada 30 s só nas ao vivo, só com a aba visível; a lista que toca não é refeita à toa | TelaPlaylist.tsx:20-34, 89-107 | `/charts` · T3 | roteiro:charts-2-3 |

## Ao vivo — a vitrine de clipes do YouTube (`VitrineClipes`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| AV-60 | Painel da playlist: voltar, fechar, capa 16:9, "Playlist de clipes", selo "Ao vivo", título, subtítulo | VitrineClipes.tsx:125-176 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → "Playlist de clipes" |
| AV-61 | "N clipes" e "· N sem clipe" | VitrineClipes.tsx:177-186 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → "\d+ clipes" |
| AV-62 | Botão "Ver primeiro clipe" (desligado sem clipes) abre o player | VitrineClipes.tsx:190-202 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → "Ver primeiro clipe" |
| AV-63 | Busca "Pesquisar nesta playlist..."; "Nenhum item encontrado nesta playlist." | VitrineClipes.tsx:203-213, 233-235 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → {input[placeholder="Pesquisar nesta playlist..."]} |
| AV-64 | Cartão do clipe: posição, miniatura 16:9 com botão ▶, etiqueta "Sem clipe", título, artista, valor, "#N no Global 100" | VitrineClipes.tsx:269-355 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → {ol li button} |
| AV-65 | "Tocar áudio" (só áudio) e "Sem áudio no catálogo" | VitrineClipes.tsx:336-346 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → "Tocar áudio\|Sem áudio no catálogo" |
| AV-66 | Tocar o clipe abre o player de vídeo com "Nesta playlist" (relacionados) e troca de clipe; áudio-só toca na fila | VitrineClipes.tsx:75-90, 236-265 | `/charts` · T3 | clicar "Top 100 YouTube Hits" → clicar {ol li button} → "Nesta playlist" |
| AV-67 | Voltar do aparelho: 1º fecha só o clipe, 2º fecha a playlist | VitrineClipes.tsx:94-110 | `/charts` · T3 | roteiro:charts-2-3 |
| AV-68 | Estados de erro ("Tentar de novo"), carregando e vazio | VitrineClipes.tsx:217-235 | `/charts` · T3 | roteiro:charts-2-3 |

## Catálogo — carrossel e barra de abas de hoje (`BannerCarousel`, `EmpirePlayTabNav`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-painel-1 | Carrossel de banners do Social: imagem, legenda em cartão de vidro, "Ver agora →", pontinhos, troca a cada 5 s, toque abre o link (externo em nova aba; interno na mesma) | BannerCarousel.tsx:1-101 | `/empire-play` · T8 (topo do Catálogo › Início, spec 5.3.1) | #CA-painel-1 |
| CA-painel-2 | Aba "Início" | TabNav.tsx:18 | `/empire-play` · T8 (segmento Início) | #CA-painel-2 |
| CA-painel-3 | Aba "Artistas" | TabNav.tsx:19 | `/empire-play/buscar?tipo=artistas` · T9 (chip Artistas) | #CA-painel-3 |
| CA-painel-4 | Aba "Músicas" | TabNav.tsx:20 | `/empire-play/buscar?tipo=musicas` · T9 (chip Músicas) | #CA-painel-4 |
| CA-painel-5 | Aba "Vídeos" | TabNav.tsx:21 | `/empire-play/buscar?tipo=videos` · T9 (chip Vídeos) | #CA-painel-5 |
| CA-painel-6 | Aba "Álbuns" | TabNav.tsx:22 | `/empire-play/buscar?tipo=albuns` · T9 (chip Álbuns) | #CA-painel-6 |
| CA-painel-7 | Aba "Playlists" | TabNav.tsx:23 | `/empire-play/biblioteca` · T11 (Biblioteca) | #CA-painel-7 |
| CA-painel-8 | Aba "Fórum" | TabNav.tsx:24 | `/empire-play/forum` · T0 (aba Fórum da barra da casca) | {a[href="/empire-play/forum"]} |
| CA-painel-9 | Aba "Gestão" | TabNav.tsx:25 | `/perfil` · T0 (Meu Império › Estúdio › Meus lançamentos e Criar levam à Gestão) | {a[href*="/empire-play/gestao"]} |
| CA-painel-10 | Aba "Gestão Pre save" | TabNav.tsx:26 | `/` · T0 (Criar › Pre-save › Minhas campanhas, abre /empire-play/gestao-presave) | clicar {[aria-label="Criar"]} → clicar "^Pre-save$" → "Minhas campanhas" |

## Catálogo — Músicas (`/empire-play/musicas`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-musicas-1 | Título "Catálogo de Músicas (N)" com N já filtrado | empire-play.musicas.tsx:68-72 | `/empire-play/buscar?tipo=musicas` · T9 | #CA-musicas-1 |
| CA-musicas-2 | Busca "Pesquisar músicas ou artistas..." (título e artista), só quando há músicas | empire-play.musicas.tsx:59-65, 73-84 | `/empire-play/buscar?tipo=musicas` · T9 | #CA-musicas-2 |
| CA-musicas-3 | Estados: 6 esqueletos, erro com "Tentar de novo", "Nenhuma música disponível no momento.", `Nenhuma música encontrada pra "…".` | empire-play.musicas.tsx:85-106 | `/empire-play/buscar?tipo=musicas` · T9 | roteiro:catalogo-2-3 |
| CA-musicas-4 | Linha: número, capa (ícone se faltar), título e artista completos | empire-play.musicas.tsx:115-148 | `/empire-play/buscar?tipo=musicas` · T9 | #CA-musicas-4 |
| CA-musicas-5 | Tocar (linha inteira ou botão ▶) toca a música com a lista inteira como fila | empire-play.musicas.tsx:111-114, 163-171 | `/empire-play/buscar?tipo=musicas` · T9 | roteiro:catalogo-2-3 |
| CA-musicas-6 | Botão de comentário "Ver no Fórum" (abre `/empire-play/forum?tab=…&id=…`; só com id) | empire-play.musicas.tsx:150-162 | `/empire-play/buscar?tipo=musicas` · T9 | #CA-musicas-6 |
| CA-musicas-7 | ⋯ abre salvar / adicionar à playlist (`AddToPlaylistSheet`) | empire-play.musicas.tsx:172-181, 185 | `/empire-play/buscar?tipo=musicas` · T9 | clicar #CA-musicas-7 → clicar "Adicionar à playlist" → "Salvar em Suas Curtidas\|Salvo em Suas Curtidas" |
| CA-musicas-8 | A lista inteira, sem corte em 100; se a rota nova falha, tenta `/api/musicas` | empire-play.musicas.tsx:28-58, 107-110 | `/empire-play/buscar?tipo=musicas` · T9 | roteiro:catalogo-2-3 |

## Catálogo — Vídeos (`/empire-play/videos`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-videos-1 | Título "Vídeos (N)" com N já filtrado | empire-play.videos.tsx:152-156 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-1 |
| CA-videos-2 | Busca "Pesquisar vídeos ou artistas..." (título e artista), só quando há vídeos | empire-play.videos.tsx:134-137, 158-168 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-2 |
| CA-videos-3 | Fileira de tipo de vídeo (Todos + os tipos presentes, só se houver mais de um), com seta | empire-play.videos.tsx:96-103, 170-193 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-3 |
| CA-videos-4 | Estados: esqueletos, erro com "Tentar de novo", "Nenhum vídeo disponível no momento.", `Nenhum vídeo encontrado pra "…".` | empire-play.videos.tsx:195-216 | `/empire-play/buscar?tipo=videos` · T9 | roteiro:catalogo-2-3 |
| CA-videos-5 | Cartão: capa 16:9 (capa, poster, quadro do próprio vídeo hospedado ou miniatura do YouTube; ícone se nada), botão ▶ vermelho | empire-play.videos.tsx:21-96, 219-233 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-5 |
| CA-videos-6 | Etiqueta do tipo de vídeo no canto da capa | empire-play.videos.tsx:236-240 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-6 |
| CA-videos-7 | Selo de Likes (média) no canto da capa | empire-play.videos.tsx:242-244 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-7 |
| CA-videos-8 | Título e artista | empire-play.videos.tsx:246-251 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-8 |
| CA-videos-9 | Tocar o cartão abre o player de vídeo com a lista filtrada como fila | empire-play.videos.tsx:213-217 | `/empire-play/buscar?tipo=videos` · T9 | roteiro:catalogo-2-3 |
| CA-videos-10 | Botão de comentário "Ver no Fórum" (`?tab=…&id=…`) | empire-play.videos.tsx:253-263 | `/empire-play/buscar?tipo=videos` · T9 | #CA-videos-10 |

## Catálogo — Álbuns (`/empire-play/albuns`, `AlbumList`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-albuns-1 | Busca "Buscar álbuns ou artistas..." (título e artista) | AlbumList.tsx:158-170, 145-153 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-albuns-1 |
| CA-albuns-2 | Estados: 6 esqueletos e "Nenhum álbum encontrado no catálogo." | AlbumList.tsx:166-181 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |
| CA-albuns-3 | Cartão: capa quadrada (tenta miniatura, depois o proxy, depois ícone de disco) | AlbumList.tsx:26-70, 196-200 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-albuns-3 |
| CA-albuns-4 | Selo "N faixas" sobre a capa (quando o álbum tem faixas) | AlbumList.tsx:209-214 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-albuns-4 |
| CA-albuns-5 | Título, artista e data de lançamento | AlbumList.tsx:218-228 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-albuns-5 |
| CA-albuns-6 | Tocar o cartão abre o tópico do álbum (`/empire-play/forum?tab=albuns&id=…`; na Task 17 vira a página do lançamento) | AlbumList.tsx:189-194 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |
| CA-albuns-7 | Se a rota nova falha, usa as rotas antigas de álbuns e músicas e junta as faixas por título e artista | AlbumList.tsx:103-120, 123-143 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |

## Catálogo — Álbuns antigos (`/empire-play/albuns-antigos` e `/albuns`)

Catálogo único (spec 5.3.2): os antigos entram em Álbuns com o ano real, sem selo "antigo".

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-antigos-1 | Cabeçalho da lista "Catálogo · Álbuns legados" e "‹ Voltar" | empire-play.albuns-antigos.index.tsx:28-40 | `/empire-play/buscar?tipo=albuns` · T9 (a lista junta; o voltar é o da camada) | #CA-antigos-1 |
| CA-antigos-2 | Cartão do álbum antigo: capa (ícone de disco se faltar), título, "artista • N faixas" | empire-play.albuns-antigos.index.tsx:57-89 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-antigos-2 |
| CA-antigos-3 | Tocar o cartão abre a página do álbum antigo (`/empire-play/albuns-antigos/$id`; Beta: `/empire-play/album/antigo-$id`, Task 17) | empire-play.albuns-antigos.index.tsx:58-64 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |
| CA-antigos-4 | Estados: erro "Falha ao carregar os álbuns legados. Tente novamente em instantes.", esqueletos, "Nenhum álbum antigo cadastrado ainda." | empire-play.albuns-antigos.index.tsx:41-56 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |
| CA-antigos-5 | Lista "Empire Albums / Produção Fonográfica" (`/albuns`): busca "Buscar obras primas..." (título e artista) | albuns.tsx:41-48, 24-30 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-albuns-1 |
| CA-antigos-6 | `/albuns`: cartão com capa, título e artista em caixa alta; toque abre `/album/$id` | albuns.tsx:58-85 | `/empire-play/buscar?tipo=albuns` · T9 | #CA-antigos-6 |
| CA-antigos-7 | `/albuns`: estados esqueleto e "Nenhum registro encontrado nesta era." | albuns.tsx:49-57 | `/empire-play/buscar?tipo=albuns` · T9 | roteiro:catalogo-2-3 |

## Catálogo — Artistas (`/artistas`)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-artistas-1 | Cabeçalho "A Indústria · Empire Artists" | artistas.index.tsx:43-47 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-1 |
| CA-artistas-2 | Botão "Meus artistas" ⇄ "Todos os artistas" (só logado, não visitante); lembra `?filter=all\|mine` | artistas.index.tsx:9-14, 48-60 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-2 |
| CA-artistas-3 | Busca "Buscar artista..." | artistas.index.tsx:62-72 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-3 |
| CA-artistas-4 | Contador "N artista(s)" | artistas.index.tsx:85-89 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-4 |
| CA-artistas-5 | Cartão: foto (imagem padrão se falhar), selo de gênero (ignora data crua), país com 📍, nome | artistas.index.tsx:118-156 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-5 |
| CA-artistas-6 | Números: Fortuna (se houver), Seguidores, E$C (saldo) | artistas.index.tsx:154-174 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-6 |
| CA-artistas-7 | Descrição (2 linhas; some se vazia, data crua, "sim", "não", "vazio", "n/a") | artistas.index.tsx:96-112, 174-178 | `/empire-play/buscar?tipo=artistas` · T9 | #CA-artistas-7 |
| CA-artistas-8 | Ordem alfabética; tocar abre `/artistas/$nome` | artistas.index.tsx:90-93, 112-120 | `/empire-play/buscar?tipo=artistas` · T9 | roteiro:catalogo-2-3 |
| CA-artistas-9 | Estados: esqueletos, `Nenhum artista encontrado para "…"`, "Nenhuma lenda registrada no império." | artistas.index.tsx:70-85 | `/empire-play/buscar?tipo=artistas` · T9 | roteiro:catalogo-2-3 |

## Catálogo — Playlists (`/empire-play/playlists` e a playlist do jogador)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| CA-playlists-1 | Cabeçalho "Curadorias do Império · Playlists" | empire-play.playlists.index.tsx:41-52 | `/empire-play/biblioteca` · T11 (cabeçalho da lista Minhas playlists, aberta pela linha) | clicar #CA-playlists-3 → #CA-playlists-1 |
| CA-playlists-2 | Botão "Nova" abre o editor de nova playlist | empire-play.playlists.index.tsx:53-59 | `/empire-play/biblioteca` · T11 | #CA-playlists-2 |
| CA-playlists-3 | Abas "Comunidade" (todas as playlists) e "Minhas" (as do jogador) | empire-play.playlists.index.tsx:60-78, 22-39 | `/empire-play/biblioteca` · T11 (Minhas playlists) e `/empire-play` · T8 (prateleira Playlists da comunidade com "Ver todas") | #CA-playlists-3 |
| CA-playlists-4 | Linha: capa (a manual ou a da 1ª faixa), título, "N faixas" e "• dono" na Comunidade | empire-play.playlists.index.tsx:17-21, 98-125 | `/empire-play/biblioteca` · T11 (linha dentro da lista Minhas playlists) | clicar #CA-playlists-3 → #CA-playlists-4 |
| CA-playlists-5 | Estados: esqueletos, "Você ainda não criou playlists." / "Nenhuma playlist criada ainda." e botão "Criar primeira" | empire-play.playlists.index.tsx:79-97 | `/empire-play/biblioteca` · T11 | roteiro:catalogo-2-3 |
| CA-playlists-6 | Tocar a linha abre a playlist (capa, "Playlist", título, "dono • N faixas", descrição) | empire-play.playlists.$id.tsx:60-93 | `/empire-play/biblioteca` · T11 | roteiro:catalogo-2-3 |
| CA-playlists-7 | "Editar" e "Excluir" (confirma "Excluir essa playlist?") só para o dono e o admin | empire-play.playlists.$id.tsx:35-40, 94-110 | `/empire-play/biblioteca` · T11 | roteiro:catalogo-2-3 |
| CA-playlists-8 | Faixas: capa ou número, título, artistas, "Ver letra" (modal com fechar), ▶; tocar a linha toca com a fila da playlist | empire-play.playlists.$id.tsx:112-175 | `/empire-play/biblioteca` · T11 | roteiro:catalogo-2-3 |

## Fórum — a lista (`Forum.tsx`, visão da lista)

| id | o que aparece | hoje | Beta | confere |
|---|---|---|---|---|
| FO-1 | Cabeçalho "Comunidade Empire Hub", título "Fórum" e "Comente o catálogo dos artistas" | Forum.tsx:1175-1187 | `/empire-play/forum` · T12 | #FO-1 |
| FO-2 | Abas Músicas · Vídeos · Álbuns (cada uma carrega só a sua lista; trocar recomeça o filtro de artista e o tipo de vídeo) | Forum.tsx:1188-1235, 508-560 | `/empire-play/forum` · T12 (fileira `Tudo · Músicas · Vídeos · Álbuns · Não comentei`) | #FO-2 |
| FO-3 | Busca "Pesquisar tópicos em …" (título, artista e álbum) | Forum.tsx:1032-1043, 2260-2272 | `/empire-play/forum` · T12 | #FO-3 |
| FO-4 | Botão "Filtros" (com ponto quando há filtro) abre o painel | Forum.tsx:2268-2290 | `/empire-play/forum` · T12 (botão dentro do campo de busca) | #FO-4 |
| FO-5 | Filtro "Artista" (Todos + os da aba), "Lançado de" e "Até" (datas) | Forum.tsx:2290-2336 | `/empire-play/forum` · T12 | clicar #FO-4 → #FO-5 |
| FO-6 | "Só tópicos que eu ainda não comentei" | Forum.tsx:2338-2349 | `/empire-play/forum` · T12 (chip "Não comentei" da fileira) | #FO-6 |
| FO-7 | "Limpar filtros" (só com filtro ativo) | Forum.tsx:2351-2362 | `/empire-play/forum` · T12 | clicar #FO-4 → #FO-7 |
| FO-8 | Fileira de tipo de vídeo (Todos + os tipos; só em Vídeos e só se houver mais de um) | Forum.tsx:1162-1170, 2364-2385 | `/empire-play/forum` · T12 | clicar "^Vídeos$" → #FO-8 |
| FO-9 | Estados "Carregando tópicos da comunidade..." e "Nenhum tópico encontrado para esta categoria." | Forum.tsx:2391-2400 | `/empire-play/forum` · T12 | roteiro:forum-2-3 |
| FO-10 | Cartão: capa (proxy se a miniatura falhar; ícone), título (1 linha), artista (`displayArtists` ou artista) | Forum.tsx:2402-2412, 2452-2460 | `/empire-play/forum` · T12 | #FO-10 |
| FO-11 | Em Vídeos: botão ▶ vermelho "Reproduzir vídeo …" e selo de Likes (média) | Forum.tsx:2414-2441 | `/empire-play/forum` · T12 | clicar "^Vídeos$" → #FO-11 |
| FO-12 | ✓ verde "Você comentou este tópico" (de `meus-comentarios`) | Forum.tsx:2443-2451, 561-575 | `/empire-play/forum` · T12 | #FO-12 |
| FO-13 | Selo de prêmio (vencedor ou indicado, o melhor casado por título e artista) | Forum.tsx:585-612, 2461-2466 | `/empire-play/forum` · T12 | #FO-13 |
| FO-14 | Rodapé "Acessar" e data de lançamento | Forum.tsx:2469-2478 | `/empire-play/forum` · T12 | #FO-14 |
| FO-15 | Tocar o cartão abre o tópico (hoje, dentro do Fórum; Task 17: página do lançamento) | Forum.tsx:2403-2406 | `/empire-play/forum` · T12 | clicar #FO-10 → {h1} |
| FO-16 | Link direto `?tab=&id=` abre o tópico pedido (casa por id ou por `telegramTopicId`; se não está na lista, abre pelo id) | Forum.tsx:614-655 | `/empire-play/forum?tab=musicas&id=abc` · T12 | {h1} |
| FO-17 | "Voltar para lista de …" e o voltar do aparelho fecham o tópico e mostram a lista | Forum.tsx:1255-1263, 476-479 | `/empire-play/forum?tab=musicas&id=abc` · T12 | roteiro:forum-2-3 |
