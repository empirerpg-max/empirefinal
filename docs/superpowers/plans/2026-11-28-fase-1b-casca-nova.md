# Fase 1b: casca nova do Beta test (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** quem está na versão **beta** (`estado.versao === "beta"`) passa a ver a navegação nova: topo novo, 5 abas (barra no celular, trilho no tablet, barra lateral no computador), folha Criar, Meu Império com os atalhos do antigo ☰, fileiras de abas do Início e do Social › Imprensa, faixa "Vendo como" e fonte Geist. Quem está na versão anterior não vê nenhuma mudança, a não ser os textos corrigidos (404 em português, resquícios de Telegram).

**Architecture:** `RootInner` (`src/routes/__root.tsx`) escolhe a casca pela versão do `useBeta()`. A casca de hoje (topo + ☰ + `BottomNav`) fica intacta, só passa para um componente próprio. A casca nova mora em `src/components/CascaBeta/*`. As regras puras (qual aba cada rota marca, qual tamanho de tela) ficam em `src/lib/beta/casca.ts`, testadas sem navegador. Nenhuma rota, API, tabela ou lógica de charts muda. Tudo que a casca nova abre é uma URL que já existe.

**Tech Stack:** React + TanStack Router, Tailwind, `motion`, Bun test (`bash scripts/rodar-testes-isolados.sh <arquivo>`), `@fontsource-variable/geist`.

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`: 5.1 (casca, rotas, ☰), 5.2 (fileira do Início), 5.6 (fileira do Social), 5.7.1 (Criar), 5.8 (Meu Império), 6.9 (404), 6.10 (computador e tablet), 6.17 (Geist), 6.18 (Vendo como) e 7 (textos de Telegram). Base: `docs/superpowers/plans/2026-11-28-fase-1a-beta-test-base.md`, `docs/beta-fundacoes.md`.

## Global Constraints

- O app roda no Cloudflare Workers; nunca assumir Telegram (`CLAUDE.md`).
- **Versão anterior intocada:** com `versao !== "beta"`, o HTML da casca é o mesmo de hoje (topo com ☰ e Recarregar, `BottomNav` de 10 itens, `SeloBeta`/`FaixaVersaoAnterior` da 1a).
- **Nenhuma leitura nova de planilha nem do D1.** A casca nova só usa dados que o app já tem (`getStoredLogin()`, `useBeta`, `useIsAdmin`, `useJogador`). Nada de `fetch` novo.
- **Charts:** nenhuma lógica, cálculo ou dado muda; no Beta só a fonte (6.17).
- **EDIÇÃO CHARTS:** não é tocada.
- **Voltar = tela anterior:** toda folha usa `Folha` (`src/components/Beta/Folha.tsx`, já com `useHistoryOverlay`). Não navegar com `replace: true` com folha aberta (`docs/beta-fundacoes.md`, "Limites conhecidos").
- **Botões com texto:** `min-w-0`, padding real (`px-1`+), ícone `shrink-0`, texto `truncate`. Fileira de abas = `ScrollRow`, cada aba `shrink-0` e **sem cortar texto**. Alvo de toque ≥ 40 px (`min-h-10`).
- **Tamanhos (6.10), pela largura da janela:** até 699 px = celular (barra de baixo); 700–999 px = tablet (trilho lateral); ≥1000 px = computador (barra lateral de 240 px, conteúdo com no máximo ~1100 px).
- **Topo em 320 px:** logo, selo e os 4 botões (lupa, ＋, sino, foto) com `shrink-0`; o nome "EMPIRE HUB" some abaixo de 370 px de topo (`@container`, `@max-[369px]:hidden`).
- **Medição:** nenhum POST automático novo. Se surgir um, entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).

## Review Focus

1. **Link profundo com a casca nova:** `/empire-play/forum?tab=musicas&id=…`, `/social?postId=…`, `/charts?tab=hot100` e `/tours/$nome?id=…` abrem a mesma tela de hoje. A aba certa fica marcada (Fórum, Social, Charts, Início). Teste em T1 (`abaDaRota`).
2. **Trocar de versão sem recarregar a casca errada:** o `FolhaVoltarVersao` da 1a recarrega o app. Uma troca de `versao` no meio da sessão, vinda do cache do aparelho, não pode deixar as duas cascas na tela. Teste em T6 (só uma `nav[aria-label="Navegação principal"]`).
3. **Admin vendo como outro jogador e jogador comum:** a faixa "Vendo como" aparece com `isImpersonating()` e some sem ela. O grupo Admin do Meu Império só aparece com `useIsAdmin()`. Testes em T5.
4. **Celular de 320 px e tablet de 700 px:** nada sobrepõe nem corta no topo e nas abas, e o mini player da TV (`TvMiniPlayer`) fica acima da barra de baixo. Conferência no navegador em T7, com prints em 320, 360, 700 e 1024 px.
5. **Tocar na aba ativa:** volta ao topo da tela (`#app-scroll` com `scrollTop` 0) e não navega. Teste em T3.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/beta/casca.ts` (novo) | `ABAS_BETA`, `abaDaRota`, `tamanhoDaCasca`, `FILEIRA_INICIO`, `ITENS_CRIAR` |
| `src/components/CascaBeta/TopoBeta.tsx` (novo) | topo novo + faixa "Vendo como" |
| `src/components/CascaBeta/NavegacaoBeta.tsx` (novo) | barra de baixo / trilho / barra lateral |
| `src/components/CascaBeta/FolhaCriar.tsx` (novo) | folha Criar |
| `src/components/CascaBeta/MeuImperioAtalhos.tsx` (novo) | grupos do Meu Império em `/perfil` (Beta) |
| `src/components/CascaBeta/FileiraInicio.tsx` (novo) | Para você · Empire TV · Turnês · Premiações |
| `src/components/CascaBeta/CascaBeta.tsx` (novo) | junta topo + fileira + conteúdo + navegação |
| `src/routes/__root.tsx` | escolhe a casca; casca de hoje vira `CascaAnterior` (mesmo JSX); 404 em português |
| `src/routes/perfil.tsx` | no Beta, mostra `MeuImperioAtalhos` |
| `src/routes/social.tsx`, `src/routes/acervo.tsx` | aba Imprensa (Beta) / fileira do Social no `/acervo` (Beta) |
| `src/routes/empire-play.gestao.index.tsx` | `tab` aceita também `banners` e `empiretv` (as abas já existem em `Gestao.tsx`, só admin) |
| `src/styles.css` | Geist e pesos/itálico só sob `html[data-versao="beta"]` |
| textos de Telegram (seção 7) | `src/routes/ponto.index.tsx`, `GlobalLinkModal` (`__root.tsx`), `Gestao.tsx`, `acesso-rapido.tsx` e o que a busca achar |
| `docs/beta-fundacoes.md` | seção "Casca nova (1b)" |
| `scripts/beta-casca-*.test.ts` (novos) | testes |

---

### Task 1: regras puras da casca

**Files:**
- Create: `src/lib/beta/casca.ts`
- Test: `scripts/beta-casca-regras.test.ts`

**Interfaces:**
- Produces:
  - `type AbaBeta = "inicio" | "catalogo" | "forum" | "charts" | "social"`
  - `ABAS_BETA: readonly { id: AbaBeta; rotulo: string; to: string }[]`, nesta ordem:
    - Início `/`
    - Catálogo `/empire-play`
    - Fórum `/empire-play/forum`
    - Charts `/charts`
    - Social `/social`
  - `abaDaRota(pathname: string): AbaBeta | null`
  - `tamanhoDaCasca(largura: number): "celular" | "tablet" | "computador"`
  - `FILEIRA_INICIO: readonly { rotulo: string; to: string }[]`:
    - Para você `/`
    - Empire TV `/tv`
    - Turnês `/tours`
    - Premiações `/awards`
  - `naFileiraInicio(pathname: string): boolean`
  - `type ItemCriar = { id: string; rotulo: string; to: string; search?: Record<string, string>; soAdmin?: boolean }`
  - `ITENS_CRIAR: { principais: ItemCriar[]; editar: ItemCriar; mais: ItemCriar[] }`

**Mapa da `abaDaRota`:** prefixos da tabela 5.1, por ordem do prefixo mais longo:

| Rota | Aba |
|---|---|
| `/empire-play/forum` | forum |
| `/empire-play/gestao`, `/empire-play/gestao-presave`, `/empire-play/presave` | null |
| demais `/empire-play`, `/artistas`, `/albuns`, `/album` | catalogo |
| `/charts` | charts |
| `/social`, `/acervo` | social |
| `/` exato, `/tv`, `/tours`, `/awards` | inicio |
| `/perfil`, `/ponto`, `/market`, `/premiacoes`, `/festivais`, `/acesso-rapido`, `/tutorial`, `/acoes`, `/gestao-usuarios`, `/uso-do-app`, `/beta-admin`, qualquer outra | null |

**Conteúdo de `ITENS_CRIAR`:** todas as URLs já existem. Os rótulos vêm do 5.7.1.

`principais`:

| id | rótulo | to | search |
|---|---|---|---|
| musica | Nova música | `/empire-play/gestao` | `{tab:"musica"}` |
| video | Novo vídeo | `/empire-play/gestao` | `{tab:"video"}` |
| album | Novo álbum | `/empire-play/gestao` | `{tab:"album"}` |
| presave | Pre-save | `/empire-play/gestao-presave` | — |
| post | Post Social | `/social` | — |
| faixa | Faixa álbum | `/empire-play/gestao` | `{tab:"album"}` |

`editar`: Editar meus lançamentos → `/empire-play/gestao`.

`mais`:

| id | rótulo | to | search / flag |
|---|---|---|---|
| antigo | Material antigo | `/empire-play/gestao/album-antigo` | — |
| sync | Sincronizar letra | `/empire-play/gestao` | — |
| performance | Performance Award | `/empire-play/gestao` | — |
| noticia | Notícia | `/acervo` | — |
| revista | Revista | `/acervo` | — |
| entrevista | Entrevista | `/acervo` | — |
| turne | Nova turnê | `/acoes/tour` | — |
| playlist | Nova playlist | `/empire-play/playlists/nova` | — |
| artista | Novo artista | `/artistas` | `{filter:"mine"}` |
| cinema | Cinema (em breve) | `/acoes/cinema` | — |
| banners | Banners | `/empire-play/gestao` | `{tab:"banners"}`, `soAdmin` |
| tv | Grade da TV | `/empire-play/gestao` | `{tab:"empiretv"}`, `soAdmin` |

As subfolhas de Novo álbum e de Pre-save (5.7.1) ficam para a fase 3, quando a Gestão aceitar o modo pelo link. Até lá, os dois itens abrem a tela direto. Registrar isso em `docs/beta-fundacoes.md` (T7).

- [ ] **Step 1: Write the failing test** (`scripts/beta-casca-regras.test.ts`)

```ts
import { test, expect } from "bun:test";
import { abaDaRota, tamanhoDaCasca, naFileiraInicio, ABAS_BETA, ITENS_CRIAR } from "../src/lib/beta/casca";

test("abaDaRota segue a tabela 5.1", () => {
  expect(abaDaRota("/")).toBe("inicio");
  expect(abaDaRota("/tv")).toBe("inicio");
  expect(abaDaRota("/tours/Nova%20Valente")).toBe("inicio");
  expect(abaDaRota("/awards/vma")).toBe("inicio");
  expect(abaDaRota("/empire-play")).toBe("catalogo");
  expect(abaDaRota("/empire-play/playlists/abc")).toBe("catalogo");
  expect(abaDaRota("/artistas/Nova")).toBe("catalogo");
  expect(abaDaRota("/empire-play/forum")).toBe("forum");
  expect(abaDaRota("/charts")).toBe("charts");
  expect(abaDaRota("/social")).toBe("social");
  expect(abaDaRota("/acervo")).toBe("social");
  expect(abaDaRota("/empire-play/gestao")).toBeNull();
  expect(abaDaRota("/empire-play/gestao-presave")).toBeNull();
  expect(abaDaRota("/perfil")).toBeNull();
  expect(abaDaRota("/ponto/valores")).toBeNull();
  expect(abaDaRota("/tvx")).toBeNull(); // prefixo só vale até a barra
});

test("tamanhoDaCasca: 699 celular, 700 tablet, 999 tablet, 1000 computador", () => {
  expect(tamanhoDaCasca(320)).toBe("celular");
  expect(tamanhoDaCasca(699)).toBe("celular");
  expect(tamanhoDaCasca(700)).toBe("tablet");
  expect(tamanhoDaCasca(999)).toBe("tablet");
  expect(tamanhoDaCasca(1000)).toBe("computador");
});

test("fileira do Início só em /, /tv, /tours*, /awards*", () => {
  for (const p of ["/", "/tv", "/tours", "/tours/x", "/awards", "/awards/vma"]) expect(naFileiraInicio(p)).toBe(true);
  for (const p of ["/charts", "/perfil", "/tv-teste-som"]) expect(naFileiraInicio(p)).toBe(false);
});

test("5 abas na ordem do spec e Criar com 6 principais", () => {
  expect(ABAS_BETA.map((a) => a.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
  expect(ITENS_CRIAR.principais).toHaveLength(6);
  expect(ITENS_CRIAR.mais.filter((i) => i.soAdmin).map((i) => i.id)).toEqual(["banners", "tv"]);
});
```

- [ ] **Step 2: Run it.**
  Run: `bash scripts/rodar-testes-isolados.sh scripts/beta-casca-regras.test.ts`
  Expected: FAIL (o módulo não existe).
- [ ] **Step 3: Implement `src/lib/beta/casca.ts`** com as assinaturas e tabelas acima. Comparar prefixo com `p === pre || p.startsWith(pre + "/")`.
- [ ] **Step 4: Run it.**
  Expected: `OK … 4 pass`.
- [ ] **Step 5: Commit**: `feat(beta): regras da casca nova (abas, tamanhos, Criar)`.

---

### Task 2: topo novo e faixa "Vendo como"

**Files:**
- Create: `src/components/CascaBeta/TopoBeta.tsx`
- Test: `scripts/beta-casca-telas.test.ts` (no mesmo estilo de render de `scripts/beta-test-telas.test.ts`)

**Interfaces:**
- Consumes:
  - `SeloBeta` (`src/components/Beta/SeloBeta.tsx`)
  - `BuscaRapida` (`src/components/BuscaRapida.tsx`)
  - `NotificationBell` (`src/components/NotificationBell.tsx`)
  - `getStoredLogin`, `isImpersonating`, `stopImpersonating` (`src/components/LoginScreen.tsx`)
  - `driveImg`, `driveRawImg` (mesmos usados no `BottomNav` de hoje)
- Produces:
  - `TopoBeta({ aoCriar, mostrarCriar }: { aoCriar: () => void; mostrarCriar: boolean })`, que é o elemento `header`.
  - `ALTURA_TOPO_BETA = 56` (px, sem safe-area) e `ALTURA_VENDO_COMO = 32`, exportados.
  - `alturaTopoBeta(vendoComo: boolean): string`, uma expressão `calc(...)` com `env(safe-area-inset-top)`.

**Comportamento:**
- **Linha do topo:** `@container` com logo (Link `/`, 36 px) · "EMPIRE HUB" (`@max-[369px]:hidden`, `whitespace-nowrap`) · `SeloBeta` · espaçador · lupa (`BuscaRapida`) · ＋ (botão `aria-label="Criar"`, mesmo molde do sino, só quando `mostrarCriar`) · sino · foto.
- **Foto:** Link `/perfil`, `aria-label="Meu Império"`, foto do login em cinza neutro, com a mesma cascata sized → raw → falhou do `BottomNav`. Quando falhar, mostra o ícone `User`.
- **Sem** ☰ e **sem** Recarregar.
- **Faixa "Vendo como":** quando `isImpersonating()`, uma faixa fixa abaixo do topo com `Vendo como @{getStoredLogin()?.usuario}` e o botão "Voltar a ser admin". O botão faz `if (stopImpersonating()) window.location.reload()`, como em `perfil.tsx:111-116`.

- [ ] **Step 1: Write failing tests**:
  - `"topo do Beta tem lupa, Criar, sino e Meu Império, sem ☰"`: render; existem os botões/links com `aria-label` "Criar" e "Meu Império"; não existe `aria-label` "Abrir menu".
  - `"Criar some quando mostrarCriar=false"`: no computador o Criar fica na barra lateral.
  - `"faixa Vendo como só com isImpersonating"`: mock de `isImpersonating` true mostra o texto "Vendo como"; false não mostra.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement `TopoBeta.tsx`.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**: `feat(beta): topo novo e faixa Vendo como`.

---

### Task 3: navegação de 5 abas (barra, trilho, barra lateral)

**Files:**
- Create: `src/components/CascaBeta/NavegacaoBeta.tsx`
- Test: `scripts/beta-casca-telas.test.ts`

**Interfaces:**
- Consumes: `ABAS_BETA`, `abaDaRota`, `tamanhoDaCasca` (T1).
- Produces:
  - `useTamanhoCasca(): "celular" | "tablet" | "computador"`. Usa `window.innerWidth` + `resize` e começa em `"celular"` no SSR.
  - `NavegacaoBeta({ tamanho, aoCriar }: { tamanho: …; aoCriar: () => void })`.
  - `LARGURA_TRILHO = 88` e `LARGURA_LATERAL = 240`, exportados.

**Comportamento:**
- **Celular:** barra fixa embaixo (`bottom: max(0.75rem, env(safe-area-inset-bottom))`), 5 itens de largura igual, ícone `shrink-0` + rótulo `truncate`, cabendo em 320 px.
- **Tablet:** trilho fixo à esquerda (88 px), ícone + nome.
- **Computador:** barra lateral fixa (240 px), nesta ordem:
  - logo;
  - botão **Criar**, que chama `aoCriar`;
  - as 5 abas;
  - "Sua biblioteca": Minhas playlists → `/empire-play/playlists`;
  - "Meu Império": Perfil e economia → `/perfil`, Meus lançamentos → `/empire-play/gestao`.
- **Em todos os tamanhos:**
  - `nav aria-label="Navegação principal"`;
  - aba ativa com `aria-current="page"`;
  - tocar na aba ativa faz `preventDefault` e `document.getElementById("app-scroll")?.scrollTo({ top: 0, behavior: "smooth" })`;
  - ícones: Início `Home`, Catálogo `PlayCircle`, Fórum `MessagesSquare`, Charts `TrendingUp`, Social `Share2`.

- [ ] **Step 1: Write failing tests**:
  - `"celular: 5 links na ordem e Fórum marcado em /empire-play/forum"`: renderiza com a rota `/empire-play/forum`. Espera 5 links com os rótulos de `ABAS_BETA` e `aria-current="page"` só em Fórum.
  - `"tocar na aba ativa sobe ao topo e não navega"`: cria um `#app-scroll` com `scrollTo` mock, clica na aba ativa, espera `scrollTo` chamado com `{top:0}` e a rota igual.
  - `"computador tem Criar e Sua biblioteca"`: com `tamanho="computador"`, existem o botão "Criar" e o link "Minhas playlists".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement `NavegacaoBeta.tsx`.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**: `feat(beta): navegação de 5 abas por tamanho de tela`.

---

### Task 4: folha Criar

**Files:**
- Create: `src/components/CascaBeta/FolhaCriar.tsx`
- Modify: `src/routes/empire-play.gestao.index.tsx:5-8`. O `validateSearch` passa a aceitar também `"banners" | "empiretv"`; o tipo é `TabType` de `Gestao.tsx:49`. As abas só aparecem para admin dentro da Gestão (`Gestao.tsx:1909-1910`), então nada se abre a mais.
- Test: `scripts/beta-casca-telas.test.ts`

**Interfaces:**
- Consumes: `ITENS_CRIAR` (T1), `Folha`, `useIsAdmin`.
- Produces: `FolhaCriar({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void })`.

**Comportamento:**
- Usa `Folha` com título "Criar". O ✕, tocar fora, Esc e o voltar já vêm prontos.
- Grade de 3 colunas com os 6 principais.
- Linha "✎ Editar meus lançamentos ›".
- Botão "Mais opções (N)" com `aria-expanded`. Ele abre, dentro da própria folha, uma lista de 2 colunas com alvos de 44 px. N conta só os itens visíveis: 10 para jogador; mais 2 (`soAdmin`) para admin.
- Altura máxima `max-h-[62dvh]` com rolagem interna.
- **Navegar a partir de um item:** chamar `fechar(() => navigate({ to, search }))` da `Folha`. Assim a entrada da folha sai do histórico antes de navegar, e o voltar não reabre a folha.

- [ ] **Step 1: Write failing tests**:
  - `"Criar mostra 6 principais e esconde Mais opções"`: 6 botões principais visíveis; "Material antigo" ausente até clicar em "Mais opções (10)".
  - `"admin vê Banners e Grade da TV em Mais opções (12)"`: com `useIsAdmin` mock true.
  - `"item navega para a URL do mapa"`: clicar em "Nova música" chama `navigate` com `{ to: "/empire-play/gestao", search: { tab: "musica" } }`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `FolhaCriar.tsx` e a mudança do `validateSearch`.
- [ ] **Step 4: Run.** Expected: PASS. Rodar também `bash scripts/rodar-testes-isolados.sh scripts/beta-test-telas.test.ts`.
- [ ] **Step 5: Commit**: `feat(beta): folha Criar`.

---

### Task 5: Meu Império, fileiras do Início e do Social

**Files:**
- Create: `src/components/CascaBeta/MeuImperioAtalhos.tsx`, `src/components/CascaBeta/FileiraInicio.tsx`
- Modify:
  - `src/routes/perfil.tsx`: no Beta, renderiza `<MeuImperioAtalhos />` logo abaixo do bloco do cabeçalho/nível. O resto do perfil continua igual.
  - `src/routes/social.tsx:1545-1549`: no Beta, a fileira ganha a aba "Imprensa", um Link para `/acervo` (depois de "Tá na Mídia"). A aba "Config" continua (ela sai só na fase 4).
  - `src/routes/acervo.tsx`: no Beta, no topo, aparece uma `ScrollRow` com "Feed" (→ `/social`) e "Imprensa" (ativa).
- Test: `scripts/beta-casca-telas.test.ts`

**Interfaces:**
- Consumes: `FILEIRA_INICIO`, `naFileiraInicio` (T1), `ScrollRow`, `useIsAdmin`, `useBeta`.
- Produces:
  - `MeuImperioAtalhos()`.
  - `FileiraInicio()`: retorna `null` fora das rotas de `naFileiraInicio`. Quem a monta é a `CascaBeta` (T6).
  - `sair(): void`, exportado de `MeuImperioAtalhos.tsx`. É o mesmo corpo do Sair do ☰ (`__root.tsx:1065-1068`): `clearStoredLogin(); localStorage.removeItem("tg_user_cache"); window.location.reload()`.

**Grupos do `MeuImperioAtalhos`:** todos são links para URLs que já existem. Cobrem os itens que saem do ☰ (5.1) e do `BottomNav` antigo (Tour, TV, Ponto, Acervo).

| Grupo | Itens |
|---|---|
| Estúdio | Meus lançamentos `/empire-play/gestao` · Meus Spotlight Banners `/empire-play/gestao` |
| Economia | Ponto `/ponto` · Market `/market` · Leilão `/market/leilao` |
| Premiações e festivais | Abrir Premiações `/awards` · Indicar `/premiacoes/indicar` · Votação `/premiacoes/votacao` · Inscrição em festival `/festivais/inscricao` |
| Biblioteca | Minhas playlists `/empire-play/playlists` · Artistas `/artistas` · Discografia `/empire-play/albuns` |
| Admin (só `useIsAdmin()`) | Gestão de usuários `/gestao-usuarios` · Uso do app `/uso-do-app` · Beta test (reportes e chave) `/beta-admin` · Banners `/empire-play/gestao?tab=banners` · Programação da Empire TV `/empire-play/gestao?tab=empiretv` |
| App | Canais oficiais `/acesso-rapido` · Guia de Sobrevivência `/tutorial` · Sair (botão, `sair()`) |

- [ ] **Step 1: Write failing tests**:
  - `"Meu Império cobre os itens do antigo ☰"`: existem links com os hrefs `/acesso-rapido`, `/artistas`, `/empire-play/albuns`, `/empire-play/playlists`, `/market`, `/tutorial`, `/ponto` e o botão "Sair".
  - `"grupo Admin só para admin"`: `/beta-admin` está ausente com `useIsAdmin` false e presente com true.
  - `"fileira do Início marca Empire TV em /tv e some em /charts"`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** os componentes e as três mudanças de rota. Em `perfil.tsx`, `social.tsx` e `acervo.tsx`, a condição é `useBeta().estado.versao === "beta"`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**: `feat(beta): Meu Império, fileiras do Início e do Social`.

---

### Task 6: ligar a casca nova no `__root`, Geist, 404 e textos

**Files:**
- Create: `src/components/CascaBeta/CascaBeta.tsx`
- Modify:
  - `src/routes/__root.tsx`:
    1. O JSX de hoje entre `{/* Top Bar */}` e o fim do menu ☰ (`AnimatePresence`), mais o `<BottomNav />`, vai **sem mudança** para `function CascaAnterior(...)`.
    2. `RootInner` renderiza `estadoBeta.versao === "beta" ? <CascaBeta /> : <CascaAnterior …/>`. Popups, `RouteTransitionOverlay`, `#app-scroll`, players, `TvMiniPlayer`, `InstallPrompt` e `Toaster` ficam fora das cascas, comuns às duas.
    3. `paddingTop` e `paddingBottom` do `#app-scroll` vêm da casca ativa. Beta: `alturaTopoBeta(...)` em cima; embaixo `6rem` no celular e `2rem` no tablet e no computador.
    4. `NotFoundComponent`: "Page not found" passa a "Página não encontrada", e "Go home" passa a "Voltar ao Início" (nas duas versões).
    5. Um efeito põe `document.documentElement.dataset.versao = estadoBeta.versao`.
  - `src/styles.css`: `@import "@fontsource-variable/geist";`. Sob `html[data-versao="beta"]`: `body` com `font-family: "Geist Variable", "Inter", system-ui, sans-serif`; `.font-black { font-weight: 700 }`; `.italic { font-style: normal }`. Fjalla One e Poppins: no Beta, `font-family` herdado (Geist). Isso muda só a aparência dos Charts.
  - `package.json`: `bun add @fontsource-variable/geist`.
  - **Textos de Telegram (seção 7)**, nas duas versões, só no texto visível (nomes internos não mudam):
    - `/ponto`: "Entre na sua conta para acessar o Ponto."
    - `GlobalLinkModal`: "Entre na sua conta primeiro".
    - `Gestao.tsx`: "Entre na sua conta para continuar."
    - `acesso-rapido.tsx`: "Canais oficiais".
    - Modal "Identidade Imperial": **antes de remover, conferir com `rg -n "setShowIdModal\(true\)" src`**. Se nada abre o modal, tirar só o texto "DIGITE SEU ID TELEGRAM" para "Digite seu ID"; se algo abre, também. Não remover o modal nesta fase.
    - Depois, rodar `rg -n "Telegram" src --glob '*.tsx'` e trocar só strings em JSX/`toast` que o jogador lê. Listar no commit o que ficou de fora e por quê.
- Test: `scripts/beta-casca-telas.test.ts`

**Interfaces:**
- Consumes: T2–T5.
- Produces: `CascaBeta()`. Monta `TopoBeta`, `FileiraInicio` (logo abaixo do topo, fixa, só nas rotas dela; soma 48 px ao `paddingTop`), `NavegacaoBeta` e `FolhaCriar`. O estado `criarAberto` vive aqui. No computador, `TopoBeta mostrarCriar={false}` e o conteúdo ganha margem esquerda de 240 px (88 px no tablet).

- [ ] **Step 1: Write failing tests**:
  - `"versão anterior: casca de hoje (☰ e Recarregar), sem Criar no topo"`.
  - `"versão beta: uma só nav Navegação principal e sem ☰"`.
  - `"404 em português"`: `NotFoundComponent` mostra "Página não encontrada".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all the Beta tests**:
  `for f in scripts/beta-test-*.test.ts scripts/beta-casca-*.test.ts; do bash scripts/rodar-testes-isolados.sh $f; done && bun run build`
  Expected: tudo `OK` e o build conclui.
- [ ] **Step 5: Commit**: `feat(beta): casca nova ligada à versão beta; Geist; 404 e textos`.

---

### Task 7: conferência no navegador, documentação e link de teste

**Files:**
- Modify: `docs/beta-fundacoes.md` (seção "Casca nova (1b)": arquivos, regras de T1, o que ficou para a fase 3: subfolhas do Criar, `/meus-lancamentos`, Buscar/Biblioteca); `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` seção 8 (marcar 1b ✅ ao final).
- Create: `scripts/navegador/beta-casca.mjs` (Playwright, no mesmo estilo de `scripts/navegador/beta-test-base.mjs`)

- [ ] **Step 1: Write the browser script.** Abre o app local (`bun run dev`) com o estado do Beta forçado no cache do aparelho, com o mesmo mecanismo de `beta-test-base.mjs`. Em 320, 360, 700 e 1024 px:
  - tira print do topo e da navegação;
  - confere que nenhum botão do topo sobrepõe outro (as `boundingBox` não se cruzam);
  - confere que nenhum rótulo de aba tem `scrollWidth > clientWidth`;
  - confere que o Criar abre e o voltar do navegador fecha só a folha;
  - confere que `/empire-play/forum?tab=musicas` marca Fórum.
  Repete em 360 px com a versão anterior e confere que o ☰ existe.
- [ ] **Step 2: Run it.**
  Run: `node scripts/navegador/beta-casca.mjs`
  Expected: `OK`, com os prints salvos no scratchpad.
- [ ] **Step 3: Update the docs** (acima).
- [ ] **Step 4: Commit and push the branch** (gera o link de teste): `docs(beta): casca nova 1b`. Não abrir PR nem fazer merge sem o OK do usuário. A chave do Beta continua **desligada** na produção, então só o admin vê a casca nova.
