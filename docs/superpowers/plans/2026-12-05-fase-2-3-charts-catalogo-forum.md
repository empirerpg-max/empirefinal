# Fase 2 + 3 — Charts; Catálogo e Fórum (Beta) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** levar Charts, Catálogo e Fórum do Beta ao protótipo (Ao vivo = painel de hoje, `ChartPlaylist`,
Compartilhar, Catálogo Início/Buscar/Biblioteca/gênero, lista do Fórum, página do lançamento,
`/meus-lancamentos`) **sem perder nada do que aparece hoje** e sem ameaçar o plano gratuito do Cloudflare.

**Architecture:** telas novas em `src/components/Charts/beta/`, `src/components/Catalogo/beta/`,
`src/components/Forum/beta/`, `src/components/Lancamento/beta/`; cada rota escolhe pela
`useBeta().estado.versao` (padrão da 1c/1d). Regras puras em `src/lib/charts/`, `src/lib/catalogo/`,
`src/lib/forum/` com `bun test`. Peças de hoje reaproveitadas **sem alteração**; lógica do tópico copiada
para um hook do Beta (duplicação sai na fase 6). Uma rota nova no Worker: `/api/forum/resumo`.

**Tech Stack:** TanStack Start/Router, React 19, Tailwind 4, React Query, Cloudflare Workers + D1, bun test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-fase-2-3-charts-catalogo-forum-design.md` (decisões desta fase)
+ `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (5.3, 5.4, 5.5, 5.7.2, 6.22) +
protótipo `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html` (`catalogo()`, `forum()`,
`charts()`, `aoVivo()`, `chartPlaylist()`, `pages.lancamento`, `pages.lancamentos`, `pages.editar`,
`pages.genero`, `openShare`/`shareCard`). Ler `CLAUDE.md` e `docs/beta-fundacoes.md` antes.

**Entregas:** Tasks 1–13 = **Entrega 1** (perguntar ao dono antes do main); Tasks 14–20 = **Entrega 2**.

## Perguntas ao dono (com recomendação; o padrão vale até ele responder)

| # | Pergunta | Recomendação / padrão | Tasks |
|---|---|---|---|
| P1 | "▲ N" no cartão Global 100 · #1 do Para você. | **Aprovado pelo dono (05/12):** acrescentar `status` ao mesmo `SELECT` de `numero1DaUltimaSemana` (0 leitura a mais; campo novo que a versão anterior ignora). Task 7b. | 7b |
| P2 | Biblioteca: "Comunidade salvas", "Artistas que sigo", "Álbuns salvos", "Vídeos salvos" (sem dado hoje). | **Aprovado pelo dono (05/12):** criar o salvar de verdade, só no Beta (♡ no álbum, vídeo, playlist da comunidade e artista), tabela D1 `biblioteca_item`, identidade pela sessão. "Artistas que sigo" vira **"Artistas salvos"** (lista pessoal do jogador; não é o Seguir do Social da fase 4). Task 11. | 11 |

## Global Constraints

- **Nada do que aparece hoje pode sumir (pedido do dono, 05/12).** Toda informação, botão e ação das telas de hoje
  (Charts 8 abas e o "Ao vivo" `ChartsRealTime`, painel `PlaylistsInicio`, listas de Músicas/Vídeos/Álbuns/
  Álbuns antigos/Artistas/Playlists, Fórum lista e tópico, `EditModal`, `GestaoPreSave`) está no inventário
  (Tasks 1 e 14) com um id, e o roteiro `scripts/navegador/inventario-2-3.mjs` confere cada id na tela do Beta.
  Id sem conferência = roteiro reprova. "Fica fora" só para o que é novo do protótipo, nunca para o que existe.
- **Versão anterior idêntica:** nenhum arquivo usado só pela versão anterior muda de comportamento ou visual;
  `anterior-igual.mjs` = 0 diferença em `/charts`, `/charts?tab=hot100`, `/empire-play`, `/empire-play/musicas`,
  `/empire-play/videos`, `/empire-play/albuns`, `/empire-play/forum`, `/empire-play/playlists`, `/artistas`, `/`, `/perfil`.
  Peças compartilhadas (`CommentModal`, `ReactionBar`, `EncarteViewer`, `ExtraMaterial`, `PlaylistsInicio`,
  `TelaPlaylist`, `VitrineClipes`, `EditModal`, `GestaoPreSave`, `src/routes/charts.tsx`, `Forum.tsx`) **não são editadas**.
  Exceção já aceita: arquivos de rota novos (como `/notificacoes` na 1d).
- **Cloudflare gratuito (pedido do dono):** nenhum cron novo; nenhuma rota nova além de `/api/forum/resumo` e
  `/api/biblioteca` (P2); a única mudança em rota de charts é o campo `variacao` do #1 (P1, mesma consulta);
  nada repete sozinho por pessoa, exceto o painel Ao vivo e a `TelaPlaylist` como hoje (30 s, já pausam com a aba
  escondida e com playlist aberta). Catálogo › Início lê o índice do painel **uma vez** (sem intervalo).
  Listas de catálogo com React Query `staleTime` ≥ 5 min e as **mesmas chaves** onde a API for a mesma do Para você
  (`chaveInicio(...)` de `src/hooks/useDadosInicio.ts`). Página de gênero e "Lançamentos de {gênero}" derivam das
  listas já baixadas. Toda leitura automática nova entra em `IGNORADOS` (`src/lib/uso/coletor.ts`); nada de
  conteúdo de usuário em `alvo`.
- **Teto de pedidos por tela:** pedidos de rede `/api/*` ao abrir cada tela do Beta ≤ pedidos da tela de hoje
  equivalente + 2 (medidos na Task 1, gravados em `scripts/navegador/tetos-2-3.json`; o roteiro reprova acima).
- **Charts:** nenhuma mudança de cálculo, ingestão, D1, planilha, rota ou resposta (spec 5.5.2). Só tela.
- **Regra das notas:** em música e álbum, a nota (Metacritic) **nunca** aparece no Fórum, na página do lançamento,
  no resumo nem no cartão. Em vídeo, Likes aparecem (média e por comentário), como hoje.
- **Comentário:** o nome do jogador é só leitura (não existe anônimo).
- **EDIÇÃO CHARTS:** o app só escreve colunas A:Q e nunca apaga linha (CLAUDE.md).
- **Peças do Beta obrigatórias:** `ScrollRow` em toda fileira de abas/filtros (sem "…", itens `shrink-0` com padding
  real); `useHistoryOverlay` em toda camada por cima; `ActionSheet` em todo ⋯ (ação que muda de tela com
  `navega: true`); `useIsAdmin`/`useJogador`. Não misturar `useHistoryOverlay` com camada antiga
  (`VitrineClipes.tsx`, `use-back-close.ts`) na mesma pilha; nunca `replace: true` com camada aberta.
- **Botões com texto:** `min-w-0`, `px-1`+, ícone `shrink-0`, texto `truncate` (CLAUDE.md); alvo de toque ≥ 44 px;
  contraste AA. Auditoria (`tv-beta-auditoria.mjs`) estendida às telas novas; **exceção nova só com OK do dono**.
- **Voltar = tela anterior** em toda camada nova.
- **Testes de servidor:** simuladores de D1 que **recusam** coluna/tabela inexistente (400), nunca aceitam qualquer corpo.
- **Ação só de admin/dono** (Editar lançamento, Editar/Excluir tópico, Marcar pendente): roteiro "jogador comum tenta"
  confere que o item não aparece e que a rota recusa.
- **Verificação de toda task:** `scripts/conferir-tv.sh 2>/dev/null | grep -v "^        "` → `TUDO OK`
  (o `PULAR=navegador` vale no meio da task; o fim da task roda completo com `:8799` reconstruído).
- **Commits pequenos** a cada passo verificado. Português nos textos, commits e manual.

## Review Focus

- **Música do chart sem áudio no catálogo:** a linha aparece igual, Tocar/Aleatório pulam ela, tocar na linha mostra
  "Sem áudio no catálogo" (sem erro). Teste em `filaTocavel` (Task 4) e passo no roteiro da Task 5.
- **Resumo do Fórum falhando ou vazio:** a lista abre normal, sem "0 comentários" nem linha de último comentário; a
  prateleira "Mais comentados" some. Teste do controller com D1 fora (Task 7) e do mapeamento (Task 12).
- **Link antigo aberto por notificação** (`/empire-play/forum?tab=albuns&id=…`, `/charts?tab=hot100`,
  `/empire-play/musicas`) no Beta e na anterior: abre a tela certa nas duas. Teste de `destinoRota` (Task 2) e roteiro
  `links-2-3.mjs` (Tasks 2, 12, 17).
- **Voltar com camada por cima de camada** (playlist do Ao vivo → clipe; Catálogo → gênero → álbum; Fórum → lançamento
  → letra/encarte): cada voltar fecha só a de cima. Roteiros nas Tasks 3, 10, 17.
- **Capa sem CORS / proxy fora no Compartilhar:** o cartão sai com degradê, Baixar e Postar funcionam. Teste do
  desenho com capa que falha (Task 6).

---

## Entrega 1 — Charts, Catálogo, lista do Fórum

### Task 1: Inventário do que aparece hoje, tetos de pedidos e checagem de custo

**Files:**
- Create: `docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md`
- Create: `scripts/navegador/inventario-2-3.mjs`, `scripts/navegador/tetos-2-3.json`, `scripts/navegador/medir-pedidos.mjs`
- Create: `scripts/checar-custo-beta.sh`
- Modify: `scripts/conferir-tv.sh` (etapas novas)

**Interfaces:**
- Produces: ids do inventário no formato `CH-<aba>-<n>` (Charts), `AV-<n>` (Ao vivo/`ChartsRealTime` e painel),
  `CA-<tela>-<n>` (listas do Catálogo), `FO-<n>` (lista do Fórum); cada linha: id · o que aparece (texto, número,
  botão, ação) · onde está hoje (arquivo:linha) · onde fica no Beta (tela e task) · como o roteiro confere (texto,
  `data-inv="<id>"` ou ação). `inventario-2-3.mjs` lê o `.md`, abre cada tela do Beta e reprova id sem
  `data-inv` correspondente visível/acionável; ids ainda não construídos ficam na lista `PENDENTES_ATE` com o número
  da task que os entrega (a Task 13 exige a lista vazia para a Entrega 1).
- Produces: `medir-pedidos.mjs URL VERSAO` → imprime `{ url, pedidos: n, rotas: [...] }` (conta `/api/*` até a rede
  ficar 2 s quieta). `tetos-2-3.json`: `{ "<tela-beta>": { "base": "<tela de hoje>", "teto": n } }`.

- [ ] **Step 1:** Ler `src/routes/charts.tsx` (as 8 abas, `ChartsRealTime`, visões, filtros, linhas, artista do mês),
  `PlaylistsInicio.tsx`, `TelaPlaylist.tsx`, `VitrineClipes.tsx`, `src/routes/empire-play.{musicas,videos,albuns,
  albuns-antigos.index,playlists.index}.tsx`, `AlbumList.tsx`, `src/routes/artistas.index.tsx` e a parte de
  **lista** de `Forum.tsx` (filtros, busca, Filtros, tipo de vídeo, linha do tópico). Escrever o inventário: cada
  dado mostrado (ex.: valor e valor total, estilo, país, mês, NEW/↑/↓, capa, "#1 agora", contagem, data) e cada
  ação (tocar, abrir tópico, filtrar, ordenar, buscar, trocar semana) com id.
- [ ] **Step 2:** Conferir campo por campo `ChartsRealTime` × painel (spec 5.5.1, R1) e registrar no inventário onde
  cada campo de hoje aparece no painel; campo que **não** aparece no painel = id que a Task 3 resolve (no próprio
  Ao vivo do Beta, sem mexer no painel), nunca "perda".
- [ ] **Step 3:** `medir-pedidos.mjs` nas telas de hoje (`/charts`, cada `?tab=`, `/empire-play`, `/empire-play/musicas`,
  `/videos`, `/albuns`, `/playlists`, `/artistas`, `/empire-play/forum`) com `VERSAO=anterior`; gravar `tetos-2-3.json`
  (teto = base + 2; telas novas sem base: Biblioteca = 4, gênero = 1, Catálogo › Início = 7).
- [ ] **Step 4:** `checar-custo-beta.sh`: reprova (a) `refetchInterval` em arquivos de `src/**/beta/**` e
  `src/lib/{charts,catalogo,forum}/**` sem `refetchIntervalInBackground: false` explícito **e** sem comentário
  `// custo: ok (<motivo>)`; (b) `setInterval(` nesses arquivos sem checar `visibilityState`; (c) `fetch("/api/…")` ou
  `api.*` para rota fora da lista `ROTAS_PERMITIDAS` no topo do script (as que as telas de hoje já usam + `/api/forum/resumo`).
  Teste do próprio script: um arquivo de exemplo em `scripts/fixtures/custo-ruim.tsx` deve reprovar (`bash scripts/checar-custo-beta.sh scripts/fixtures` → código ≠ 0).
- [ ] **Step 5:** `conferir-tv.sh`: etapas "custo beta (estático)", "inventario-2-3", "tetos de pedidos (beta)"
  (roda `medir-pedidos` nas telas de `tetos-2-3.json` e compara). Rodar → TUDO OK (inventário com tudo em `PENDENTES_ATE`).
- [ ] **Step 6:** Commit `test(2+3): inventário do que aparece hoje, tetos de pedidos e checagem de custo`.

### Task 2: Rotas do Beta, redirecionamentos e casca do Catálogo

**Files:**
- Create: `src/lib/catalogo/rotas.ts`, `src/lib/catalogo/rotas.test.ts`
- Create: `src/routes/empire-play.buscar.tsx`, `src/routes/empire-play.biblioteca.tsx`,
  `src/routes/empire-play.genero.$genero.tsx`, `src/routes/empire-play.album.$id.tsx`, `src/routes/meus-lancamentos.tsx`
- Modify: `src/routes/empire-play.tsx` (no Beta: sem `BannerCarousel`/`EmpirePlayTabNav`), `src/routes/empire-play.{musicas,videos,albuns,albuns-antigos.index,playlists.index}.tsx` e `src/routes/albuns.tsx`, `src/routes/album.$id.tsx` (só o desvio do Beta no topo do componente)
- Modify: `src/lib/casca/abas.ts` (`/meus-lancamentos` sem aba; `/empire-play/album` = Catálogo, exceto aberto pelo Fórum: a aba fica a de origem — ver Interfaces)
- Create: `scripts/navegador/links-2-3.mjs`

**Interfaces:**
- Produces: `destinoRota(versao: "beta" | "anterior", pathname: string, search: Record<string, string | undefined>): { to: string; search?: Record<string, string> } | null` — `null` = fica. Beta: `/empire-play/musicas` → `/empire-play/buscar?tipo=musicas`; `/videos` → `tipo=videos`; `/albuns` → `tipo=albuns`; `/empire-play/albuns-antigos` → `tipo=albuns`; `/albuns` (raiz) → `tipo=albuns`; `/empire-play/playlists` → `/empire-play/biblioteca`; `/album/$id` → `/empire-play/album/antigo-$id`. Anterior: `/empire-play/buscar?tipo=musicas|videos|albuns` → `/empire-play/musicas|videos|albuns`; `tipo=artistas` → `/artistas`; sem tipo → `/empire-play`; `/empire-play/biblioteca` → `/empire-play/playlists`; `/empire-play/genero/$g` → `/empire-play`; `/empire-play/album/antigo-$id` → `/empire-play/albuns-antigos/$id`; `/empire-play/album/$id` → `/empire-play/forum?tab=albuns&id=$id`; `/meus-lancamentos` → `/empire-play`.
- Produces: `TipoBusca = "tudo" | "musicas" | "videos" | "albuns" | "artistas"`; `validarTipoBusca(v: unknown): TipoBusca` (desconhecido → `"tudo"`).
- Produces (para Tasks 8–12): as rotas novas renderizam no Beta um componente lazy (`CatalogoBeta` com `aba`), por ora um marcador `data-tela="<id>"`.

- [ ] **Step 1:** Testes `rotas.test.ts`: cada linha de `destinoRota` acima (`expect(destinoRota("beta","/empire-play/musicas",{})).toEqual({to:"/empire-play/buscar",search:{tipo:"musicas"}})` etc.), `/empire-play/forum?tab=albuns&id=7` → `null` nas duas versões, `/charts?tab=hot100` → `null`, `validarTipoBusca("x") === "tudo"`.
- [ ] **Step 2:** `bun test src/lib/catalogo/rotas.test.ts` → FAIL.
- [ ] **Step 3:** Implementar; nas rotas, `useEffect`/`beforeLoad` com `navigate({ ...destino, replace: true })` **só quando não há camada aberta** (troca de rota direta por URL).
- [ ] **Step 4:** PASS. `links-2-3.mjs`: abre cada link de "Links diretos que não podem quebrar" (spec 5.1) + os da tabela de rotas nas duas versões e confere `data-tela` / título da tela de hoje.
- [ ] **Step 5:** `conferir-tv.sh` com `links-2-3` e `anterior-igual` nas rotas do Global Constraints → TUDO OK. Commit `feat(beta): rotas do Catálogo novo e redirecionamentos nas duas versões`.

### Task 3: Charts no Beta — cabeçalho, abas e Ao vivo

**Files:**
- Create: `src/components/Charts/beta/ChartsBeta.tsx`, `src/components/Charts/beta/AoVivoBeta.tsx`
- Modify: `src/routes/charts.tsx` (só: no Beta renderiza `ChartsBeta` lazy; nada mais muda no arquivo)
- Create: `scripts/navegador/charts-2-3.mjs`

**Interfaces:**
- Produces: `ChartsBeta({ tab }: { tab?: TabId })` com `ScrollRow` de `ABAS_CHARTS_BETA = [{id:"live",rotulo:"Ao vivo"},{id:"hot100",rotulo:"Global 100"},{id:"paradas",rotulo:"Paradas"},{id:"spotify",rotulo:"Spotify"},{id:"apple",rotulo:"Apple Music"},{id:"youtube",rotulo:"YouTube"},{id:"albums",rotulo:"Álbuns"},{id:"sales",rotulo:"Sales"}]` (exportado de `src/lib/charts/abas.ts`); sem `tab` = `live`; trocar aba atualiza `?tab=` (sem `replace` com camada aberta).
- Produces: `AoVivoBeta()` = `PlaylistsInicio` + `TelaPlaylist` + `VitrineClipes` **como hoje** (mesmos props e a mesma pilha de histórico de `src/routes/empire-play.index.tsx`), com o subtítulo do protótipo "Atualiza a cada 30 s".

- [ ] **Step 1:** Cabeçalho do protótipo `charts()`: "Charts" (`fj`), botão "Meu Ponto" (abre o Ponto empilhado da 1c), `CronometroSemana`, fileira de abas.
- [ ] **Step 2:** Ao vivo: copiar a montagem de `empire-play.index.tsx` (playlist por cima e clipe por cima da playlist com a camada de hoje). Como a pilha é a camada antiga, `ChartsBeta` **não** abre nenhuma camada `useHistoryOverlay` por baixo dela (Limites conhecidos).
- [ ] **Step 3:** Ids `AV-*` que o painel não cobre (Task 1, Step 2): mostrar no `AoVivoBeta` com os mesmos dados que o painel já carregou (sem pedido novo) e marcar `data-inv`.
- [ ] **Step 4:** `charts-2-3.mjs`: abre `/charts` no Beta → Ao vivo; troca para cada aba e confere `?tab=`; abre playlist → clipe → voltar fecha só o clipe → voltar fecha a playlist; aba escondida 70 s → 0 pedido de `/api/empire-play/playlists`.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK (ids `AV-*` saem de `PENDENTES_ATE`). Commit `feat(beta): Charts com abas e Ao vivo = painel do Catálogo`.

### Task 4: Regras puras dos charts (movimento, fila tocável, etiqueta do cartão)

**Files:**
- Create: `src/lib/charts/movimento.ts`, `src/lib/charts/fila.ts`, `src/lib/charts/cartao.ts` e os `.test.ts`

**Interfaces:**
- Produces: `movimentoDoSt(st: string): { tipo: "new" | "up" | "down" | "igual"; n?: number; rotulo: string }` — `"NEW"`/`""` → new "NEW"; `"+3"` → up 3 "▲3"; `"-2"`/`"−2"` → down 2 "▼2"; `"0"`/`"="` → igual "="; `"↑"` → up sem n "▲"; `"↓"` → down "▼". (Formatos reais vistos em `chartsD1/repo.ts`, `paradas.ts`, `paises.ts`, `chartsController.ts`; acrescentar no teste qualquer outro achado no Step 1.)
- Produces: `filaTocavel<T extends { tit: string; art: string }>(linhas: T[], achar: (l: T) => PlayableTrack | null): { fila: PlayableTrack[]; semAudio: Set<number> }` (ordem do chart; índices sem áudio).
- Produces: `etiquetaCartao(pos: number, st: string): { texto: "Nº 1" | "Estreia" | `Subiu ${number}` | "Mantém a posição" | `Caiu ${number}`; cor: "dourada" | "verde" | "azul" | "neutra" }` — pos 1 vence tudo (dourada); NEW → Estreia verde; up n → Subiu n azul; igual → Mantém neutra; down n → Caiu n neutra; up/down sem n → "Subiu"/"Caiu" sem número.

- [ ] **Step 1:** Achar os formatos reais de `st` (grep nos arquivos citados) e escrever os testes com cada um.
- [ ] **Step 2:** `bun test src/lib/charts` → FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Achar a função de cruzamento por título que o painel usa para tocar (spec chama `buscarNoCatalogo`; no código pode estar em `src/lib/playlists*` ou no backend) e expor um adaptador `acharNoCatalogo(catalogo, tit, art)` reaproveitando-a **sem mudar** o original. Commit `feat(beta): regras puras dos charts (movimento, fila, etiqueta)`.

### Task 5: `ChartPlaylist` — Global 100, Paradas, Spotify, Apple Music, YouTube, Álbuns, Sales

**Files:**
- Create: `src/components/Charts/beta/ChartPlaylist.tsx`, `src/components/Charts/beta/LinhaChart.tsx`, `src/components/Charts/beta/ArtistasDoMes.tsx`
- Create: `src/lib/charts/leituras.ts` (cópia das chamadas de `charts.tsx`, mesmas URLs e parâmetros)

**Interfaces:**
- Consumes: `movimentoDoSt`, `filaTocavel`, `acharNoCatalogo` (Task 4); `ABAS_CHARTS_BETA` (Task 3).
- Produces: `ChartPlaylist({ aba }: { aba: Exclude<TabId, "live"> })`; `itensMenuLinhaChart(i: { temForum: boolean; ehAlbum: boolean }): ("playlist" | "salvar" | "forum" | "compartilhar")[]` em `src/lib/charts/menu.ts` (Álbuns: sem "playlist").

- [ ] **Step 1:** Teste de `itensMenuLinhaChart` (ordem do spec 5.5.2: Adicionar à playlist · Salvar · Abrir no Fórum · Compartilhar).
- [ ] **Step 2:** Cabeçalho (capa da posição 1, nome do chart — "Spotify Global" na aba Spotify, "Atualiza toda quinta"), Tocar · Aleatório, visões `Global | Por país | Artistas do mês` só em Spotify/Apple/YouTube, Paradas direto na lista por país, seletor de semana/estilo/busca **iguais aos de hoje** (mesmas opções e datas), linhas do protótipo (`♛` na 1ª, delta, capa, título, artista · valor). Todo dado do inventário `CH-*` com `data-inv` (valor total, estilo, mês etc. aparecem; se o protótipo não tem lugar, vão no `small` da linha ou na folha do ⋯ — nunca somem).
- [ ] **Step 3:** Toque na linha toca (Álbuns: abre o álbum — Entrega 1: rota de hoje do álbum; Task 17 troca para a página nova). ⋯ = `ActionSheet` com os itens; "Compartilhar" chama `abrirCompartilhar` (Task 6; até lá, item oculto por `temCompartilhar=false`).
- [ ] **Step 4:** Estados carregando/erro (com "Tentar de novo")/vazio do protótipo. `charts-2-3.mjs`: cada aba abre, Tocar toca a 1ª com áudio, linha sem áudio é pulada, filtro de semana troca a lista, Spotify › Por país › Brasil, Artistas do mês abre o ranking.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK (`CH-*` fora de `PENDENTES_ATE`; teto de pedidos por aba). Commit `feat(beta): charts semanais no formato de playlist`.

### Task 6: Compartilhar (6.22), item no player e textos das boas-vindas/tutorial

**Files:**
- Create: `src/lib/compartilhar/cartao.ts` (desenho no canvas), `src/lib/compartilhar/cartao.test.ts`
- Create: `src/components/Compartilhar/FolhaCompartilhar.tsx`
- Modify: `src/lib/player/layout.ts` (`itensMenuFaixa` ganha `"compartilhar"`), seu teste, o ⋯ do player Beta
- Modify: `SocialPostComposer.tsx` **só se** não aceitar um arquivo inicial; preferir abrir por um parâmetro/estado já existente (o plano exige: versão anterior idêntica)
- Modify: boas-vindas Beta (linha "Playlists ao vivo › Charts › Ao vivo") e o tema Charts de `tutorial-beta-test.md` + `tutorial-capturas.mjs`

**Interfaces:**
- Consumes: `etiquetaCartao` (Task 4).
- Produces: `type DadosCartao = { capaUrl: string | null; album?: string; titulo: string; artista: string; chart?: string; pos?: number; st?: string; semana?: string }`; `desenharCartao(d: DadosCartao, formato: "feed" | "stories", canvas: HTMLCanvasElement): Promise<void>` (1080×1350 / 1080×1920; selo "♛ EMPIRE CHARTS" com `chart`, senão "♛ EMPIRE HUB" sem posição; capa via proxy de imagem do app; falha → degradê `--destaque`); `abrirCompartilhar(d: DadosCartao): void` (folha `useHistoryOverlay`: Feed/Stories, prévia, "Postar no Feed"/"Postar nos Stories", "Baixar imagem", "Copiar link" → `/charts?tab=<aba>&musica=<tit>` ou link do lançamento).

- [ ] **Step 1:** Testes de `cartao.test.ts` com um canvas falso (contexto que registra chamadas): selo certo com e sem `chart`; etiqueta pela `etiquetaCartao`; capa que rejeita → `fillStyle` de degradê e sem exceção; tamanhos 1080×1350 e 1080×1920. Teste de `itensMenuFaixa` com "compartilhar" antes de "reportar".
- [ ] **Step 2:** FAIL → implementar → PASS (Geist carregada com `document.fonts.load` antes de desenhar).
- [ ] **Step 3:** Folha + "Postar" abre o composer do Social com o arquivo anexado e o formato (Stories → pasta `socialStories`), travas de hoje valendo. Roteiro em `charts-2-3.mjs`: ⋯ → Compartilhar → troca Feed/Stories → Baixar gera arquivo; Postar abre o composer com a imagem.
- [ ] **Step 4:** Boas-vindas e tutorial; `tutorial-capturas.mjs` regenerado.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): Compartilhar do chart e do player para Feed/Stories`.

### Task 7: `/api/forum/resumo` (única rota nova)

**Files:**
- Create: `backend/src/services/forumResumo.ts`, `scripts/forum-resumo.test.ts` (padrão dos testes isolados com `mock.module`)
- Modify: `backend/src/controllers/forumController.ts` (controller novo no fim), `backend/src/routes/api.ts` (rota GET), `d1/schema.sql` (tabela)

**Interfaces:**
- Produces: tabela `CREATE TABLE IF NOT EXISTS forum_resumo (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL, gerado_em INTEGER NOT NULL, gerando_ate INTEGER NOT NULL DEFAULT 0)` (criada sob demanda como `usoService.ts` faz).
- Produces: `type ResumoTopico = { total: number; total7d: number; ultimoEm: string; ultimoAutor: string; ultimoTrecho: string }`; `montarResumo(coments: ComentarioProcessado[], agora: number): Record<string, ResumoTopico>` (pura; chave = `${tipo}:${topicoNormalizado}` com a mesma normalização de `getCommentsController`; trecho = texto sem HTML, ≤ 80 caracteres; **nunca** a nota); `GET /api/forum/resumo` → `{ success: true, data: Record<string, ResumoTopico>, geradoEm: number }`.
- Regras: lê a linha `id=1`; se `agora - gerado_em > 10 min` e `gerando_ate < agora`, marca `gerando_ate = agora + 60 s` (UPDATE condicional; só quem conseguiu reconstrói), monta com `carregarTodosComentariosProcessados()` e grava; falha mantém o JSON anterior; cache em memória 60 s; resposta com `Cache-Control: max-age=60`.

- [ ] **Step 1:** Testes: `montarResumo` (total, `total7d` só dos últimos 7 dias, último por data, trecho sem tags e cortado em 80, comentário de música com nota → trecho sem a nota); controller com simulador D1 **que recusa coluna/tabela inexistente**: 1ª chamada cria e grava; 2ª dentro de 10 min não reconstrói (planilha chamada 0 vezes); duas chamadas simultâneas vencidas → 1 reconstrução; planilha falhando → devolve o JSON anterior com `success: true`; D1 fora → `success: false` 503 sem quebrar.
- [ ] **Step 2:** `scripts/rodar-testes-isolados.sh scripts/forum-resumo.test.ts` → FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** **Custo medido:** no `wrangler dev` local com a base de comentários de teste, logar linhas lidas por reconstrução (`meta.rows_read` das consultas D1 de `comentarios_videos`); registrar no manual `n × 144/dia`. Se passar de 150 mil/dia, trocar 10 min por 30 min e anotar. Commit `feat(forum): resumo dos tópicos guardado e compartilhado (10 min)`.

### Task 7b: "▲ N" no cartão Global 100 · #1 (P1)

**Files:**
- Modify: `backend/src/services/chartsD1/repo.ts` (`numero1DaUltimaSemana`: `SELECT titulo, artistas, status`, devolve `st`), `backend/src/controllers/chartsController.ts:~767` (repassa como `variacao` no item do chart na resposta de `topCharts`), `src/components/Inicio/ParaVoce.tsx` (selo, só no Beta — o arquivo já é só do Beta)
- Test: o teste existente do repo de charts (ou `scripts/charts-numero1.test.ts` novo, isolado)

**Interfaces:**
- Consumes: `movimentoDoSt` (Task 4).
- Produces: `numero1DaUltimaSemana(...)` → `{ tit, art, capa, st: string } | null`; item do `topCharts` ganha `variacao?: string` (o `ParaVoce` já tipa `variacao?: string`).

- [ ] **Step 1:** Teste com simulador D1 que recusa coluna inexistente: `st` = `status` da linha 1; sem linha → `null`.
- [ ] **Step 2:** FAIL → implementar → PASS. Nenhuma outra consulta, cálculo ou campo muda.
- [ ] **Step 3:** Cartão do protótipo (`inicio()`, "Global 100 · #1"): selo à direita com `movimentoDoSt(variacao).rotulo` ("▲ 2", "▼ 1", "NEW", "="); sem `variacao` → sem selo. `anterior-igual` em `/` = 0.
- [ ] **Step 4:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): variação do #1 do Global 100 no Para você`.

### Task 8: Catálogo › Início

**Files:**
- Create: `src/components/Catalogo/beta/CatalogoBeta.tsx` (segmentado `Início · Buscar · Biblioteca`), `src/components/Catalogo/beta/InicioCatalogo.tsx`
- Create: `src/lib/catalogo/historico.ts`, `src/lib/catalogo/historico.test.ts`
- Modify: `src/components/EmpirePlay/PlayerContext.tsx` **não**; registrar o histórico num efeito do player Beta que observa a faixa atual (arquivo do player Beta da 1c)
- Create: `src/hooks/useResumoForum.ts`

**Interfaces:**
- Produces: `type ItemHistorico = { tipo: "album" | "playlist"; id: string; titulo: string; capa: string | null; em: number }`; `registrarTocado(i: Omit<ItemHistorico, "em">, agora?: number): void`; `lerHistorico(): ItemHistorico[]` (localStorage `empire:catalogo:historico`, mais recente primeiro, sem repetição por `tipo:id`, máx. 20, JSON corrompido → `[]`).
- Produces: `useResumoForum(): UseQueryResult<Record<string, ResumoTopico>>` (`staleTime` 5 min, sem intervalo, chave `["forum","resumo"]`); `maisComentados7d(resumo, n=10)`.
- Seções (protótipo `catalogo()` › inicio, nesta ordem): `BannerCarousel` · texto "O painel de playlists dos charts foi para Charts › Ao vivo…" · Continue ouvindo (4, de `lerHistorico`; vazio → seção some) · Lançamentos da semana (mesma leitura/chave do Para você; "Ver todos" → Buscar › Álbuns) · Mais comentados no Fórum (resumo; sem resumo → some) · Playlists da comunidade (aba Comunidade de hoje; "Ver todas" → Biblioteca) · Clipes novos (`/api/empire-play/videos` por data; "Ver todos" → Buscar › Vídeos) · Charts ao vivo (índice do painel lido **uma vez**, destaque "Mais quente agora"; toque → `/charts`).

- [ ] **Step 1:** Testes de `historico.ts` (ordem, sem repetição, limite 20, JSON ruim) e `maisComentados7d` (ordena por `total7d`, ignora 0).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Telas; ids `CA-painel-*` que o inventário mandou para o Catálogo (ex.: "trocar plataforma das playlists", cobertura linha 127 → **Charts › Ao vivo › Top 50 por país**, já no painel) conferidos onde ficaram.
- [ ] **Step 4:** Roteiro `catalogo-2-3.mjs` (novo): seções na ordem, "Ver todos" levam ao filtro certo, toque em Charts ao vivo abre `/charts`, 1 pedido de índice e nenhum outro em 70 s parado.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): Catálogo › Início com conteúdo próprio`.

### Task 9: Catálogo › Buscar (catálogo único) e "Ver tudo no Catálogo" na lupa

**Files:**
- Create: `src/components/Catalogo/beta/BuscarCatalogo.tsx`, `src/lib/catalogo/unico.ts`, `src/lib/catalogo/unico.test.ts`
- Modify: `src/components/BuscaRapida.tsx` **só no Beta** (link "Ver tudo no Catálogo" atrás de `useBeta`), ou um invólucro Beta se o componente não aceitar sem mudar a anterior
- Modify (condicional, Step 1): `backend/src/controllers/*albuns-antigos*` para devolver `faixas` junto, **só se** comprovadamente sem leitura nova

**Interfaces:**
- Consumes: `TipoBusca` (Task 2).
- Produces: `type AlbumUnico = { id: string; titulo: string; artista: string; ano: number | null; capa: string | null; origem: "atual" | "antigo"; rota: string }`; `juntarAlbuns(atuais, antigos): AlbumUnico[]`; `ordenarAlbuns(l, modo: "recentes" | "ano")` (`recentes` = data de lançamento desc; `ano` = ano real desc, sem ano no fim); `rota` = `/empire-play/album/<id>` ou `/empire-play/album/antigo-<id>` (Entrega 1: até a Task 17, o link vai para a tela de hoje via `destinoRota`).

- [ ] **Step 1:** Ler `getAlbunsAntigosController`: se as faixas já são lidas na mesma consulta, devolvê-las em `faixas` (campo novo, a anterior ignora) e anotar "0 leitura nova" no commit; se não, deixar as faixas antigas fora de Músicas e registrar a pendência (vai na legenda).
- [ ] **Step 2:** Testes de `unico.ts`: ids iguais em fontes diferentes não colidem (`antigo-` no id), ano real usado, ordenação dos dois modos, sem selo "antigo".
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Tela: campo (usa `/api/busca`, resultados agrupados até 4 por grupo, "Nada encontrado para …" com dica), `ScrollRow` `Tudo · Músicas · Vídeos · Álbuns · Artistas` (sincroniza `?tipo=`), Tudo sem texto = grade "Navegar por gênero" (gêneros de `musicas.genero` com `normalizarGenero`), listas com as **mesmas APIs e busca por texto de hoje**, Álbuns com o seletor `Mais recentes · Por ano de lançamento` e a nota do protótipo, Artistas com `Todos os artistas · Meus artistas`. Todos os ids `CA-musicas-*`, `CA-videos-*`, `CA-albuns-*`, `CA-antigos-*`, `CA-artistas-*` com `data-inv`.
- [ ] **Step 5:** Roteiro: cada filtro, busca com e sem resultado, ordenação, Meus artistas, "Ver tudo no Catálogo" da lupa abre Buscar com o texto. `conferir-tv.sh` → TUDO OK. Commit `feat(beta): Catálogo › Buscar com catálogo único`.

### Task 10: Página de gênero

**Files:**
- Create: `src/components/Catalogo/beta/PaginaGenero.tsx`, `src/lib/catalogo/genero.ts`, `src/lib/catalogo/genero.test.ts`

**Interfaces:**
- Produces: `montarGenero(g: string, musicas: MusicaCatalogo[], videos: VideoCatalogo[], indicePlaylists: IndicePlaylists | null): { top: PlaylistResumo | null; lancamentos: MusicaCatalogo[]; albuns: AlbumUnico[]; artistas: string[]; clipes: VideoCatalogo[] }` (filtra por `normalizarGenero(m.genero) === normalizarGenero(g)`; `top` = playlist `semana:genero:{G}` do índice, ou `null`).
- Tela aberta pela rota `/empire-play/genero/$genero` como camada (`useHistoryOverlay`) sobre o Buscar; `top === null` → uma linha "Ainda não há Top {gênero} da semana (precisa de 10 músicas no Global 100)".

- [ ] **Step 1:** Testes (acento/caixa normalizados, `top` nulo, lançamentos mais recentes primeiro, artistas sem repetição).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Tela; abrir o Top abre a `TelaPlaylist` de hoje por cima (sem misturar camadas: se a `TelaPlaylist` usa a camada antiga, a página de gênero a abre por rota `/charts?tab=live&playlist=` ou isolada — escolher a que mantém "voltar = fecha só a de cima" e registrar).
- [ ] **Step 4:** Roteiro: Buscar → Pop → voltar volta ao Buscar; gênero sem Top mostra a linha; 0 pedido novo ao abrir (teto 1).
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): página de gênero do Catálogo`.

### Task 11: Catálogo › Biblioteca e o salvar (P2)

**Files:**
- Create: `backend/src/services/bibliotecaService.ts`, `backend/src/controllers/bibliotecaController.ts`, `scripts/biblioteca.test.ts` (isolado)
- Modify: `backend/src/routes/api.ts` (`GET /api/biblioteca`, `POST /api/biblioteca/salvar`, `POST /api/biblioteca/remover`), `d1/schema.sql`
- Create: `src/components/Catalogo/beta/BibliotecaCatalogo.tsx`, `src/hooks/useBiblioteca.ts`, `src/components/Catalogo/beta/BotaoSalvar.tsx`
- Modify (só o Beta): página do artista no Beta, tela de playlist da comunidade no Beta, vídeo e álbum (♡ na página do lançamento, Task 16; até lá, no ⋯ das listas do Buscar)

**Interfaces:**
- Produces: tabela `CREATE TABLE IF NOT EXISTS biblioteca_item (jogador_id TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('album','video','playlist','artista')), ref TEXT NOT NULL, titulo TEXT NOT NULL, capa TEXT, em INTEGER NOT NULL, PRIMARY KEY (jogador_id, tipo, ref)) WITHOUT ROWID` (sob demanda).
- Produces: `GET /api/biblioteca` → `{ success: true, data: { tipo, ref, titulo, capa, em }[] }` (só do jogador da sessão; `WHERE jogador_id = ?` pela PK); `POST /salvar {tipo, ref, titulo, capa}` (UPSERT), `POST /remover {tipo, ref}`. **Jogador pela sessão (`verifySessionToken`, Bearer), nunca pelo corpo**; sem sessão → 401; "Vendo como": admin lê o do simulado, não grava. Limite: ≤ 500 itens por jogador (o 501º → 409 "Biblioteca cheia").
- Produces: `useBiblioteca(): { itens, salvo(tipo, ref): boolean, alternar(item): Promise<void> }` (React Query, `staleTime` 5 min, atualização otimista, sem intervalo; POST = ação da pessoa, **não** entra em `IGNORADOS`; o GET entra).
- Lista (protótipo `catalogo()` › biblioteca): Minhas playlists (n) · Playlists da comunidade (que eu salvei · n) · Salvos (n faixas, `/api/salvos` de hoje) · Artistas salvos (n) · Álbuns salvos (n) · Vídeos salvos (n) · Tocadas recentemente (de `lerHistorico`) · "Nova playlist" (editor de hoje). Cada linha abre a lista correspondente (camada `useHistoryOverlay`); lista vazia diz como salvar ("Toque no ♡ de um álbum para guardar aqui").

- [ ] **Step 1:** Testes do servidor com simulador D1 que **recusa** coluna/tabela inexistente: salvar/ler/remover; sem sessão → 401; corpo com `jogador_id` de outro é ignorado (grava no da sessão); tipo inválido → 400; 501º → 409; jogador comum não lê a biblioteca de outro.
- [ ] **Step 2:** FAIL → implementar → PASS. Custo no manual: 1 gravação por toque no ♡; leitura = itens do próprio jogador (PK).
- [ ] **Step 3:** `useBiblioteca` + `BotaoSalvar` (♡ 44 px, `aria-pressed`, rótulo "Salvar na Biblioteca"/"Remover da Biblioteca") + tela; ids `CA-playlists-*` (criar, editar, excluir, comunidade × minhas) com `data-inv`.
- [ ] **Step 4:** Roteiro: salvar um álbum, um vídeo, uma playlist da comunidade e um artista → aparecem na Biblioteca; remover some; outro jogador não vê; cada linha abre a tela certa; Nova playlist abre o editor; voltar volta à Biblioteca; **jogador comum tenta** gravar com o `tgId` de outro → grava no próprio.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commits `feat(biblioteca): salvar álbum, vídeo, playlist e artista (D1, pela sessão)` e `feat(beta): Catálogo › Biblioteca`.

### Task 12: Lista do Fórum

**Files:**
- Create: `src/components/Forum/beta/ForumBeta.tsx`, `src/lib/forum/lista.ts`, `src/lib/forum/lista.test.ts`
- Modify: `src/routes/empire-play.forum.tsx` (só: no Beta renderiza `ForumBeta`; com `?id=` abre o tópico de hoje **dentro da casca** até a Task 17)

**Interfaces:**
- Consumes: `useResumoForum` (Task 8); listas `/api/empire-play/{musicas,videos,albuns}`, `/api/forum/meus-comentarios`, awards (`api.listarAwardsTodos`) — as mesmas de `Forum.tsx`.
- Produces: `type TopicoLista = { chave: string; tipo: "musica" | "video" | "album"; titulo: string; artista: string; verificado: boolean; capa: string | null; tipoVideo?: string; notaLikes?: string; premiado: boolean; presave: boolean; resumo?: ResumoTopico; comentei: boolean | null; lancadoEm: string | null }`; `montarLista(...)`; `filtrarLista(l, f: { categoria: "tudo" | "musicas" | "videos" | "albuns"; naoComentei: boolean; tipoVideo?: string; texto: string; artista?: string; de?: string; ate?: string })`; `tiposDeVideo(l): string[]` (Todos + os presentes).
- `comentei === null` (meus-comentarios falhou) → nunca mostra "você ainda não comentou" e o filtro "Não comentei" fica desabilitado com aviso.

- [ ] **Step 1:** Testes: categoria, "Não comentei" (inclusive `null`), tipo de vídeo só em Vídeos, texto, artista, intervalo de datas, `notaLikes` **só** em vídeo (música/álbum com nota na fonte → `undefined`), resumo ausente → `resumo` undefined.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Tela do protótipo `forum()`: título e subtítulo, busca com botão Filtros (folha `useHistoryOverlay`: artista, de, até, limpar), `ScrollRow` `Tudo · Músicas · Vídeos · Álbuns · Não comentei`, fileira de tipo de vídeo, linha do tópico (capa 64/40, tipo, artista ✓, 👍 só vídeo, 🏆, 🚀 pre-save, último comentário, "N comentários · há X", "você ainda não comentou"), estados carregando/erro/vazio. Todos os ids `FO-*` com `data-inv`.
- [ ] **Step 4:** Roteiros: filtros e busca; `/empire-play/forum?tab=albuns&id=…` abre o tópico; resumo forçado a falhar (rota interceptada) → lista sem "0 comentários".
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): lista do Fórum com último comentário`.

### Task 13: Fechamento da Entrega 1

**Files:** `scripts/navegador/tv-beta-auditoria.mjs` (telas novas), `scripts/conferir-tv.sh`, `docs/beta-fundacoes.md` (seção "Fase 2 + 3 — Entrega 1"), `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md`, tabela 8 do spec, `docs/superpowers/proximos-passos.md` (aprendizados).

- [ ] **Step 1:** Auditoria em 320/390/1300 e deitado nas telas: `/charts` (cada aba), `/empire-play` (3 abas), gênero, `/empire-play/forum`, folha Compartilhar, folha Filtros. Sem exceção nova.
- [ ] **Step 2:** `inventario-2-3.mjs` com `PENDENTES_ATE` vazio para ids ≤ 13. `conferir-tv.sh` **completo** com `:8799` reconstruído → TUDO OK.
- [ ] **Step 3:** Revisão final da Entrega 1 (modelo mais caro): spec + inventário + custo + segurança da rota nova. Corrigir Critical/Important; Minor → pendências no manual.
- [ ] **Step 4:** Capturas protótipo | app com `LEGENDAS=` (`lado-a-lado.mjs`) de cada tela, dizendo o que confere e o que ainda é diferente e em qual task/fase; manual, cobertura, tabela 8, aprendizados (o que a revisão achou à mão vira checagem).
- [ ] **Step 5:** Commit `docs(2+3): Entrega 1 concluída` e **perguntar ao dono** se junta ao main (com a lista de decisões dele).

---

## Entrega 2 — Página do lançamento e `/meus-lancamentos`

### Task 14: Inventário do tópico, do editor e da Gestão Pre save

**Files:**
- Modify: `docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md` (seções `TP-*`, `ED-*`, `PS-*`)
- Modify: `scripts/navegador/inventario-2-3.mjs` (telas da Entrega 2)

- [ ] **Step 1:** `TP-*`: tudo o que a vista `selectedTopic` de `Forum.tsx` mostra e faz, nos 3 tipos (lista mínima do spec 5.3.4 + o que o código tiver a mais: ações de admin, pendente, redirecionamento "Comentários para", erros, carregar mais, editar comentário, reações, respostas, letras sincronizadas, encarte, faixas por disco, "Ver tópico", Visual, Shop/Info, selos, vídeo relacionado, deep link `id`).
- [ ] **Step 2:** `ED-*`: cada campo e ação do `EditModal` (spec 5.7.2, lista completa) com a função/rota que salva; `PS-*`: cada ação de `GestaoPreSave` com a rota.
- [ ] **Step 3:** `conferir-tv.sh` → TUDO OK (novos ids em `PENDENTES_ATE` 15–19). Commit `docs(2+3): inventário do tópico, do editor e do pre-save`.

### Task 15: `useTopicoBeta` (dados do tópico copiados de `Forum.tsx`)

**Files:**
- Create: `src/components/Lancamento/beta/useTopicoBeta.ts`, `src/lib/forum/topico.ts`, `src/lib/forum/topico.test.ts`

**Interfaces:**
- Produces: `parseIdLancamento(id: string): { origem: "atual" | "antigo"; id: string; tipo?: "musica" | "video" | "album" }`; `useTopicoBeta(ref: { tipo: "musica" | "video" | "album"; id: string; origem: "atual" | "antigo" }): { topico, comentarios, carregando, erro, recarregar, comentar(c), reagir(id, emoji), editar(id, texto), excluir(id), acoesAdmin }` com **as mesmas chamadas** (rota primária e reserva `/api/forum/comments`, `comment-reaction`, `comment-edit`, `comment`, `empire-play/admin/*`, timeout e token de corrida) de `Forum.tsx`.
- Produces: `comentarioVisivel(c, tipo): { mostrarNota: boolean }` (`mostrarNota` só em vídeo); `ordemComentarios` igual à de hoje; `respostasAninhadas(c[])`.

- [ ] **Step 1:** Testes: `parseIdLancamento("antigo-12")`, `"34"`; `mostrarNota` false em música/álbum; aninhamento e ordem iguais a `Forum.tsx` (comparar com fixture extraída do comportamento de hoje).
- [ ] **Step 2:** FAIL → implementar (copiar a lógica, não importar estado de `Forum.tsx`) → PASS.
- [ ] **Step 3:** Commit `feat(beta): dados do tópico para a página do lançamento`.

### Task 16: `PaginaLancamento` — partes comuns e ações de admin

**Files:**
- Create: `src/components/Lancamento/beta/PaginaLancamento.tsx`, `CabecalhoLancamento.tsx`, `CartaoComentarios.tsx`, `ListaComentarios.tsx`
- Create: `src/lib/forum/menuLancamento.ts` + teste

**Interfaces:**
- Consumes: `useTopicoBeta` (Task 15); `abrirCompartilhar` (Task 6); peças de hoje **sem editar**: `CommentModal`, `ReactionBar`, `ExtraMaterialButtons`/`VisualBlocosView`, `ScoreBadge`, `AwardBadge`, `PreSaveCounterBadge`, `VerifiedBadge`.
- Produces: `itensMenuLancamento(i: { ehDono: boolean; ehAdmin: boolean }): ("compartilhar" | "reportar" | "editar-lancamento" | "editar-topico" | "pendente" | "excluir")[]` — editar-lancamento só dono/admin; editar-topico/pendente/excluir só admin (excluir com a mesma confirmação de hoje).
- Ordem (spec 5.3.4, 1–8): cabeçalho (capa → tela cheia, título, artistas ✓, tipo, "Lançamento: dd/mm/aaaa", nº de faixas, degradê da capa) · selos · Tocar + 2º botão (♡ e ⋯ no topo) · Shop/Info/Visual · cartão de comentários (total, último, botão da janela de hoje, aviso Metacritic em música/álbum, Ver todos) · conteúdo do tipo (Task 17) · lista de comentários · "Avaliar & Comentar" fixo no rodapé.

- [ ] **Step 0:** ♡ do cabeçalho = `BotaoSalvar` (Task 11) com tipo `album`/`video` (música continua com o Salvos de faixa de hoje).
- [ ] **Step 1:** Teste de `itensMenuLancamento` (jogador comum: compartilhar, reportar; dono: + editar-lancamento; admin: todos).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Telas e ids `TP-*` comuns com `data-inv`. Roteiro `lancamento-2-3.mjs` (novo): comentar (nota pedida e não exibida em música), reagir, responder, editar o próprio, admin marca pendente; **jogador comum** não vê itens de admin e `POST /api/empire-play/admin/*` com sessão comum é recusado.
- [ ] **Step 4:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): página do lançamento (partes comuns)`.

### Task 17: Álbum, música e vídeo + troca dos links

**Files:**
- Create: `src/components/Lancamento/beta/ConteudoAlbum.tsx`, `ConteudoMusica.tsx`, `ConteudoVideo.tsx`
- Modify: `src/routes/empire-play.album.$id.tsx`, `src/components/Forum/beta/ForumBeta.tsx` (`?id=` abre a página nova como camada), `src/components/Charts/beta/ChartPlaylist.tsx` (Álbuns), `src/lib/catalogo/unico.ts` (`rota` final), "Ver no Fórum" do player Beta, `src/lib/catalogo/rotas.ts` (Beta: `/empire-play/album/$id` fica)

**Interfaces:**
- Consumes: `useTopicoBeta`, `PaginaLancamento` (Tasks 15–16); `EncarteViewer` sem editar.
- Álbum: faixas com "Disco N" se > 1 disco, número, título, artista, tocar (desabilitado + "Sem áudio no catálogo"), letra embaixo da faixa (sincronizada quando tocando), "Ver tópico"; Encarte (miniaturas → visualizador). Música: Letra em destaque (sincronizada/normal/"Letra oficial em processamento..."), "Do álbum". Vídeo: player com controles nativos no topo, tipo, título, artistas, data, "Mais vídeos" troca no lugar.

- [ ] **Step 1:** Telas e ids `TP-album-*`, `TP-musica-*`, `TP-video-*`.
- [ ] **Step 2:** Camada: aberta pelo Fórum/Catálogo/Charts com `useHistoryOverlay` (voltar fecha só ela; letra/encarte por cima fecham só eles).
- [ ] **Step 3:** `links-2-3.mjs` e `lancamento-2-3.mjs`: `/empire-play/forum?tab=albuns&id=…`, `/empire-play/album/antigo-…`, Charts › Álbuns, player "Ver no Fórum", `/album/$id` antigo — todos abrem a página nova no Beta e a tela de hoje na anterior.
- [ ] **Step 4:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): página do lançamento por tipo e links apontando para ela`.

### Task 18: `/meus-lancamentos` — lista e aba Pre-save

**Files:**
- Create: `src/components/Lancamento/beta/MeusLancamentos.tsx`, `AbaPreSave.tsx`
- Modify: `src/routes/meus-lancamentos.tsx`, entradas: `FolhaCriar.tsx` ("Editar meus lançamentos"), Meu Império › Estúdio, ⋯ "Editar lançamento" (Task 16)

**Interfaces:**
- `ScrollRow` `Músicas · Vídeos · Álbuns · Pre-save`; lista com Editar ou Publicar (faixa pendente sem tópico), dados das mesmas leituras do `EditModal`; Pre-save com as ações `PS-*` chamando as mesmas rotas de `GestaoPreSave`. Material antigo: editar e excluir.

- [ ] **Step 1:** Telas e ids `PS-*` e os da lista `ED-lista-*`.
- [ ] **Step 2:** Roteiro: as 3 entradas abrem a tela; Publicar uma faixa pendente (simulador); ações de pre-save chamam a rota certa; jogador comum só vê os próprios.
- [ ] **Step 3:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): Meus lançamentos e Pre-save`.

### Task 19: Editor no visual do protótipo

**Files:**
- Create: `src/components/Lancamento/beta/EditorLancamento.tsx` e subpartes por grupo (capa/mídia, campos, tracklist, encarte, letra/sync/extra)

**Interfaces:**
- Protótipo `pages.editar`: capa + "Trocar capa"/"Trocar mídia", campos em linhas com "Editar", Tracklist com ▲▼ e Publicar, "＋ Adicionar faixa" (inédita ou já publicada sem álbum), Encarte (◀ ▶ remover), Letra · Sincronizar letra (`SyncStudioModal`) · Material extra, "Salvar alterações". **Cada campo `ED-*` chama a mesma função/rota do `EditModal`**; campo do `EditModal` sem lugar no desenho → abre o trecho correspondente do `EditModal` de hoje e entra na legenda como diferença visual.

- [ ] **Step 1:** Ids `ED-*` todos com `data-inv` (os que abrem o trecho de hoje marcados `data-inv-legado`).
- [ ] **Step 2:** Roteiro: editar título, data, reordenar faixa, adicionar faixa nova (upload simulado), encarte mover/remover, letra, salvar → corpo enviado igual ao do `EditModal` de hoje (comparar com captura do pedido na versão anterior). EDIÇÃO CHARTS: nenhuma escrita fora de A:Q (teste do corpo).
- [ ] **Step 3:** `conferir-tv.sh` → TUDO OK. Commit `feat(beta): editor de lançamento no visual novo`.

### Task 20: Fechamento da Entrega 2

- [ ] **Step 1:** Auditoria nas telas da Entrega 2 (página do lançamento nos 3 tipos, letra, encarte, `/meus-lancamentos` e editor) em 320/390/1300 e deitado.
- [ ] **Step 2:** `inventario-2-3.mjs` com `PENDENTES_ATE` vazio; `conferir-tv.sh` completo → TUDO OK.
- [ ] **Step 3:** Revisão final da Entrega 2 (modelo mais caro); Critical/Important corrigidos; Minor → pendências.
- [ ] **Step 4:** Capturas lado a lado com legenda, manual (seção "Fase 2 + 3 — Entrega 2"), cobertura, tabela 8, `proximos-passos.md` (fase concluída, aprendizados). Apagar `.superpowers/sdd/<plano>/`.
- [ ] **Step 5:** Commit `docs(2+3): fase concluída` e **perguntar ao dono** se junta ao main.
