# Fase 4 — Social — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o Social sai da planilha e passa a viver no D1, ganha Feed paginado, perfil único por artista, Repostar,
Seguir salvo, seguidores calculados e a Imprensa reunida — com a versão anterior intocada, menos as duas exceções
que o dono autorizou.

**Architecture:** três entregas. **E1 (dados)**: tabelas próprias no D1 (`social_post`, `social_perfil`,
`social_comentario`, `social_curtida`, `social_repost`, `social_segue`, `social_contador`), carga única da história
inteira, virada por **estado** (`migrar` → `ligar`, que recusa se as contagens não baterem, → `desligar`
instantâneo), planilha recebendo cópia pela `fila_backup_planilha` que já existe. **E2 (Feed e perfis)**: tela nova
em `src/components/Social/beta/`, com `/social` ramificando por `useBeta()` e o `social.tsx` de hoje intocado —
mesmo padrão de `CatalogoBeta` / `ChartsBeta` / `ForumBeta`. **E3 (Imprensa)**: a Imprensa continua sendo a rota
`/acervo` (já é no Beta), com a fileira News · Revistas · Entrevistas · Forbes · Metacritic · Empirefork e a News
saindo do `/social`.

**Tech Stack:** TanStack Start + React 19 no Cloudflare Workers; D1 (`catalogoDbService`), KV (`FLAGS`, chave
`home-config`), Google Sheets como cópia de segurança; React Query (`opcoesConsulta("social")`, 30 s); Playwright
para os roteiros; `bun test` para a lógica pura.

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`, seção **5.6** (5.6.1 a 5.6.7; pesos
dos seguidores em 5.6.6). Protótipo: `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`, funções
`social()` e `imprensa()`. Estado da fase e processo: `docs/superpowers/proximos-passos.md`. Peças do Beta:
`docs/beta-fundacoes.md`. Orçamento: `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.

**Base:** `main` em `4fbfbf8` (fase D inteira no main). Branch: `claude/dreamy-mayer-mxl314`.

---

## O que já está medido antes do plano (09/12)

Números frios do `scripts/navegador/custo-servidor.json`, gravados na fase D:

| Rota | Hoje | Abas lidas INTEIRAS |
|---|---|---|
| `/api/social/posts` | 2 chamadas ao Google, 0 D1 | `SOCIAL_POSTS!A:ZZ`, `SOCIAL_PERFIS!A:ZZ` |
| `/api/social/perfis` | 1 chamada | `SOCIAL_PERFIS!A:ZZ` |
| `/api/social/news` | 1 chamada | `SOCIAL_NEWS!A:ZZ` |
| `/api/social/banners` | 1 chamada | `SOCIAL_BANNERS!A:ZZ` |
| **Tela `/social`** | **5 chamadas, 0 D1** | — |

Escritas de hoje, todas lendo a aba inteira antes de escrever **uma** célula:

- `curtirSocialPostController` (`socialController.ts:388`): `readValues(SOCIAL_POSTS)` inteira → `updateValues` em `G{linha}`.
- `comentarSocialPostController` (`socialController.ts:640`): `appendRow` no `SOCIAL_COMMENTS` **mais** `readValues(SOCIAL_POSTS)` inteira para somar 1 em `analytics.comments`.
- `getSocialComentariosController` (`socialController.ts:592`): `readValues(SOCIAL_COMMENTS)` inteira para devolver os comentários de **um** post.
- `gravarPostSocial` (`socialController.ts:293`): `readValues(SOCIAL_POSTS, "A:M")` inteira para achar a primeira linha vazia, grava, relê para confirmar.

Três telas leem **todos** os posts: `/social` (`social.tsx:1156`), o Início (`src/lib/inicio/leituras.ts:219`, via
`ParaVoce.tsx`) e a página do artista (`artistas.$nome.index.tsx:1157`, que filtra o autor em memória).

## Decisões do dono (09/12) — Rulings, não reabrir

- **R1 — Três entregas:** E1 dados, E2 Feed e perfis, E3 Imprensa. (Decidido antes de 08/12.)
- **R2 — O D1 vale para as DUAS versões.** O backend é compartilhado; a versão anterior lê do D1 também. O visual
  dela não muda, com as duas exceções abaixo (R5 e R6).
- **R3 — Corrigir na mesma fase as peças antigas reaproveitadas:** `SocialPostComposer`, `acervo.tsx`, modais da
  Imprensa, Stories e o visualizador de TikTok. **Só visual / toque / voltar** — nada de envio, gravação, rota ou
  dado. A correção vale nas duas versões (as peças são as mesmas).
- **R4 — Pesos dos seguidores:** `P = 120`, `C = 15`, `M = 40`, `R = 60`, ajustáveis **sem publicar**.
- **R5 (09/12) — A planilha é só banco de dados.** O dono **não** edita as abas `SOCIAL_*` à mão. Logo: **nenhuma
  ferramenta de admin de edição** entra nesta fase, e a planilha vira cópia de segurança (recebe pela fila, não é
  lida quando o estado está `on`).
- **R6 (09/12) — Carga da história inteira, nada de "D1 só a partir de agora".** Cópia de toda linha de
  `SOCIAL_POSTS`, `SOCIAL_COMMENTS`, `SOCIAL_PERFIS` e `SOCIAL_NEWS`; nada apagado da aba; `ligar` **recusa** se as
  contagens não baterem; `desligar` instantâneo. Motivo registrado: posto antigo na planilha + novo no D1 obrigaria
  a ler a aba inteira em toda página do feed — o custo que a fase existe para remover.
- **R7 (09/12) — Carregar de pouco em pouco nas DUAS versões.** 20 por vez, pedindo mais ao chegar perto do fim.
  **A ordem é que difere:** o Beta ordena por **última atividade** (repost sobe o post); a versão anterior continua
  ordenando por **data do post**, para nada pular para o topo numa tela que o dono pediu para não mexer. **Exceção
  visual autorizada na versão anterior:** um "carregando…" pequeno no fim da lista, só abaixo da dobra.
- **R8 (09/12) — A fórmula dos seguidores vale nas duas versões.** Hoje a coluna G de `SOCIAL_PERFIS` é o número e
  todo perfil novo de artista nasce com `"0"`, então a maioria mostra **0 seguidores**; com a fórmula isso vira
  dezenas de milhares. Entra como **exceção NOMEADA** no `anterior-igual` (acrescentar exceção é decisão do dono,
  aprendizado da 1d.2). Junto: a frase da Config antiga *"Seguidores: calculados automaticamente pela coluna G da
  aba SOCIAL_PERFIS"* (`social.tsx:3126`) passa a dizer que o número vem do uso real — **só essa frase**, o resto
  da tela antiga fica intocado. Perfis de mídia **não mudam**: seguem com o número da planilha.
- **R9 (09/12) — Repostar não dá prestígio no dia que a fase entra.** A ação é montada com a chave `repost` na aba
  **Prestígio** (`chave` / `valor` / `ativo`) e com a trava de **1 por jogador por post** (a mesma da curtida,
  independente de quantos artistas o jogador tenha), mas entregue **desligada**. O repost continua valendo nos
  seguidores do dono do post (R = 60). Se o dono quiser depois, digita o valor na aba Prestígio e passa a valer sem
  publicar.
- **R10 (09/12) — Tela nova em `src/components/Social/beta/`**, `social.tsx` intocado. Descartados: refatorar o
  `social.tsx` no lugar (3.624 linhas, 6 condicionais `betaSocial` já hoje; cada mexida no Beta arriscaria pixel da
  anterior) e extrair peças compartilhadas pelas duas versões (é a fase 6, Limpeza).
- **R11 (09/12) — Imprensa continua a rota `/acervo`.** A pílula "Imprensa" da fileira do Social segue sendo um
  link para lá (`src/lib/casca/fileiras.ts:25`), a `FileiraSecao` já desenha a fileira do Social no `/acervo`, e o
  jogador vê o mesmo do protótipo. Descartado: mover 2.056 linhas de `acervo.tsx` para dentro de
  `/social?aba=Imprensa` e transformar todos os links de hoje em redirecionamento.
- **R12 (09/12) — Pesos no KV `home-config`, campo `socialPesos`, com bloco em `/beta-admin`**: os 4 campos, com
  validação e prévia recalculada antes de salvar ("Nova Valente: 29,4 mil → 31,2 mil"). Chave ausente ou torta cai
  nos valores do spec (120/15/40/60). Descartado: tabela no D1 (dado igual para todos, muda raro — é o caso do KV).
- **R13 (do spec, 5.6.7) — Curtidas antigas:** o total de cada post continua sendo `analytics.likes`; as linhas de
  `likedBy` viram registros em `social_curtida` **com o jogador e sem artista/rede** (esse dado nunca existiu). As
  abas **Curtidas (Twitter) / Curtidos (TikTok)** só mostram curtidas feitas **a partir da virada**. A conferência
  da migração compara `analytics.likes`.

## Global Constraints

Valem para **toda** task; não repetidas nas tasks. Além destas, valem na íntegra as regras de
`docs/beta-fundacoes.md` ("Regras (valem para toda tela nova do Beta)" e "Limites conhecidos") e os **18
aprendizados de processo da fase D** (`docs/superpowers/proximos-passos.md`) — quem executa lê os dois antes da
primeira task.

1. **Português** em código, comentário, commit e conversa com o dono.
2. **Fidelidade ao protótipo** (`social()` e `imprensa()`) sem perder nenhuma função de hoje. Diferença visual não
   avisada conta como erro.
3. **Versão anterior idêntica, byte e pixel**, exceto as duas exceções nomeadas (R7 e R8). `anterior-igual` com 0
   diferença no resto, no fim de cada entrega. A base é **sempre** `git merge-base HEAD origin/main`, recriada por
   worktree a cada conversa nova (aprendizado 9 da fase D) — nunca uma base de fase anterior.
4. **Resposta idêntica ao trocar de fonte.** Toda troca planilha → D1 vem com **comparador** (caminho antigo
   copiado literalmente × novo, mesmas abas falsas, JSON igual campo a campo e na ordem) **mais prova de mutação**.
   Conferir com `git diff` que a mutação entrou no arquivo antes de concluir que o teste reprovou (aprendizado 5).
5. **Medir antes e depois, sempre.** `bun scripts/medir-custo-servidor.ts --gravar` / `--conferir`; nenhuma rota
   acima do gravado. Medição de custo é **em processo**, nunca por roteiro de navegador (aprendizado 1).
6. **Leitura de aba sempre com faixa** (`readValues(aba, "A:M")`) — catraca `leituras-sem-faixa.ts`. **KV:** TTL
   mínimo 30 min, nada por jogador, chave que derive de aba entra em `DERIVADOS_POR_ABA`, invalidação no **ponto
   único de escrita** (aprendizados 3, 4 e 7).
7. **Não trocar lento por caro.** Toda mudança passa pelos tetos (`tetos-4.mjs`, Task 7) e pelo orçamento do D1 com
   o número de jogadores de hoje. Consulta nova tem índice que cobre o `WHERE` **e** o `ORDER BY`.
8. **Nada some, e ação própria aparece na hora.** Nenhuma tela perde dado, botão ou ordem; cache não pode esconder
   curtir, comentar, postar, seguir ou repostar do próprio jogador.
9. **Segurança ao tocar rota antiga** (regra da 1d.2): as rotas do Social hoje confiam no `tgId` do corpo. Ao
   reescrever, usar `donoDaRequisicao` e **não afrouxar** nada; toda rota só-admin ganha teste "jogador comum faz a
   ação". `tgId` no corpo não prova nada.
10. **`bun run build` com os servidores PARADOS** (ou reiniciá-los depois); `scripts/checar-servidores.sh` é o
    pré-voo e **aborta** a conferência. Roteiro roda contra o `dist`: sem rebuild, testa o código velho
    (aprendizados 14 e (c) da 2+3).
11. **Teste canônico:** `bash scripts/rodar-testes-isolados.sh` para arquivos com `mock.module`; teste que usa cache
    zera o cache no `beforeEach` (aprendizados 6 e 7).
12. **Toda checagem nova é provada nos dois sentidos, e logo** (aprendizado 12), e vira etapa do `conferir-tv.sh`.
    **Exceção de auditoria só com OK do dono** (`EXCECOES` do `tv-beta-auditoria.mjs`).
13. **Commits pequenos a cada passo verificado** (o limite de uso já derrubou construtor cinco vezes).
14. **`conferir-tv.sh` completo** (com navegador, `:8799` reconstruído) depois do **último** commit de cada entrega;
    `PULAR=navegador` não fecha entrega. Leva ~65 min: rodar solto e ler só o resumo.

## Review Focus

Classes de entrada que o spec implica e que nenhuma task exercita sozinha. Cada linha tem o teste apontado na task
que é dona do código.

1. **Story que expira depois da virada.** `limparStoriesExpiradosScheduled` (`socialController.ts:542`) hoje apaga
   linha na planilha. Com o D1 como verdade, apagar só na planilha faz o story **voltar** na próxima leitura — e
   apagar linha da planilha com a fila de backup ativa desalinha o espelho. Teste na **Task 5**.
2. **Linha torta na migração.** A planilha já teve três incidentes de colunas deslocadas
   (`adminFixSocialPostsShift3Controller.ts`, `corrigirDesalinhamentoSocialPosts`, `limparLinhasOrfasSocialPosts`).
   A carga não pode inventar post (linha órfã com lixo no meio) nem perder post (linha deslocada). Teste na **Task 2**.
3. **Post cujo autor não tem perfil naquela rede.** `getSocialPostsController` casa autor+tipo em `SOCIAL_PERFIS` e
   deixa `handle`/`avatar` `undefined` quando não acha. O feed novo, o perfil e a contagem de seguidores não podem
   quebrar nem somar para um perfil inexistente. Teste na **Task 3**.
4. **Escrita enquanto o estado é `carregando` ou `pausado`.** Curtir/comentar/postar tem de **recusar com
   mensagem** (nada de gravar na planilha por baixo, nada de perder a ação em silêncio). Teste na **Task 5**.
5. **Jogador com 3 artistas curtindo/repostando o mesmo post.** 1 curtida por **jogador** por post (não por
   artista) e 1 prestígio por jogador por post, mesmo com `repost` ligado depois. Teste nas **Tasks 5 e 11**.

---

## Entrega E1 — Dados: o Social no D1

Objetivo da entrega: a tela `/social` sai de **5 chamadas ao Google / 0 D1** para **0 chamadas ao Google** no estado
`on`, a curtida deixa de ler a aba inteira, e o feed passa a ser paginado nas duas versões. Nenhuma tela muda de
desenho nesta entrega (fora as exceções R7 e R8).

### Task 1: Tabelas do Social no D1 e conversão linha ↔ registro

**Files:**
- Create: `backend/src/services/socialDbService.ts`
- Modify: `d1/schema.sql` (acrescentar as 7 tabelas no fim, com `IF NOT EXISTS`)
- Test: `scripts/social-d1-conversao.test.ts`

**Interfaces:**
- Consumes: `getCatalogoDb`, `type D1DatabaseLike` de `./catalogoDbService`; `normalizeText`, `normalizeComparison`
  dos utilitários já usados pelo `socialController`.
- Produces:
  - `export const SOCIAL_CREATE_STATEMENTS: string[]`
  - `export function garantirTabelasSocial(): Promise<void>`
  - `export interface PostSocialD1 { id, tipo, subtipo, autor, texto, media_url, analytics_json, data, telegram_id, media_tipo, material_json, extra_media_json, audio_json, ultima_atividade_ms, data_ms, linha }`
  - `export function daLinhaDoPost(r: string[], linha: number): PostSocialD1`
  - `export function statementGravarPost(d: D1DatabaseLike, p: PostSocialD1): D1PreparedStatement`
  - `export interface ComentarioSocialD1 { id, post_id, autor, texto, data, data_ms, telegram_id, linha }`
  - `export function daLinhaDoComentario(r: string[], linha: number): ComentarioSocialD1`
  - `export function statementGravarComentario(d, c): D1PreparedStatement`
  - `export interface PerfilSocialD1 { artista, rede, handle, bio, avatar_url, telegram_id, seguidores_fixo, seguindo_digitado, linha }`
  - `export function daLinhaDoPerfil(r: string[], linha: number): PerfilSocialD1`
  - `export function statementGravarPerfil(d, p): D1PreparedStatement`
  - `export interface NewsSocialD1 { id, titulo, conteudo, autor, imagem, data, data_ms, linha }` + `daLinhaDaNews` + `statementGravarNews`
  - `export function curtidasAntigas(analyticsJson: string, postId: string): { post_id: string; jogador_id: string }[]`
  - `export function ehPerfilDeMidia(p: PerfilSocialD1): boolean` (`telegram_id === "Todos"`)

**Colunas das abas (contrato, copiado do `socialController.ts`):** `SOCIAL_POSTS` A id · B tipo · C subtipo ·
D autor · E texto · F media_url · G analytics · H data · I telegram_id · J media_tipo · K material · L extra_media ·
M audio (largura fixa 13). `SOCIAL_COMMENTS` A postId · B autor · C texto · D data · E telegram_id.
`SOCIAL_PERFIS` A artista · B rede · C handle · D bio · E avatar_url · F telegram_id · G seguidores · H seguindo.
`SOCIAL_NEWS` A id · B título · C conteúdo · **D imagem · E autor** · F data · G telegram_id · H origem_tipo · I origem_id · J origem_show (as quatro últimas são o que faz a notícia de ação de turnê abrir os comentários da turnê — Task 16; conferido em `getSocialNewsController`).

**Tabelas (nomes do spec 5.6.7):** `social_post`, `social_perfil`, `social_comentario`, `social_curtida`,
`social_repost`, `social_segue`, `social_contador`. Regras:

- `social_post`: `id TEXT PRIMARY KEY`, `linha INTEGER NOT NULL` (a linha da aba, para a cópia pela fila e para o
  `rowIndex` que a versão anterior ainda usa), `data_ms` e `ultima_atividade_ms INTEGER NOT NULL`. Índices:
  `(ultima_atividade_ms DESC, id DESC)` e `(data_ms DESC, id DESC)` — um por ordem do R7 — e
  `(autor_norm, data_ms DESC)` para a página do artista.
- `social_comentario`: `id TEXT PRIMARY KEY`, `post_id`, `linha`, índice `(post_id, data_ms, linha)`.
- `social_curtida`: `PRIMARY KEY (post_id, jogador_id)` — é a trava de 1 por jogador por post, no banco, não no
  código; colunas `artista` e `rede` aceitam `''` (curtida antiga, R13). Índice `(artista, rede, data_ms DESC)`
  para as abas Curtidas/Curtidos.
- `social_repost`: `PRIMARY KEY (post_id, artista, rede)`; índice `(post_id, data_ms DESC)` para "o mais recente + N".
- `social_segue`: `PRIMARY KEY (artista, rede, artista_seguido)`; índice `(artista_seguido, rede)` para contar.
- `social_contador`: `PRIMARY KEY (artista, rede)`, colunas `posts`, `curtidas`, `comentarios`, `reposts`, todas
  `INTEGER NOT NULL DEFAULT 0`. **Só cresce** (R13 e spec 5.6.6).
- `social_perfil`: `PRIMARY KEY (artista, rede)`, com `seguindo_digitado` e `seguidores_fixo` (só usado quando
  `ehPerfilDeMidia`).
- Todas `WITHOUT ROWID` onde a chave é composta, como as tabelas da TV.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// scripts/social-d1-conversao.test.ts
import { test, expect } from "bun:test";
import { daLinhaDoPost, daLinhaDoPerfil, curtidasAntigas } from "../backend/src/services/socialDbService";

test("daLinhaDoPost lê as 13 colunas e deriva data_ms e ultima_atividade_ms", () => {
  const r = ["p-1", "Instagram", "Feed", "Nova Valente", "oi", "u.jpg",
    '{"likes":3,"comments":1,"likedBy":["77","88"]}', "2026-12-01T10:00:00.000Z", "77", "image", "", "", ""];
  const p = daLinhaDoPost(r, 42);
  expect(p.id).toBe("p-1");
  expect(p.autor).toBe("Nova Valente");
  expect(p.linha).toBe(42);
  expect(p.data_ms).toBe(Date.parse("2026-12-01T10:00:00.000Z"));
  expect(p.ultima_atividade_ms).toBe(p.data_ms); // sem repost ainda
  expect(p.analytics_json).toBe('{"likes":3,"comments":1,"likedBy":["77","88"]}');
});

test("daLinhaDoPost com data vazia não vira NaN", () => {
  const p = daLinhaDoPost(["p-2", "Twitter", "", "Kai", "t", "", "", "", "", "", "", "", ""], 7);
  expect(p.data_ms).toBe(0);
  expect(p.ultima_atividade_ms).toBe(0);
});

test("curtidasAntigas vira uma linha por jogador, sem artista nem rede", () => {
  const cs = curtidasAntigas('{"likes":9,"likedBy":["77","88","77"]}', "p-1");
  expect(cs).toEqual([{ post_id: "p-1", jogador_id: "77" }, { post_id: "p-1", jogador_id: "88" }]);
});

test("daLinhaDoPerfil entende o número no formato da planilha (ponto de milhar)", () => {
  const p = daLinhaDoPerfil(["Pitchfork", "Twitter", "@pf", "bio", "a.jpg", "Todos", "10.000.000", "1.234"], 3);
  expect(p.seguidores_fixo).toBe(10_000_000);
  expect(p.seguindo_digitado).toBe(1234);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/social-d1-conversao.test.ts`
Expected: FAIL — `Cannot find module '../backend/src/services/socialDbService'`

- [ ] **Step 3: Escrever `backend/src/services/socialDbService.ts` com as interfaces acima**

`parseNumeroBR` (ponto de milhar) é a mesma lógica de `socialController.ts:688` — **mover** para cá e o controller
passa a importar, para não existirem duas cópias (regra "um mapa por informação", fase D). `curtidasAntigas` tira
duplicata de `likedBy` preservando a ordem de aparição.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/social-d1-conversao.test.ts`
Expected: PASS (4 testes)

- [ ] **Step 5: Acrescentar as 7 tabelas em `d1/schema.sql` e `garantirTabelasSocial` em `SOCIAL_CREATE_STATEMENTS`**

Mesmo padrão do `notificacao` em `d1/schema.sql:146`: comentário dizendo de onde vem e que o app cria sob demanda.

- [ ] **Step 6: `bunx tsc --noEmit -p .` limpo e commit**

```bash
git add backend/src/services/socialDbService.ts d1/schema.sql scripts/social-d1-conversao.test.ts
git commit -m "feat(social): tabelas do Social no D1 e conversão linha <-> registro"
```

### Task 2: Migração da história inteira e virada por estado

**Files:**
- Modify: `backend/src/services/socialDbService.ts` (migração e liga/desliga)
- Create: `backend/src/controllers/adminMigrarSocialD1Controller.ts`
- Modify: `backend/src/routes/api.ts` (4 rotas novas, na lista de rotas de admin)
- Test: `scripts/social-d1-migracao.test.ts`

**Interfaces:**
- Consumes: Task 1 inteira; `estadoAba`, `definirEstadoAba`, `type EstadoAba`, `MENSAGEM_MANUTENCAO` de
  `./porteiroD1`; `requestProvesAdmin` como as outras rotas de admin.
- Produces:
  - `export interface ResultadoMigracaoSocial { posts: number; comentarios: number; perfis: number; news: number; curtidas: number; totalLikes: number; noD1: { posts; comentarios; perfis; news; curtidas; totalLikes }; ignoradas: number[]; conferido: boolean }`
  - `export function migrarSocialDasAbas(abas: { posts: string[][]; comentarios: string[][]; perfis: string[][]; news: string[][] }): Promise<ResultadoMigracaoSocial>`
  - `export function leituraSocialNoD1(): Promise<boolean>` (memo de 30 s por isolate, como `notificacoesDbService.leituraNoD1`)
  - `export function definirLeituraSocialNoD1(ligada: boolean): Promise<void>`
  - `export function estadoSocial(): Promise<EstadoAba>`
  - `export function _zerarCacheSocialParaTeste(): void`

**Invariante da migração (Review Focus 2):** a carga entra com **exatamente os posts que o leitor de hoje
devolve** — `getSocialPostsController` descarta linha sem id na coluna A (`.filter((p) => p.id)`). Linha órfã (lixo
no meio, A vazia) e linha deslocada (id fora da A) **não entram** e têm o número da linha registrado em
`ignoradas`, para o dono ver o que ficou de fora. `conferido` é `false` se qualquer contagem (posts, comentários,
perfis, news, curtidas, e a **soma de `analytics.likes`**, R13) diferir entre a aba e o D1.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// scripts/social-d1-migracao.test.ts — D1 falso em memória (mesmo molde de scripts/notificacoes-d1.test.ts)
test("migra posts, comentários, perfis e news e confere as contagens", async () => { /* conferido === true */ });

test("linha órfã e linha deslocada não entram e aparecem em ignoradas", async () => {
  // linha 5: ["", "", "", "p-x", "Instagram", ...] (deslocada 3 colunas, incidente real de 2026-10-02)
  // linha 9: ["", "", "", "", "lixo", ...]        (órfã)
  const r = await migrarSocialDasAbas({ posts, comentarios: [], perfis: [], news: [] });
  expect(r.ignoradas).toEqual([5, 9]);
  expect(r.posts).toBe(2);        // só as linhas com id na coluna A
  expect(r.conferido).toBe(true); // o que entrou bate com o D1
});

test("soma de analytics.likes é conferida (R13)", async () => { /* totalLikes === noD1.totalLikes */ });

test("contagem que não bate devolve conferido: false", async () => {
  // grava 1 post a menos no D1 falso e exige conferido === false
});

test("ligar recusa quando conferido é false", async () => {
  // definirLeituraSocialNoD1(true) só vale depois de uma migração conferida
  expect(await leituraSocialNoD1()).toBe(false);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/social-d1-migracao.test.ts`
Expected: FAIL — `migrarSocialDasAbas is not a function`

- [ ] **Step 3: Implementar a migração e o liga/desliga em `socialDbService.ts`**

Gravação em lotes de 100 por `d.batch` (igual `migrarDaAba` em `notificacoesDbService.ts:307`). `social_contador`
**não** é preenchido aqui — é a Task 6, que tem a conta da fórmula.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/social-d1-migracao.test.ts`
Expected: PASS (5 testes)

- [ ] **Step 5: Criar `adminMigrarSocialD1Controller.ts` com as 4 rotas**

`POST /api/admin/social-d1/migrar` (lê as 4 abas e chama a migração), `POST .../ligar` (**recusa com 409 se a
última migração não ficou `conferido`**), `POST .../desligar`, `GET .../status` (estado + contagens dos dois lados).
Cada uma exige `requestProvesAdmin`, como `adminMigrarNotificacoesD1Controller.ts`.

- [ ] **Step 6: Registrar as 4 rotas em `backend/src/routes/api.ts`** (ao lado de `/api/admin/notificacoes-d1/*`, linha 648)

- [ ] **Step 7: Roteiro "jogador comum faz a ação" (Global Constraint 9)**

Criar `scripts/social-rotas-admin.test.ts`: as 4 rotas respondem **403** para pedido sem prova de admin, inclusive
com `tgId` do admin no corpo (é o furo que a 1d.2 achou: `tgId` no corpo não prova nada).

- [ ] **Step 8: Rodar os dois testes, `tsc` limpo, commit**

```bash
git add backend/src/services/socialDbService.ts backend/src/controllers/adminMigrarSocialD1Controller.ts \
        backend/src/routes/api.ts scripts/social-d1-migracao.test.ts scripts/social-rotas-admin.test.ts
git commit -m "feat(social): carga da história inteira no D1 e virada por estado (migrar/ligar/desligar)"
```

### Task 3: Leitura do feed pelo D1, com comparador

**Files:**
- Modify: `backend/src/controllers/socialController.ts` (`getSocialPostsController`, `getSocialComentariosController`, `getSocialPerfisController`, `getSocialNewsController`)
- Modify: `backend/src/services/socialDbService.ts` (consultas de leitura)
- Test: `scripts/social-posts-d1.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces:
  - `export function lerPostsDoD1(opts: { limite?: number; cursor?: string | null; autor?: string; rede?: string; ordem?: "atividade" | "data" }): Promise<{ itens: PostSocialApi[]; proximoCursor: string | null }>`
  - `export function lerComentariosDoD1(postId: string): Promise<ComentarioSocialApi[]>`
  - `export function lerPerfisDoD1(): Promise<PerfilSocialApi[]>`
  - `export function lerNewsDoD1(): Promise<NewsSocialApi[]>`
  - `PostSocialApi` é **o objeto que o controller já devolve hoje** (`socialController.ts:221-246`): mesmos nomes,
    mesma ordem de chaves, `handle`/`avatar` vindos do perfil casado por `autor` + `tipo`.

**Review Focus 3:** post cujo autor não tem perfil naquela rede continua com `handle` e `avatar` **ausentes**
(`undefined`, não `null`, não `""`) — é o que o front de hoje espera.

- [ ] **Step 1: Escrever o comparador que falha**

```ts
// scripts/social-posts-d1.test.ts
// Caminho ANTIGO copiado literalmente do socialController (lê as abas falsas) x caminho NOVO (D1 falso),
// mesmos dados, mesmo relógio. Compara com JSON.stringify — campo a campo E na ordem das chaves.
test("o JSON dos posts é idêntico ao do caminho da planilha", async () => {
  expect(JSON.stringify(await novo())).toBe(JSON.stringify(await antigo()));
});
test("post sem perfil na rede: handle e avatar continuam ausentes", async () => {
  const p = (await novo())[0];
  expect("handle" in p).toBe(false);
  expect("avatar" in p).toBe(false);
});
test("ordem: mais recente primeiro, igual ao sort de hoje", async () => { /* ids na mesma ordem */ });
test("comentários de um post: mesmo JSON, inclusive rowIndex", async () => { /* a versão anterior edita por rowIndex */ });
test("perfis e news: mesmo JSON", async () => { /* inclui seguidores/seguindo já convertidos */ });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-posts-d1.test.ts`
Expected: FAIL — o caminho novo ainda não existe

- [ ] **Step 3: Implementar as 4 leituras no `socialDbService.ts` e o desvio nos controllers**

Desvio: `if (await leituraSocialNoD1()) { …D1… } else { …planilha, código de hoje intocado… }`. D1 vazio ou erro
**cai na planilha** (regra "virada por estado" da fase D) — e isso tem teste próprio no Step 5. O `rowIndex` dos
comentários sai da coluna `linha` (Task 1), para a edição da versão anterior continuar funcionando.

- [ ] **Step 4: Rodar e ver passar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-posts-d1.test.ts`
Expected: PASS (5 testes)

- [ ] **Step 5: Prova de mutação e prova de queda**

Acrescentar ao mesmo arquivo: (a) trocar `ORDER BY data_ms DESC` por `ASC` no caminho novo **reprova** o
comparador; (b) D1 que lança erro na consulta → a resposta é a da planilha, com o mesmo JSON. Conferir com `git
diff` que a mutação **entrou no arquivo** antes de concluir que o teste reprovou (aprendizado 5 da fase D).

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/socialDbService.ts backend/src/controllers/socialController.ts scripts/social-posts-d1.test.ts
git commit -m "feat(social): leitura de posts, comentários, perfis e news pelo D1 com comparador"
```

### Task 4: Paginação por cursor, `limite` e `autor` (as duas versões)

**Files:**
- Modify: `backend/src/controllers/socialController.ts` (`getSocialPostsController` lê os parâmetros)
- Modify: `src/lib/api.ts` (`listarPostsSocial` aceita opções)
- Modify: `src/lib/inicio/leituras.ts:219` (Início pede `limite=40`)
- Modify: `src/routes/artistas.$nome.index.tsx:1157` (página do artista pede `autor=`)
- Modify: `src/routes/social.tsx` (versão anterior: 20 por vez, ordem por data — R7)
- Test: `scripts/social-paginacao.test.ts`

**Interfaces:**
- Consumes: `lerPostsDoD1` da Task 3.
- Produces:
  - `GET /api/social/posts` **sem** parâmetro: array, exatamente como hoje (nenhum chamador quebra).
  - `GET /api/social/posts?limite=20&cursor=<c>&ordem=atividade|data&autor=<nome>&rede=<rede>`:
    `{ itens: PostSocialApi[], proximoCursor: string | null }`.
  - Cursor opaco: `"<ms>:<linha>"` (separador `:`, como já implementado em `lerPostsDoD1` na Task 3) do último item da página, para o `WHERE (chave, linha) ...` não repetir nem
    pular item quando dois posts têm o mesmo milissegundo. **O desempate é `linha ASC`** (Ruling G1-3: o `sort` do
    controller de hoje é estável, então empate de data mantém a ordem da planilha, crescente).
  - `api.listarPostsSocial(opts?: { limite?: number; cursor?: string | null; ordem?: "atividade" | "data"; autor?: string; rede?: string }): Promise<any[] | { itens: any[]; proximoCursor: string | null }>`

**Por que o Início pode pedir só 40:** `combinarPostagens` (`src/lib/inicio/leituras.ts:71`) junta posts e news,
ordena por data, tira repetição sucessiva de autor e **corta em 8**. Pegar os 40 posts mais novos só pode deixar de
fora item mais antigo que esses 40 — que não cabe no topo 8 de jeito nenhum. O Step 1 prova isso.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// scripts/social-paginacao.test.ts
test("20 por vez, sem repetir nem pular no empate de milissegundo", async () => {
  // 45 posts, 3 deles com a MESMA data; pagina até o fim e compara a união com a lista inteira
  expect(todosOsIds).toEqual(idsDaListaInteira);
  expect(new Set(todosOsIds).size).toBe(45);
});
test("ordem=data e ordem=atividade dão listas diferentes quando há repost", async () => { /* R7 */ });
test("autor= filtra no servidor igual ao filtro em memória de hoje", async () => {
  expect(JSON.stringify(await novo({ autor: "Nova Valente" }))).toBe(JSON.stringify(filtradoEmMemoria));
});
test("limite=40 não muda o topo 8 do Início", async () => {
  // 120 posts + news; combinarPostagens(limite 40) === combinarPostagens(todos)
  expect(combinarPostagens(p40, news)).toEqual(combinarPostagens(pTodos, news));
});
test("sem parâmetro a resposta continua sendo array (compatibilidade)", async () => {
  expect(Array.isArray(await resposta("/api/social/posts"))).toBe(true);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-paginacao.test.ts`
Expected: FAIL — parâmetros ainda ignorados

- [ ] **Step 3: Implementar os parâmetros no controller e no `api.ts`**

- [ ] **Step 4: Ligar os três chamadores**

Início: `limite=40`. Página do artista: `autor=<nome>` (o filtro de Story continua no cliente, como hoje).
`social.tsx` (versão anterior): `limite=20&ordem=data`, pedindo a página seguinte ao chegar perto do fim, com o
"carregando…" pequeno no fim da lista (R7) — **nenhuma outra mudança visual**.

- [ ] **Step 5: Rodar e ver passar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-paginacao.test.ts`
Expected: PASS (5 testes)

- [ ] **Step 6: Commit**

```bash
git add backend/src/controllers/socialController.ts src/lib/api.ts src/lib/inicio/leituras.ts \
        src/routes/artistas.\$nome.index.tsx src/routes/social.tsx scripts/social-paginacao.test.ts
git commit -m "feat(social): feed paginado por cursor, limite no Inicio e filtro por autor no servidor"
```

### Task 5: Escritas no D1 e cópia pela fila de backup

**Files:**
- Modify: `backend/src/controllers/socialController.ts` (`createSocialPostController`, `curtirSocialPostController`, `comentarSocialPostController`, `editSocialPostController`, `deleteSocialPostController`, `editSocialCommentController`, `saveSocialPerfilController`, `limparStoriesExpiradosScheduled`)
- Modify: `backend/src/services/socialDbService.ts` (escritas)
- Test: `scripts/social-escrita-d1.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3; `itemFila(planilha, aba, operacao, intervalo, valores)` de `./planilhaVirtualD1`;
  `PLANILHA_USUARIOS = "1lFw9l76tYZYCDXhZsoiftIEzCvKcjCrI_oBpvUdwAlo"` (`googleSheetsService.ts:30`);
  `somarPrestigio`, `notificarDonoDoPost` (já no arquivo).
- Produces:
  - `export function gravarPostNoD1(p: PostSocialD1): Promise<void>` — grava e enfileira `update` em `A{linha}:M{linha}`
  - `export function curtirNoD1(args: { postId: string; jogadorId: string; artista: string; rede: string }): Promise<{ jaCurtiu: boolean; likes: number }>`
  - `export function comentarNoD1(args: { postId: string; autor: string; texto: string; jogadorId: string }): Promise<{ id: string; linha: number; comments: number }>`
  - `export function excluirPostNoD1(postId: string): Promise<void>`
  - `export function proximaLinhaSocial(aba: "SOCIAL_POSTS" | "SOCIAL_COMMENTS"): Promise<number>` (`MAX(linha) + 1`, como `notificacoesDbService.proximaLinha`)
  - `export function recusaSeEmTransicao(): Promise<Response | null>` — devolve 503 com `MENSAGEM_MANUTENCAO` quando o estado é `carregando` ou `pausado`, `null` quando pode gravar

**Regras desta task:**

- **Toda escrita é um `d.batch` só**: a mudança no D1 **e** o `itemFila` da cópia para a planilha, juntos — se o
  batch falhar, nada aconteceu em nenhum dos dois (é o que o catálogo já faz).
- **A curtida não lê mais a aba.** `INSERT ... ON CONFLICT (post_id, jogador_id) DO NOTHING` decide se já curtiu; a
  trava de 1 por jogador por post é a chave primária (Review Focus 5). `likes` sobe 1 só quando o insert aconteceu,
  e o `analytics` novo vai para a fila como `update` em `G{linha}`, para a planilha continuar fiel.
- **Prestígio e notificação continuam exatamente como hoje** (mesmas chaves, mesmo `ctx.waitUntil`): só quem ainda
  não tinha curtido soma prestígio.
- **Story expirado (Review Focus 1):** `limparStoriesExpiradosScheduled` passa a apagar a linha **no D1** e
  enfileirar a limpeza do intervalo `A{linha}:M{linha}` (`operacao: "clear"`, **nunca** `delete` de linha — apagar
  linha desloca tudo abaixo e quebra o `linha` de todos os outros posts, o mesmo motivo da regra de EDIÇÃO CHARTS no
  `CLAUDE.md`). O teste prova que, depois da limpeza, o story **não volta** na leitura seguinte.
- **Escrita em transição (Review Focus 4):** todo controller de escrita começa com `recusaSeEmTransicao()`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// scripts/social-escrita-d1.test.ts
test("curtir não lê nenhuma aba e grava 1 insert + 1 item na fila", async () => {
  expect(abasLidas).toEqual([]);                       // nenhuma readValues
  expect(fila[0]).toMatchObject({ aba: "SOCIAL_POSTS", operacao: "update", intervalo: "G42" });
});
test("o mesmo jogador curtindo 2x não soma curtida nem prestígio", async () => {
  expect((await curtir()).likes).toBe(4);
  expect((await curtir()).likes).toBe(4);
  expect(prestigioSomado).toBe(1);
});
test("jogador com 3 artistas curte 1x só (Review Focus 5)", async () => {
  // curtir como artista A, depois como B, depois como C, mesmo jogadorId
  expect(likesFinais).toBe(4);
  expect(curtidasNoD1).toBe(1);
});
test("comentar grava o comentário, soma 1 em analytics.comments e enfileira as duas cópias", async () => { /* append + update G */ });
test("story expirado apagado não volta na leitura seguinte (Review Focus 1)", async () => {
  expect(fila.find((i) => i.operacao === "delete")).toBeUndefined(); // nunca apagar linha
  expect((await lerPostsDoD1({})).itens.map((p) => p.id)).not.toContain("story-velho");
});
test("estado carregando/pausado recusa a escrita com 503 e não grava nada (Review Focus 4)", async () => {
  expect((await curtirControlador()).status).toBe(503);
  expect(curtidasNoD1).toBe(0);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-escrita-d1.test.ts`
Expected: FAIL — as escrituras ainda vão para a planilha

- [ ] **Step 3: Implementar as escritas no `socialDbService.ts` e desviar os 8 controllers**

- [ ] **Step 4: Rodar e ver passar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-escrita-d1.test.ts`
Expected: PASS (6 testes)

- [ ] **Step 5: Medir que a curtida parou de ler a aba inteira**

Acrescentar os cenários de escrita ao `CENARIOS` de `scripts/medir-custo-servidor.ts` (`POST /api/social/curtir` e
`POST /api/social/comentar`), rodar `--gravar` e registrar o par antes → depois no manual (Task 7).

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/socialDbService.ts backend/src/controllers/socialController.ts \
        scripts/medir-custo-servidor.ts scripts/social-escrita-d1.test.ts
git commit -m "feat(social): escritas no D1 com copia pela fila; curtida sem ler a aba inteira"
```

### Task 6: Contadores, seguidores calculados e os pesos ajustáveis

**Files:**
- Create: `backend/src/services/socialSeguidores.ts`
- Modify: `backend/src/services/socialDbService.ts` (contadores sobem junto com as escritas da Task 5)
- Modify: `backend/src/controllers/socialController.ts` (`getSocialPerfisController` devolve o número calculado)
- Modify: `backend/src/controllers/adminMigrarSocialD1Controller.ts` (`.../contadores` monta "desde sempre")
- Create: `src/components/Beta/BlocoPesosSeguidores.tsx`
- Modify: `src/routes/beta-admin.tsx` (bloco dos pesos)
- Modify: `src/routes/social.tsx:3126` (a frase da Config antiga — R8, só a frase)
- Test: `scripts/social-seguidores.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5; `lerOuMontar`, `TTL_CACHE_COMPARTILHADO_S`, `invalidarNoKv` de `./cacheKv`.
- Produces:
  - `export const PESOS_PADRAO = { P: 120, C: 15, M: 40, R: 60 } as const`
  - `export interface Pesos { P: number; C: number; M: number; R: number }`
  - `export function lerPesos(): Promise<Pesos>` — campo `socialPesos` do KV `home-config`; ausente, incompleto,
    não numérico ou negativo cai em `PESOS_PADRAO` **por campo** (R12)
  - `export function definirPesos(p: Pesos): Promise<void>`
  - `export function seguidoresDoPerfil(c: { posts: number; curtidas: number; comentarios: number; reposts: number }, p: Pesos): number`
  - `export function formatarSeguidores(n: number): string` — até 9.999 por extenso com ponto de milhar
    (`"9.999"`), depois `"12,4 mil"`, depois `"1,2 mi"` (spec 5.6.6)
  - `export function montarContadoresDesdeSempre(): Promise<{ perfis: number }>`
  - `export function seguindoDoPerfil(digitado: number, reais: number): number`
  - `PerfilSocialApi.seguidores` passa a ser o calculado para artista e o `seguidores_fixo` para perfil de mídia

**Regras:** os contadores **só crescem** — excluir post, descurtir ou apagar comentário **não** diminui (spec
5.6.6). O exemplo do spec é o teste: 48 posts, 900 curtidas, 210 comentários, 30 reposts →
`5.760 + 13.500 + 8.400 + 1.800 = 29.460` → `"29,4 mil"`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// scripts/social-seguidores.test.ts
test("o exemplo do spec 5.6.6 dá 29.460 e aparece como '29,4 mil'", () => {
  const n = seguidoresDoPerfil({ posts: 48, curtidas: 900, comentarios: 210, reposts: 30 }, PESOS_PADRAO);
  expect(n).toBe(29_460);
  expect(formatarSeguidores(n)).toBe("29,4 mil");
});
test("faixas de exibição", () => {
  expect(formatarSeguidores(0)).toBe("0");
  expect(formatarSeguidores(9_999)).toBe("9.999");
  expect(formatarSeguidores(10_000)).toBe("10 mil");
  expect(formatarSeguidores(1_234_567)).toBe("1,2 mi");
});
test("contador só cresce: excluir post e descurtir não baixam", async () => { /* R13 */ });
test("perfil de mídia continua com o número da planilha", async () => {
  expect((await lerPerfisDoD1()).find((p) => p.artista === "Pitchfork")!.seguidores).toBe(10_000_000);
});
test("pesos tortos no KV caem no padrão, campo por campo", async () => {
  // { P: "x", C: 20 } -> { P: 120, C: 20, M: 40, R: 60 }
});
test("seguindo = digitado + quantos aquele perfil segue de verdade", async () => {
  expect(seguindoDoPerfil(210, 3)).toBe(213);
});
test("contadores desde sempre: posts, analytics.likes e comentários do histórico", async () => { /* 5.6.6 */ });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores.test.ts`
Expected: FAIL — `socialSeguidores` não existe

- [ ] **Step 3: Implementar `socialSeguidores.ts` e a subida dos contadores nas escritas da Task 5**

A subida vai **dentro do mesmo `d.batch`** de cada escrita (ponto único, aprendizado 4 da fase D): post publicado
soma em `posts`, curtida em `curtidas` do **dono do post**, comentário em `comentarios`, repost em `reposts`
(Task 10). Nada de contador fora do batch da ação.

- [ ] **Step 4: Rodar e ver passar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores.test.ts`
Expected: PASS (7 testes)

- [ ] **Step 5: `POST /api/admin/social-d1/contadores`** que monta os contadores "desde sempre" a partir do que já
está no D1 (posts, `analytics.likes`, comentários; reposts começam em 0 porque não existiam), só admin, e aparece no
`.../status`.

- [ ] **Step 6: Bloco dos pesos em `/beta-admin`**

`BlocoPesosSeguidores.tsx`: 4 campos numéricos, botão Salvar, e **prévia** recalculada com os contadores de um
perfil real escolhido na lista ("Nova Valente: 29,4 mil → 31,2 mil") **antes** de salvar. Campos com 44 px de alvo,
tokens de cor, `useIsAdmin()`. Salvar chama `POST /api/admin/social-pesos` (só admin) e invalida a chave no KV.

- [ ] **Step 7: Trocar a frase da Config antiga (R8)**

`src/routes/social.tsx:3126`: *"Seguidores: calculados automaticamente pela coluna G da aba SOCIAL_PERFIS. Atual: N"*
→ *"Seguidores: calculados pelo uso real do perfil (posts, curtidas, comentários e reposts). Atual: N"*. **Só o
texto dessa caixa** — nenhuma classe, nenhum tamanho, nenhum outro trecho do arquivo.

- [ ] **Step 8: `tsc` limpo, catracas de cor e de toque, commit**

```bash
bun scripts/cor-sem-token.ts --conferir
git add backend/src/services/socialSeguidores.ts backend/src/services/socialDbService.ts \
        backend/src/controllers/socialController.ts backend/src/controllers/adminMigrarSocialD1Controller.ts \
        src/components/Beta/BlocoPesosSeguidores.tsx src/routes/beta-admin.tsx src/routes/social.tsx \
        scripts/social-seguidores.test.ts
git commit -m "feat(social): seguidores calculados, contadores que so crescem e pesos ajustaveis sem publicar"
```

### Task 7: Fechamento da E1 — medir, tetos e a exceção nomeada

**Files:**
- Create: `scripts/navegador/tetos-4.mjs`, `scripts/navegador/tetos-4.json`
- Modify: `scripts/navegador/anterior-igual.mjs` (exceção nomeada `seguidores-formula`, R8)
- Modify: `scripts/navegador/custo-servidor.json` (regravar)
- Modify: `scripts/conferir-tv.sh` (etapas novas)
- Modify: `docs/beta-fundacoes.md` (seção "Fase 4 — Entrega E1")
- Test: `scripts/tetos-4.test.ts`

**Interfaces:**
- Consumes: todas as tasks da E1.
- Produces: `tetos-4.json` no molde do `tetos-2-3.json` (`base`, `pedidosBase`, `tetoFixo`, `teto`, `desdeTask`,
  `cenario`), com os cenários `/social`, `/social#rolar-3-paginas` e `/social/perfil/<artista>`.

- [ ] **Step 1: Regravar o custo e conferir que nenhuma rota piorou**

Run: `bun scripts/medir-custo-servidor.ts --rota /api/social && bun scripts/medir-custo-servidor.ts --conferir`
Expected: `/social` com **0 chamadas ao Google** no estado `on` e nenhuma outra rota acima do gravado.

- [ ] **Step 2: Criar `tetos-4.mjs` + `tetos-4.json` com a base medida na versão anterior (`:8798`)**

Teto do Beta = pedidos da tela equivalente de hoje **+ 2** (mesma regra da 2+3). Cenário `rolar-3-paginas` mede o
**uso repetido** (armadilha I2 da 2+3): rolar o feed 3 páginas não pode refazer os pedidos da abertura.

- [ ] **Step 3: Exceção nomeada no `anterior-igual`**

Exceção `seguidores-formula`: na versão anterior, só nas caixas marcadas `[data-seguidores]`, diferença de pixel é
aceita **com o motivo escrito no próprio roteiro** e o número do Ruling (R8). Qualquer diferença **fora** dessas
caixas continua reprovando. Marcar as caixas em `social.tsx` com `data-seguidores` (atributo, não classe — não muda
pixel).

- [ ] **Step 4: Prova da exceção nos dois sentidos (Global Constraint 12)**

Acrescentar a `scripts/navegador/anterior-igual-prova.mjs`: (a) diferença **dentro** de `[data-seguidores]` passa;
(b) diferença de 1 px **fora** dela reprova; (c) a exceção que não ocorreu numa rodada **avisa** (como o
`tv-beta-auditoria.mjs` faz), para ninguém esquecer de removê-la quando a fase 6 chegar.

- [ ] **Step 5: Acrescentar as etapas ao `conferir-tv.sh`**

`tetos de pedidos 4`, `testes dos tetos 4`, e os testes das Tasks 1–6 (`social-*.test.ts`) na lista de isolados.
Conferir que `conferir-tv.sh` **reprova** roteiro ausente da lista (a peneira da 1d.2 já faz isso).

- [ ] **Step 6: Conferência completa e manual**

Run (solto, ~65 min): `setsid nohup bash scripts/conferir-tv.sh > /tmp/claude-0/s/933868245220/scratchpad/conferir-e1.log 2>&1 &`
Expected: TUDO OK. Escrever em `docs/beta-fundacoes.md` a seção "Fase 4 — Entrega E1": mapa dos arquivos, tabela
antes → depois por rota, as regras que a E1 fixou, como rodar a conferência e os limites conhecidos.

- [ ] **Step 7: Commit e pedir o OK do dono para a E2**

```bash
git add scripts/navegador/tetos-4.mjs scripts/navegador/tetos-4.json scripts/navegador/anterior-igual.mjs \
        scripts/navegador/anterior-igual-prova.mjs scripts/navegador/custo-servidor.json scripts/conferir-tv.sh \
        scripts/tetos-4.test.ts docs/beta-fundacoes.md
git commit -m "chore(social): fechamento da E1 — tetos, excecao nomeada dos seguidores e manual"
```

## Entrega E2 — Feed e perfis no Beta

A tela nova vive em `src/components/Social/beta/`; `src/routes/social.tsx` só ganha o desvio por `useBeta()` no
topo (como `charts.tsx:92-112`) e fica **intocado** no resto — menos a frase da Config (R8, Task 6) e a paginação
da Task 4.

### Task 8: Peças antigas reaproveitadas — extrair e corrigir (R3)

**Files:**
- Create: `src/components/Social/TikTokViewer.tsx` (mover `TikTokFeedViewer` de `social.tsx:260`, **verbatim**)
- Create: `src/components/Social/StoriesViewer.tsx` (mover o visualizador de story de `social.tsx:3309+`, verbatim)
- Modify: `src/components/Social/SocialPostComposer.tsx` (toque e voltar)
- Modify: `src/routes/social.tsx` (passa a importar as duas peças)
- Test: `scripts/navegador/social-pecas-antigas.mjs` (roteiro novo)

**Interfaces:**
- Produces:
  - `export function TikTokViewer(props: { ids: string[]; startIndex: number; posts: PostSocialApi[]; onClose: () => void }): JSX.Element` — mesmas props que `TikTokFeedViewer` recebe hoje
  - `export function StoriesViewer(props: { grupo: GrupoStory; onClose: () => void; onExcluir?: (id: string) => void }): JSX.Element`
  - `export interface GrupoStory { autor: string; handle?: string; avatar?: string; posts: PostSocialApi[] }`
  - As duas usam `useHistoryOverlay` (hoje são camadas sem entrada própria no histórico)

**O que corrigir (só visual / toque / voltar — R3):** alvo de 44 px em X, setas, pontos e botões de ação; contraste
AA com cor em hex (para a auditoria poder medir); texto que **quebra** em vez de cortar com "…"; cada camada com
entrada própria no histórico, e **um voltar a mais cai na tela anterior** em cada caminho de fechar. Nada de envio,
gravação, rota ou dado.

- [ ] **Step 1: Mover as duas peças verbatim e provar que nada mudou de pixel**

Run: `bun run build` (servidores parados) e depois
`env ETAPA=social-extracao ANTES="$BASE_ANTERIOR" ROTAS="/social" node scripts/navegador/anterior-igual.mjs`
Expected: 0 diferença — a extração é mecânica, qualquer pixel diferente aqui é erro de cópia.

- [ ] **Step 2: Commit da extração, antes de qualquer correção**

```bash
git commit -am "refactor(social): extrair TikTokViewer e StoriesViewer sem mudar um pixel"
```

- [ ] **Step 3: Escrever o roteiro que falha**

`scripts/navegador/social-pecas-antigas.mjs`, nas **duas versões** (`VERSAO=beta` e sem), em 320/390/1300: todo
botão das três peças com alvo **efetivo** ≥ 44 px (`elementFromPoint`, como o `tv-beta-auditoria.mjs`), contraste
AA, nenhum "…", e para cada caminho de fechar (X, seta, fundo, Esc, voltar) **um voltar a mais vai para a tela
anterior**.
Expected: FAIL nos alvos e no "um voltar a mais" (as camadas não têm entrada própria hoje).

- [ ] **Step 4: Corrigir as três peças**

- [ ] **Step 5: Rodar o roteiro e a auditoria padrão**

Run: `node scripts/navegador/social-pecas-antigas.mjs && node scripts/navegador/tv-beta-auditoria.mjs`
Expected: PASS, **sem exceção nova** (Global Constraint 12).

- [ ] **Step 6: `anterior-igual` de novo e commit**

Expected: 0 diferença fora de `[data-seguidores]`.

**Ruling R14 (as correções da R3 saem em duas camadas).** As peças antigas são as MESMAS nas duas versões, então
toda correção visual nelas mudaria o pixel da versão anterior, que a restrição 3 proíbe sem exceção nomeada. Por
isso:

- **Invisível, vale nas duas versões:** alvo de toque efetivo (área de toque por `::after`/`inset` negativo, que
  não muda desenho nenhum) e a entrada própria no histórico para o voltar. `anterior-igual` continua em 0.
- **Visível (contraste em hex e texto que quebra em vez de cortar), só no Beta por enquanto:** cada peça extraída
  recebe `visual?: "antigo" | "beta"` (padrão `"antigo"`), e só o caminho Beta passa `"beta"`. A versão anterior
  continua desenhada como hoje, pixel a pixel.
- O dono vê as capturas antes/depois no fechamento da entrega e decide se a versão anterior também recebe o
  desenho corrigido — se receber, aí sim entra uma terceira exceção nomeada no `anterior-igual`, com o número
  deste Ruling. O prop `visual` morre na fase 6, junto com a versão anterior.

Se alguma correção de toque mudar desenho mesmo com a técnica de área de toque, parar e avisar.

```bash
git commit -am "fix(social): toque de 44 px, contraste e voltar nas pecas antigas (composer, TikTok, Stories)"
```

### Task 9: Casca da tela nova do Social (5.6.1, 5.6.4 topo)

**Files:**
- Create: `src/components/Social/beta/SocialBeta.tsx`
- Create: `src/components/Social/beta/FolhaInteragirComo.tsx`
- Create: `src/components/Social/beta/FolhaRedes.tsx`
- Modify: `src/routes/social.tsx` (desvio `if (beta) return <Suspense fallback={<EsqueletoTela …/>}><SocialBeta …/></Suspense>`)
- Modify: `src/lib/casca/fileiras.ts` (`ITENS_SOCIAL`: Feed · Vídeos · Tá na Mídia · Imprensa · Perfis; **Config sai**)
- Create: `src/lib/social/abas.ts` (lógica pura das abas e do filtro de rede)
- Test: `scripts/social-abas.test.ts`, `scripts/navegador/social-4.mjs` (roteiro da fase, cresce nas tasks seguintes)

**Interfaces:**
- Consumes: `ScrollRow`, `EsqueletoTela`, `useHistoryOverlay`, `useJogador`, `useIsAdmin`, `ESTILO_TELA_FIXA`,
  `conferirLayoutLargo`; `interagirComoOpcoes` (a mesma lista de hoje, `social.tsx:926`) — **extrair** para
  `src/lib/social/interagirComo.ts` e as duas versões usarem a mesma.
- Produces:
  - `export const ABAS_SOCIAL_BETA = ["Feed", "Videos", "Midia", "Perfis"] as const` (Imprensa é link, R11)
  - `export type AbaSocialBeta = (typeof ABAS_SOCIAL_BETA)[number]`
  - `export const REDES = ["Todas", "Instagram", "Twitter", "TikTok"] as const`
  - `export function abaDaUrl(s: Record<string, unknown>): AbaSocialBeta`
  - `export function redeSalvaDoAparelho(): (typeof REDES)[number]` / `export function salvarRede(r): void`
  - `<SocialBeta aba={…} postId={…} artist={…} />`

**Desenho (protótipo `social()`):** título "Social"; logo abaixo, a linha `(foto) Interagindo como  Nova Valente ›`
ocupando a largura, e **ao lado** o botão `Redes ▾` (só na aba Feed), que abre a folha Todas · Instagram · Twitter ·
TikTok; embaixo, a fileira de abas. A escolha do "Interagindo como" **fica salva no aparelho** (5.6.1) e vale para
curtir, comentar, repostar, seguir e postar.

- [ ] **Step 1: Teste da lógica pura que falha**

```ts
// scripts/social-abas.test.ts
test("aba da URL: valor conhecido vale, desconhecido cai em Feed", () => {
  expect(abaDaUrl({ aba: "Videos" })).toBe("Videos");
  expect(abaDaUrl({ aba: "Settings" })).toBe("Feed"); // Config saiu (5.6)
  expect(abaDaUrl({})).toBe("Feed");
});
test("Imprensa não é aba do Social: não entra em ABAS_SOCIAL_BETA (R11)", () => {
  expect(ABAS_SOCIAL_BETA).not.toContain("Imprensa");
});
test("rede salva no aparelho sobrevive e valor torto cai em Todas", () => { /* localStorage */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-abas.test.ts`

- [ ] **Step 3: Escrever `src/lib/social/abas.ts`, `interagirComo.ts` e as 3 peças de tela**

Fileira de abas em `ScrollRow` com `IndicadorPilula`/`RotuloPilula` (mesmo movimento das outras telas do Beta);
item de aba com texto **inteiro**. As duas folhas são `useHistoryOverlay`. A linha "Interagindo como" tem alvo de
44 px e o nome com `truncate` + `min-w-0` (é botão com texto, regra permanente de botão com texto do `CLAUDE.md`).

- [ ] **Step 4: Trocar `ITENS_SOCIAL` em `src/lib/casca/fileiras.ts`**

`Feed · Vídeos · Tá na Mídia · Imprensa · Perfis` (Imprensa aponta para `/acervo`, R11). `itemSelecionado` passa a
devolver a aba certa quando o caminho é `/social` (hoje devolve sempre `"imprensa"`, `fileiras.ts:37`) —
`scripts/casca-abas.test.ts` cresce com isso.

- [ ] **Step 5: Roteiro `social-4.mjs` (casca)**

Abrir `/social` no Beta em 320/390/1300: título, a linha "Interagindo como", `Redes ▾` só na aba Feed, as 5
pílulas com o texto **inteiro** (nenhum "…"), `conferirLayoutLargo(page, { tela: "social" })` em 768/1300/1893, e
`EsqueletoTela` visível antes do dado (regra 1 do `percepcao-d.mjs`). Acrescentar `/social` à lista `TELAS` do
`percepcao-d.mjs`.

- [ ] **Step 6: Catracas, roteiro e commit**

```bash
bun scripts/suspense-vazio.ts --conferir && bun scripts/cor-sem-token.ts --conferir
node scripts/navegador/social-4.mjs
git add src/components/Social/beta src/lib/social src/routes/social.tsx src/lib/casca/fileiras.ts \
        scripts/social-abas.test.ts scripts/navegador/social-4.mjs scripts/navegador/percepcao-d.mjs
git commit -m "feat(social): casca da tela nova (Interagindo como, Redes, 5 abas)"
```

### Task 10: Feed (5.6.4)

**Files:**
- Create: `src/components/Social/beta/FeedBeta.tsx`, `PostCard.tsx`, `FileiraStories.tsx`
- Create: `src/lib/social/feed.ts` (lógica pura: ordem, páginas, linha de repost)
- Test: `scripts/social-feed.test.ts`; roteiro: `scripts/navegador/social-4.mjs` (bloco `feed`)

**Interfaces:**
- Consumes: Task 4 (`api.listarPostsSocial` com cursor), Task 8 (`TikTokViewer`, `StoriesViewer`), Task 9.
- Produces:
  - `export function paginasEmLista(paginas: { itens: PostSocialApi[] }[]): PostSocialApi[]` (junta sem repetir id)
  - `export function linhaDeRepost(reposts: { artista: string; data_ms: number }[]): { texto: string; mais: number } | null`
    — "🔁 Kai Moreau repostou · há 3 min" e `+N` quando vários (5.6.5)
  - `<FeedBeta rede={…} interagindoComo={…} />`

**Desenho: spec 5.6.4** ("Feed", até "Ordem") e `social()` do protótipo. Decisões que o spec não fixa:
**Compartilhar** (hoje botão morto) copia o link `?postId=` do post e mostra o toast de hoje; o ⋯ é `ActionSheet`
(editar/excluir para o dono, excluir para admin, copiar link — destrutiva em vermelho e por último); o carrossel de
até 10 fotos, a música anexada do Twitter e os posts **Blackout** reaproveitam o que o `social.tsx` já desenha.

- [ ] **Step 1: Teste da lógica pura que falha**

```ts
// scripts/social-feed.test.ts
test("páginas viram uma lista só, sem id repetido", () => { /* 3 páginas com sobreposição */ });
test("linha de repost mostra o mais recente e +N", () => {
  expect(linhaDeRepost([{ artista: "Kai", data_ms: 3 }, { artista: "Íris", data_ms: 1 }]))
    .toEqual({ texto: "Kai repostou", mais: 1 });
});
test("sem repost, sem linha", () => expect(linhaDeRepost([])).toBeNull());
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-feed.test.ts`

- [ ] **Step 3: Escrever `feed.ts`, `FeedBeta.tsx`, `PostCard.tsx`, `FileiraStories.tsx`**

- [ ] **Step 4: Rodar e ver passar**

- [ ] **Step 5: Bloco `feed` do roteiro**

Rolar o feed pede a 2ª e a 3ª página (e **não** refaz os pedidos da abertura — teto do cenário `rolar-3-paginas`,
Task 7); o filtro `Redes ▾` muda a lista; Compartilhar copia o link; o ⋯ abre e **um voltar a mais** cai na tela
anterior; o card de TikTok abre o visualizador em tela cheia e o voltar fecha **só** ele.

- [ ] **Step 6: Tetos, auditoria e commit**

```bash
node scripts/navegador/tetos-4.mjs && node scripts/navegador/tv-beta-auditoria.mjs
git commit -am "feat(social): Feed do Beta com stories, paginacao, Compartilhar e menu do post"
```

### Task 11: Repostar e Seguir (5.6.5)

**Files:**
- Modify: `backend/src/controllers/socialController.ts` (2 rotas novas)
- Modify: `backend/src/services/socialDbService.ts` (`repostar`, `desfazerRepost`, `seguir`, `deixarDeSeguir`)
- Modify: `backend/src/routes/api.ts`
- Modify: `src/lib/api.ts`, `src/components/Social/beta/PostCard.tsx`
- Test: `scripts/social-repost-seguir.test.ts`

**Interfaces:**
- Produces:
  - `POST /api/social/repostar` `{ postId, artista, rede }` → `{ ok, reposts, repostou }` (tocar de novo desfaz)
  - `POST /api/social/seguir` `{ artista, rede, artistaSeguido }` → `{ ok, seguindo }`
  - `export function repostar(a: { postId; artista; rede; jogadorId }): Promise<{ reposts: number; repostou: boolean }>`
  - `export function seguir(a: { artista; rede; artistaSeguido }): Promise<{ seguindo: boolean }>`

**Regras:** quem reposta/segue é o **artista** do "Interagindo como", numa rede. **Perfil de mídia não segue
ninguém** (5.6.5) — a rota recusa com 400. Um artista reposta um post **uma vez**; tocar de novo desfaz e o post
volta para a posição da atividade anterior (`ultima_atividade_ms` recalculado como `MAX(data_ms, maior repost
restante)`). O contador mostra o número **real**. Notificação para o dono do post (mesmo mecanismo da curtida).
**Prestígio desligado (R9):** a chave `repost` é consultada em `somarPrestigio` com a trava de **1 por jogador por
post**, mas a aba Prestígio entrega sem a linha — então nada é somado.

- [ ] **Step 1: Teste que falha**

```ts
test("repostar sobe o post no feed por atividade e desfazer devolve a posição", async () => { /* R7 */ });
test("o mesmo artista reposta uma vez; tocar de novo desfaz", async () => { /* reposts 1 -> 0 */ });
test("jogador com 3 artistas: 3 reposts contam 3, mas prestígio no máximo 1 (R9, Review Focus 5)", async () => {
  // com a chave `repost` LIGADA no falso, para provar a trava
  expect(reposts).toBe(3);
  expect(prestigioSomado).toBe(1);
});
test("prestígio entregue DESLIGADO: sem a linha na aba Prestígio, nada é somado (R9)", async () => {
  expect(prestigioSomado).toBe(0);
});
test("perfil de mídia não pode seguir (5.6.5)", async () => expect((await seguirComoMidia()).status).toBe(400));
test("seguir é salvo e sobrevive ao recarregar (hoje é só visual)", async () => { /* social_segue */ });
test("repost sobe o contador de reposts do DONO do post", async () => { /* R = 60 */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `bash scripts/rodar-testes-isolados.sh scripts/social-repost-seguir.test.ts`

- [ ] **Step 3: Implementar as duas rotas, as escritas e os botões no `PostCard`**

- [ ] **Step 4: Rodar e ver passar**

- [ ] **Step 5: Bloco `repost` do roteiro** — repostar sobe o post, a linha "🔁 … repostou · há …" aparece,
desfazer devolve a posição, e o botão tem 44 px.

- [ ] **Step 6: Commit**

```bash
git commit -am "feat(social): Repostar e Seguir salvos no D1 (prestigio do repost entregue desligado)"
```

### Task 12: Aba Vídeos (5.6.4)

**Files:**
- Create: `src/components/Social/beta/AbaVideos.tsx`
- Test: bloco `videos` de `scripts/navegador/social-4.mjs`

**Interfaces:**
- Consumes: `TikTokViewer` (Task 8), `api.listarPostsSocial({ rede: "TikTok", limite: 20, cursor })`.

**Desenho: spec 5.6.4** ("Vídeos"). É o `TikTokViewer` da Task 8, agora como aba — não há visualizador novo.

- [ ] **Step 1: Escrever o bloco `videos` do roteiro (falha)** — um vídeo por tela, deslizar troca de vídeo, o
voltar fecha a aba e cai na tela anterior, alvos de 44 px na lateral, `ESTILO_TELA_FIXA` (a lateral do computador
continua visível).
- [ ] **Step 2: Rodar e ver falhar** — `node scripts/navegador/social-4.mjs`
- [ ] **Step 3: Escrever `AbaVideos.tsx`**
- [ ] **Step 4: Rodar e ver passar** + `conferirLayoutLargo`
- [ ] **Step 5: Commit** — `git commit -am "feat(social): aba Videos com os TikToks em tela cheia"`

### Task 13: Página de perfil única por artista (5.6.2)

**Files:**
- Create: `src/routes/social_.perfil.$artista.tsx` (o `_` tira a tela de dentro do layout `/social`, que não tem `<Outlet />`; a URL continua `/social/perfil/$artista`, como `premiacoes_.indicar.tsx` → `/premiacoes/indicar`)
- Create: `src/components/Social/beta/PaginaPerfil.tsx`, `AbasDoPerfil.tsx`, `SigaTambem.tsx`
- Create: `src/lib/social/perfil.ts` (lógica pura das abas que passam a funcionar)
- Modify: `backend/src/controllers/socialController.ts` (`GET /api/social/perfil?artista=&rede=`)
- Test: `scripts/social-perfil.test.ts`; bloco `perfil` de `scripts/navegador/social-4.mjs`

**Interfaces:**
- Produces:
  - Rota `/social/perfil/$artista?rede=Instagram|Twitter|TikTok` (arquivo `social_.perfil.$artista.tsx`)
  - `GET /api/social/perfil?artista=&rede=` → `{ perfil, contagens: { posts, seguidores, seguindo }, segue: boolean }`
  - `export function postsDaAba(aba: AbaPerfil, posts: PostSocialApi[], perfil: PerfilSocialApi): PostSocialApi[]`
  - `export type AbaPerfil = "Posts" | "Reels" | "Marcados" | "Respostas" | "Midia" | "Curtidas" | "Videos" | "Curtidos"`

**Desenho e conteúdo das abas: spec 5.6.2 inteira** (a tabela "Aba | Conteúdo" é o contrato das 5 abas que hoje
não funcionam) e `pages.socialPerfil` do protótipo. Pontos de atenção que o spec deixa implícitos: trocar de rede
**não navega** (só muda o `?rede=`, a tela não remonta); **Mensagem sai**; Curtidas/Curtidos só mostram curtida com
artista+rede, então começam da virada (R13).

- [ ] **Step 1: Teste da lógica pura que falha**

```ts
// scripts/social-perfil.test.ts
test("Reels: só Instagram com media_tipo video", () => { /* 5.6.2 */ });
test("Marcados: cita @handle em QUALQUER rede, e não casa @handle2", () => {
  // "@nova" não pode casar "@novavalente" — fronteira de palavra
});
test("Mídia (TW): só Twitter com mídia", () => { /* ignora post sem media_url */ });
test("Curtidas: só curtidas com artista+rede (as antigas, sem artista, ficam de fora — R13)", () => { /* */ });
test("Respostas (TW): comentários com o @ do artista", () => { /* */ });
test("rede inicial: a do post de origem; sem ela, a primeira configurada", () => { /* 5.6.2 */ });
test("perfil sem nenhuma rede configurada não quebra a página (Review Focus 3)", () => { /* */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-perfil.test.ts`
- [ ] **Step 3: Escrever `perfil.ts`, a rota e as 3 peças de tela**
- [ ] **Step 4: Rodar e ver passar**
- [ ] **Step 5: Bloco `perfil` do roteiro** — trocar de rede **sem** navegar (a URL muda o `?rede=`, a tela não
pisca), Seguir/Seguindo que sobrevive ao recarregar, as 8 abas com conteúdo, "Mensagem" **ausente**, `Siga também`
rolando, `conferirLayoutLargo`, e **um voltar a mais** caindo na tela anterior vindo de um post do Feed.
- [ ] **Step 6: Tetos (`/social/perfil/<artista>`), auditoria e commit**

```bash
git commit -am "feat(social): pagina de perfil unica por artista, com as abas que hoje nao funcionam"
```

### Task 14: Abas Tá na Mídia e Perfis (5.6.4)

**Files:**
- Create: `src/components/Social/beta/AbaMidia.tsx`, `src/components/Social/beta/AbaPerfis.tsx`
- Modify: `src/lib/social/perfil.ts` (busca sem acento)
- Test: `scripts/social-perfis-busca.test.ts`; blocos `midia` e `perfis` de `scripts/navegador/social-4.mjs`

**Interfaces:**
- Consumes: `api.listarPerfisSocial()`, `ehPerfilDeMidia` (Task 1), `formatarSeguidores` (Task 6), Task 13 (destino).
- Produces:
  - `export function buscarPerfis(termo: string, perfis: PerfilSocialApi[]): PerfilSocialApi[]` — casa **nome ou @**,
    sem acento e sem caixa (o mesmo critério do `ArtistaParticipanteInput`, já no app)
  - `<AbaMidia />` e `<AbaPerfis />`

**Desenho: spec 5.6.4** ("Tá na Mídia" e "Perfis") e `social()` do protótipo. **Tá na Mídia** é a grade dos perfis de
mídia compartilhados, como hoje, com "Interagir como" em cada card; **Perfis** é o botão "Configurar meus perfis"
(Task 15) + busca por nome ou @ + lista de artistas, cada um abrindo `/social/perfil/$artista`.

- [ ] **Step 1: Teste da busca que falha**

```ts
// scripts/social-perfis-busca.test.ts
test("busca casa nome e @, sem acento e sem caixa", () => {
  expect(buscarPerfis("iris", perfis).map((p) => p.artista)).toEqual(["Íris Sol"]);
  expect(buscarPerfis("@NOVA", perfis).map((p) => p.artista)).toEqual(["Nova Valente"]);
});
test("termo vazio devolve a lista inteira, uma linha por artista (não por rede)", () => {
  expect(buscarPerfis("", perfis).length).toBe(3);
});
test("Tá na Mídia só traz perfil de mídia; Perfis só traz artista", () => {
  expect(perfis.filter(ehPerfilDeMidia).map((p) => p.artista)).toEqual(["Pitchfork"]);
});
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-perfis-busca.test.ts`
- [ ] **Step 3: Escrever `buscarPerfis`, `AbaMidia.tsx` e `AbaPerfis.tsx`**
- [ ] **Step 4: Rodar e ver passar**
- [ ] **Step 5: Blocos `midia` e `perfis` do roteiro** — a grade da Mídia com alvo de 44 px e "Interagir como"
trocando quem interage; a busca filtrando ao digitar; tocar num artista abre o perfil e **um voltar** volta para a
lista; `conferirLayoutLargo` nas duas abas.
- [ ] **Step 6: Commit** — `git commit -am "feat(social): abas Ta na Midia e Perfis"`

### Task 15: Configurar meus perfis (5.6.3)

**Files:**
- Create: `src/routes/social_.perfis.tsx` (tela única; mesmo motivo do `_` acima), `src/components/Social/beta/ConfigurarPerfis.tsx`
- Modify: `backend/src/controllers/socialController.ts` (`saveSocialPerfilController`: `seguindo_digitado` pedido na criação)
- Modify: `src/components/MeuImperio/*` (linha "Configurar meus perfis ›")
- Test: `scripts/social-configurar-perfis.test.ts`; bloco `config` de `scripts/navegador/social-4.mjs`

**Desenho: spec 5.6.3** e `pages.meuPerfilSocial` do protótipo. Três caminhos de entrada (Perfis, página do
perfil, Meu Império) abrem a **mesma** tela. "Não configurado" usa `text-queda` (token, não vermelho solto); o
recorte de foto em círculo e o "Usar original" são os de hoje.

**Ruling R20 (entrada no histórico do recorte de imagem).** O construtor da E2 achou que o modal de recorte
(`useImageCrop`) é camada por cima **sem** entrada própria no histórico — gap real contra a regra permanente do
`CLAUDE.md` e contra o texto da Task 8. Mas o hook é compartilhado por 8+ telas da versão antiga
(`Tours/CreateTourSheet`, `Lancamento/beta/useEditorLancamento`, `EmpirePlay/Gestao`, `BannersManager`,
`EditModal`, `__root`, `social.tsx`, `SocialPostComposer`), e `docs/beta-fundacoes.md` ("Limites conhecidos")
proíbe misturar `useHistoryOverlay` com camada antiga sem migrá-la antes. Por isso o conserto é desta task, e
opt-in: `useImageCrop` ganha `historico?: boolean` (padrão **`false`**, que deixa todas as telas de hoje
exatamente como são) e só os caminhos do Beta passam `true` — esta tela e o `SocialPostComposer` com
`visual="beta"`. Estender à versão anterior é decisão do dono no fechamento, junto com o balde visível da R14.
O bloco `config` do roteiro prova os dois sentidos: com o recorte aberto, **um voltar fecha só o recorte** e o
seguinte fecha a tela; e uma tela antiga qualquer (`EditModal`) continua fechando como hoje, porque o padrão é
`false`.

- [ ] **Step 1: Teste que falha**

```ts
test("chave ligada por padrão só para quem não personalizou", () => { /* 3 redes iguais -> true */ });
test("ligar a chave copia foto e bio da rede atual para as 3", () => { /* */ });
test("rede sem perfil é 'Não configurado'", () => { /* */ });
test("seguindo digitado é pedido na criação e preservado na edição", async () => { /* coluna H */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-configurar-perfis.test.ts`
- [ ] **Step 3: Escrever a tela, a rota e o ajuste do controller**
- [ ] **Step 4: Rodar e ver passar**
- [ ] **Step 5: Bloco `config` do roteiro** — os 3 caminhos de entrada abrem a mesma tela, a chave liga/desliga,
"Não configurado" em vermelho com contraste AA, Salvar com 44 px, e o voltar cai na tela anterior em cada caminho.
- [ ] **Step 6: Commit** — `git commit -am "feat(social): tela unica de Configurar meus perfis"`

## Entrega E3 — Imprensa

A Imprensa **continua sendo a rota `/acervo`** (R11), que no Beta já se chama "Imprensa"
(`src/routes/acervo.tsx:233`). O que muda: a fileira ganha **News** na frente, a News **sai** do `/social`, e a
fileira vira `ScrollRow` no Beta.

### Task 16: Imprensa com a fileira completa e a News vinda do Social

**Files:**
- Modify: `src/routes/acervo.tsx` (fileira `ScrollRow` no Beta com 6 itens; a versão anterior fica com os 5 botões de hoje, intocada)
- Create: `src/components/Social/beta/AbaNews.tsx` (a News de hoje, vinda do `social.tsx`)
- Create: `src/lib/social/imprensa.ts` (lógica pura: aba da URL, destino de um `?postId=` que é News)
- Modify: `src/routes/social.tsx` (o Beta deixa de ter a aba News; a versão anterior **continua com ela**)
- Modify: `src/lib/casca/fileiras.ts` (`itemSelecionado` marca a aba certa da Imprensa)
- Test: `scripts/social-imprensa.test.ts`; `scripts/navegador/imprensa-4.mjs`

**Interfaces:**
- Produces:
  - `export const ABAS_IMPRENSA = ["News", "Revistas", "Entrevistas", "Forbes", "Metacritic", "Empirefork"] as const`
  - `export function abaImprensaDaUrl(s: Record<string, unknown>): (typeof ABAS_IMPRENSA)[number]` (padrão `"News"`)
  - `export function destinoDoPostId(id: string, ehNews: boolean): { to: string; search: Record<string, string> }`
  - `<AbaNews />` — matérias, "Publicar notícia" e ⋯ para quem tem permissão

**Regras:**
- **Nada do que aparece hoje pode sumir** — o conteúdo de cada aba está no spec 5.6.4 ("Imprensa") e já existe
  inteiro no `acervo.tsx`; esta task **move a fileira**, não reescreve conteúdo.
- **Notícias que vêm das ações de turnê continuam abrindo os comentários da turnê** (spec 5.6.4; é o
  `handleComentarNews` de `social.tsx:1278`, que vem junto com a aba).
- **Link antigo não pode quebrar:** `/social?postId=<id de News>` (o sino e o Início mandam isso) tem de **abrir a
  matéria na Imprensa** no Beta. `destinoDoPostId` decide; na versão anterior o comportamento de hoje fica.
- **Tá na Mídia continua separada** (perfis de mídia que postam no feed); a Imprensa é o lugar de **ler** (5.6.4).

- [ ] **Step 1: Teste que falha**

```ts
// scripts/social-imprensa.test.ts
test("as 6 abas, News na frente e padrão News", () => {
  expect(ABAS_IMPRENSA[0]).toBe("News");
  expect(abaImprensaDaUrl({})).toBe("News");
  expect(abaImprensaDaUrl({ aba: "Metacritic" })).toBe("Metacritic");
  expect(abaImprensaDaUrl({ aba: "Settings" })).toBe("News");
});
test("postId de News no Beta vai para a Imprensa; de post comum fica no Social", () => {
  expect(destinoDoPostId("n-1", true)).toEqual({ to: "/acervo", search: { aba: "News", postId: "n-1" } });
  expect(destinoDoPostId("p-1", false)).toEqual({ to: "/social", search: { postId: "p-1" } });
});
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-imprensa.test.ts`

- [ ] **Step 3: Mover a News para `AbaNews.tsx` e pôr a fileira `ScrollRow` no Beta**

A versão anterior do `/acervo` continua com os 5 botões `flex flex-wrap` de hoje, **sem tocar**; o Beta usa
`ScrollRow` com os 6 itens, texto inteiro. O Beta do `/social` perde a aba News (ela não está em
`ABAS_SOCIAL_BETA`, Task 9); a versão anterior do `/social` **mantém** a aba News, igual a hoje.

- [ ] **Step 4: Rodar e ver passar**

- [ ] **Step 5: Roteiro `imprensa-4.mjs`**

Nas duas versões, 320/390/1300: as 6 abas no Beta com texto inteiro (nenhum "…"), as 5 de hoje intactas na anterior,
cada aba abre o conteúdo de hoje (Revistas, Entrevistas, Forbes, Metacritic com as 6 sub-abas, Empirefork),
`/social?postId=<news>` abrindo a matéria na Imprensa no Beta, `conferirLayoutLargo(page, { tela: "imprensa" })`,
e **um voltar a mais** caindo na tela anterior em cada caminho de fechar.

- [ ] **Step 6: `anterior-igual` nas rotas da Imprensa, tetos e commit**

Run: `env ETAPA=imprensa ANTES="$BASE_ANTERIOR" ROTAS="/acervo,/social" node scripts/navegador/anterior-igual.mjs`
Expected: 0 diferença fora de `[data-seguidores]`.

```bash
git commit -am "feat(social): Imprensa com News, Revistas, Entrevistas, Forbes, Metacritic e Empirefork"
```

### Task 17: Modais da Imprensa — toque, contraste e voltar (R3)

**Files:**
- Modify: `src/routes/acervo.tsx` (`RevistaViewer`, editor de revista por páginas, editor de entrevista por
  perguntas, "Publicar notícia", modal de comentários do Empirefork)
- Test: bloco `modais` de `scripts/navegador/imprensa-4.mjs`

**O que corrigir (só visual / toque / voltar):** Fechar, setas e pontos de página com área de **44 px** (a fileira
de pontos **rola** se houver muitas páginas — mesma correção que o `EncarteViewer` recebeu na 2+3); cores do botão
ativo em **hex** para o contraste poder ser medido; título e subtítulo que **quebram** em vez de cortar com "…";
cada modal com entrada própria no histórico (`useHistoryOverlay`), e **um voltar a mais cai na tela anterior** em
cada caminho de fechar. Nada de envio, gravação, rota ou dado.

**Atenção (herdado da 2+3):** `acervo.tsx` usa `ehAdminPorIdLegado` para editar revista
(`acervoController.ts:205-206` só aceita o id antigo) — **não** trocar por `useIsAdmin()` nesta fase: é mudança de
segurança, e o dono já separou essas em entrega própria.

- [ ] **Step 1: Escrever o bloco `modais` do roteiro (falha)** — nas duas versões, 320/390/1300: alvo efetivo
≥ 44 px em todo botão dos modais, contraste AA, nenhum "…", e "um voltar a mais" em cada caminho de fechar.
- [ ] **Step 2: Rodar e ver falhar** — `node scripts/navegador/imprensa-4.mjs`
- [ ] **Step 3: Corrigir os modais**
- [ ] **Step 4: Rodar o roteiro e a auditoria padrão** — PASS, **sem exceção nova**
- [ ] **Step 5: `anterior-igual` e commit**

**A Ruling R14 (Task 8) vale igual aqui**, e pelo mesmo motivo: os modais do `acervo.tsx` são os mesmos nas duas
versões. O invisível (área de toque efetiva e entrada própria no histórico) vale nas duas; o visível (cor em hex e
texto que quebra em vez de cortar) sai só no ramo Beta do arquivo, e o dono vê as capturas antes/depois antes de
decidir se a versão anterior também recebe. `anterior-igual` com 0 diferença fora de `[data-seguidores]`.

```bash
git commit -am "fix(imprensa): toque de 44 px, contraste e voltar nos modais (revista, entrevista, noticia)"
```

---

## Fechamento da fase

### Task 18: Conferência, capturas, manual e cobertura

**Files:**
- Modify: `scripts/conferir-tv.sh` (todas as etapas da fase na lista)
- Create: `scripts/navegador/lado-a-lado-4.mjs`, `docs/superpowers/capturas/fase-4/` (+ `legendas.json`)
- Modify: `docs/beta-fundacoes.md` (seções "Fase 4 — E1 / E2 / E3")
- Modify: `docs/superpowers/proximos-passos.md` (tabela "Onde estamos", aprendizados da fase 4)
- Modify: `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md` e a tabela 8 do spec de design

- [ ] **Step 1: Medir o número final e comparar com o início**

Run: `bun scripts/medir-custo-servidor.ts --conferir && node scripts/navegador/tetos-4.mjs`
Expected: `/social` em **0 chamadas ao Google** no estado `on` (eram 5); nenhuma rota acima do gravado; todos os
tetos dentro. Registrar a tabela antes → depois no manual, incluindo a curtida e o comentário (Task 5, Step 5) —
é a dívida que a fase D passou para cá, com número.

- [ ] **Step 2: Auditoria completa**

Run: `node scripts/navegador/tv-beta-auditoria.mjs`
Expected: todas as telas e folhas novas da fase dentro de 44 px / AA / sem "…", **sem exceção nova** (exceção só com
OK do dono, Global Constraint 12).

- [ ] **Step 3: `conferir-tv.sh` completo no ÚLTIMO commit**

Run (solto): `setsid nohup bash scripts/conferir-tv.sh > /tmp/claude-0/s/933868245220/scratchpad/conferir-fase4.log 2>&1 &`
Expected: **TUDO OK**. Etapa derrubada por queda do `wrangler dev` é repetida pela peneira `servidor_caiu`; etapa que
cair por outro motivo, refazer só ela.

**Ruling R23 (exigência do fechamento).** Uma rodada **contínua** TUDO OK, não um apanhado de etapas verificadas
uma a uma: a E2 fechou com 5 etapas refeitas isoladamente porque o `wrangler dev` local reinicia sozinho a cada
~10 min, e isso esconde interação entre etapas. Subir os servidores na hora, rodar a conferência inteira sem
trabalho concorrente na máquina, e só então dar a fase por conferida. A peneira de retentativa existe para queda
de servidor — se ela estiver perdoando falha de asserção, é defeito dela, não etapa verde.

- [ ] **Step 4: Capturas com legenda**

`lado-a-lado-4.mjs`: **versão anterior | Beta** para as telas que já existiam (Social, Imprensa) e **protótipo |
app** para as novas (perfil único, Configurar meus perfis, aba Vídeos), com `LEGENDAS=` dizendo, em cada uma, **o
que confere** e **o que ainda é diferente e em qual fase**. Conferir cada PNG **com o olho** antes de dar por pronta
(a 2+3 achou defeito real assim).

- [ ] **Step 5: Manual, cobertura e estado**

`docs/beta-fundacoes.md`: três seções (E1, E2, E3) com mapa dos arquivos, regras que a fase fixou, como rodar a
conferência, pendências e limites conhecidos. Em "Limites conhecidos" tem que entrar, com estas palavras, o que
a **Ruling R21** aceitou: `social_repost`, `social_repost_marca` e `social_segue` existem **só no D1**, sem item na
fila de backup, porque a planilha não tem coluna para repost nem para o grafo de quem segue quem (a coluna H dos
perfis é o `seguindo_digitado`, número cosmético). Consequência prática: se o D1 do Social for perdido, posts,
curtidas e comentários voltam da planilha — **reposts e o grafo de seguir não voltam**. `docs/superpowers/proximos-passos.md`: tabela "Onde estamos" com a
fase 4, os aprendizados de processo da fase 4 e o que ficou de pendência. Tabela 8 do spec e a cobertura de
funcionalidades atualizadas.

- [ ] **Step 6: Passos do dono (escrever na lista do fechamento)**

1. Publicar a prévia e **conferir o `/social` antes de ligar** (o estado começa `off`: tudo igual a hoje).
2. `POST /api/admin/social-d1/migrar` → ler o `status` (contagens dos dois lados e `ignoradas`).
3. `POST /api/admin/social-d1/contadores` (monta os seguidores "desde sempre").
4. `POST /api/admin/social-d1/ligar` — **recusa** se as contagens não baterem.
5. Se algo estranhar: `POST /api/admin/social-d1/desligar` (instantâneo, volta para a planilha).
6. Olhar os pesos em `/beta-admin` e ajustar se o número não agradar — sem publicar.

- [ ] **Step 7: Revisão final (modelo caro) e o pedido de merge**

Uma revisão de branch inteira no fim da fase (modo econômico). Corrigir **Critical/Important**; Minor vira
pendência listada. Depois: mostrar ao dono as capturas e a lista de Rulings (R1 até a última da fase, hoje R23,
incluindo as R-C1/R-C2/R-C3 do método) e **perguntar se junta ao
main** — nunca juntar sem o OK.

```bash
git commit -am "docs(social): fechamento da fase 4 — manual, capturas, cobertura e estado"
```
