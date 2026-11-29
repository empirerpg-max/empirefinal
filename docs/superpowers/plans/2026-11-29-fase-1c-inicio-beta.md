# Fase 1c: Início do Beta, Premiações e boas-vindas (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** na versão **beta**, a Início fica como no protótipo:
- **Para você:** banners no topo, faixa "Ao vivo" e cronômetro da semana;
- **aba Premiações** nova;
- **boas-vindas** "Bem-vindo ao Beta test" na primeira abertura, que pode ser reaberta em Meu Império;
- **selo BETA** discreto, cinza, como no protótipo;
- acertos que ficaram da 1b.

A versão anterior não muda.

**Architecture:** as regras novas ficam em funções puras testadas:
- `src/lib/semana.ts`: semana Empire e cronômetro;
- `src/lib/beta/inicio.ts`: Ao vivo, Premiações, itens das boas-vindas.

Os componentes ficam em `src/components/Beta/*` e `src/components/CascaBeta/*`. As telas mudam só quando `useBeta().estado.versao === "beta"`. O único dado novo do servidor é marcar as boas-vindas como vistas, uma gravação no D1 por jogador, uma vez.

**Tech Stack:** React + TanStack Router, Tailwind, Bun test (`bash scripts/rodar-testes-isolados.sh <arquivo>`), Playwright (pré-instalado), backend em `backend/src` (Cloudflare Workers + D1).

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`:
- 5.1, topo (selo "beta" discreto e neutro);
- 5.2 (Início › Para você e Premiações);
- 6.8 e 6.12, popup de boas-vindas;
- 6.14 (cronômetro).

Protótipo: `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`, que contém o texto da folha de boas-vindas. Base: `docs/superpowers/plans/2026-11-28-fase-1b-casca-nova.md`, `docs/beta-fundacoes.md`.

## O que fica fora desta fase (decisões do controlador, registrar no ledger)

- **"Pra fazer hoje"** sai da 1c. As fontes dele (missões da turnê, pre-save, Performance Award, saldo do Ponto) leem a planilha a cada abertura da Início, e `getPontosController` chama `readValues(SHEET)` direto. Isso somaria leituras por jogador na mesma cota do Google que estourou em 28/11. Vai para uma fase própria, com uma rota única e cacheada, depois de conferir cada fonte.
- **"Abertas agora" das Premiações** mostra sempre os 3 atalhos (Indicar, Votação, Inscrição em festival). Cada tela de destino já diz se o período está aberto. Assim não entra leitura nova para saber o período.
- **Textos novos do tutorial** (6.12: `docs/tutorial/*.md` com capturas) ficam fora. "Ver o tutorial" abre o `/tutorial` de hoje.
- Na folha de boas-vindas **não entra a linha "Playlists ao vivo → Charts › Ao vivo"**, que ainda não existe (é da fase 2). Ela entra junto com a fase 2.

## Global Constraints

- O app roda no Cloudflare Workers; nunca assumir Telegram (`CLAUDE.md`).
- **Versão anterior intocada:** com `versao !== "beta"`, cada tela mexida (`index.tsx`, `awards.index.tsx`, `charts.tsx`, `ponto.index.tsx`, `perfil.tsx`) renderiza igual a hoje.
- **Nenhuma leitura nova de planilha.**
  - A faixa Ao vivo usa a resposta de `/api/tv/programas`, que a Início **já busca** (`src/routes/index.tsx:~278`). Não fazer outro fetch.
  - O cronômetro é calculado no aparelho, com custo zero.
  - A única chamada nova é `POST /api/beta/boas-vindas`: D1, uma vez por jogador.
- **Charts:** nenhuma lógica ou dado muda; só o cronômetro aparece no topo, no Beta.
- **Semana Empire (6.14):** de quarta 00:00 até terça 23:59:59, horário de Brasília (UTC−3). É a mesma regra de `semanaAtual()` e `limitesSemanaAtual()` em `backend/src/controllers/marketController.ts:87-112`.
- **Formato do cronômetro (6.14):**
  - normal: `⏱ Semana 25/11 – 01/12 · fecha em 6d 08h 06min`;
  - nas últimas 24h: `fecha em 05:12:33`, em vermelho.
- **Voltar = tela anterior:** toda folha usa `Folha` (`src/components/Beta/Folha.tsx`).
- **Botões com texto:** `min-w-0`, padding real, ícone `shrink-0`, texto `truncate` (ou quebra de linha onde cortar seria pior). Alvo de toque ≥ 40 px. Fileiras de abas = `ScrollRow`.
- **Medição:** o POST das boas-vindas é ação do jogador (clique), não automático. Nenhum texto do jogador vai para `alvo`.
- Testes de tela = funções puras + Playwright (não há DOM de teste no projeto).

## Review Focus

1. **Virada da semana:**
   - quarta 00:00:00 BRT abre a semana nova;
   - terça 23:59:59 BRT ainda é a anterior;
   - o jogador está em outro fuso, e a regra continua BRT.
   Teste em T1.
2. **Relógio do celular errado:** com o cabeçalho `Date` do servidor 2h à frente, o cronômetro usa a hora do servidor. Teste em T1 (`ajustarRelogio`).
3. **Boas-vindas sem conexão / POST falhando:** a folha fecha e não reaparece na mesma sessão. Fica marcada no aparelho e reenviada na próxima abertura. Teste em T4 (regra pura `deveMostrarBoasVindas`).
4. **Nenhum programa no ar:** a faixa Ao vivo some. Se dois estão no ar, mostra o que começou por último. Teste em T2.
5. **Admin "vendo como" com boas-vindas pendentes do jogador simulado:** não mostrar as boas-vindas enquanto `isImpersonating()`. Teste em T4.

---

### Task 1: semana Empire, cronômetro e ajuste do relógio

**Files:**
- Create: `src/lib/semana.ts`, `src/components/Beta/CronometroSemana.tsx`
- Modify: o wrapper de `fetch` instalado em `src/routes/__root.tsx` (procure `contarAcaoDeUso`). Ele passa a chamar `ajustarRelogio(res.headers.get("Date"), Date.now())` em respostas de `/api/`. Só lê o cabeçalho: não faz chamada nova e não muda nada na resposta.
- Test: `scripts/beta-inicio.test.ts`

**Interfaces:**
- Produces:
  - `limitesSemanaEmpire(agoraMs: number): { inicioMs: number; fimMs: number }`, com `fimMs` exclusivo, igual ao do backend.
  - `rotuloSemana(agoraMs: number): string`, que devolve `"Semana 25/11 – 01/12"`; o fim é a terça.
  - `textoFechaEm(restanteMs: number): { texto: string; urgente: boolean }`: com mais de 24h, `"6d 08h 06min"`; com 24h ou menos, `"05:12:33"` e `urgente: true`.
  - `ajustarRelogio(dateHeader: string | null, agoraLocalMs: number): void`, que guarda em memória a diferença com o servidor.
  - `agoraCorrigido(): number`, que é `Date.now()` mais essa diferença.
  - `CronometroSemana({ className }: { className?: string })`, que mostra `⏱ {rotulo} · fecha em {texto}`.

**Comportamento do componente:** atualiza a cada 1 s só com `document.visibilityState === "visible"`. Fica vermelho (`text-red-400`) quando `urgente`.

- [ ] **Step 1: Write failing tests** (`scripts/beta-inicio.test.ts`). Usar datas em UTC: BRT = UTC−3.
  - **Viradas da semana:**
    - `limitesSemanaEmpire(Date.UTC(2026,10,25,3,0,0))` (quarta 25/11 00:00 BRT) → `inicioMs === Date.UTC(2026,10,25,3,0,0)`;
    - `fimMs === Date.UTC(2026,11,2,3,0,0)`;
    - em `Date.UTC(2026,10,25,2,59,59)` (terça 24/11 23:59:59 BRT), o início é `Date.UTC(2026,10,18,3,0,0)`.
  - **Rótulo:** `rotuloSemana(Date.UTC(2026,10,28,15,0,0))` → `"Semana 25/11 – 01/12"`.
  - **Texto do tempo:**
    - `textoFechaEm((6*24+8)*3600e3 + 6*60e3)` → `{ texto: "6d 08h 06min", urgente: false }`;
    - `textoFechaEm(5*3600e3 + 12*60e3 + 33e3)` → `{ texto: "05:12:33", urgente: true }`;
    - `textoFechaEm(24*3600e3)` → urgente.
  - **Relógio:**
    - `ajustarRelogio(new Date(T + 2*3600e3).toUTCString(), T)`, depois `agoraCorrigido() - Date.now()` ≈ `2*3600e3` (±1000);
    - `ajustarRelogio(null, T)` não muda a diferença;
    - cabeçalho inválido não muda.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**: `feat(beta): cronômetro da semana Empire`.

---

### Task 2: Para você (Beta): banners no topo, faixa Ao vivo, cronômetro

**Files:**
- Create: `src/lib/beta/inicio.ts`, `src/components/Beta/FaixaAoVivo.tsx`
- Modify: `src/routes/index.tsx`
- Test: `scripts/beta-inicio.test.ts`

**Interfaces:**
- Consumes: `CronometroSemana` (T1); os programas de `/api/tv/programas` que `index.tsx` já busca. Ler o tipo de cada programa em `index.tsx` e em `src/lib/api.ts:~700-745`: horário de início e fim, nome, link.
- Produces: `programaAoVivo(programas: ProgramaTv[], agoraMs: number): ProgramaTv | null`. Considera no ar quem tem início ≤ agora < fim. Se houver dois, fica o de início mais recente. `ProgramaTv` é o tipo já usado em `index.tsx`; se não houver tipo exportado, declare em `inicio.ts` só os campos usados.

**Comportamento (Beta):** de cima para baixo:
1. `SpotlightBannerCarousel` + `PreSaveBannerCarousel` (hoje em `index.tsx:763-764`) sobem para o topo;
2. `FaixaAoVivo`: uma linha, ponto vermelho, nome do programa, "Entrar" → `/tv`; some sem programa no ar;
3. `CronometroSemana`;
4. o resto da Início como hoje, na ordem atual, com a saudação "Olá, …" logo depois do cronômetro.

Versão anterior: o JSX de hoje, sem mudança.

- [ ] **Step 1: Write failing tests:**
  - sem programas → `null`;
  - um programa das 20:00 às 22:00 e agora 21:00 → ele;
  - agora 22:00 → `null` (o fim é exclusivo);
  - dois no ar → o de início mais recente.
- [ ] **Step 2–4: Run** (FAIL) → **Implement** → **Run** (PASS). Rodar também `bun run build`.
- [ ] **Step 5: Commit**: `feat(beta): Para você com banners no topo, Ao vivo e cronômetro`.

---

### Task 3: aba Premiações (Beta) e cronômetro em Charts e Ponto

**Files:**
- Modify:
  - `src/routes/awards.index.tsx` (no Beta, acima da vitrine de hoje: "Abertas agora" + "Seus prêmios");
  - `src/routes/charts.tsx` (no Beta, `CronometroSemana` no topo; nada mais);
  - `src/routes/ponto.index.tsx` (no Beta, `CronometroSemana` no topo).
- Test: `scripts/beta-inicio.test.ts`

**Interfaces:**
- Produces: `PREMIACOES_ABERTAS: readonly { rotulo: string; to: string }[]` e `SEUS_PREMIOS: { rotulo: string; to: string }` em `src/lib/beta/inicio.ts`.
  - `PREMIACOES_ABERTAS`: Indicar → `/premiacoes/indicar` · Votação → `/premiacoes/votacao` · Inscrição em festival → `/festivais/inscricao`.
  - `SEUS_PREMIOS`: Prêmios já ganhos → `/premiacoes`.

**Comportamento:**
- Os blocos ficam em cartões com título e linhas de 44 px, cada uma com ícone e rótulo.
- A vitrine de Awards continua **sem mudar o visual** (5.2).

- [ ] **Step 1: Write failing tests:** os rótulos e as URLs exatos acima.
- [ ] **Step 2–4:** FAIL → implement → PASS, mais `bun run build`.
- [ ] **Step 5: Commit**: `feat(beta): aba Premiações e cronômetro em Charts e Ponto`.

---

### Task 4: boas-vindas ao Beta (servidor + folha) e reabrir em Meu Império

**Files:**
- Modify (servidor):
  - `backend/src/controllers/betaController.ts`: nova `betaBoasVindasController(request)`. É um POST. Exige sessão (mesmo `verifySessionToken` das outras rotas do Beta) e chama `marcarBoasVindas(db, sessao.id, Date.now())`, que já existe em `betaService.ts:69`. Responde `{ ok: true }`. Sem sessão: 401; sem banco: 503.
  - Registrar a rota `POST /api/beta/boas-vindas` em `backend/src/routes/api.ts`, onde ficam as outras `/api/beta/*` (lista de rotas + `if`).
- Modify (app):
  - `src/hooks/useBeta.tsx`: o contexto ganha `marcarBoasVindas(): Promise<void>`. Ele:
    1. põe `boasVindasVistas: true` no estado e guarda no aparelho com `guardarEstado`;
    2. chama `betaChamar("boas-vindas", { method: "POST" })` (veja como as outras chamadas usam `betaChamar` em `src/lib/api.ts`);
    3. se o POST falhar, grava `beta-boas-vindas-pendente:<jogadorId>` no `localStorage` e reenvia na próxima abertura.
- Create: `src/components/Beta/FolhaBoasVindas.tsx`, montada uma vez dentro da casca Beta (`src/components/CascaBeta/CascaBeta.tsx`, parte "baixo").
- Modify: `src/lib/beta/casca-telas.ts`, `gruposMeuImperio`: o grupo App ganha "Onde ficou cada coisa", que reabre a folha sem os 3 botões (só ✕). Reabre via evento `window.dispatchEvent(new Event("beta:abrir-boas-vindas"))`, ouvido pela `FolhaBoasVindas`.
- Test: `scripts/beta-inicio.test.ts` e `scripts/beta-test-rotas.test.ts` (rota nova, no padrão dos testes que já estão lá).

**Interfaces:**
- Produces:
  - `deveMostrarBoasVindas(e: { versao: Versao; boasVindasVistas: boolean; impersonando: boolean; jaFechadaNestaSessao: boolean }): boolean`. É `true` só se `versao === "beta" && !boasVindasVistas && !impersonando && !jaFechadaNestaSessao`.
  - `ITENS_BOAS_VINDAS: readonly { icone: string; titulo: string; onde: string }[]`, em `src/lib/beta/inicio.ts`, com o texto do protótipo, sem a linha de playlists:

| titulo | onde |
|---|---|
| Empire TV, Turnês e Premiações | Início › abas no topo |
| Acervo (agora Imprensa) | Social › Imprensa |
| Gestão e Pre-save | botão ＋ Criar |
| Perfil, Ponto, Market, Premiações | sua foto, no topo |
| Fórum | aba própria na barra de baixo |

**Textos da folha** (do protótipo):
- título: "Bem-vindo ao Beta test";
- abertura: "Esta é a versão nova do Empire Hub. Nada saiu do app: seus artistas, lançamentos e comentários estão aqui. Veja onde ficou cada coisa:";
- rodapé: "Se algo der errado, toque em BETA no topo para reportar ou voltar para a versão anterior.".

**Botões da folha:**
- "Ver o tutorial": marca as boas-vindas e abre `/tutorial`, com `fechar(() => navigate(...))`.
- "Começar no Beta": marca e fecha.
- "Prefiro a versão anterior": marca e chama `trocarVersao("anterior")`, como a `FolhaVoltarVersao` faz.

Fechar pelo ✕, por fora ou pelo voltar também marca.

- [ ] **Step 1: Write failing tests:**
  - todas as combinações de `deveMostrarBoasVindas`; `impersonando: true` dá sempre `false`;
  - `ITENS_BOAS_VINDAS` tem 5 itens, os títulos exatos e nenhum menciona "Playlists";
  - rota: POST sem sessão → 401;
  - rota: POST com sessão grava `boas_vindas_em`, e `GET estado` passa a devolver `boasVindasVistas: true`.
- [ ] **Step 2–4:** FAIL → implement → PASS (os dois arquivos de teste), mais `bun run build`.
- [ ] **Step 5: Commit**: `feat(beta): boas-vindas ao Beta test na primeira abertura`.

---

### Task 5: selo BETA discreto e acertos da 1b

**Files:**
- Modify:
  - `src/components/Beta/SeloBeta.tsx`: pílula **neutra**, contorno cinza, texto cinza, sem fundo colorido (5.1 e protótipo: `border border-white/15 text-muted-foreground bg-transparent`). Mantém o alvo de toque de 40 px.
  - `src/lib/beta/casca-telas.ts` + `src/components/CascaBeta/CascaBeta.tsx`: nova variável `--casca-topo-barra`, só a altura do topo, sem a fileira do Início.
  - `src/components/BuscaRapida.tsx` e `src/components/NotificationBell.tsx`: os painéis passam a usar `var(--casca-topo-barra, calc(4rem + env(safe-area-inset-top)))`. A versão anterior fica igual, porque a variável não existe nela.
  - `src/components/CascaBeta/FolhaCriar.tsx`: os rótulos dos 6 principais ganham `min-w-0` e quebram em no máximo 2 linhas (`line-clamp-2`), sem cortar no meio da palavra.
- Test: `scripts/beta-casca-telas.test.ts`

- [ ] **Step 1: Write failing test:** `variaveisDaCasca({tamanho:"celular", vendoComo:false, comFileira:true})["--casca-topo-barra"] === alturaTopoBeta(false)`.
- [ ] **Step 2–4:** FAIL → implement → PASS, mais `bun run build`.
- [ ] **Step 5: Commit**: `fix(beta): selo BETA discreto; painéis do topo sem a fileira; rótulos do Criar`.

---

### Task 6: conferência no navegador, docs e link de teste

**Files:**
- Modify:
  - `scripts/navegador/beta-casca.mjs`: acrescentar as conferências abaixo, no mesmo mecanismo de build + wrangler + mocks;
  - `docs/beta-fundacoes.md`: seção "Início do Beta (1c)", com arquivos, regras e o que ficou fora;
  - spec seção 8: marcar 1c ✅ e citar o que ficou fora.

- [ ] **Step 1: Acrescentar ao script**, em 360 e 1024 px no Beta:
  - **Início:** banners acima da faixa Ao vivo. Mockar `/api/tv/programas` com um programa no ar e conferir a faixa com "Entrar" → `/tv`; sem programa, a faixa some.
  - **Cronômetro:** visível em `/`, `/charts` e `/ponto` no formato `⏱ Semana dd/mm – dd/mm · fecha em …`.
  - **Premiações:** `/awards` mostra "Abertas agora" com os 3 links e "Seus prêmios" acima da vitrine.
  - **Boas-vindas:**
    - com `boasVindasVistas: false`, a folha abre sozinha;
    - "Começar no Beta" dispara `POST /api/beta/boas-vindas` e a folha não volta ao recarregar;
    - o voltar do navegador fecha só a folha;
    - Meu Império › "Onde ficou cada coisa" reabre a folha.
  - **Selo:** cinza (sem `bg-amber`).
  - **Painéis:** em `/`, os painéis da lupa e do sino começam logo abaixo do topo (56 px + 8), não abaixo da fileira.

  Na versão anterior em 360 px: nada disso aparece (sem cronômetro, sem "Abertas agora", sem folha). A ordem da Início é igual à de hoje.
- [ ] **Step 2: Run** `node scripts/navegador/beta-casca.mjs` e `node scripts/navegador/beta-test-base.mjs`. Expected: OK. Olhar os prints.
- [ ] **Step 3: Docs.**
- [ ] **Step 4: Commit** `docs(beta): Início do Beta 1c`. Push e PR ficam com o controlador.
