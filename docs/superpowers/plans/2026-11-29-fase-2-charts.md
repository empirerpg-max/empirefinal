# Fase 2 — Charts no Beta (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** no Beta, a tela `/charts` vira a do protótipo: Ao vivo = painel de playlists do Catálogo; os demais charts com cabeçalho de playlist, Tocar/Aleatório, linhas com ⋯ e cartão "Compartilhar" para o Social.

**Architecture:** tudo só na versão Beta (`useBeta().estado.versao === "beta"`); a versão anterior de `/charts` fica byte a byte igual. Os dados vêm das MESMAS chamadas de hoje (`getChartFilters`, `getChartData`, `/api/empire-play/playlists`). A única rota nova é de leitura do catálogo (`POST /api/empire-play/tocaveis`), que reaproveita o cruzamento que o Ao vivo já usa (`ligarFaixa` → `buscarNoCatalogo`). Regras puras em `src/lib/beta/charts.ts` (testáveis); telas em `src/components/Beta/Charts/`.

**Tech Stack:** React + TanStack Router, Cloudflare Workers, D1 (só leitura, com o cache de 15 min que já existe), canvas 2D, Playwright (`scripts/navegador/beta-casca.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` §5.5 e §6.22. Protótipo: `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html` (tela Charts).

## Global Constraints

- **Nenhuma lógica de charts muda:** cálculo, ingestão, D1 dos charts, planilha, `CHARTS_API` e as respostas dela ficam como estão. Nada em `backend/src/services/chartsD1/*`.
- **Versão anterior intocada:** `ChartsRealTime`, `ChartsGlobalView`, `ChartsCountryView`, `ChartsMonthlyView` não mudam de comportamento; o `<div className="fixed inset-0 top-[calc(4rem+env(safe-area-inset-top))] ...">` de `ChartsPage` mantém exatamente essa classe (o CSS do Beta mira nela).
- CLAUDE.md: botões com `min-w-0`, `px-1`+, ícone `shrink-0`, texto `truncate`; fileira de abas/filtros = `ScrollRow`; camada por cima = `useHistoryOverlay`, **exceto** a tela de playlist do Ao vivo, que usa o padrão antigo de `src/routes/empire-play.index.tsx` porque o `VitrineClipes` dentro dela troca o `history.state` inteiro (não misturar, ver `docs/beta-fundacoes.md` "Limites conhecidos"); menu ⋯ = `ActionSheet`, ação que muda de tela com `navega: true`; voltar = tela anterior.
- Textos visíveis em português, fonte Geist. Copy fixa: "Atualiza toda quinta", "Tocar", "Aleatório", "Adicionar à playlist", "Abrir no Fórum", "Compartilhar", "Postar no Feed", "Postar nos Stories", "Baixar imagem", "Copiar link", selo "♛ EMPIRE CHARTS".
- Novo POST automático em segundo plano entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).
- Testes: `bash scripts/rodar-testes-isolados.sh <arquivo>`; tsc tem 1 erro antigo em `adminAlbunsD1Controller.ts(175)` (ignorar só esse).
- Commits só em `claude/nice-euler-1yslj3`, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `Claude-Session: https://claude.ai/code/session_01P994Cs2esopiEkgGk8KMKs`.

## Review Focus

1. **Faixa sem áudio no catálogo** → a linha continua na lista (apagada), é pulada no Tocar/Aleatório e o ⋯ não oferece "Adicionar à playlist" (T1/T3 testam `filaTocavel`).
2. **Chart com 0 linhas tocáveis** → Tocar/Aleatório aparecem desabilitados, sem erro (T3).
3. **Cruzamento falha (rede/503)** → a lista aparece igual, só sem tocar; nada trava (T2 testa `ligarTitulos` devolvendo nulos).
4. **Capa que não carrega ou suja o canvas** → cartão sai com degradê, `toBlob` funciona (T5 testa o caminho sem capa).
5. **"Subiu N" sem semana anterior encontrada** → etiqueta cai para "Subiu"/"Caiu" sem número, nunca número errado contra o `st` da API (T1 testa `etiquetaMomento`).

---

### Task 1: Regras puras dos charts do Beta

**Files:**
- Create: `src/lib/beta/charts.ts`
- Test: `scripts/beta-charts.test.ts`

**Interfaces:**
- Produces:
  - `type LinhaChart = { pos: number; posTexto: string; capa?: string; titulo: string; artista: string; valor: string; valTotal: string; st: "↑" | "↓" | "=" | "NEW" }`
  - `camposDaLinha(r: ChartRow, categoriaId: string): LinhaChart` — as MESMAS expressões de `ChartsGlobalView` (`charts.tsx` ~574-582: `r.posicao || r.pos || r.p`, `r.capa || r.c`, `r.musica || r.titulo || r.album || r.tit || r.t || "—"`, etc.; `valTotal` vazio quando `categoriaId === "hot100"`); `pos` = número (`NaN`→0), `st` desconhecido → `"="`.
  - `tituloDoChart(l: LinhaChart): string` — `"${artista} - ${titulo}"`, ou só `titulo` sem artista (formato que `ligarFaixa` espera).
  - `semanaAnterior(datas: string[], data: string): string | null` — `datas[idx + 1]` (a lista vem da mais nova para a mais antiga), `null` se não houver.
  - `posicaoAnterior(l: LinhaChart, anteriores: LinhaChart[]): number | null` — compara título+artista normalizados (minúsculo, sem acento, espaços colapsados); menor posição se repetir.
  - `type Etiqueta = { tipo: "n1" | "estreia" | "subiu" | "mantem" | "caiu"; texto: string }`
  - `etiquetaMomento(l: LinhaChart, posAnt: number | null): Etiqueta`
  - `filaTocavel<T>(itens: (T | null)[]): T[]` e `embaralhar<T>(itens: T[], aleatorio?: () => number): T[]` (Fisher–Yates, não muda a entrada).

- [ ] **Step 1: testes que falham** em `scripts/beta-charts.test.ts`:
  - `camposDaLinha({posicao:"3", musica:"A", artista:"B", semana:"10", st:"↑"}, "spotify")` → `{pos:3, titulo:"A", artista:"B", valor:"10", st:"↑"}`; `{pos:"x"}` → `pos:0`, `titulo:"—"`; `hot100` com `total:"99"` → `valTotal:""`.
  - `tituloDoChart` → `"B - A"`; sem artista → `"A"`.
  - `semanaAnterior(["22/11","15/11"],"22/11")==="15/11"`; última → `null`.
  - `etiquetaMomento`: pos 1 → `{tipo:"n1", texto:"Nº 1"}` (mesmo com st NEW); st NEW → `"Estreia"`; st ↑ posAnt 7 pos 3 → `"Subiu 4"`; st ↑ posAnt null → `"Subiu"`; st ↑ posAnt 2 pos 3 (contradiz) → `"Subiu"`; st = → `"Mantém a posição"`; st ↓ posAnt 2 pos 5 → `"Caiu 3"`.
  - `posicaoAnterior` acha "Beyoncé"≈"beyonce"; ausente → `null`.
  - `filaTocavel([a,null,b])` → `[a,b]`; `embaralhar` com `aleatorio` fixo dá ordem esperada e mantém os mesmos itens.
- [ ] **Step 2:** rodar `bash scripts/rodar-testes-isolados.sh scripts/beta-charts.test.ts` → FALHA (módulo não existe).
- [ ] **Step 3:** implementar `src/lib/beta/charts.ts` (sem React, sem fetch).
- [ ] **Step 4:** rodar de novo → PASSA.
- [ ] **Step 5:** commit `feat(beta): regras puras dos charts`.

### Task 2: Rota de leitura `POST /api/empire-play/tocaveis` + cliente

**Files:**
- Create: `backend/src/controllers/tocaveisChartsController.ts`
- Modify: `backend/src/services/playlistsEmpirePlay.ts` (só exportar uma função nova, sem mudar as existentes), `backend/src/routes/api.ts`, `src/lib/uso/coletor.ts` (`IGNORADOS`), `docs/medicao-de-uso.md` (lista de ignorados)
- Create: `src/lib/beta/tocaveis.ts`
- Test: `scripts/playlists-empire-play.test.ts` (acrescentar), `scripts/beta-tocaveis.test.ts`

**Interfaces:**
- Produces (backend): `export function ligarTitulos(cat: CatalogoTocavel, titulos: string[]): ({ tocavel: boolean; musica: EmpirePlayCleanItem | null; capa_url: string | null } | null)[]` — usa `ligarFaixa(cat, t, i+1, "")`; título vazio → `null`.
- Rota: `POST /api/empire-play/tocaveis`, corpo `{ titulos: string[] }`; máx. 200 títulos, cada um cortado em 300 caracteres; fora disso → 400. Resposta `200 { faixas: [...] }` na mesma ordem, `Cache-Control: no-store`. Catálogo via `carregarCatalogoTocavel()` (cache de 15 min já existente); falha do catálogo → 503. Outro método → 405. Sem sessão obrigatória (é o mesmo dado público do Catálogo).
- Produces (front): `ligarTitulosNoCatalogo(titulos: string[]): Promise<(PlayableTrack | null)[]>` — lotes de 200, `toPlayableTrack(musica)` só quando `tocavel && musica`; cache em memória por título (Map do módulo); erro de rede → array de `null` do mesmo tamanho (nunca lança).

- [ ] **Step 1:** testes que falham: em `scripts/playlists-empire-play.test.ts`, `ligarTitulos` com um catálogo de 2 músicas (uma com `audioUrl`, outra sem) e títulos `["Art - Com Audio","Art - Sem Audio","Nada - X",""]` → `[tocavel true, tocavel false, musica null, null]`. Em `scripts/beta-tocaveis.test.ts`, `ligarTitulosNoCatalogo` com `fetch` falso: 250 títulos → 2 chamadas (200+50); `fetch` rejeitando → 250 `null`; segunda chamada com os mesmos títulos não chama `fetch`.
- [ ] **Step 2:** rodar os dois arquivos → FALHAM.
- [ ] **Step 3:** implementar `ligarTitulos`, o controller, registrar a rota em `api.ts` (perto de `getPlaylistsEmpirePlayController`), cliente e `IGNORADOS`.
- [ ] **Step 4:** rodar → PASSAM; `bunx tsc --noEmit -p .` sem erro novo.
- [ ] **Step 5:** commit `feat(beta): rota de leitura para tocar faixas dos charts`.

### Task 3: Lista do chart no Beta (cabeçalho, Tocar/Aleatório, linhas)

**Files:**
- Create: `src/components/Beta/Charts/CabecalhoChart.tsx`, `src/components/Beta/Charts/LinhaChartBeta.tsx`, `src/components/Beta/Charts/ChartsListaBeta.tsx`, `src/components/Beta/Charts/ChartsPaisBeta.tsx`
- Modify: `src/routes/charts.tsx` (só o ramo `beta` de `ChartsPage` e de `ChartsCategoryView`; exportar nada novo dele)

**Interfaces:**
- Consumes: T1 (`camposDaLinha`, `tituloDoChart`, `filaTocavel`, `embaralhar`), T2 (`ligarTitulosNoCatalogo`), `useEmpirePlayer().playSong(track, fila)`, `currentTrack`.
- Produces:
  - `CabecalhoChart({ capa?: string; nome: string; podeTocar: boolean; aoTocar: () => void; aoAleatorio: () => void })` — capa = da posição 1, nome, "Atualiza toda quinta", botões Tocar/Aleatório (desabilitados quando `!podeTocar`).
  - `LinhaChartBeta({ linha: LinhaChart; rotuloValor: string; track: PlayableTrack | null; tocando: boolean; aoTocar: () => void; aoMenu: () => void })` — posição · movimento (▲ ▼ = NEW, cores de hoje) · capa · título · artista · valor (+ TOTAL quando há); sem `track` fica apagada (`opacity-45`) e o clique não faz nada; botão ⋯ com `aria-label="Mais opções"`, 40px.
  - `ChartsListaBeta({ categoria: CategoryConfig; aoMenu: (l: LinhaChart, track: PlayableTrack | null, data: string) => void })` — mesmo estado/efeitos/filtros de `ChartsGlobalView` (datas, estilo, busca) com `ScrollRow` nas pílulas; depois de `rows` carregar, chama `ligarTitulosNoCatalogo(rows.map(r => tituloDoChart(camposDaLinha(r, id))))`. Tocar = `playSong(fila[0], fila)` com `fila = filaTocavel(tracks)` na ordem do chart (filtrada pela busca/estilo visível); Aleatório = mesmo com `embaralhar(fila)`.
  - `ChartsPaisBeta` — mesmo dado/filtros de `ChartsCountryView` (inclusive `ordenarPor="ordem"` das Paradas), linhas com `LinhaChartBeta`.
  - Para `CategoryConfig` e `TabId`: exportar os tipos de `charts.tsx` (`export interface CategoryConfig`), sem mudar valores.
- Visões exatamente como hoje: Global | Por país | Artistas do mês só em Spotify/Apple/YouTube (`ScrollRow`); Paradas abre direto em `ChartsPaisBeta`; "Artistas do mês" continua o `ChartsMonthlyView` atual nesta fase.
- Álbuns: linhas sem tocar; o clique abre o Fórum › Álbuns (`navigate({ to: "/empire-play/forum", search: { tab: "albuns", id } })`) com o `id` achado em `fetch("/api/empire-play/albuns")` (mesma fonte do `AlbumList`, só no primeiro clique) por título+artista normalizados; sem achar → toast "Álbum não encontrado no Fórum". Tocar/Aleatório não aparecem em Álbuns.

- [ ] **Step 1:** implementar os 4 componentes e ligar no ramo `beta` de `ChartsPage`/`ChartsCategoryView` (o ramo anterior continua chamando exatamente os componentes de hoje).
- [ ] **Step 2:** `bunx tsc --noEmit -p .` → só o erro antigo; `bash scripts/rodar-testes-isolados.sh scripts/beta-charts.test.ts` → PASSA.
- [ ] **Step 3:** `git diff src/routes/charts.tsx` mostra só: exports de tipo, imports novos e os ramos `beta ? ... : <igual a hoje>`.
- [ ] **Step 4:** commit `feat(beta): lista dos charts com cabeçalho e tocar`.

### Task 4: Ao vivo = painel de playlists do Catálogo

**Files:**
- Create: `src/components/Beta/Charts/AoVivoBeta.tsx`
- Modify: `src/routes/charts.tsx` (ramo `beta` da aba `live`)
- Create: `docs/superpowers/plans/2026-11-29-fase-2-conferencia-ao-vivo.md`

**Interfaces:**
- Consumes: `PlaylistsInicio({ onAbrir, pausado })`, `TelaPlaylist({ id, onFechar })`.
- Produces: `AoVivoBeta()` — cópia fiel do padrão de `src/routes/empire-play.index.tsx` (estado `activeSlidingPlaylist`, `pushState({ empireSlidingPlaylist: true })`, `popstate` que só fecha quando a entrada saiu, `history.back()` ao fechar, `createPortal` no `body`).

- [ ] **Step 1:** conferência R1 campo por campo: abrir `ChartsRealTime` (`charts.tsx` ~196-349) e a resposta de `/api/empire-play/playlists` (prévia `sala-tv`) e escrever a tabela no doc de conferência (Mundo por plataforma → "Top 100 ao vivo"; Por país → "Top 50 {país}"; "#1 agora"/valor cheio → posição 1 e valor; 30 s). Qualquer campo sem lugar vira uma linha "FALTA" e a tarefa para e reporta.
- [ ] **Step 2:** implementar `AoVivoBeta` e trocar só no Beta: `tab === "live" ? (beta ? <AoVivoBeta /> : <ChartsRealTime />)`. `ChartsRealTime` não é apagado (a versão anterior usa).
- [ ] **Step 3:** tsc limpo (fora o antigo).
- [ ] **Step 4:** commit `feat(beta): Ao vivo dos charts usa o painel de playlists`.

### Task 5: Cartão "Compartilhar" (canvas) e folha

**Files:**
- Create: `src/lib/beta/cartaoChart.ts`, `src/components/Beta/Charts/FolhaCompartilhar.tsx`
- Test: `scripts/beta-cartao-chart.test.ts`

**Interfaces:**
- Consumes: T1 (`etiquetaMomento`, `posicaoAnterior`, `semanaAnterior`, `camposDaLinha`), `getChartData` (só ao abrir a folha, para a semana anterior; `fetchCached` já guarda), `driveRawImg` (`/api/media/image?id=`, mesma origem → canvas não fica sujo).
- Produces:
  - `type DadosCartao = { selo: "♛ EMPIRE CHARTS" | "♛ EMPIRE HUB"; nomeChart?: string; pos?: number; etiqueta?: Etiqueta; titulo: string; artista: string; album?: string; capaUrl?: string; semana?: string }`
  - `type FormatoCartao = "feed" | "stories"`; `TAMANHO_CARTAO = { feed: [1080, 1350], stories: [1080, 1920] }`
  - `layoutCartao(d: DadosCartao, f: FormatoCartao): { capa: Retangulo; textos: { texto: string; x: number; y: number; tamanho: number; cor: string; peso: number }[] }` — pura; textos em caixa alta para música/artista, "Nº {pos}" grande na cor do app, rodapé `Semana de dd/mm/aaaa`; cores da etiqueta: n1 dourada `#F5C542`, estreia verde `#34D399`, subiu azul `#60A5FA`, mantém/caiu neutras `#A1A1AA`.
  - `desenharCartao(ctx: CanvasRenderingContext2D, d: DadosCartao, f: FormatoCartao, capa: HTMLImageElement | null): void` e `gerarCartao(d, f): Promise<Blob>` — espera `document.fonts.load("700 64px Geist")`, carrega a capa via `driveRawImg`; capa falhou ou `toBlob` lançou `SecurityError` → redesenha sem capa com degradê da cor do app.
  - `FolhaCompartilhar({ aberto; dados: DadosCartao; linkChart: string; aoPostar: (img: Blob, f: FormatoCartao) => void; aoFechar })` — `useHistoryOverlay`; troca Feed (4:5)/Stories (9:16) com `ScrollRow`; prévia (`<img>` do blob); botões "Postar no Feed"/"Postar nos Stories", "Baixar imagem" (`<a download="empire-chart.png">`), "Copiar link" (`navigator.clipboard.writeText(linkChart)` + toast).
- Link do chart: `/charts?tab={id}&q={título}`; `charts.tsx` `validateSearch` ganha `q?: string` (string, máx. 200) e só o Beta usa `q` para preencher a busca.

- [ ] **Step 1:** testes que falham: `layoutCartao` feed tem textos "♛ EMPIRE CHARTS", "Nº 5", título em caixa alta, "Semana de 22/11/2026"; stories usa altura 1920 e a capa cabe na largura; sem `pos` (fora dos Charts) não há "Nº"; etiqueta n1 usa `#F5C542`.
- [ ] **Step 2:** rodar → FALHA. **Step 3:** implementar. **Step 4:** rodar → PASSA; tsc limpo.
- [ ] **Step 5:** commit `feat(beta): cartão compartilhar dos charts`.

### Task 6: Menu ⋯ das linhas e postar no Social

**Files:**
- Modify: `src/components/Social/SocialPostComposer.tsx` (prop opcional nova), `src/components/Beta/Charts/ChartsListaBeta.tsx`, `ChartsPaisBeta.tsx`
- Create: `src/components/Beta/Charts/MenuLinhaChart.tsx`

**Interfaces:**
- Consumes: `ActionSheet({ aberto, titulo, acoes, aoFechar })`, `AddToPlaylistSheet({ track: PlaylistTrack | null, onClose })` com `toPlaylistTrack`, T5.
- Produces:
  - `SocialPostComposer` ganha `imagemInicial?: Blob` — ao montar, sobe pelo MESMO caminho de upload que o botão de foto usa hoje (pastas `socialPosts`/`socialStories` conforme `igMode`) e preenche `imageUrl`; sem a prop, nada muda.
  - `MenuLinhaChart({ linha; track; categoria; data; aoFechar })` — ações: "Adicionar à playlist" (só com `track`; abre `AddToPlaylistSheet`, que já tem Salvar), "Abrir no Fórum" (só com `track`; `navega: true`, `/empire-play/forum?tab=musicas&id={musica id}`), "Compartilhar" (abre `FolhaCompartilhar`); "Postar" abre `SocialPostComposer` com `initialIgMode` "Feed"/"Story" e `imagemInicial`, `telegramId`/perfis iguais aos que `social.tsx` passa hoje.

- [ ] **Step 1:** implementar a prop, o menu e ligar o `aoMenu` das listas.
- [ ] **Step 2:** tsc limpo; `git diff src/components/Social/SocialPostComposer.tsx` só acrescenta a prop e um `useEffect` que roda quando ela existe.
- [ ] **Step 3:** commit `feat(beta): menu das linhas dos charts e postar cartão`.

### Task 7: Navegador, docs e prévia

**Files:**
- Modify: `scripts/navegador/beta-casca.mjs` (mocks de `getChart`, `getFilters`, `/api/empire-play/playlists`, `/api/empire-play/tocaveis`), `docs/beta-fundacoes.md`, spec §8 (fase 2 ✅)

- [ ] **Step 1:** cenários em 360px e 1280px, versão Beta: `/charts` abre em Ao vivo com o painel; abrir playlist + voltar fecha só ela; aba Spotify mostra cabeçalho com "Atualiza toda quinta", Tocar habilitado, linha sem áudio apagada; ⋯ → Compartilhar mostra prévia e troca Feed/Stories; voltar fecha só a folha; nenhum botão com texto cortado ("…") na fileira de abas. Versão anterior: `/charts` igual a hoje (Ao vivo com Mundo/Por país).
- [ ] **Step 2:** `node scripts/navegador/beta-casca.mjs` → todos OK; capturas em 360px enviadas ao usuário.
- [ ] **Step 3:** atualizar docs; commit `docs(beta): fase 2 charts`; push e prévia `sala-tv` (sem publicar em produção).
