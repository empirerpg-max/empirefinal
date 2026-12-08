# Fase D — Desempenho e fluidez do app inteiro — Implementation Plan

Pedido do dono em 2026-12-08:

> "Entender por qual motivo há uma lentidão ao carregar os tópicos do fórum. Quero uma mega correção em todos os
> pontos do app, pq o meu maior intuito é também deixá-lo fluido, garantir rapidez no carregamento e garantir a
> leitura gratuita que temos com os jogadores que temos."

**Decidido com o dono (08/12):** esta fase vem **antes da fase 4 (Social)**. A fase 4 já resolve o Social (D1 +
paginação), então a fase D **não** repete esse trabalho — só confere o número depois.

Base: `main` em `a858ac1`. Estado geral e ordem das fases: `docs/superpowers/proximos-passos.md`, seção
"Desempenho e fluidez". Teto da leitura gratuita: `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.

## O que já foi levantado antes do plano (08/12)

Três achados, todos em caminho de jogador, todos conferidos no código:

| # | Onde | O que acontece hoje | Quando |
|---|---|---|---|
| **A1** | **Sino** — `getNotificacoesController` (`backend/src/controllers/notificacoesController.ts:257`) | Lê a aba de notificações **INTEIRA** (`readValues(NOTIF_SHEET)`, linha 263), **sem cache nenhum**, para devolver as 50 últimas daquele jogador. Roda para **todo jogador, em toda tela** (o sino está na casca) | Task 2 |
| **A2** | **Tópico do Fórum** — `getCommentsController` (`forumController.ts:1214`) → `carregarTodosComentariosProcessados` (`forumController.ts:1148`) | Lê **4 abas inteiras** do Sheets por tópico aberto (`Comentarios_Musicas`, `Comentarios_MV`, `Comentarios_Albuns` e `Usuários`, essa só pela foto de quem comentou) e filtra o tópico **em memória**. Único alívio: cache de **15 s no isolate** (`COMENTARIOS_CACHE_TTL_MS`, linha 38) — e o isolate do Worker é trocado o tempo todo. **As três abas de comentários já estão espelhadas no D1** (`comentariosMusicasDbService.ts`, `comentariosVideosDbService.ts`, `comentariosAlbunsDbService.ts`): o caminho de leitura do Fórum simplesmente não usa o espelho | Task 3 |
| **A3** | **Social** — `socialController.ts` | Cada curtida lê `SOCIAL_POSTS` inteira e reescreve uma célula (`curtirSocialPostController`, linha 388); o feed carrega todos os posts sem paginação | **fase 4**, não aqui; a Task 11 só confere o número |

Contagem bruta de `readValues(` por arquivo (ponto de partida da Task 1, não é a lista final — inclui admin e cron,
que não são caminho de jogador): `playlistsController` 44, `gestaoController` 22, `forumController` 21,
`socialController` 20, `marketController` 13, `notificacoesController` 12, `tvController` 11, `artistasController` 11.

## Perguntas ao dono — TODAS CONFIRMADAS pelo dono em 2026-12-08 ("confirmado")

O dono aprovou o plano e as cinco recomendações abaixo. **Não perguntar de novo**: o que está como "padrão" é
decisão tomada. O "pode ir" está dado; a execução começa pela Task 1.

- **P1 — Divisão.** Recomendo **3 entregas**: D-I = medição + os dois achados grandes (sino e comentários do Fórum);
  D-II = varredura do resto, por impacto medido; D-III = percepção de fluidez (esqueleto, cache, pausa em segundo
  plano), checagem automática e fechamento. *Padrão: 3 entregas.*
- **P2 — Alvo de "rápido o suficiente".** Recomendo fixar número, senão não há como dizer que acabou: **nenhum
  endpoint de caminho de jogador faz mais de 1 leitura de aba inteira** (zero, no caso do sino e do tópico), e
  **tópico do Fórum e sino respondem em menos de 1 s** na medição local. *Padrão: esses dois números.*
- **P3 — As correções valem para as DUAS versões.** O backend é compartilhado, então corrigir a leitura muda a
  versão anterior também — só na velocidade: **nenhum pixel muda** (provado pelo `anterior-igual.mjs`, 0 diferença)
  e nenhuma resposta muda de conteúdo (provado por comparador que roda os dois caminhos e compara o JSON). É a
  mesma decisão que o dono já tomou para o D1 do Social. *Padrão: sim, as duas versões.*
- **P4 — A aba da planilha continua recebendo cópia.** Notificações (e o que mais for para o D1 nesta fase) seguem
  sendo gravadas na planilha pela fila de backup que já existe (`fila_backup_planilha`), como no Catálogo: a
  planilha deixa de ser a fonte lida, mas continua cheia e conferível. *Padrão: sim, cópia pela fila.*
- **P5 — Notificações antigas.** Carga única da aba para o D1 (todas as linhas, com conferência de contagem), igual
  ao Catálogo. Nada é apagado da aba. *Padrão: carga única de tudo.*

## Global Constraints

1. **Medir antes, medir depois, sempre.** Nenhuma correção entra sem o par de números (chamadas externas e tempo)
   do mesmo roteiro, antes e depois, gravado em `scripts/navegador/custo-servidor.json`. "Ficou mais rápido" sem
   número não fecha task.
2. **Resposta idêntica.** Trocar a fonte de leitura (planilha → D1) **não pode mudar o corpo da resposta**. Cada
   troca vem com comparador que roda o caminho antigo e o novo com os mesmos dados e compara o JSON campo a campo,
   na ordem (mesma técnica do `editor-2-3.mjs`, que compara o TEXTO dos pedidos de gravação).
3. **Versão anterior sem mudança visual.** `anterior-igual.mjs` com 0 diferença no fim de cada entrega, inclusive
   nas rotas com deep link e com estado lento (`ATRASO_ESTADO_MS`), como a 2+3 exigiu.
4. **Não trocar lento por caro.** Toda mudança passa pelo `tetos-*.mjs` e pelo orçamento do D1 com o número de
   jogadores de hoje. Leitura gratuita é requisito, não efeito colateral.
5. **Nada some.** Nenhuma tela perde dado, botão ou ordem. Cache mais curto ou mais longo não pode fazer o jogador
   ver dado velho em ação própria (curtir, comentar, marcar lida): ação do próprio jogador invalida o cache dela.
6. **Pedaços pequenos, commit por passo verificado.** O limite de uso já derrubou construtor no meio três vezes
   (1d.2, 2+3 Entrega 1 e 2); commit a cada passo que passou.
7. **Rodar contra o `dist`.** `bun run build` + reiniciar o `wrangler dev` antes de qualquer roteiro (armadilha (c)
   da Entrega 2: roteiro sem rebuild testa o código velho).
8. **Peça antiga tocada herda a auditoria.** Se uma correção mexer em tela (não só em controller), a tela entra na
   auditoria padrão e no `layout-largo` (regra de `docs/beta-fundacoes.md`).
9. **Segurança ao tocar rota antiga.** Regra da 1d.2 e da 2+3: mexeu numa rota velha → perguntar "quem pode chamar
   isto?" e provar com roteiro "jogador comum faz a ação". O sino e os comentários são rotas com dono
   (`donoDaRequisicao`): a troca de fonte **não pode** afrouxar isso.

## Review Focus

- Leitura que filtra em memória o que o SQL poderia filtrar (o padrão de A1 e A2).
- Cache que esconde o problema em vez de resolver (TTL de isolate como "solução").
- Invalidação: ação do jogador que não aparece na hora por causa de cache novo.
- Consulta D1 sem índice ou com `LIKE` em coluna grande (troca Sheets lento por D1 caro).
- Troca de fonte que muda silenciosamente a ordem, o formato de data ou um campo vazio vs. ausente.
- Permissão (`donoDaRequisicao`) perdida ao reescrever o endpoint.

---

## Entrega D-I — Medir e corrigir os dois achados grandes

### Task 1: Medidor de custo por pedido e inventário das leituras

**Files:**
- Modify: `backend/src/services/orcamentoChamadas.ts` (contar sem limitar, fora de `comOrcamento`)
- Create: `backend/src/services/medidorCusto.ts` (contador por pedido + cabeçalho `x-custo`)
- Modify: `backend/src/routes/api.ts` (embrulhar o despacho no medidor, só com a chave ligada)
- Create: `scripts/navegador/medir-custo-servidor.mjs`, `scripts/navegador/custo-servidor.json`
- Create: `docs/superpowers/specs/2026-12-08-inventario-leituras.md`

**Interfaces:**
- Produces: cabeçalho `x-custo: sheets=<n>;d1=<n>;ms=<n>` em cada resposta `/api/*` quando a chave de medição está
  ligada (desligada em produção por padrão, igual à medição de uso).
- Produces: `medir-custo-servidor.mjs <URL> <beta|anterior>` → uma linha de JSON por endpoint:
  `{ rota, sheets, d1, ms }`, e o resumo da tela. Gravação do "antes" em `custo-servidor.json`.
- Produces: inventário com uma linha por endpoint de **caminho de jogador**: rota · arquivo:linha · lê aba inteira?
  qual(is)? · tem cache? qual TTL? · já existe espelho no D1? · frequência (medição de uso) · impacto · task.

- [ ] **Step 1:** `orcamentoChamadas.ts` passa a **contar** as chamadas externas mesmo fora de um `comOrcamento`
  (hoje devolve `Infinity` e não registra). Contador por pedido em `medidorCusto.ts`, no mesmo `AsyncLocalStorage`,
  separando `sheets` e `d1`. Teste: `scripts/medidor-custo.test.ts` (dois pedidos no mesmo isolate não se misturam —
  a armadilha I4 do orçamento).
- [ ] **Step 2:** `api.ts` embrulha o despacho e devolve `x-custo`. Chave em KV/`homeFlags` como a da medição de uso;
  desligada = nenhum custo a mais.
- [ ] **Step 3:** `medir-custo-servidor.mjs`: abre a tela, lê o `x-custo` de cada resposta, imprime JSON e soma por tela.
- [ ] **Step 4:** Rodar nas telas de jogador, **nas duas versões**: `/`, `/empire-play`, `/empire-play/forum`,
  tópico (`?tab=musicas&id=…`), `/empire-play/musicas|videos|albuns|playlists`, `/empire-play/biblioteca`,
  `/charts` e cada `?tab=`, `/artistas`, `/artistas/<nome>`, `/social` (Feed, Perfis, News), `/acervo`, `/tv`,
  `/notificacoes`, `/perfil`, `/ponto`, `/premiacoes`, `/meus-lancamentos`. Gravar o "antes" em `custo-servidor.json`.
- [ ] **Step 5:** Escrever o inventário cruzando a medição com o grep de `readValues(`; ordenar por impacto
  (chamadas × frequência) e marcar a task de cada linha. O que for admin ou cron fica marcado como
  "fora do caminho de jogador" e sai da conta.
- [ ] **Step 6:** Etapa `custo-servidor` no `scripts/conferir-tv.sh` (compara com o gravado e reprova piora).
- [ ] **Step 7:** Commit `test(desempenho): medidor de custo por pedido e inventário das leituras`.

### Task 2: Sino — notificações no D1 (achado A1)

**Files:**
- Modify: `d1/schema.sql` (tabela `notificacao`)
- Create: `backend/src/services/notificacoesDbService.ts`
- Modify: `backend/src/controllers/notificacoesController.ts`
- Create: `backend/src/controllers/adminMigrarNotificacoesD1Controller.ts`
- Create: `scripts/notificacoes-d1.test.ts`, `scripts/navegador/sino-desempenho.mjs`

**Interfaces:**
- Produces: `notificacao(id TEXT PRIMARY KEY, dono_id TEXT, autor_id TEXT, autor_nome TEXT, tipo_media TEXT,
  titulo_media TEXT, topico_id TEXT, comentario TEXT, data_br TEXT, data_ms INTEGER, lida INTEGER, evento TEXT,
  linha INTEGER)`, com índice `(dono_id, data_ms DESC)`. `linha` = a linha da aba, para a cópia pela fila de backup.
- Produces: `listarDoDono(donoId, limite)` → as 50 últimas **pelo SQL**, mais `naoLidas`.

- [ ] **Step 1:** Ler `notificacoesController.ts` inteiro e anotar **todo** caminho que grava na aba (comentário novo,
  backfill, cron de lembretes da TV, prestígio) — a gravação tem de continuar chegando à aba pela fila.
- [ ] **Step 2:** Tabela + serviço de leitura/gravação, devolvendo **statements** (não executando), para entrar no
  mesmo `db.batch` do item da fila (padrão do `planilhaVirtualD1.ts`).
- [ ] **Step 3:** Migração admin: carga única da aba inteira para o D1, com conferência de contagem (nº de linhas e
  nº de não lidas iguais nos dois lados) e relatório. Não apaga nada da aba.
- [ ] **Step 4:** `getNotificacoesController` lê do D1 (`dono_id` + ordem por `data_ms`, `LIMIT 50`), mantendo
  `donoDaRequisicao` igual. `marcar-lida` e `marcar-lidas` gravam no D1 **e** enfileiram a célula da aba.
- [ ] **Step 5:** **Comparador** (`scripts/notificacoes-d1.test.ts`): com a mesma aba falsa, o caminho antigo e o novo
  devolvem **o mesmo JSON** (ordem inclusive — a ordem é por data, não por posição na aba; notificação retroativa do
  backfill entra no fim da aba com data antiga). Trocar a ordem no novo tem de reprovar.
- [ ] **Step 6:** `sino-desempenho.mjs`: abre o sino como jogador comum e confere `x-custo` com `sheets=0`;
  roteiro "jogador comum pede o sino de outro jogador" continua dando 403/401.
- [ ] **Step 7:** Medir depois e gravar no `custo-servidor.json`. Commit
  `perf(sino): notificações lidas do D1, aba recebe cópia pela fila`.

### Task 3: Tópico do Fórum — comentários do D1 (achado A2)

**Files:**
- Modify: `backend/src/controllers/forumController.ts`
- Modify/usar: `backend/src/services/comentariosMusicasDbService.ts`, `comentariosVideosDbService.ts`,
  `comentariosAlbunsDbService.ts`
- Create: `backend/src/services/fotoPerfilPorId.ts`
- Create: `scripts/forum-comentarios-d1.test.ts`, `scripts/navegador/forum-desempenho.mjs`

**Interfaces:**
- Produces: `comentariosDoTopico({ topicoId, tipo })` → lista já no formato de `ComentarioProcessado`, filtrada
  **no SQL** (nunca a aba inteira).
- Produces: `fotosPorJogadorId(ids[])` → foto de perfil só dos ids que aparecem nos comentários daquele tópico
  (hoje a aba `Usuários` inteira é lida só para isso).

- [ ] **Step 1:** Conferir o espelho: as três tabelas do D1 têm **todas** as colunas que
  `carregarTodosComentariosProcessados` usa (`topicId`, jogadorId, jogador, comentário, nota, data, `replyTo` em G,
  reações, `rowIndex`, `sheetComments`)? O que faltar entra no espelho **antes** de trocar a leitura, com migração
  própria e conferência linha a linha.
- [ ] **Step 2:** `comentariosDoTopico` nas três tabelas, com índice por tópico; conferir que o índice existe
  (`EXPLAIN QUERY PLAN` no teste, sem `SCAN TABLE`).
- [ ] **Step 3:** Foto de perfil por id. Se a aba `Usuários` não estiver espelhada, cache curto só do mapa
  id → foto **ou** espelho próprio (decidir pela medição; o mapa é pequeno).
- [ ] **Step 4:** `getCommentsController` passa a usar as duas peças. Manter o parâmetro `tipoMedia` e o caso de
  id antigo numérico repetido entre música e vídeo (linhas 1227-1233) — isso é regra, não detalhe.
- [ ] **Step 5:** **Comparador** (`forum-comentarios-d1.test.ts`): mesmas abas falsas nos dois caminhos, JSON igual
  campo a campo e na mesma ordem, inclusive respostas (`replyTo`), reações e comentário sem nota. Mudar uma coluna
  no novo tem de reprovar.
- [ ] **Step 6:** Cache de 15 s do isolate: manter, baixar ou tirar? Decidir **pela medição** (com `sheets=0` ele
  deixa de ser a defesa principal). O que ficar vem com comentário dizendo por quê.
- [ ] **Step 7:** `forum-desempenho.mjs`: abrir tópico, voltar, abrir outro tópico, voltar, abrir o primeiro
  (uso repetido, armadilha I2 da 2+3) e conferir `sheets=0` e o teto de pedidos em cada passo.
- [ ] **Step 8:** Medir depois, gravar. Commit `perf(fórum): comentários do tópico lidos do D1, filtrados por tópico`.

### Task 4: Fechamento da D-I

- [ ] **Step 1:** `bun run build`, reiniciar o `:8799`, rodar o `conferir-tv.sh` **completo** (solto, com
  `setsid nohup`, e ler só o resumo) → TUDO OK.
- [ ] **Step 2:** `anterior-igual.mjs` com 0 diferença, inclusive nas rotas com deep link e `ATRASO_ESTADO_MS`.
- [ ] **Step 3:** Tabela antes/depois (chamadas ao Sheets, consultas D1 e ms por tela) no manual
  (`docs/beta-fundacoes.md`, seção "Fase D") e no `proximos-passos.md`.
- [ ] **Step 4:** Mostrar ao dono os números e **perguntar se junta ao main**.

---

## Entrega D-II — Varredura do resto, por impacto medido

### Task 5: Priorizar pelo inventário
- [ ] Ordenar as linhas do inventário por impacto (chamadas × frequência real da medição de uso), separar o que é
  caminho de jogador do que é admin/cron, e fechar com o dono **quais** entram nesta entrega (o resto vira pendência
  listada, não trabalho silencioso).

### Tasks 6–9: Corrigir por grupo (uma task por grupo de endpoints)
Cada task: comparador de resposta idêntica + medição antes/depois + roteiro. Grupos esperados pelo levantamento
bruto (a ordem sai da Task 5): **playlists** (44 leituras), **gestão** (22), **fórum fora do tópico** (21, lista e
resumo), **artistas** (11), **market** (13), **TV** (11). O que já tiver espelho no D1 é só trocar a leitura; o que
não tiver, decidir caso a caso entre espelho, cache com invalidação por ação ou consulta pontual por faixa de células.

### Task 10: Teto gratuito
- [ ] `tetos-*.mjs` com o nº de jogadores de hoje nas telas tocadas; orçamento do D1 recalculado
  (`2026-11-27-orcamento-d1-e-requisicoes.md` atualizado). Reprovar se a conta passar do plano gratuito.

### Task 11: Conferir o Social depois da fase 4
- [ ] Rodar o medidor no Social e registrar o número que a fase 4 entregou (sem refazer o trabalho dela).

---

## Entrega D-III — Fluidez percebida, checagem automática e fechamento

### Task 12: Percepção de velocidade
- [ ] Esqueleto/placeholder em vez de tela branca nas telas que esperam o servidor (as mesmas que a 2+3 já marcou),
  tempo de cache do React Query por domínio (lista muda pouco, comentário muda muito), e **nenhum**
  `refetchInterval` ou `setInterval` ativo com a aba escondida. Movimento continua nos tokens de
  `src/lib/movimento.ts` (nada de animação nova).

### Task 13: Checagem automática (regra de melhoria contínua)
- [ ] Teste estático que **reprova** `readValues(<aba>)` sem faixa de células num arquivo de caminho de jogador,
  com lista de exceções nomeadas e comentadas (mudar a lista = decisão do dono, regra da 1d.2).
- [ ] Teto de `x-custo` por tela no `conferir-tv.sh` (reprova piora, não só o número absoluto).
- [ ] Pendência da 2+3 que cabe aqui: checagem do `replace: true` com camada aberta (item (b) da Entrega 2) e
  teste estático de classe de cor sem token em `src/styles.css`.

### Task 14: Fechamento da fase D
- [ ] Roteiro final, auditoria, capturas (antes/depois só onde o visual mudou), manual, cobertura, tabela 8 do spec,
  `proximos-passos.md` com os aprendizados de processo, e a pergunta do merge ao dono.
