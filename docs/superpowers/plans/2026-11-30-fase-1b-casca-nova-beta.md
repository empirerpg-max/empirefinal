# Fase 1b — Casca nova do Beta (topo, barras, Criar, Meu Império) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** quem está na versão **beta** abre o app com a casca nova (topo com logo + selo, lupa, ＋, sino e foto; barra de 5 abas / trilho / barra lateral; folha Criar; Meu Império; fileiras de abas do Início e do Social › Imprensa; faixa "Vendo como"; Geist). **Quem está na versão anterior não vê nenhuma mudança** além do 404 e dos textos sem "Telegram", que valem para as duas.

**Architecture:** a raiz (`__root.tsx`) escolhe a casca pela `estado.versao` do `useBeta()`: `CascaAnterior` (o JSX de hoje, movido sem mudar nada) ou `CascaBeta` (nova, em `src/components/Casca/`). As duas montam o mesmo `<Outlet />`, os mesmos players, popups e modais globais — trocar de versão não desmonta o player. As posições que dependem da casca (altura da barra de baixo, largura da barra lateral, altura do topo) viram variáveis CSS (`--casca-topo`, `--casca-baixo`, `--casca-esquerda`) postas pela casca ativa; os players passam a lê-las, com o valor da casca anterior igual ao de hoje. Toda decisão (qual aba, qual fileira, qual tamanho, qual destino do Criar) fica em funções puras testadas em `src/lib/casca/`.

**Tech Stack:** TanStack Start/Router, React 19, Tailwind 4 (consulta de contêiner `@container`), lucide-react, motion, `@fontsource-variable/geist` 5.3.0, testes `bun:test`, conferência no navegador com Playwright (`scripts/navegador/`).

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` — 5.1 (casca, rotas, ☰), 5.2 (fileira do Início), 5.6/`/acervo` (Imprensa no Social), 5.7.1 (Criar), 5.8 (Meu Império), 6.1–6.3, 6.5 (U1–U3, U10, U12, U13), 6.9 (404), 6.10 (tablet/computador), 6.13 (Ponto), 6.17 (Geist), 6.18 (Vendo como), 6.20–6.21 (toque, contraste, folgas), 7 (textos). Peças: `docs/beta-fundacoes.md`.

## O que fica fora deste plano (vai para 1c ou depois)

| Item | Para onde | Por quê |
|---|---|---|
| Para você novo (faixa Ao vivo, cronômetro, Pra fazer hoje), aba **Premiações**, popup de boas-vindas, tutorial novo, aviso "mudou de lugar" | 1c | já separado assim no plano 1a |
| Barra de player de ponta a ponta no computador (6.10) | 1c | é um redesenho do `MusicPlayer`; em 1b o mini player só respeita a barra lateral |
| Títulos 600 sem itálico/caixa alta dentro das telas (6.17) | telas, fases 2–4 | 1b troca só a família da fonte no Beta; o estilo de cada título muda quando a tela for migrada |
| Aparência (Escuro/Claro/Sistema) em Meu Império | fase 5 | o claro só liga quando todas as telas estiverem migradas (5.10) |
| `/meus-lancamentos` | fase 3 | em 1b "Meus lançamentos"/"Editar meus lançamentos" abrem o editor de hoje (`/empire-play/gestao?acao=editar`) |

## Global Constraints

- O app roda no Cloudflare Workers; nunca assumir Telegram (`CLAUDE.md`). Nomes internos (`useTelegramUser`, `tg_user_cache`) não são renomeados; só texto visível.
- **Versão anterior idêntica**: com `estado.versao === "anterior"` (inclui chave desligada e jogador comum) o DOM da casca é o de hoje. Exceções permitidas: 404 em português (6.9) e textos sem "Telegram" (7).
- Trocar de versão **não desmonta** `GlobalPersistentPlayers`, `TvMiniPlayer`, nem o `<Outlet />` (música continua tocando).
- Voltar = tela anterior: toda folha nova usa `useHistoryOverlay` (ou a `Folha` do Beta, que já usa); ação que navega a partir de folha usa `fechar(depois)` / `navega: true`.
- Fileira de abas = `ScrollRow`, item `shrink-0` com texto inteiro (nunca "…").
- Botões com texto: `min-w-0` no item flex, padding ≥ `px-1`, ícone `shrink-0`, texto `truncate` (exceto itens de `ScrollRow`).
- Toque: ≥ 44×44 px em tudo que se toca sozinho (U3); folga ≥ 8 px entre botões vizinhos do topo e da barra (6.20 item 4, 6.21 item 1).
- Larguras da casca (largura do contêiner do app, 6.10): **celular ≤ 699**, **tablet 700–999**, **computador ≥ 1000**. Barra lateral do computador: **240 px**. Conteúdo no computador: largura máxima **~1100 px**. Folhas no tablet/computador: centralizadas, largura máxima **560 px**.
- Topo: nome "EMPIRE HUB" some quando **o próprio topo** tem **< 370 px** (consulta de contêiner); logo, selo e os 4 botões `shrink-0`; cabe em **320 px** sem sobrepor.
- Rótulos da barra de baixo: até **11,5 px** mesmo com texto do sistema maior (U2).
- Cor por papel (U13): aba ativa = branco no escuro; roxo (`--destaque`) = ação/link. Cores novas por token (`bg-superficie-1`, `border-linha`, `text-texto-secundario`, `text-destaque`).
- Geist (400–700) **só no Beta**; versão anterior continua Inter/Fjalla/Poppins. Sem peso 900 em texto novo da casca.
- Medição: nenhum POST automático novo nesta fase. Se algum for criado, entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).
- Nada de Charts muda (nem tela, nem lógica). EDIÇÃO CHARTS intocada.
- Textos visíveis em português.

## Review Focus

1. **Troca beta ⇄ anterior com música tocando ou texto digitado**: o áudio continua, a URL é a mesma e um texto digitado num campo da tela continua lá (o `<Outlet />` não remonta). Teste no roteiro do navegador (Task 9, passo "troca sem parar o player").
2. **Admin "Entrar como usuário"**: a faixa "Vendo como @usuario · Voltar a ser admin" aparece em todas as telas do Beta e some ao voltar; jogador comum nunca a vê. Teste puro na Task 1 (`mostrarVendoComo`) e no roteiro (Task 9).
3. **Rotas sem aba** (`/perfil`, `/empire-play/gestao`, `/ponto`, `/market`, `/premiacoes/*`, `/beta-admin`) não marcam aba nenhuma; `/artistas/*` marca Catálogo; `/empire-play/forum` marca **Fórum**, não Catálogo. Teste na Task 1 (`abaDaRota`).
4. **Tela de 320 px e texto do sistema grande**: topo sem sobreposição, barra de 5 abas sem rótulo cortado, página sem rolagem lateral. Roteiro na Task 9 (320/360/390 px, `font-size` raiz 100% e 130%).
5. **Link direto que abria tela com `?tab=`/`?id=`** (ex.: `/empire-play/forum?tab=musicas&id=…`, `/social?postId=…`, `/empire-play/gestao?tab=album&nome=…`) continua abrindo a mesma coisa no Beta, e o novo `?acao=` desconhecido é ignorado. Testes na Task 1 (`lerAcaoGestao`) e no roteiro (Task 9).

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/casca/abas.ts` | puro: 5 abas, `abaDaRota`, `fileiraDaRota`, `tamanhoCasca`, `mostrarVendoComo` |
| `src/lib/casca/criar.ts` | puro: itens da folha Criar e destinos; `lerAcaoGestao` |
| `src/lib/casca/memoriaAbas.ts` | puro: última URL e rolagem por aba (U10) |
| `src/components/Casca/CascaAnterior.tsx` | JSX de hoje (topo, ☰, `BottomNav`, `RefreshButton`) movido de `__root.tsx` sem mudança |
| `src/components/Casca/CascaBeta.tsx` | monta topo, navegação por tamanho, faixa Vendo como, fileira de seção e o `#app-scroll` |
| `src/components/Casca/TopoBeta.tsx` | topo do Beta |
| `src/components/Casca/NavBeta.tsx` | `BarraAbas` (celular), `TrilhoLateral` (tablet), `BarraLateral` (computador) |
| `src/components/Casca/FolhaCriar.tsx` | folha Criar com subfolhas e "Mais opções" |
| `src/components/Casca/FileiraSecao.tsx` | fileira Início (Para você · Empire TV · Turnês) e Social (… · Imprensa) |
| `src/components/Casca/FaixaVendoComo.tsx` | faixa 6.18 |
| `src/components/Casca/PuxarParaAtualizar.tsx` | U12 no `#app-scroll` do Beta |
| `src/components/Casca/FotoJogador.tsx` | foto com cascata sized→raw→falhou (extraída do `BottomNav`) |
| `src/components/MeuImperio/*` | blocos do `/perfil` extraídos e a ordem nova do Beta |
| `src/hooks/useTamanhoCasca.ts` | `ResizeObserver` → `tamanhoCasca` |
| `src/lib/movimento.ts` + `src/components/Movimento/*` | tokens e peças de movimento (spec 6.23) |

---

### Task 1: Regras puras da casca

**Files:**
- Create: `src/lib/casca/abas.ts`, `src/lib/casca/criar.ts`, `src/lib/casca/memoriaAbas.ts`
- Test: `scripts/casca-abas.test.ts`, `scripts/casca-criar.test.ts`, `scripts/casca-memoria.test.ts`

**Interfaces:**
- Produces (`abas.ts`):
  - `type AbaId = "inicio" | "catalogo" | "forum" | "charts" | "social"`
  - `const ABAS_CASCA: readonly { id: AbaId; rotulo: string; para: string }[]` — na ordem: Início `/`, Catálogo `/empire-play`, Fórum `/empire-play/forum`, Charts `/charts`, Social `/social`.
  - `function abaDaRota(pathname: string): AbaId | null`
  - `type FileiraId = "inicio" | "social"`
  - `function fileiraDaRota(pathname: string, search: Record<string, unknown>): FileiraId | null`
  - `type TamanhoCasca = "celular" | "tablet" | "computador"`
  - `function tamanhoCasca(largura: number): TamanhoCasca`
  - `function mostrarVendoComo(i: { versao: Versao; impersonando: boolean }): boolean`
- Produces (`criar.ts`):
  - `type AcaoGestao = "editar" | "faixa-album" | "performance" | "banners" | "empiretv" | "substituir" | "retroativo"`
  - `function lerAcaoGestao(v: unknown): AcaoGestao | undefined`
  - `type ItemCriar = { id: string; rotulo: string; icone: LucideIcon; destino: DestinoCriar; soAdmin?: boolean; emBreve?: boolean }`
  - `type DestinoCriar = { tipo: "rota"; to: string; search?: Record<string, string> } | { tipo: "sub"; sub: "album" | "presave" } | { tipo: "vincularArtista" }`
  - `const CRIAR_PRINCIPAIS: ItemCriar[]` (6), `CRIAR_EDITAR: ItemCriar`, `CRIAR_MAIS: ItemCriar[]` (10 + 3 só admin), `CRIAR_SUB: Record<"album" | "presave", ItemCriar[]>`
  - `function itensMais(admin: boolean): ItemCriar[]`
- Produces (`memoriaAbas.ts`):
  - `type MemoriaAbas = Partial<Record<AbaId, { href: string; rolagem: number }>>`
  - `function lembrar(m: MemoriaAbas, aba: AbaId, href: string, rolagem: number): MemoriaAbas` (imutável)
  - `function destinoAoTocar(m: MemoriaAbas, aba: AbaId, abaAtual: AbaId | null): { tipo: "topo" } | { tipo: "ir"; href: string; rolagem: number }`

- [ ] **Step 1: Write the failing tests**

```ts
// scripts/casca-abas.test.ts
test("abaDaRota", () => {
  expect(abaDaRota("/")).toBe("inicio");
  expect(abaDaRota("/tv")).toBe("inicio");
  expect(abaDaRota("/tours/minha-tour")).toBe("inicio");
  expect(abaDaRota("/awards/vma")).toBe("inicio");
  expect(abaDaRota("/empire-play")).toBe("catalogo");
  expect(abaDaRota("/empire-play/playlists/abc")).toBe("catalogo");
  expect(abaDaRota("/artistas/Nova Valente")).toBe("catalogo");
  expect(abaDaRota("/empire-play/forum")).toBe("forum");
  expect(abaDaRota("/charts")).toBe("charts");
  expect(abaDaRota("/social")).toBe("social");
  expect(abaDaRota("/acervo")).toBe("social");
  for (const r of ["/perfil", "/empire-play/gestao", "/empire-play/gestao-presave", "/ponto", "/market/leilao",
                   "/premiacoes/votacao", "/beta-admin", "/tutorial", "/acoes/tour"])
    expect(abaDaRota(r)).toBeNull();
});
test("fileiraDaRota", () => {
  expect(fileiraDaRota("/", {})).toBe("inicio");
  expect(fileiraDaRota("/tv", {})).toBe("inicio");
  expect(fileiraDaRota("/tv", { sala: "x" })).toBeNull();     // sala aberta: tela cheia
  expect(fileiraDaRota("/tours", {})).toBe("inicio");
  expect(fileiraDaRota("/tours/x", {})).toBeNull();           // detalhe não tem fileira
  expect(fileiraDaRota("/acervo", {})).toBe("social");
  expect(fileiraDaRota("/social", {})).toBeNull();            // o Social já tem a fileira dele
  expect(fileiraDaRota("/charts", {})).toBeNull();
});
test("tamanhoCasca", () => {
  expect(tamanhoCasca(320)).toBe("celular");
  expect(tamanhoCasca(699)).toBe("celular");
  expect(tamanhoCasca(700)).toBe("tablet");
  expect(tamanhoCasca(999)).toBe("tablet");
  expect(tamanhoCasca(1000)).toBe("computador");
});
test("mostrarVendoComo", () => {
  expect(mostrarVendoComo({ versao: "beta", impersonando: true })).toBe(true);
  expect(mostrarVendoComo({ versao: "beta", impersonando: false })).toBe(false);
  expect(mostrarVendoComo({ versao: "anterior", impersonando: true })).toBe(false);
});
test("ABAS_CASCA tem 5 abas na ordem do spec", () => {
  expect(ABAS_CASCA.map((a) => a.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
});

// scripts/casca-criar.test.ts
test("lerAcaoGestao aceita só as conhecidas", () => {
  expect(lerAcaoGestao("editar")).toBe("editar");
  expect(lerAcaoGestao("retroativo")).toBe("retroativo");
  expect(lerAcaoGestao("apagar-tudo")).toBeUndefined();
  expect(lerAcaoGestao(undefined)).toBeUndefined();
  expect(lerAcaoGestao(42)).toBeUndefined();
});
test("Criar: 6 principais na ordem do spec", () => {
  expect(CRIAR_PRINCIPAIS.map((i) => i.rotulo)).toEqual(
    ["Nova música", "Novo vídeo", "Novo álbum", "Pre-save", "Post Social", "Faixa álbum"]);
});
test("Mais opções: 10 para jogador, 13 para admin, Cinema em breve", () => {
  expect(itensMais(false)).toHaveLength(10);
  expect(itensMais(true)).toHaveLength(13);
  expect(itensMais(false).some((i) => i.soAdmin)).toBe(false);
  expect(itensMais(false).find((i) => i.id === "cinema")?.emBreve).toBe(true);
});
test("todo destino de rota existe no routeTree", () => {
  // lê src/routeTree.gen.ts e confere que cada `to` de CRIAR_* está declarado
});
test("subfolhas", () => {
  expect(CRIAR_SUB.album.map((i) => i.rotulo)).toEqual(["Registrar novo", "Substituir nos Charts", "Retroativo"]);
  expect(CRIAR_SUB.presave.map((i) => i.rotulo)).toEqual(["Nova campanha", "Minhas campanhas"]);
});

// scripts/casca-memoria.test.ts
test("tocar na aba ativa = topo", () => {
  expect(destinoAoTocar({}, "social", "social")).toEqual({ tipo: "topo" });
});
test("tocar em outra aba volta onde parou", () => {
  const m = lembrar({}, "catalogo", "/empire-play/playlists/abc", 640);
  expect(destinoAoTocar(m, "catalogo", "inicio")).toEqual({ tipo: "ir", href: "/empire-play/playlists/abc", rolagem: 640 });
});
test("aba nunca visitada vai para a raiz com rolagem 0", () => {
  expect(destinoAoTocar({}, "charts", "inicio")).toEqual({ tipo: "ir", href: "/charts", rolagem: 0 });
});
```

Destinos de `criar.ts` (copiar exatamente):

| id | rótulo | destino |
|---|---|---|
| musica | Nova música | `/empire-play/gestao` `{ tab: "musica" }` |
| video | Novo vídeo | `/empire-play/gestao` `{ tab: "video" }` |
| album | Novo álbum | sub `album` |
| presave | Pre-save | sub `presave` |
| post | Post Social | `/social` `{ novo: "1" }` |
| faixa-album | Faixa álbum | `/empire-play/gestao` `{ acao: "faixa-album" }` |
| editar | Editar meus lançamentos | `/empire-play/gestao` `{ acao: "editar" }` |
| album-registrar / album-substituir / album-retroativo | Registrar novo / Substituir nos Charts / Retroativo | `/empire-play/gestao` `{ tab: "album" }` / `{ tab: "album", acao: "substituir" }` / `{ tab: "album", acao: "retroativo" }` |
| presave-nova / presave-minhas | Nova campanha / Minhas campanhas | `/empire-play/gestao-presave` / `/empire-play/gestao-presave` `{ aba: "minhas" }` |
| antigo | Material antigo | `/empire-play/gestao/album-antigo` |
| letra | Sincronizar letra | `/empire-play/gestao` `{ acao: "editar" }` (o Sync Studio fica no editor) |
| performance | Performance Award | `/empire-play/gestao` `{ acao: "performance" }` |
| noticia | Notícia | `/social` `{ aba: "News" }` |
| revista | Revista | `/acervo` |
| entrevista | Entrevista | `/acervo` `{ aba: "entrevistas" }` |
| turne | Nova turnê | `/acoes/tour` |
| playlist | Nova playlist | `/empire-play/playlists/nova` |
| artista | Novo artista | `vincularArtista` (abre o `GlobalLinkModal`) |
| cinema | Cinema | `/acoes/cinema`, `emBreve` |
| banners* | Banners | `/empire-play/gestao` `{ acao: "banners" }` |
| grade-tv* | Grade da TV | `/empire-play/gestao` `{ acao: "empiretv" }` |
| painel* | Painel do catálogo | `/empire-play/gestao` `{ acao: "empiretv" }` (o painel fica nessa tela hoje) |

(*) `soAdmin: true`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test scripts/casca-abas.test.ts scripts/casca-criar.test.ts scripts/casca-memoria.test.ts`
Expected: FAIL (módulos não existem)

- [ ] **Step 3: Implement the three modules**

`abaDaRota`: prefixos, do mais específico ao mais geral: `/empire-play/forum` → forum antes de `/empire-play` → catalogo; `/artistas`, `/albuns`, `/album` → catalogo; `/`, `/tv`, `/tours`, `/awards` → inicio; `/social`, `/acervo` → social; `/charts` → charts. Prefixo casa só em limite de segmento (`/tv` não casa `/tv-teste-som` → null).

- [ ] **Step 4: Run tests to verify they pass**

Run: mesmo comando. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/casca scripts/casca-*.test.ts
git commit -m "feat(casca): regras puras das abas, do Criar e da memória por aba"
```

---

### Task 2: Raiz escolhe a casca; versão anterior intacta; variáveis CSS; 404; textos

**Files:**
- Create: `src/components/Casca/CascaAnterior.tsx`, `src/components/Casca/FotoJogador.tsx`
- Modify: `src/routes/__root.tsx` (`RootInner`, `BottomNav`, `RefreshButton`, `NotFoundComponent`, linhas 143 e 1024), `src/components/EmpirePlay/MusicPlayer.tsx:742`, `src/components/EmpireTV/TvMiniPlayer.tsx:40`, `src/components/InstallPrompt.tsx:35`, `src/routes/ponto.index.tsx:53,65`, `src/components/EmpirePlay/Gestao.tsx:745`, `src/routes/acesso-rapido.tsx:20,55,69`, `src/styles.css`
- Test: `scripts/casca-textos.test.ts`

**Interfaces:**
- Produces: `CascaAnterior()` — topo, ☰ (com seu estado `isOpen` e o `paddingTop` de hoje lido de `var(--casca-topo)`), `FaixaVersaoAnterior`, `BottomNav`.
- Produces: `varsDaCasca(beta: boolean, tamanho: TamanhoCasca, comFaixa: boolean, vendoComo: boolean): Record<string, string>` em `src/lib/casca/abas.ts`.
- Produces: `FotoJogador({ tamanho, className }: { tamanho: number; className?: string })` — cascata sized→raw→falhou de `BottomNav` (fallback ícone `User`).
- Produces (CSS, em `:root`): `--casca-topo: calc(4rem + env(safe-area-inset-top))`, `--casca-baixo: 5rem`, `--casca-esquerda: 0px`. A casca ativa sobrescreve no seu contêiner raiz.
- Consumes: `useBeta()` (`estado.versao`).

- [ ] **Step 1: Write the failing test** — `scripts/casca-textos.test.ts` lê os arquivos como texto e falha se achar, em texto visível: `"Page not found"`, `"Go home"`, `"Canais oficiais Telegram"`, `"Conecte seu Telegram primeiro"`, `"Abra o app pelo Telegram"`, `"Seu Telegram ID"`, `"Canais oficiais no Telegram"`, `"no Telegram"` em `acesso-rapido.tsx`. E confere que existem `"Página não encontrada"` e `"Voltar ao Início"` em `__root.tsx`.

- [ ] **Step 2: Run** `bun test scripts/casca-textos.test.ts` → FAIL.

- [ ] **Step 3: Textos (tabela 7 do spec + busca):**
  - 404: título "Página não encontrada", texto "A página que você procura não existe ou mudou de lugar.", botão "Voltar ao Início".
  - `__root.tsx:143` → "Entre na sua conta primeiro"; `:1024` → "Canais oficiais".
  - `ponto.index.tsx:53` → "Entre na sua conta para acessar o Ponto."; `:65` → "Sua conta não está cadastrada na aba Jogadores."
  - `Gestao.tsx:745` → "Não foi possível identificar sua conta. Entre na sua conta para continuar."
  - `acesso-rapido.tsx` → "Atalhos para os canais oficiais do Empire.", "Canais oficiais", `aria-label` "Abrir canal {label}".
  - O modal "Identidade Imperial" (`DIGITE SEU ID TELEGRAM`) **fica** nesta fase: `window.setShowIdModal` ainda é chamado; só o placeholder vira "DIGITE SEU ID". Anotar em `docs/beta-fundacoes.md` para a limpeza (fase 6).

- [ ] **Step 4: Run** `bun test scripts/casca-textos.test.ts` → PASS.

- [ ] **Step 5: Mover a casca de hoje para `CascaAnterior` sem mudar DOM nem classes.** As cascas são **só a moldura** (topo, faixas, navegação, folhas da casca) e ficam como irmãs de um `#app-scroll` **único e estável** — assim o `<Outlet />` nunca remonta na troca de versão (texto digitado e estado da tela ficam; 6.11):

```tsx
return (
  <div ref={raizRef} className={`h-[100dvh] flex flex-col bg-background overflow-hidden ${beta ? "casca-beta @container/casca" : ""}`}
       style={varsDaCasca(beta, tamanho, comFaixa, vendoComo)}>
    {beta ? <CascaBeta tamanho={tamanho} /> : <CascaAnterior />}
    <div id="app-scroll" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain"
         style={{ paddingTop: "var(--casca-topo)", paddingBottom: "var(--casca-rodape)", marginLeft: "var(--casca-esquerda)" }}>
      {beta ? <FileiraSecao /> : null}
      <div className={beta && tamanho === "computador" ? "mx-auto max-w-[1100px]" : undefined}>
        <Outlet />
      </div>
    </div>
    {/* modais globais, popups, RouteTransitionOverlay, GlobalPersistentPlayers, TvMiniPlayer, InstallPrompt, Toaster: como hoje */}
  </div>
);
```

O `div` em volta do `<Outlet />` existe nas duas versões (só a classe muda), e o slot de `FileiraSecao` é sempre o mesmo, então o React mantém o `<Outlet />`. `varsDaCasca` (pura, em `src/lib/casca/abas.ts`, com teste) devolve `--casca-topo`, `--casca-rodape`, `--casca-baixo`, `--casca-esquerda`: na anterior, exatamente os valores de hoje (`--casca-topo` = `alturaTopo` atual, `--casca-rodape: 6rem`, `--casca-baixo: 5rem`, `--casca-esquerda: 0px`). Nesta task `CascaBeta` é um stub que devolve `<CascaAnterior />`, para ir ao ar sozinha.

- [ ] **Step 6: Players leem as variáveis.** `MusicPlayer` mini: `bottom-20` → `style={{ bottom: "var(--casca-baixo)", left: "var(--casca-esquerda)" }}` mantendo `inset-x-3`/`mx-auto` (usar `left: calc(var(--casca-esquerda) + 0.75rem)`, `right: 0.75rem`). `TvMiniPlayer` `bottom-24` → `bottom: calc(var(--casca-baixo) + 1rem)`. `InstallPrompt` idem `TvMiniPlayer`. Com os valores padrão (`5rem`, `0px`) a posição na versão anterior é a mesma de hoje (bottom-20 = 5rem; bottom-24 = 6rem).

- [ ] **Step 7: Verify** `bunx tsc --noEmit -p .` sem erros novos; `bun run build` ok; `bun test scripts/beta-*.test.ts scripts/casca-*.test.ts` PASS.

- [ ] **Step 8: Commit** `refactor(casca): raiz escolhe a casca pela versão; casca de hoje intacta; 404 e textos sem Telegram`

---

### Task 3: Geist no Beta e `useTamanhoCasca`

**Files:**
- Modify: `package.json` (`@fontsource-variable/geist@5.3.0`), `src/styles.css`, `src/routes/__root.tsx`
- Create: `src/hooks/useTamanhoCasca.ts`

**Interfaces:**
- Produces: `useTamanhoCasca(ref: RefObject<HTMLElement>): TamanhoCasca` (`ResizeObserver` na largura do contêiner; 1º render `"celular"`).
- Produces: classe `.casca-beta` (no contêiner raiz, posta pela raiz no Beta) com `font-family: "Geist Variable", system-ui, sans-serif` e `font-feature-settings: "tnum"` só em `.num` dentro dela. A classe também vai em `document.documentElement` enquanto a versão for beta (folhas e toasts em portal herdam a fonte); sai ao voltar.

- [ ] **Step 1:** `bun add @fontsource-variable/geist@5.3.0`; importar `@fontsource-variable/geist/wght.css` em `styles.css` (empacotado pelo Vite, `font-display: swap` já vem no pacote). Pré-carregar o arquivo `woff2` latino no `head` do `__root.tsx` só se o Vite expuser a URL com `?url`; senão, sem preload (registrar no manual).
- [ ] **Step 2:** `useTamanhoCasca(raizRef)` no `RootInner`; `varsDaCasca` no Beta: `--casca-topo` = `calc(3.5rem + env(safe-area-inset-top))` (+ 32 px com Vendo como), `--casca-baixo` (celular `calc(3.5rem + env(safe-area-inset-bottom))`, tablet/computador `0px`), `--casca-rodape` = `calc(var(--casca-baixo) + 1rem)`, `--casca-esquerda` (celular `0px`, tablet `88px`, computador `240px`). Teste em `scripts/casca-abas.test.ts`: `varsDaCasca(false, …)` devolve os valores de hoje; `varsDaCasca(true, "computador", …)` tem `--casca-esquerda: 240px` e `--casca-baixo: 0px`.
- [ ] **Step 3: Verify** `bun run build`; no navegador (admin, versão beta) `getComputedStyle(document.body).fontFamily` contém "Geist"; na anterior contém "Inter".
- [ ] **Step 4: Commit** `feat(casca): Geist só no Beta e tamanho da casca por largura`

---

### Task 4: Topo do Beta

**Files:**
- Create: `src/components/Casca/TopoBeta.tsx`
- Modify: `src/components/Beta/SeloBeta.tsx` (prop `variante?: "amarelo" | "neutro"`, padrão `"amarelo"`), `src/components/BuscaRapida.tsx` (prop `variante?: "icone" | "campo"`, padrão `"icone"`; `"campo"` desenha um botão com cara de campo — ícone + "Buscar músicas, vídeos, álbuns, artistas" — que abre a mesma janela)
- Test: roteiro da Task 9

**Interfaces:**
- Consumes: `FotoJogador`, `SeloBeta`, `BuscaRapida`, `NotificationBell`, `TamanhoCasca`.
- Produces: `TopoBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: () => void })`.

- [ ] **Step 1:** Layout (5.1, opção A refinada): `[logo → /] [EMPIRE HUB] [selo beta neutro]` · espaço · `[lupa] [＋] [sino] [foto → /perfil]`. Botões redondos 40 px visíveis, alvo 44 px, contorno fino `border-linha`, sem cor; gap 8 px. Selo **neutro** (contorno cinza, texto "beta" minúsculo, alvo 44 px) — decisão de 5.1 que substitui o amarelo no topo novo. Nome "EMPIRE HUB" itálico (marca) com `@[370px]/topo:inline hidden` — o topo é `@container/topo`.
- [ ] **Step 2:** `computador`: lupa vira `BuscaRapida variante="campo"` (largura até 420 px, no meio); ＋ some (o Criar está na barra lateral); logo/nome somem do topo (estão na barra lateral); o selo fica ao lado da busca (6.11).
- [ ] **Step 3:** Altura: `calc(3.5rem + env(safe-area-inset-top))`, fundo `bg-background/80` + `backdrop-blur`, linha de baixo `border-linha`. Sem botão Recarregar, sem ☰.
- [ ] **Step 4: Verify** build + roteiro parcial em 320 px: `scrollWidth <= clientWidth` no topo, nenhum par de botões com retângulos sobrepostos.
- [ ] **Step 5: Commit** `feat(casca): topo do Beta com lupa, Criar, sino e foto`

---

### Task 5: Navegação — barra de 5 abas, trilho e barra lateral; memória por aba; Vendo como; puxar para atualizar

**Files:**
- Create: `src/components/Casca/NavBeta.tsx`, `src/components/Casca/FaixaVendoComo.tsx`, `src/components/Casca/PuxarParaAtualizar.tsx`
- Modify: `src/components/Casca/CascaBeta.tsx`

**Interfaces:**
- Consumes: `ABAS_CASCA`, `abaDaRota`, `lembrar`, `destinoAoTocar`, `mostrarVendoComo`, `isImpersonating`/`stopImpersonating` (`LoginScreen.tsx`), `getStoredLogin`.
- Produces: `NavBeta({ tamanho, aoCriar })`; `FaixaVendoComo()`; `PuxarParaAtualizar({ alvo }: { alvo: RefObject<HTMLElement> })`.

- [ ] **Step 1: `BarraAbas` (celular):** fixa embaixo, largura toda, altura 56 px + safe-area, fundo translúcido + `border-t border-linha`; 5 itens iguais (`flex-1 min-w-0`), ícone 22 px `shrink-0` + rótulo `text-[clamp(10px,2.8vw,11.5px)]` (U2) `truncate` (cabe em 320 px: 64 px por aba). Ativa: ícone e texto branco (`text-foreground`, `aria-current="page"`); inativa: `text-texto-secundario`. Ícones lucide: Início `Home`, Catálogo `Disc3`, Fórum `MessagesSquare`, Charts `TrendingUp`, Social `Users`.
- [ ] **Step 2: toque na aba** usa `destinoAoTocar`: `"topo"` → `#app-scroll.scrollTo({top:0, behavior:"smooth"})`; `"ir"` → `router.navigate({ href })` e, depois de assentar, restaura `rolagem`. A memória (`useRef<MemoriaAbas>`) é atualizada ao **sair** de uma rota que tem aba (efeito em `pathname`, gravando `location.href` e `scrollTop` antes da troca).
- [ ] **Step 3: `TrilhoLateral` (tablet):** coluna fixa à esquerda de 88 px, os 5 itens empilhados (ícone + nome, 64 px de altura), ＋ Criar no topo do trilho.
- [ ] **Step 4: `BarraLateral` (computador, 240 px):** logo + "EMPIRE HUB"; botão **Criar** (roxo, `aoCriar`); 5 abas; título **Sua biblioteca**: Minhas playlists (`/perfil?biblioteca=playlists`), Salvos (`/perfil?biblioteca=salvos`); título **Meu Império**: Perfil e economia (`/perfil`), Meus lançamentos (`/empire-play/gestao?acao=editar`), Ponto (`/ponto`, 6.13). Itens com `min-w-0`, ícone `shrink-0`, texto `truncate`.
- [ ] **Step 5: `FaixaVendoComo`:** só se `mostrarVendoComo(...)`; faixa fina (32 px) abaixo do topo, âmbar sobre fundo escuro: "Vendo como @{usuario}" + botão "Voltar a ser admin" (alvo 44 px; chama `stopImpersonating()` e `window.location.reload()` como `perfil.tsx:handleVoltarAdmin`). Soma 32 px em `--casca-topo`.
- [ ] **Step 6: `PuxarParaAtualizar` (U12):** só no celular, só quando `alvo.scrollTop === 0`; arrasto de 70 px mostra "Solte para atualizar", ao soltar "Atualizando…" e chama `window.location.reload()` (o mesmo efeito do botão Recarregar que saiu do topo). Ignora toque iniciado dentro de `[data-scroll-item]`, `input`, `textarea` e de elementos com rolagem própria.
- [ ] **Step 7: `CascaBeta({ tamanho })` completo:** `TopoBeta` + `FaixaVendoComo` + `NavBeta` + `FolhaCriar` (estado `criarAberto` mora aqui) + `PuxarParaAtualizar` ligado ao `#app-scroll` (por `document.getElementById`). Não renderiza o `#app-scroll` (ele é da raiz, Task 2).
- [ ] **Step 8: Verify** build + roteiro (Task 9) nas três larguras.
- [ ] **Step 9: Commit** `feat(casca): barra de 5 abas, trilho, barra lateral, Vendo como e puxar para atualizar`

---

### Task 6: Folha Criar e o `?acao=` da Gestão

**Files:**
- Create: `src/components/Casca/FolhaCriar.tsx`
- Modify: `src/routes/empire-play.gestao.index.tsx` (validateSearch ganha `acao: lerAcaoGestao(s.acao)`), `src/components/EmpirePlay/Gestao.tsx` (prop `initialAcao?: AcaoGestao`), `src/routes/social.tsx:776` (search ganha `novo?: "1"` e `aba?: "Feed" | "Midia" | "Industry" | "News" | "Settings"`), `src/routes/acervo.tsx` (search `aba?: "revistas" | "entrevistas"`), `src/routes/empire-play.gestao-presave.tsx` (search `aba?: "minhas"`), `src/routes/__root.tsx` (expor abrir o `GlobalLinkModal` para a folha)
- Test: `scripts/casca-criar.test.ts` (já cobre destinos); roteiro da Task 9

**Interfaces:**
- Consumes: `CRIAR_*`, `itensMais`, `Folha` (`src/components/Beta/Folha.tsx`), `useIsAdmin`.
- Produces: `FolhaCriar({ aberto, aoFechar, aoVincularArtista }: { aberto: boolean; aoFechar: () => void; aoVincularArtista: () => void })`.

- [ ] **Step 1: Gestão aceita `initialAcao`** (só no primeiro montar): `editar` → `setIsEditModalOpen(true)`; `faixa-album` → `setLancarFaixaAlbumOpen(true)`; `performance` → `setPerformanceAwardOpen(true)`; `banners`/`empiretv` → `setActiveTab(...)` + `setShowLanding(false)` (as telas já checam admin); `substituir` → aba álbum com a categoria `"b) Substituir música no chart"`; `retroativo` → aba álbum com `setAlbumRetroativo(true)`. Sem `acao`: comportamento de hoje. **Teste:** `?acao=xyz` cai no landing de hoje (coberto por `lerAcaoGestao`).
- [ ] **Step 2: Social, Acervo e Pre-save leem o novo search** só para o estado inicial: `novo=1` abre o composer (mesmo handler do botão de novo post) quando o jogador tem perfil, senão toast "Crie ou vincule um perfil no Social para postar." e fica no Feed; `aba` escolhe `viewMode`/aba inicial. Os parâmetros existentes (`postId`, `artist`) continuam com prioridade.
- [ ] **Step 3: `FolhaCriar`** (5.7.1): título "Criar" + ✕; grade 3×2 dos principais (alvo ≥ 44 px, rótulo quebra em 2 linhas, nunca escapa — 6.20 item 5; "›" nos que abrem subfolha); botão largo "✎ Editar meus lançamentos ›"; "Mais opções (N) ⌄" expande dentro da folha em 2 colunas (bloco "Só admin" separado e rotulado em caixa alta pequena); altura máxima 62vh com rolagem interna; subfolhas trocam o conteúdo da mesma folha com "‹ Criar" e ✕ (sem nova entrada no histórico — voltar do celular fecha a folha inteira, como a subfolha é a mesma camada). Cinema: item desabilitado com "em breve". Toque num destino `rota` → `fechar(() => router.navigate({ to, search }))`; `vincularArtista` → `fechar(aoVincularArtista)`. Tablet/computador: centralizada, máx. 560 px (a `Folha` já faz? conferir; se não, adicionar prop).
- [ ] **Step 4: Verify** `bun test scripts/casca-criar.test.ts`; roteiro: cada item da folha abre a tela esperada e 1 voltar volta para a tela de onde a folha abriu, sem folha aberta.
- [ ] **Step 5: Commit** `feat(casca): folha Criar com subfolhas e atalhos diretos para a Gestão`

---

### Task 7: Fileiras de seção (Início e Social › Imprensa)

**Files:**
- Create: `src/components/Casca/FileiraSecao.tsx`
- Modify: `src/routes/social.tsx` (~1543: no Beta, a fileira de abas do Social vira `ScrollRow` e ganha o item **Imprensa** → `/acervo`; na anterior nada muda), `src/routes/acervo.tsx:213` (no Beta, título "Imprensa" no lugar de "Acervo")

**Interfaces:**
- Consumes: `fileiraDaRota`, `ScrollRow`, `useBeta`.
- Produces: `FileiraSecao()` — a raiz já a monta como primeiro filho do `#app-scroll` no Beta (Task 2); rola junto com o conteúdo; devolve `null` quando `fileiraDaRota` é `null`.

- [ ] **Step 1:** Início: Para você `/` · Empire TV `/tv` · Turnês `/tours` (Premiações entra em 1c — a lista fica num array que 1c estende). Social (só em `/acervo`): Feed `/social?aba=Feed` · Tá na Mídia `?aba=Midia` · Perfis `?aba=Industry` · News `?aba=News` · Config `?aba=Settings` · **Imprensa** `/acervo` (selecionada). Pílulas com padding real, texto inteiro, ativa branca (U13).
- [ ] **Step 2:** No `/social` do Beta, a fileira própria ganha "Imprensa" no fim, como `Link` para `/acervo` (mesmo visual das outras; troca `useDragScroll`+setas por `ScrollRow` só no ramo Beta).
- [ ] **Step 3: Verify** roteiro: em 320 px nenhuma pílula com "…"; selecionada inteira; Feed↔Imprensa ida e volta com 1 voltar cada.
- [ ] **Step 4: Commit** `feat(casca): fileiras do Início e Imprensa no Social`

---

### Task 8: Meu Império (`/perfil` no Beta)

**Files:**
- Create: `src/components/MeuImperio/` — `Cabecalho.tsx`, `MeusArtistas.tsx`, `Biblioteca.tsx`, `AdminBloco.tsx`, `Grupo.tsx` (título + lista de linhas), `MeuImperio.tsx`
- Modify: `src/routes/perfil.tsx` (extrair os blocos existentes para os componentes acima, **sem mudar comportamento**; a versão anterior monta os mesmos blocos na ordem de hoje; o Beta monta `MeuImperio`). Search nova: `biblioteca?: "salvos" | "playlists"` (escolhe `libTab` inicial).

**Interfaces:**
- Produces: `Grupo({ titulo, children })`, `LinhaImperio({ icone, rotulo, to?, search?, onClick?, destaque? })` — linha de 52 px, ícone `shrink-0`, texto `truncate`, `›` à direita.

- [ ] **Step 1: Listar o que o `/perfil` faz hoje** (cabeçalho com foto/crop/nome/aniversário, nível/prestígio, Meus Artistas + `GlobalLinkModal`, Salvos/Playlists, Premiações e Festivais expansíveis, Todos os Artistas, Vendo como/Entrar como, Gestão de usuários, Uso do app, Beta test, Sair, build) e anotar no PR; a extração precisa manter cada um.
- [ ] **Step 2: Ordem do Beta (5.8, com 6.13):**
  1. Cabeçalho (o de hoje) — Editar nome, foto, aniversário.
  2. Nível e prestígio + "Como ganhar prestígio".
  3. Meus artistas + Gerenciar.
  4. **Economia** (6.13: logo depois de Meus artistas): Ponto `/ponto` · Market `/market` · Leilão `/market/leilao`.
  5. **Estúdio:** Meus lançamentos (`/empire-play/gestao?acao=editar`) · Meus Spotlight Banners (componente `MeusSpotlightBanners` de hoje, onde estiver) · Performance Award (`?acao=performance`, só quando pendente — usar a mesma checagem que a Gestão usa).
  6. **Premiações e festivais:** Indicar · Votação · Prêmios já ganhos (`/premiacoes`) · Inscrição em festival. ("Abrir Premiações" entra em 1c com a aba.)
  7. **Biblioteca:** Salvos · Minhas playlists (o bloco de hoje).
  8. **Admin** (só `useIsAdmin()` e sem impersonar): Entrar como usuário · Gestão de usuários · Uso do app · Beta test · Banners (`?acao=banners`) · Programação da Empire TV e Painel do catálogo (`?acao=empiretv`).
  9. **App:** Notificações (abre o painel do sino / "O que receber no celular") · Como usar (`/tutorial`) · Canais oficiais (`/acesso-rapido`) · Guia de Sobrevivência (`/tutorial`) · Todos os Artistas do Empire · Sair · build.
- [ ] **Step 3: Verify** `bunx tsc --noEmit -p .`; roteiro: anterior com o `/perfil` igual ao de hoje (captura antes/depois em 390 px, diferença só em pixels de fonte = nenhuma); Beta com os 9 grupos na ordem e cada linha abrindo a tela certa.
- [ ] **Step 4: Commit** `feat(casca): Meu Império no Beta com os blocos do Perfil reorganizados`

---

### Task 8b: Movimento do Beta (spec 6.23, pedido do usuário)

**Files:**
- Create: `src/lib/movimento.ts` (tokens puros: durações, curvas, molas, variantes), `src/hooks/useMovimento.ts` (aplica "reduzir movimento"), `src/components/Movimento/NumeroAnimado.tsx`, `src/components/Movimento/TextoTroca.tsx`
- Modify: `src/components/Beta/Folha.tsx` (só com prop opt-in `movimento="beta"`; o padrão das folhas da versão anterior não muda), `src/components/ActionSheet.tsx` (idem), `src/components/Casca/FolhaCriar.tsx`, `src/components/Casca/NavBeta.tsx`, `src/components/Casca/TopoBeta.tsx`, `src/components/Casca/FileiraSecao.tsx`, `src/components/Casca/FaixaVendoComo.tsx`, `src/components/MeuImperio/Grupo.tsx`, `src/routes/__root.tsx` (troca de tela no Beta)
- Test: `scripts/casca-movimento.test.ts`

**Interfaces:**
- Produces (`movimento.ts`): `DURACAO = { micro: 0.12, rapido: 0.18, folha: 0.26, tela: 0.3, fundo: 0.6 }` (segundos); `CURVA_SAIDA = [0.22, 1, 0.36, 1]`; `MOLA = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 }` (sem quique); `entradaDesfoque(reduzir: boolean)` / `saidaDesfoque(reduzir)` → variantes motion (`{ opacity, filter: "blur(8px)", scale: 0.96 }` → `{ opacity: 1, filter: "blur(0px)", scale: 1 }`; saída 30% mais rápida; com `reduzir` só opacidade ≤ 0,15 s); `CASCATA = 0.03`, `CASCATA_MAX = 8`; `ESCALA_TOQUE = 0.97`.
- Produces: `NumeroAnimado({ valor, className })` (troca com desfoque, 120 ms); `TextoTroca({ chave, children })` (cross-fade no lugar, largura animada sem pulo).

- [ ] **Step 1: Testes** (`scripts/casca-movimento.test.ts`): valores dos tokens acima; `entradaDesfoque(true)` não tem `filter` nem `scale`; saída mais curta que a entrada; `CASCATA * CASCATA_MAX <= 0.25`.
- [ ] **Step 2: Rodar → FAIL; implementar `movimento.ts` → PASS.**
- [ ] **Step 3: Aplicar (só no Beta):**
  - Folhas (`Folha` com `movimento="beta"`, `FolhaCriar`, `ActionSheet` aberto pela casca): entrada com desfoque+escala+mola, `transform-origin` no gatilho quando houver (o ＋ do topo/trilho/barra lateral); fechar ~30% mais rápido; arrastar para fechar segue o dedo.
  - Subfolhas do Criar e "Mais opções": troca de conteúdo com cross-fade desfocado; a altura anima sem pulo; itens em cascata (30 ms, máx. 8).
  - Barra de 5 abas / trilho / barra lateral: indicador da aba ativa desliza entre as abas (`layoutId`), ícone com toque 0,97; troca de tela no `#app-scroll` com entrada desfocada curta (≤ 0,3 s) — **sem** remontar o `<Outlet />` (anima um wrapper por `pathname`, não a árvore).
  - Topo: botões redondos com toque 0,97 e mola; selo e foto idem.
  - Fileiras (Início/Social): pílula ativa desliza (`layoutId`).
  - Faixa "Vendo como" e painéis: entrada desfocada.
  - Meu Império: grupos entram em cascata na abertura.
  - Toda troca de número na casca usa `NumeroAnimado` (ex.: contador do sino).
- [ ] **Step 4: Reduzir movimento:** com `prefers-reduced-motion: reduce`, só opacidade ≤ 150 ms (conferir no Playwright com `reducedMotion: "reduce"`).
- [ ] **Step 5: Verificar:** testes, `tsc`, build; Playwright em 390 e 1300 px gravando vídeo (`recordVideo`) de: abrir/fechar Criar, trocar de aba, abrir ⋯, abrir Meu Império; extrair quadros com ffmpeg e conferir que a entrada leva 0,18–0,3 s, sem quique, sem erro de console; versão anterior sem nenhuma animação nova. Medir que a troca de aba não remonta a tela (texto digitado num campo continua).
- [ ] **Step 6: Commit** `feat(casca): movimento do Beta (desfoque, mola, troca no lugar)`

---

### Task 8c: Fidelidade da moldura ao protótipo (pedido do usuário)

O usuário comparou o app com o protótipo e a moldura se afastou dele (ex.:
círculo em volta de todos os ícones do topo, selo "beta" em pílula, foto sem
iniciais, fileira de abas mais alta, aba ativa branca). Esta task deixa a
**moldura do Beta igual ao protótipo** — só a moldura; o miolo das telas
segue as fases 1c–5.

**Referência:** `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`
(clicável; seletor Celular/Tablet/Computador e fonte "Geist (escolhida)",
tema "Escuro (atual)"). Abrir com Playwright via `file://` (bloquear rede).

**Files:** os da casca (`src/components/Casca/*`, `src/components/Beta/SeloBeta.tsx`,
`src/components/Beta/Folha.tsx` só por prop opt-in, `src/components/MeuImperio/*`,
`src/components/Casca/aneis.ts`, `BuscaRapida`/`NotificationBell` só nas variantes do Beta).

- [ ] **Step 1: Capturas lado a lado.** Para cada peça — topo, barra de 5 abas, trilho (tablet), barra lateral (computador), fileira do Início, fileira do Social/Imprensa, folha Criar (fechada, subfolha, Mais opções), selo beta e sua folha, faixa Vendo como, Meu Império (topo, meio, fim) — capturar o protótipo e o app no mesmo tamanho (390, 768, 1300) e listar **cada diferença** (tamanho, peso e cor de ícone, círculos/contornos, raio, altura, espaçamento, tamanho e peso de texto, caixa alta, cor da aba ativa, fundo/translucidez, sombras, iniciais na foto, ordem dos itens). A lista vai no relatório.
- [ ] **Step 2: Corrigir cada diferença** para ficar como o protótipo, respeitando as regras que o protótipo já seguia e as do spec (alvo de toque ≥ 44 px pode crescer a área invisível sem mudar o visual; contraste AA; CLAUDE.md; nome "EMPIRE HUB" só a partir de 420 px — regra aprovada). Onde o protótipo e uma regra aprovada brigarem, vale a regra e isso vai para o relatório.
- [ ] **Step 3: A versão anterior não muda** (comparar HTML/pixels do `/` e do `/perfil` antes e depois).
- [ ] **Step 4: Verificar:** testes, `tsc`, build; capturas finais lado a lado (protótipo | app) em 390 e 1300 para cada peça, salvas em `scratchpad/fotos-t8c/`; a movimentação da 8b continua funcionando.
- [ ] **Step 5: Commit** `fix(casca): moldura do Beta igual ao protótipo`

---

### Task 9: Conferência no navegador, manual e cobertura

**Files:**
- Create: `scripts/navegador/casca-beta.mjs`
- Modify: `docs/beta-fundacoes.md` (seção "Casca nova (fase 1b)"), `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (tabela 8: 1b ✅ com o caminho deste plano)

- [ ] **Step 1: Roteiro Playwright** (mesmo molde de `beta-test-base.mjs`: `/api/beta/*` interceptadas, hosts de fora bloqueados), entrando como admin com estado `versao: "beta"` e como jogador comum com chave desligada. Em **320, 360, 390, 768 e 1300 px**, e em 390 px com `html { font-size: 130% }`:
  - jogador comum: topo e barra de hoje (☰ presente, nenhum `[data-casca="beta"]`);
  - Beta: nenhuma rolagem horizontal (`document.documentElement.scrollWidth <= innerWidth`), nenhum botão do topo/barra com retângulos sobrepostos, todo botão do topo/barra/lateral com ≥ 44×44 px, nenhum texto com `scrollWidth > clientWidth` dentro de item de `ScrollRow`;
  - cada aba marca a certa nas rotas do Review Focus 3; tocar na aba ativa leva o `#app-scroll` ao topo; Catálogo → playlist, Início, Catálogo volta à playlist;
  - Criar: abrir, Novo álbum › Retroativo abre a Gestão no álbum retroativo; 1 voltar → tela de origem sem folha; ✕ e Esc fecham;
  - links diretos do Review Focus 5 abrem a tela esperada;
  - Vendo como: com `empire_admin_impersonate_backup` no localStorage a faixa aparece; sem, não;
  - **troca sem parar o player nem perder texto:** tocar uma faixa, digitar "rascunho" na busca do Fórum, abrir o selo › Voltar para a versão anterior: `audio.paused === false`, URL igual e o campo ainda com "rascunho"; ir ao Beta de novo, idem.
  - Capturas em `FOTOS=` (deviceScaleFactor 1 para conferência própria).
- [ ] **Step 2: Rodar tudo**

```bash
bun test scripts/beta-*.test.ts scripts/casca-*.test.ts
bash scripts/rodar-testes-isolados.sh
bunx tsc --noEmit -p .
bun run build
```

Depois, em outro terminal, `bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799` e `node scripts/navegador/casca-beta.mjs`. Expected: todos os passos "ok", 0 erros de console.

- [ ] **Step 3: Auditoria UX/UI** (skill `ux-ui-audit`) nas capturas de 320/390/1300 px do Beta: contraste AA, alvos, folgas. Corrigir o que for da casca; registrar no manual o que for das telas (fases 2–4).
- [ ] **Step 4: Manual** `docs/beta-fundacoes.md`: mapa dos arquivos da casca, variáveis CSS, que nada remonta na troca (moldura troca; `#app-scroll`, `<Outlet />` e players ficam), destinos do Criar e o `?acao=`, como testar, pendências (Premiações/1c, player de ponta a ponta/1c, modal "Identidade Imperial"/fase 6).
- [ ] **Step 5: Commit** `docs(casca): manual e roteiro da casca nova do Beta`
