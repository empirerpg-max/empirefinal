# Inventário das leituras do caminho de jogador (fase D, Task 1)

Medido em **2026-12-08** por `bun scripts/medir-custo-servidor.ts`, na base
`a858ac1` + Task 1. Plano: `docs/superpowers/plans/2026-12-08-fase-d-desempenho.md`.
Teto da leitura gratuita: `2026-11-27-orcamento-d1-e-requisicoes.md`.

Números crus gravados em `scripts/navegador/custo-servidor.json` (o "antes" da
fase). `bun scripts/medir-custo-servidor.ts --conferir` reprova piora.

## Como o número foi tirado (e o que ele não é)

O plano pedia um roteiro de navegador lendo o cabeçalho `x-custo`. **Não dá**:
todo roteiro de navegador simula as respostas de `/api/*` — `instalarRotas`
(`scripts/navegador/comum.mjs:286`) responde até o que não está na lista
(`if (pth.startsWith('/api/')) return json({})`) —, então nenhum pedido de API
chega ao servidor em roteiro nenhum. E medir contra o Google de verdade
gastaria a cota que esta fase existe para proteger.

Então a medição é **em processo**: o backend roda de verdade
(`handleEmpireApiRoutes`), com a camada mais baixa trocada — o `fetch` para o
Google e o banco do D1. Cada leitura é contada **com a aba e a faixa de
células que ela pediu**, que é exatamente o que este inventário precisa saber.

O que o número **é**: um **piso** honesto de quantas leituras do Google e
quantas viagens ao D1 cada rota faz, e em quais abas.

O que o número **não é**:

- **não é latência.** O Google falso responde na hora, então o `ms` só serve
  para comparar rotas entre si. O alvo P2 ("tópico e sino em menos de 1 s") se
  prova pelo número de leituras de aba inteira, e a latência real só na prévia.
- **não é o custo máximo.** O D1 falso devolve tabela vazia e as abas falsas
  trazem linhas que não casam com nada, então rota que lê mais quando **acha**
  algo custa mais em produção — nunca menos. Rota medida com `status` 404
  (coluna abaixo) parou antes do fim: é piso mais frouxo.
- **não é por jogador por minuto.** A coluna "frequência" diz onde a rota
  está, não quantas vezes é chamada de verdade. O número real de chamadas por
  dia está na medição de uso (`/uso-do-app`, `docs/medicao-de-uso.md`) e **só
  existe em produção** — a ordenação por impacto abaixo é por
  `leituras × onde a rota está`, e a Task 5 refaz a conta com o número real
  antes de escolher o que entra na D-II.

## O retrato em uma linha

**28 das 50 rotas de caminho de jogador leem pelo menos uma aba inteira do
Google.** Somadas, são **62 leituras** de aba inteira, quase todas para
devolver um punhado de linhas. **Onze das dezessete telas** não cumprem o alvo
P2 do plano ("nenhum endpoint de caminho de jogador faz mais de 1 leitura de
aba inteira"), e o sino, que está na casca, não cumpre em tela nenhuma.

| Tela | Rotas | Leituras do Google | Viagens ao D1 |
|---|---|---|---|
| `/empire-play/forum` | 3 | **12** | 5 |
| página do lançamento | 3 | **9** (piso: 404) | 2 |
| `/` (Início) | 4 | **8** | 1 |
| `/social` | 4 | 5 | 0 |
| `/empire-play` | 4 | 5 | 9 |
| tópico do Fórum | 3 | 4 | 0 |
| `/acervo` | 4 | 4 | 0 |
| `/meus-lancamentos` | 3 | 4 | 0 |
| `/perfil` | 2 | 3 | 9 |
| `/playlists` | 2 | 3 | 0 |
| `/artistas` | 3 | 2 | 5 |
| `/charts` | 3 | 1 | 2 |
| `/ponto` | 2 | 1 | 0 |
| **casca (toda tela)** | 4 | **1** | 0 |
| `/empire-play/biblioteca` | 2 | 0 | 2 |
| `/artistas/<nome>` | 1 | 0 | 4 |
| `/tv` | 3 | 0 | 10 |
| `/premiacoes` | — | reaproveita `/api/awards/todos` | — |

Três telas já estão no alvo (`/tv`, `/empire-play/biblioteca`,
`/artistas/<nome>`: zero leitura do Google). São as que já leem do D1 — é a
prova de que o caminho da fase funciona.

## Os achados, confirmados com número

### A1 — Sino (Task 2)
`/api/notificacoes` lê **`Notificacoes!A:ZZ`**, a aba inteira, para devolver as
50 últimas daquele jogador, **sem cache nenhum do controller**. Está na
**casca**, então cada tela que o jogador abre paga uma leitura de aba inteira.
É a única leitura do Google na casca — e, por estar na casca, a mais
multiplicada do app.

### A2 — Tópico do Fórum (Task 3)
`/api/forum/comments` (`forumController.ts:1214` → `1148`) lê **4 abas
inteiras** por chamada fria: `Comentarios_Musicas`, `Comentarios_MV`,
`Comentarios_Albuns` e **`Usuários`** (essa só pela foto de quem comentou), e
filtra o tópico em memória. As **três abas de comentários já estão espelhadas
no D1**; a aba `Usuários` **não**.

A 2ª e a 3ª chamadas em 15 s saem com **0**: é o cache de isolate
(`COMENTARIOS_CACHE_TTL_MS`, `forumController.ts:38`), não uma correção. O
isolate do Worker é trocado o tempo todo, então o número que o jogador paga é
o frio: 4.

### A3 — Social (fase 4, não aqui)
`/api/social/posts` lê `SOCIAL_POSTS` e `SOCIAL_PERFIS` inteiras; `perfis`,
`news` e `banners` uma cada. 5 leituras de aba inteira na tela. A fase 4 já
resolve isso (D1 + paginação); a **Task 11** só confere o número depois.

### A4 — ACHADO NOVO: `/api/awards/todos` cresce com os dados
`awardsController.ts:237` lê `Awards!A:B` para pegar a lista de prêmios e
depois **uma aba por prêmio** (`<prêmio>!A:F`). Não é "lê uma aba inteira":
é **1 + N leituras**, N = número de prêmios cadastrados. Com 8 prêmios na
medição, 9 leituras numa só rota — a rota mais cara do caminho de jogador.

E ela **não é só de `/premiacoes`**: a lista do Fórum a chama para o selo 🏆.
Alívio de hoje: `shortCache` de 10 min (`awards:flat-all`), que é o cache mais
longo do caminho de jogador e o que esconde melhor o problema. Resultado de
premiação passada não muda sozinho, então o cache é defensável — mas um
isolate novo (que é o caso comum) paga as 9 leituras inteiras.

### A5 — ACHADO NOVO: `/api/forum/meus-comentarios` lê 3 abas inteiras
`forumController.ts:1266` lê as três abas de comentários inteiras só para
devolver a **lista de ids de tópico** em que o jogador comentou. É a mesma
correção da Task 3 (as três abas já estão no D1), e no SQL isso é um
`SELECT DISTINCT topico_id WHERE jogador_id = ?`. **Entra na Task 3**, não na
D-II: é o mesmo arquivo, o mesmo espelho e o mesmo comparador.

### A6 — `/api/busca` lê 3 abas inteiras por busca
`buscaController.ts:98` lê `Albuns`, `Music Videos` e `INFOS ACTS` inteiras.
`Albuns` e `Music Videos` já têm espelho no D1; `INFOS ACTS` não. D-II.

## A tabela (uma linha por rota de caminho de jogador)

Ordenada por leituras do Google. `impacto` = leituras × 5 para a casca (a casca
é paga em toda tela), leituras para o resto — ordem de ataque provisória, que a
Task 5 refaz com a frequência real da medição de uso.

| Rota | Tela | Arquivo:linha | Sheets | D1 | HTTP | Lê aba INTEIRA? | Cache hoje | Espelho no D1? | Frequência | Impacto | Task |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/awards/todos` | /empire-play/forum | awardsController.ts:237 | 9 | 0 | 200 | Awards, 1 aba por prêmio | shortCache 10 min + leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 9 | D-II |
| `/api/empire-play/forum/musicas/abc` | página do lançamento | empirePlayController.ts:1998 | 5 | 2 | 404 | Comentarios, Comentarios_EmpirePlay, Comentarios_Musicas, Topicos_EmpirePlay, Usuários | leitura 15 s (isolate) | NÃO / sim (comentarios_musicas) | 1x por abertura da tela | 5 | D-II |
| `/api/forum/comments?topicId=abc&tipoMedia=musica` | tópico do Fórum | forumController.ts:1214 → 1148 | 4 | 0 | 200 | Comentarios_Albuns, Comentarios_MV, Comentarios_Musicas, Usuários | comentários 15 s (isolate) + leitura 15 s (isolate) | sim (comentarios_albuns) / sim (comentarios_videos) / sim (comentarios_musicas) / NÃO | 1x por abertura da tela | 4 | **Task 3** |
| `/api/busca?q=teste` | /perfil | buscaController.ts:98 | 3 | 1 | 200 | Albuns, INFOS ACTS, Music Videos | leitura 15 s (isolate) | sim (espelhoAbasD1) / NÃO / sim (D1 primeiro) | 1x por abertura da tela | 3 | D-II |
| `/api/empire-play/lancamentos-recentes` | / | empirePlayController.ts:1553 | 3 | 1 | 200 | Albuns | leitura 15 s (isolate) | sim (espelhoAbasD1) | 1x por abertura da tela | 3 | D-II |
| `/api/forum/meus-comentarios?tgId=jogador-teste` | /empire-play/forum | forumController.ts:1266 | 3 | 1 | 200 | Comentarios_Albuns, Comentarios_MV, Comentarios_Musicas | leitura 15 s (isolate) | sim (comentarios_albuns) / sim (comentarios_videos) / sim (comentarios_musicas) | 1x por abertura da tela | 3 | D-II |
| `/api/acervo/pitchfork` | /acervo | pitchforkController.ts:148 | 2 | 0 | 200 | Pitchfork, Pitchfork_Interacoes | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 2 | D-II |
| `/api/albuns-antigos` | /playlists | playlistsController.ts:288 | 2 | 0 | 200 | Playlists_Albuns, Playlists_Faixas | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 2 | D-II |
| `/api/artistas/listar-todos` | /artistas | artistasController.ts:806 | 2 | 0 | 200 | ARTISTAS, INFOS ACTS | leitura 15 s (isolate) | sim (artistas) / NÃO | 1x por abertura da tela | 2 | D-II |
| `/api/empire-play/albuns` | /empire-play | empirePlayController.ts:1738 | 2 | 0 | 200 | Albuns, Musicas | leitura 15 s (isolate) | sim (espelhoAbasD1) / sim (musicas) | 1x por abertura da tela | 2 | D-II |
| `/api/empire-play/forum/albuns/abc` | página do lançamento | empirePlayController.ts:1998 | 2 | 0 | 404 | Albuns, Comentarios_Albuns | leitura 15 s (isolate) | sim (espelhoAbasD1) / sim (comentarios_albuns) | 1x por abertura da tela | 2 | D-II |
| `/api/empire-play/forum/videos/abc` | página do lançamento | empirePlayController.ts:1998 | 2 | 0 | 404 | Comentarios_MV, Music Videos | leitura 15 s (isolate) | sim (comentarios_videos) / sim (D1 primeiro) | 1x por abertura da tela | 2 | D-II |
| `/api/empire-play/playlists` | /empire-play | playlistsEmpirePlayController.ts:29 | 2 | 6 | 200 | EM Alta, Musicas | leitura 15 s (isolate) | NÃO / sim (musicas) | 1x por abertura da tela | 2 | D-II |
| `/api/presave/banners-ativos` | / | preSaveController.ts:1405 | 2 | 0 | 200 | não | leitura 15 s (isolate) | — | 1x por abertura da tela | 2 | D-II |
| `/api/presave/minhas-campanhas` | /meus-lancamentos | preSaveController.ts:958 | 2 | 0 | 200 | não | leitura 15 s (isolate) | — | 1x por abertura da tela | 2 | D-II |
| `/api/social/posts` | /social | socialController.ts:207 | 2 | 0 | 200 | SOCIAL_PERFIS, SOCIAL_POSTS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 2 | fase 4 |
| `/api/tv/programas` | / | tvController.ts:193 | 2 | 0 | 200 | Agenda_TV, Presenca_TV | leitura 15 s (isolate) | NÃO / parcial (tv_presenca) | 1x por abertura da tela | 2 | D-II |
| `/api/acervo/entrevistas` | /acervo | acervoController.ts:231 | 1 | 0 | 200 | ACERVO_ENTREVISTAS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/acervo/revistas` | /acervo | acervoController.ts:95 | 1 | 0 | 200 | ACERVO_REVISTAS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/charts?action=getFilters` | /charts | chartsController.ts:953 | 1 | 0 | 200 |  | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/editar?tipo=musicas&artista=Artista%20Teste` | /meus-lancamentos | editController.ts:95 | 1 | 0 | 200 | Musicas | leitura 15 s (isolate) | sim (musicas) | 1x por abertura da tela | 1 | D-II |
| `/api/empire-play/videos` | /empire-play | empirePlayController.ts:1486 | 1 | 2 | 200 | Music Videos | leitura 15 s (isolate) | sim (D1 primeiro) | 1x por abertura da tela | 1 | D-II |
| `/api/gestao/faixas-pendentes?artista=Artista%20Teste` | /meus-lancamentos | gestaoController.ts:2552 | 1 | 0 | 200 | Musicas | leitura 15 s (isolate) | sim (musicas) | 1x por abertura da tela | 1 | D-II |
| `/api/notificacoes` | casca | notificacoesController.ts:257 | 1 | 0 | 200 | Notificacoes | leitura 15 s (isolate) | NÃO | TODA tela | 5 | **Task 2** |
| `/api/playlists` | /playlists | playlistsController.ts:140 | 1 | 0 | 200 | Playlists | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/social/banners` | /social | socialController.ts:931 | 1 | 0 | 200 | SOCIAL_BANNERS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | fase 4 |
| `/api/social/news` | /social | socialController.ts:765 | 1 | 0 | 200 | SOCIAL_NEWS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | fase 4 |
| `/api/social/perfis` | /social | socialController.ts:693 | 1 | 0 | 200 | SOCIAL_PERFIS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | fase 4 |
| `/api/turnes` | /ponto | tourController.ts:288 | 1 | 0 | 200 | CONTROLE_TOURS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/turnes/proximas-globais` | / | tourController.ts:1165 | 1 | 0 | 200 | CONTROLE_TOURS | leitura 15 s (isolate) | NÃO | 1x por abertura da tela | 1 | D-II |
| `/api/acervo/metacritic` | /acervo | metacriticController.ts:225 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/artistas/generos` | /artistas | artistasPerfilController.ts:151 | 0 | 5 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/artistas/meus-nomes` | /artistas | artistasController.ts:992 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/artistas/perfil?nome=Artista%20Teste` | /artistas/<nome> | artistasPerfilController.ts:151 | 0 | 4 | 404 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/beta/estado` | casca | betaController.ts:141 | 0 | 0 | 200 | não | — | — | TODA tela | 0 | D-II |
| `/api/biblioteca` | /empire-play/biblioteca | bibliotecaController.ts:33 | 0 | 2 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/charts` | /charts | chartsController.ts:953 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/empire-play/musicas` | /empire-play | empirePlayController.ts:1401 | 0 | 1 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/forum/comments?topicId=abc&tipoMedia=album` | tópico do Fórum | forumController.ts:1214 → 1148 | 0 | 0 | 200 | não | idem (saiu de graça aqui por causa dele) | — | 1x por abertura da tela | 0 | D-II |
| `/api/forum/comments?topicId=abc&tipoMedia=video` | tópico do Fórum | forumController.ts:1214 → 1148 | 0 | 0 | 200 | não | idem (saiu de graça aqui por causa dele) | — | 1x por abertura da tela | 0 | D-II |
| `/api/forum/resumo` | /empire-play/forum | forumController.ts:1614 | 0 | 4 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/musica-foco?codigo=EMP001` | /charts | musicaFocoController.ts:73 | 0 | 2 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/notificacoes/preferencias` | /perfil | notificacoesController.ts:398 | 0 | 8 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/salvos` | /empire-play/biblioteca | playlistsController.ts:1897 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/turnes/missoes` | /ponto | tourController.ts:1114 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/tv/enquetes?programa_id=p1` | /tv | tvController.ts:1076 | 0 | 5 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/tv/lembretes` | /tv | tvSalaController.ts:159 | 0 | 5 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/tv/presenca` | /tv | tvController.ts:350 | 0 | 0 | 200 | não | — | — | 1x por abertura da tela | 0 | D-II |
| `/api/user/me` | casca | userController.ts:167 | 0 | 0 | 200 | não | — | — | TODA tela | 0 | D-II |
| `POST /api/auth/heartbeat` | casca | authController.ts:164 | 0 | 0 | 400 | não | — | — | TODA tela | 0 | D-II |

## O que está FORA do caminho de jogador (sai da conta)

A contagem bruta de `readValues(` por arquivo que abriu o plano
(`playlistsController` 44, `gestaoController` 45, `forumController` 21…) mistura
caminho de jogador com admin e cron. O que a medição mostra é que **a maior
parte daquelas leituras não é de jogador**:

Contagem por arquivo de `readValues(`, `readValuesFresh(`, `readValuesRaw(`,
`readSheetObjects(` e `findRows(` juntos — por isso maior que a contagem bruta
só de `readValues(` que abriu o plano.

| Arquivo | Leituras no arquivo | Do jogador (medido) | O resto é |
|---|---|---|---|
| `gestaoController.ts` | 45 | 1 (`faixas-pendentes`) | Gestão: publicar, substituir, reordenar — só admin/dono do artista |
| `playlistsController.ts` | 44 | 3 (`/api/playlists`, `/api/albuns-antigos`, `/api/salvos`) | criar/editar playlist e álbum antigo (admin) |
| `empirePlayController.ts` | 24 | 5 | admin do Empire Play, report de conteúdo errado |
| `forumController.ts` | 21 | 7 (comentar, reagir, editar e as 2 leituras acima) | rechavear, ações de admin |
| `socialController.ts` | 20 | 5 | **fase 4** |
| `reconciliacaoRegistroController.ts` | 17 | 0 | cron e admin |
| `marketController.ts` | 13 | 0 | não está em tela de jogador hoje |
| `notificacoesController.ts` | 12 | 1 (`/api/notificacoes`) + marcar lida | backfill, cron de lembretes, push |
| `tvController.ts` | 11 | 2 | admin da TV, cron |
| `artistasController.ts` | 11 | 2 | importar/atualizar da planilha (admin) |
| `indicacoesController.ts` | 11 | 0 | votação (admin) |

Regra que vale para a D-II: **o que é admin ou cron fica onde está.** Admin é
uma pessoa por vez e cron roda sozinho; trocar a fonte de leitura ali gasta
revisão e arrisca uma rota com dono sem devolver velocidade a jogador nenhum.

## A ordem que isto sugere para a D-II (Task 5 decide com o dono)

1. **`/api/awards/todos`** (A4) — a rota mais cara do caminho de jogador, e em
   duas telas. 1 + N leituras.
2. **`/api/empire-play/forum/<tipo>/<id>`** (página do lançamento) — 9 leituras
   nos três tipos, e o piso está medido num 404: o número real é maior. Lê
   `Comentarios`, `Comentarios_EmpirePlay` e `Topicos_EmpirePlay`, três abas
   **antigas** que ninguém espelhou.
3. **`/` (Início)** — 8 leituras em 4 rotas; `lancamentos-recentes` lê `Albuns`
   inteira **mais** `EDIÇÃO CHARTS` e `EDIÇÃO CHARTS ÁLBUMS` por faixa
   (`A2:BD5000`, `A2:R5000`), que é faixa aberta na prática.
4. **`/api/busca`** (A6) — 3 abas inteiras por busca digitada.
5. **`/playlists` e `/api/albuns-antigos`** — 3 leituras, nenhuma com espelho.
6. **`/acervo`** — 4 leituras, nenhuma com espelho; dado que quase não muda
   (cache longo pode resolver sem espelho, decidir caso a caso).
7. **`/empire-play`** — `albuns` e `playlists` leem `Musicas` inteira; `Musicas`
   **já está no D1**, então é só trocar a leitura.
8. **`/meus-lancamentos` e `/perfil`** — 4 e 3 leituras; `/perfil` também faz 8
   viagens ao D1 só pelas preferências de notificação (ver abaixo).

## Leituras do D1 que também merecem olhar (não é só o Google)

A fase não pode trocar lento por caro (Global Constraint 4). Três números
chamam atenção:

- **`/tv`: 10 viagens ao D1** em 3 rotas (`enquetes` 5, `lembretes` 5). O
  `docs/empire-tv-sala-manual.md` já avisa do limite do plano gratuito.
- **`/api/notificacoes/preferencias`: 8 viagens** para ler as preferências de
  **um** jogador.
- **`/api/empire-play/playlists`: 6 viagens** numa rota que ainda lê 2 abas
  inteiras do Google.

Nenhum desses é regressão desta fase — é o retrato de hoje. Entra na Task 10
(teto gratuito) com o número de jogadores atual.

## A fila da D-II, por impacto medido (Task 5 — o dono escolhe quais entram)

Ordem = chamadas ao Google da rota × em quantas telas ela aparece, com o risco
de cada correção ao lado. "Já tem espelho" é o que dá para fazer trocando a
leitura; o resto precisa de decisão (espelho novo, cache com invalidação, ou
faixa de células).

| # | Grupo | Hoje | Correção proposta | Risco |
|---|---|---|---|---|
| 1 | **`/api/awards/todos`** (`/empire-play/forum` e `/premiacoes`) | **9 leituras, e CRESCE**: 1 na aba índice + 1 por premiação | cache longo com invalidação por ação do admin (premiação muda raramente) ou espelho no D1 | **baixo** — a resposta é a mesma lista; nada por jogador |
| 2 | **Página do lançamento** (`/api/empire-play/forum/<tipo>/<id>`) | 8 nos três tipos; inclui **3 abas LEGADAS** (`Comentarios`, `Comentarios_EmpirePlay`, `Topicos_EmpirePlay`) sem espelho | provar, por contagem na própria planilha, que as 3 abas não têm comentário do tipo pedido — e pular (foi exatamente o que já se fez para vídeo) | **médio** — se alguma tiver comentário antigo de verdade, ele desaparece da tela; a prova tem de vir da planilha do dono, não de palpite |
| 3 | **`/` (Início)** | 8 em 4 rotas (`lancamentos-recentes` 3, `presave/banners-ativos` 2, `tv/programas` 2, `turnes/proximas-globais` 1) | `Albuns`/`Musicas` do D1 (já têm espelho); banners e programas por faixa de células + cache curto | **baixo/médio** |
| 4 | **`/api/busca`** (A6) | 3 abas inteiras **por busca digitada** | buscar no D1 (`musicas`, `videos` já espelhados) e só cair na planilha para o que não tem espelho | **médio** — resultado de busca tem de sair igual, inclusive a ordem |
| 5 | **`/empire-play`** | `albuns` e `playlists` leem `Musicas` **inteira**, que **já está no D1** | trocar a leitura | **baixo** |
| 6 | **`/acervo`** | 4 leituras (`pitchfork` 2, `revistas` 1, `entrevistas` 1), nada com espelho | cache longo com invalidação por ação do admin (conteúdo quase imutável) | **baixo** |
| 7 | **`/playlists` + `/api/albuns-antigos`** | 3 leituras, sem espelho | faixa de células + cache | **baixo** |
| 8 | **`/meus-lancamentos`** | 4 leituras (`minhas-campanhas` 2, `editar` 1, `faixas-pendentes` 1) | faixa de células; `Musicas` do D1 | **baixo** |
| 9 | **`/social`** | 5 leituras | **a fase 4 já corrige o feed** — aqui só `perfis`, `news`, `banners` | baixo (não repetir trabalho da fase 4) |
| 10 | **Lado D1** (não é só o Google) | `/perfil` faz **8 viagens** só pelas preferências de um jogador; `/tv` faz 10; `playlists` faz 6 | juntar em uma consulta por jogador / um `batch` | **baixo**, e é o que protege a leitura gratuita (Global Constraint 4) |

Fora da fila de propósito: **sino** e **tópico do Fórum** (feitos na D-I), **feed
do Social** (fase 4) e tudo que é admin/cron (tabela acima).

## Como manter isto verdadeiro

- `bun scripts/medir-custo-servidor.ts --conferir` no `conferir-tv.sh`: reprova
  qualquer rota que fique mais cara que o gravado.
- `scripts/medir-custo-servidor.test.ts` guarda o medidor: medidor que para de
  contar e devolve 0 em tudo aprovaria qualquer piora, calado.
- Rota nova de jogador entra na lista `ROTAS` de
  `scripts/medir-custo-servidor.ts`. Rota repetida na lista é **erro na cara**
  (a 2ª mediria 0 por cache de módulo e gravaria um "antes" falso).
