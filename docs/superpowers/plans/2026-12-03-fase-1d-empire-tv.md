# Fase 1d — Empire TV: sala fixa, estabilidade, sala do Beta e sininho — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a Empire TV vira **uma sala fixa** (nas duas versões), com o chat apagado depois de 7 dias, sem travar nem recarregar sozinha; no Beta, a sala fica igual ao protótipo (com reações e Denunciar), a aba Início › Empire TV ganha o cartão da sala, o calendário só de visualização e o Red Carpet, e o sininho "Lembrar" e a tela Notificações passam a existir. Por último, dentro da semana, o player do app com som confiável.

**Architecture:** o servidor passa a dizer qual é o **programa atual** (`sala` na resposta de `GET /api/tv/programas`), e o chat do Supabase usa uma **chave fixa**. Presença, enquetes e Red Carpet continuam com o `id` do programa atual. A sala do Beta é montada em peças novas (`src/components/EmpireTV/beta/`), ligadas por `useBeta().estado.versao === "beta"` dentro de `tv.tsx`. A sala da versão anterior só recebe G1, G2 e G3. As decisões ficam em funções puras testadas, em `src/lib/tv/` e `backend/src/services/`.

**Tech Stack:** TanStack Start/Router, React 19, Tailwind 4, motion (tokens de `src/lib/movimento.ts`), Supabase realtime (`@/integrations/supabase/client`), Cloudflare Workers + D1 + KV, testes `bun:test`, Playwright + sharp em `scripts/navegador/`.

**Spec:** `docs/superpowers/specs/2026-12-03-fase-1d-empire-tv-design.md` (G1–G11). Fontes de apoio:
- spec geral `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`: 6.16 (sininho), 6.19 (sala; "Nada sai"; 6.19.4 enquetes);
- protótipo `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`: `pages.tv()` na linha ~1472, `pages.notif()` ~1515, folhas da TV ~1652, "Lembrar" ~1742, menu da mensagem ~1769, `.tv*` no CSS, Início ~1031/1038;
- manuais `docs/empire-tv-sala-manual.md` (**ler antes de mexer na sala**) e `docs/beta-fundacoes.md` ("Limites conhecidos", peças).

## Perguntas para o dono

O plano segue a **recomendação** de cada pergunta. Se o dono escolher outra opção, só muda o ponto indicado da task.

| # | Pergunta | Recomendação (o plano segue) | Task |
|---|---|---|---|
| P1 | Qual o endereço da sala fixa? | `/tv?sala=ao-vivo`. O resto do app já entende `?sala=` como "sala aberta": recarga, fileira escondida, `salaAtiva`. `/tv` continua sendo a entrada (menu na versão anterior, aba no Beta). | 4 |
| P2 | O que fazer com as mensagens que já estão por programa? | Somem da tela: a sala só lê a chave fixa (`sala-empire-tv`). Em 7 dias a limpeza apaga as antigas. | 3, 4 |
| P3 | Sala aberta sem nada no ar? | A sala abre normal e o chat funciona. No lugar do vídeo aparece "Próximo: {programa} · {dia} {hora}". Ninguém ganha presença nem enquete de programa (anti-objetivo do spec). | 3, 4 |
| P4 | Na versão anterior, o que acontece ao tocar num programa da grade que não é o atual? | Abre a sala fixa (que mostra o programa atual). As salas por programa deixam de existir. | 4 |
| P5 | Com que precisão o lembrete "Quando começar" chega? | Até 10 min depois do horário, porque usa o cron de 10 min que já existe. Não precisa de cron novo. | 14 |
| P6 | A tela "Notificações" do Beta é uma página ou o painel de hoje? | Uma página empilhada `/notificacoes`, igual ao `pages.notif()`, aberta pelo sino do topo do Beta. A versão anterior continua com o painel do sino. | 15 |
| P7 | Quem recebe a denúncia? | `ADMIN_TG_ID`, o mesmo do reporte do Beta (`betaController.ts`), mais a aba `Denuncias_TV` da planilha principal. | 8 |
| P8 | Como fica o Red Carpet guardado na aba Empire TV? | Uma galeria por programa, do mais novo ao mais antigo, lida por um GET novo que lê a aba `RED_CARPET_POSTS` uma vez só, com cache de 5 min. | 13 |

## O que fica fora deste plano

| Item | Para onde | Por quê |
|---|---|---|
| Visual da sala da versão anterior | fica como está | spec 3: só G1, G2 e G3 |
| Assistir programas passados | não existe | não há gravação |
| Notificações novas de Turnês e Imprensa | fase futura | spec 3 |
| Push além do `webPushService` | — | spec 3 |
| Cópia própria da transmissão no R2 | só se a Task 17 escolher | 6.19.2 |

## Global Constraints

- **Ambiente e texto:** o app roda no Cloudflare Workers; nunca assumir Telegram. Texto visível em português do Brasil.
- **Versão anterior idêntica fora de G1, G2 e G3.** Toda task que mexe em algo visível roda `scripts/navegador/anterior-igual.mjs` com base `c805f06`.
  - Diferenças esperadas, todas declaradas na task: endereço `?sala=ao-vivo`; Arquivo sem contagem de mensagens; correções de G3.
  - Qualquer outra diferença é erro.
- **Nada da sala é perdido** (spec 6.19, "Nada sai"):
  - participação (%) e prestígio;
  - enquetes (6.19.4, inclusive **Nota**) e Red Carpet;
  - GIFs, responder e menções;
  - modo deitado, mini player, tela cheia e troca de player;
  - barra só-admin e `BotaoAtualizarPendente`.
- **Regras que não mudam:** participação, prestígio, `Enquetes_TV` e REGISTRO. A presença só conta para o programa que está **no ar**.
- **Plano gratuito** (`docs/empire-tv-sala-manual.md` seção 3, `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`):
  - nada por pessoa a cada poucos segundos que leia a sala inteira no D1;
  - nenhum `refetchInterval` novo sem pausa com a página escondida;
  - leitura nova de KV por pedido só com memória do isolate (≥ 30 s);
  - os intervalos de hoje continuam: grade a cada 12 s/60 s, presença.
- **Supabase:** mudança de tabela = arquivo em `supabase/migrations/` que o dono aplica à mão. O SQL é idempotente (`IF NOT EXISTS`) e vem com o passo a passo (Task 7).
- **Beta:** tudo novo só aparece com `useBeta().estado.versao === "beta"`.
  - Peças obrigatórias: `ScrollRow` em fileiras, `useHistoryOverlay`/`Folha` em camadas, `ActionSheet` em menus ⋯ e segurar, `useIsAdmin` e `useJogador`.
  - Não misturar com a camada antiga de `tv.tsx` sem antes provar o voltar (Task 9).
- **Voltar = tela anterior** (CLAUDE.md): folha, menu, sala, notificações, folha Lembrar.
- **Botões e abas com texto** (CLAUDE.md): `min-w-0`, `px-1` ou mais, ícone `shrink-0`, `truncate` fora do `ScrollRow`. Fileira de abas rolável, nunca "…". Área de toque ≥ 44×44 px.
- **Movimento e cores:**
  - movimento só por `src/lib/movimento.ts`;
  - cores por token; vermelho = ao vivo;
  - papéis no chat: fã com a cor do nome de hoje, artista roxo, equipe âmbar com selo "equipe";
  - medidas sempre tiradas do protótipo.
- **POST automático novo** (lembrete visto, reações) entra em `IGNORADOS` (`src/lib/uso/coletor.ts`), e nenhum conteúdo de usuário vai em `alvo`.
- **Capturas:** toda task visível termina com capturas **protótipo | app** em 390, 768 e 1300 px (`lado-a-lado.mjs` com `LEGENDAS=`).
  - Ficam em `$SCRATCH/fotos-1d/tN/` e são enviadas ao dono.
  - Cada uma diz o que confere e o que ainda é diferente, com a task ou fase que resolve.

## Review Focus

1. **Troca de programa com a sala aberta.** O programa A termina, B começa e a pessoa continua na sala.
   - O nome no topo vira B sem recarregar e o chat não é zerado.
   - A presença passa a ser enviada para B. Nenhum minuto depois do Término de A conta para A.
   - Teste: `escolherSalaAtual` (Task 3) e roteiro da Task 4, que troca a grade simulada no meio.
2. **Dois segmentos do mesmo programa "ao vivo" ao mesmo tempo.** Foi o caso de 02/12: várias linhas na janela de 6 h.
   - Uma sala só, e a presença vai sempre para o mesmo `programaId` do grupo.
   - Teste com a grade de 02/12 (Task 3).
3. **Link antigo `/tv?sala=row_12` aberto depois de uma recarga, ou vindo do mini player de outra tela.**
   - Cai na sala fixa sem entrada órfã: 1 voltar sai da sala.
   - Roteiro da Task 4.
4. **Celular com pouca memória numa sala cheia** (150+ mensagens, metade GIF, 3 msg/s, 30 min).
   - O heap e os nós do DOM ficam estáveis, e os GIFs fora da tela não decodificam.
   - Medição antes e depois (Tasks 2 e 6).
5. **Reações e denúncia da própria mensagem, de mensagem apagada pela limpeza e de quem não está logado.**
   - Não dá para tirar a reação de outra pessoa (o servidor confere o dono).
   - "Denunciar" não aparece na própria mensagem.
   - Reação de mensagem que sumiu some junto (cascade).
   - Testes nas Tasks 7 e 8.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `backend/src/services/tvSalaFixa.ts` | `CHAVE_CHAT_SALA`, `escolherSalaAtual` (pura), memória de 30 s dos eventos reais |
| `backend/src/services/tvLimpezaChat.ts` | apaga o chat com mais de 7 dias (Supabase REST, service role) |
| `backend/src/services/tvLembretes.ts` | tabela D1 `tv_lembrete`, gravar/ler/apagar, `lembretesVencidos` |
| `backend/src/controllers/tvSalaController.ts` | reações (tirar), denunciar, lembretes, galeria do Red Carpet |
| `src/lib/tv/salaFixa.ts` | `SALA_PARAM = "ao-vivo"`, `programaDaSala`, `normalizarSalaDaUrl` |
| `src/lib/tv/calendario.ts` | `montarMes` (pura) |
| `src/lib/tv/chatBeta.ts` | puras do chat do Beta: papel, separadores, agrupamento, "↓ N novas" |
| `src/components/EmpireTV/useReacoesTV.ts` | carrega, assina, põe e tira reações |
| `src/components/EmpireTV/beta/*` | sala do Beta (`SalaBeta`, `VideoTopoBeta`, `FaixaPrograma`, `FolhasSala`, `ChatBeta`, `LinhaChatBeta`, `CaixaMensagemBeta`, `MenuMensagem`), `AbaEmpireTV`, `CalendarioTV`, `FolhaLembrar`, `SinoLembrar` |
| `src/routes/notificacoes.tsx` | tela Notificações do Beta (empilhada) |
| `supabase/migrations/20261203_tv_chat_reacoes.sql` | tabela de reações + realtime + políticas |
| `scripts/navegador/tv-estresse.mjs` | medição de travada/memória da sala |
| `scripts/navegador/casca-1d.mjs` | roteiro final da 1d |

---

### Task 1: Puxar para atualizar desligado na sala (G9) + ferramentas da 1d

**Files:**
- Modify: `src/components/Casca/CascaBeta.tsx:222-234`
- Modify: `scripts/navegador/lado-a-lado.mjs` (cenas da TV), `scripts/navegador/anterior-igual.mjs` (rotas `/tv`, `/tv?sala=…`, base `c805f06`)
- Test: `src/components/Casca/puxar-na-sala.test.ts`

**Interfaces:**
- Produces: `puxarLigado(pathname: string, search: Record<string, unknown>): boolean` em `src/lib/casca/abas.ts`; é `false` em `/tv` com `sala`.

- [ ] **Step 1:** Teste: `puxarLigado("/tv", { sala: "ao-vivo" }) === false`; `puxarLigado("/tv", {}) === true`; `puxarLigado("/", {}) === true`.
- [ ] **Step 2:** Rodar `bun test src/components/Casca/puxar-na-sala.test.ts`. Esperado: FAIL (função não existe).
- [ ] **Step 3:** Implementar `puxarLigado` e usá-lo na condição do `<PuxarParaAtualizar>` em `CascaBeta.tsx`.
- [ ] **Step 4:** Rodar o teste e `bun test`. Esperado: PASS.
- [ ] **Step 5:** Acrescentar as cenas `tv-menu`, `tv-sala` (e, depois, `tv-aba`, `notificacoes`, `lembrar`) ao `lado-a-lado.mjs`, apontando para `pages.tv()`/`pages.notif()` do protótipo. Rodar o `anterior-igual.mjs` em `/tv`. Esperado: sem diferença.
- [ ] **Step 6:** Commit `fix(beta): puxar para atualizar desligado dentro da sala da TV`.

### Task 2: Medição da travada e da recarga (G3, só investigação)

**Files:**
- Create: `scripts/navegador/tv-estresse.mjs`
- Create: `docs/superpowers/specs/2026-12-03-tv-estresse-medicao.md` (resultado)

**Interfaces:**
- Produces: o relatório com cada hipótese do spec 5.2 marcada **confirmada / descartada**, com os números. A Task 6 só corrige o que estiver confirmado.

- [ ] **Step 1:** Escrever `tv-estresse.mjs` (usar `comum.mjs` para login e `/api/*` simulados).
  - Supabase do chat simulado: histórico de 150 mensagens (metade com GIF `.mp4` local) e 3 mensagens/s injetadas por 10 min.
  - Vídeo HLS local de teste tocando.
  - Medir pelo CDP a cada 30 s: `Performance.getMetrics` (JSHeapUsedSize, Nodes, JSEventListeners), tarefas longas > 200 ms (PerformanceObserver `longtask`), FPS (rAF), número de `<video>` com `!paused` e número de `ResizeObserver` callbacks/min.
  - Rodar em 390 px com `cpuThrottlingRate: 4` (celular) e em 1300 px sem limite (computador).
  - **Versão anterior**, com base no main atual.
- [ ] **Step 2:** Rodar `node scripts/navegador/tv-estresse.mjs` e guardar o CSV em `$SCRATCH/estresse/antes-*.csv`.
- [ ] **Step 3:** Escrever o relatório.
  - Limites que confirmam cada hipótese:
    - heap +50 MB em 10 min;
    - nós > 15 000;
    - mais de 5 tarefas longas/min;
    - mais de 20 vídeos de GIF tocando;
    - mais de 600 callbacks de ResizeObserver/min;
    - intervalos crescendo.
  - H5 (o sistema mata a aba): registrar o pico de memória e comparar com o limite conhecido de aba no iOS (~1,5 GB no total do processo). Em produção não dá para provar; dizer isso no relatório.
- [ ] **Step 4:** Commit `docs(1d): medição da sala da TV (travada e recarga)` e mostrar o resumo ao dono.

### Task 3: Servidor: programa atual e chave fixa do chat (G1)

**Files:**
- Create: `backend/src/services/tvSalaFixa.ts`
- Modify: `backend/src/controllers/tvController.ts`:
  - `getProgramasTVController` (~138): acrescenta `sala`;
  - `contarChatPorTransmissao` (~618): lê também a chave fixa;
  - `avisarNoChat` (~980): grava na chave fixa;
  - `registrarEventoAdminController` (~863): invalida a memória.
- Test: `backend/src/services/tvSalaFixa.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const CHAVE_CHAT_SALA = "sala-empire-tv";
  export interface SalaAtual {
    programaId: string | null;   // id do programa atual (presença/enquetes/Red Carpet); null = nada no ar e nada na grade
    grupoChave: string | null;
    aoVivo: boolean;             // true só com Início real sem Término, ou status "Transmitindo"
    proximo: { programaId: string; titulo: string; data: string; horario: string } | null;
  }
  export function escolherSalaAtual(
    programas: ProgramaRow[], eventosReais: Record<string, EventoRealTV>, agoraMs: number,
  ): SalaAtual;
  export async function eventosReaisComMemoria(flags: FlagsKvLike | undefined, agoraMs: number): Promise<Record<string, EventoRealTV>>; // memória de 30 s por isolate
  export function esquecerEventosReais(): void;
  ```
- Na resposta de `GET /api/tv/programas`, `{ success, data, kick?, sala: SalaAtual }`.

- [ ] **Step 1: Testes** (`bun:test`, grade montada com `ProgramaRow`):
  - **Grade de 02/12.** "Empire Hits" com 3 segmentos (`row_10`, `row_11`, `row_12`, horários 20:00/20:40/21:20) e Início real às 20:02. Às 21:00 → `programaId` é o **primeiro** `rowId` do grupo (`row_10`), `aoVivo: true`, um resultado só. Antes da mudança, a grade marcava os 3 como `ao_vivo`: o teste também confere isso (registra a causa das "várias salas").
  - **Dois grupos com Início real e sem Término:** vence o de Início mais recente.
  - **Grupo com `fimTs`:** não está no ar; `proximo` aponta o próximo da grade por data/hora.
  - **Sem Início real e sem "Transmitindo":**
    - `aoVivo: false`;
    - `programaId` é o do `proximo`, para o nome no topo;
    - a presença **não** é enviada (o cliente olha `aoVivo`).
  - **Status "Transmitindo" na planilha sem Início real:** `aoVivo: true` (mantém o jeito de hoje para quem não usa a barra).
  - **`eventosReaisComMemoria`:** duas chamadas a menos de 30 s fazem 1 `get` no KV; depois de `esquecerEventosReais()`, 2.
- [ ] **Step 2:** `bun test backend/src/services/tvSalaFixa.test.ts`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. "Próximo" = menor início ≥ agora; se não houver, o último que passou.
- [ ] **Step 4:** Ligar no controller:
  - `sala` na resposta;
  - `contarChatPorTransmissao`: `programa_id=in.(…rowIds, "sala-empire-tv")`, com o filtro de janela de horário que já existe (é ele que impede crédito ao programa errado);
  - `avisarNoChat`: grava com `CHAVE_CHAT_SALA`;
  - o POST do admin chama `esquecerEventosReais()`.
- [ ] **Step 5:** Teste de `contarChatPorTransmissao` com `fetch` simulado: a URL contém `sala-empire-tv` e os filtros `created_at`. Mensagem fora da janela não conta.
- [ ] **Step 6:** `bun test`. Esperado: PASS. Commit `feat(tv): servidor diz o programa atual e o chat usa chave fixa`.

### Task 4: Cliente: sala fixa nas duas versões (G1)

**Files:**
- Create: `src/lib/tv/salaFixa.ts`, `src/lib/tv/salaFixa.test.ts`
- Modify:
  - `src/routes/tv.tsx`:
    - `TvPage` (321–543): abre a sala fixa;
    - `ChatPanel` (1602+): histórico, realtime e envio com `CHAVE_CHAT_SALA`;
    - `ArquivoFull` (~912–980): tira a contagem de mensagens;
    - `WatchView`: "Próximo: …" quando `!sala.aoVivo`;
    - `PresencaTVTracker`: só com `sala.aoVivo`;
  - `src/lib/api.ts` (`listarProgramasTVComKick` devolve `sala`);
  - `src/lib/salaAtiva.ts` (sem mudança de regra; conferir `salaDaUrl`);
  - todo link que abre uma sala por id passa a usar `sala: "ao-vivo"`: `src/components/Inicio/FaixaAoVivo.tsx:25` e o que `grep -rn "sala:" src` achar fora de `tv.tsx`.

**Interfaces:**
- Consumes: `SalaAtual` e `CHAVE_CHAT_SALA` (Task 3). No cliente, `CHAVE_CHAT_SALA` é reexportada de `src/lib/tv/salaFixa.ts` com o mesmo valor; um teste confere que é igual à do backend.
- Produces:
  ```ts
  export const SALA_PARAM = "ao-vivo";
  export function programaDaSala(programas: Programa[], sala: SalaAtual | null): Programa | null;
  export function normalizarSalaDaUrl(sala: string | undefined): "ao-vivo" | null; // qualquer valor → "ao-vivo"; vazio → null
  ```

- [ ] **Step 1: Testes:**
  - `normalizarSalaDaUrl("row_12") === "ao-vivo"`;
  - `normalizarSalaDaUrl(undefined) === null`;
  - `programaDaSala` devolve o programa com `id === sala.programaId`, e `null` com `programaId` nulo;
  - `CHAVE_CHAT_SALA` do cliente é igual à do backend (importar os dois).
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar `salaFixa.ts`.
- [ ] **Step 4:** Mudar o `TvPage`:
  - `salaNaTela` passa a ser `"ao-vivo"`;
  - `abrirPeloId(qualquer)` abre `programaDaSala(...)`;
  - `?sala=<qualquer outro>` → `trocarSalaNaUrl("ao-vivo")` (substitui, sem entrada nova);
  - quando `sala.programaId` muda com a sala aberta, `updateWatching(novo)`. O chat não remonta: a `key` do `ChatPanel` não depende do programa.
  - Toda abertura da grade antiga (cartão, "Assistir", `TwitchRail`) abre a sala fixa.
- [ ] **Step 5:** Mudar o `ChatPanel`: as consultas de `.eq("programa_id", …)` e o filtro do canal realtime usam `CHAVE_CHAT_SALA`; o insert grava `programa_id: CHAVE_CHAT_SALA`. Enquetes, Red Carpet e presença continuam com o `programaId` do programa atual.
- [ ] **Step 6:** Mudar o `WatchView`. Sem programa no ar, no lugar do player aparece "Próximo: {titulo} · {dia} {hora}" (estilo de hoje; texto fixo) e o `PresencaTVTracker` não é montado.
- [ ] **Step 7:** Roteiro `scripts/navegador/tv-sala-fixa.mjs` (grade simulada):
  1. Entrar pela grade → endereço `?sala=ao-vivo`.
  2. Recarregar → continua na sala.
  3. 1 voltar → menu.
  4. Abrir `/tv?sala=row_12` → sala fixa; 1 voltar sai.
  5. Trocar a grade simulada de A para B com a sala aberta → o título vira B, as mensagens do chat continuam na tela, e o próximo POST de presença leva `programa_id` de B.
  6. Com `aoVivo: false`, nenhum POST de presença em 2 min simulados.
- [ ] **Step 8:** `anterior-igual.mjs` em `/tv` e na sala. Diferenças aceitas: o endereço e a contagem do Arquivo. Commit `feat(tv): sala fixa da Empire TV nas duas versões`.

### Task 5: Chat apagado depois de 7 dias (G2)

**Files:**
- Create: `backend/src/services/tvLimpezaChat.ts`, `backend/src/services/tvLimpezaChat.test.ts`
- Modify: `src/server.ts` (`scheduled`, ~364)

**Interfaces:**
- Produces: `limparChatAntigo(agoraMs: number, fetchImpl?: typeof fetch): Promise<{ ok: boolean; status: number }>`. Faz `DELETE {SUPABASE_URL}/rest/v1/tv_chat_messages?created_at=lt.{agora-7d ISO}` com a service role e `Prefer: return=minimal`.
- `deveLimparAgora(cron: string | undefined, agoraMs: number): boolean`: só no cron `*/10` e entre 03:00 e 03:09 de Brasília (uma vez por dia).

- [ ] **Step 1:** Testes:
  - a URL com o corte de exatos 7 dias;
  - os cabeçalhos `apikey`/`Authorization`;
  - sem credenciais → `{ ok: false, status: 0 }` e nenhum fetch;
  - `deveLimparAgora` verdadeiro só às 03:0x BRT do cron `*/10`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Chamar no `scheduled` com `ctx.waitUntil`. O Red Carpet (planilha) e as enquetes (D1) não são tocados. As reações saem junto pelo `ON DELETE CASCADE` da Task 7.
- [ ] **Step 4:** Commit `feat(tv): chat da sala apagado depois de 7 dias`.

### Task 6: Correções da travada e da recarga (G3)

**Files:** só os da hipótese confirmada na Task 2:
- H1: `LazyGifVideo` em `tv.tsx:241`;
- H2: `LinhaMensagem`/`ChatPanel`;
- H3: `ResizeObserver` em `tv.tsx:1908`;
- H4: intervalos em `tv.tsx:360`/`1131` e `PresencaTVTracker`.

**Interfaces:** nenhuma nova para outras tasks.

Correção prevista para cada hipótese confirmada (nas duas versões, sem mudar o visual):
- **H1:**
  - o GIF só toca (`play()`) enquanto está visível (IntersectionObserver com `rootMargin: "200px"`);
  - fora da tela, `pause()` e solta o `src` (`removeAttribute("src"); load()`);
  - no máximo 12 GIFs tocando ao mesmo tempo.
- **H2:**
  - `LinhaMensagem` com `memo` e chave estável;
  - a lista guarda no máximo as 300 mensagens mais recentes na memória (as antigas voltam pelo "carregar antigas");
  - a mensagem nova não recria as linhas que já existem.
- **H3:** o reancorar só roda quando a pessoa está no fim do chat e a altura mudou mais de 1 px, no máximo 1 vez por quadro (rAF).
- **H4:** todo intervalo pausa com `document.hidden` e é limpo ao sair.

- [ ] **Step 1:** Para cada hipótese confirmada, escrever primeiro o teste puro ou a medição que falha. H1, por exemplo: o `tv-estresse.mjs` em modo `--checar` sai com código 1 se houver mais de 12 vídeos tocando.
- [ ] **Step 2:** Corrigir uma hipótese por commit.
- [ ] **Step 3:** Rodar `tv-estresse.mjs` de novo e pôr a tabela antes/depois no relatório da Task 2. Esperado: todos os limites da Task 2 respeitados.
- [ ] **Step 4:** `anterior-igual.mjs` na sala: sem diferença visual.
- [ ] **Step 5:** Commits `fix(tv): …` (um por hipótese).

### Task 7: Reações no Supabase (G5, dados)

**Files:**
- Create: `supabase/migrations/20261203_tv_chat_reacoes.sql`
- Create: `src/components/EmpireTV/useReacoesTV.ts`, `src/lib/tv/reacoes.ts`, `src/lib/tv/reacoes.test.ts`
- Create: `backend/src/controllers/tvSalaController.ts` (`tirarReacaoController`)
- Modify: `backend/src/routes/api.ts` (rota `POST /api/tv/reacoes/tirar`), `src/integrations/supabase/types.ts`, `src/lib/uso/coletor.ts` (`IGNORADOS`)

**Interfaces:**
- SQL (exato):
  ```sql
  CREATE TABLE IF NOT EXISTS public.tv_chat_reacoes (
    mensagem_id UUID NOT NULL REFERENCES public.tv_chat_messages(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    emoji TEXT NOT NULL CHECK (emoji IN ('❤️','🔥','😂','😱','👏','🖤')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (mensagem_id, user_id, emoji)
  );
  GRANT SELECT, INSERT ON public.tv_chat_reacoes TO anon, authenticated;
  GRANT ALL ON public.tv_chat_reacoes TO service_role;
  ALTER TABLE public.tv_chat_reacoes ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "Anyone can read reactions" ON public.tv_chat_reacoes;
  CREATE POLICY "Anyone can read reactions" ON public.tv_chat_reacoes FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Anyone can react" ON public.tv_chat_reacoes;
  CREATE POLICY "Anyone can react" ON public.tv_chat_reacoes FOR INSERT WITH CHECK (true);
  ALTER TABLE public.tv_chat_reacoes REPLICA IDENTITY FULL;
  DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tv_chat_reacoes;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  ```
- Funções:
  ```ts
  // src/lib/tv/reacoes.ts
  export const EMOJIS_REACAO = ["❤️","🔥","😂","😱","👏","🖤"] as const;
  export type ResumoReacoes = Record<string /*mensagem_id*/, { emoji: string; total: number; minha: boolean }[]>;
  export function resumirReacoes(linhas: { mensagem_id: string; user_id: string; emoji: string }[], eu: string | null): ResumoReacoes; // ordem de EMOJIS_REACAO, só total > 0
  export function aplicarEvento(resumo: ResumoReacoes, ev: { tipo: "INSERT" | "DELETE"; linha: {...} }, eu: string | null): ResumoReacoes;
  // useReacoesTV.ts
  export function useReacoesTV(mensagemIds: string[], eu: string | null): { resumo: ResumoReacoes; alternar(mensagemId: string, emoji: string): Promise<void> };
  ```
- Funcionamento:
  - **Pôr** = insert direto no Supabase.
  - **Tirar** = `POST /api/tv/reacoes/tirar { mensagem_id, emoji }`. O servidor pega o `user_id` da sessão e apaga com a service role.
  - O canal realtime usa um único `channel("tv-reacoes")`, sem filtro por mensagem. O cliente descarta eventos de mensagens que não estão carregadas.

- [ ] **Step 1:** Testes de `resumirReacoes`/`aplicarEvento`:
  - ordem;
  - `minha`;
  - INSERT repetido não conta duas vezes;
  - DELETE de reação de outra pessoa diminui o total sem mexer em `minha`.
- [ ] **Step 2:** Teste do controller:
  - sem sessão → 401;
  - emoji fora da lista → 400;
  - o DELETE enviado tem `user_id=eq.{sessão}`, nunca um id vindo do corpo.
- [ ] **Step 3:** FAIL → implementar → PASS. Acrescentar `/api/tv/reacoes/tirar` a `IGNORADOS`? **Não:** é ação da pessoa, não automática. Deixar registrado num comentário no `coletor.ts`.
- [ ] **Step 4:** Escrever o passo a passo do dono (texto para a mensagem e para `docs/empire-tv-sala-manual.md`):
  1. Abrir o painel do Supabase do projeto.
  2. Ir em SQL Editor › New query.
  3. Colar o conteúdo de `supabase/migrations/20261203_tv_chat_reacoes.sql` e clicar em Run. Esperado: "Success. No rows returned".
  4. Ir em Database › Publications › `supabase_realtime` e conferir que `tv_chat_reacoes` está marcada.

  Rodar de novo não estraga nada. O app funciona sem a tabela: as reações só não aparecem, e o hook trata erro 404/42P01 como "sem reações".
- [ ] **Step 5:** Commit `feat(tv): reações do chat no Supabase (tabela, tirar pelo servidor, hook)`.

### Task 8: Denunciar mensagem (G11)

**Files:**
- Modify: `backend/src/controllers/tvSalaController.ts` (`denunciarMensagemController`), `backend/src/routes/api.ts` (`POST /api/tv/chat/denunciar`), `backend/src/services/webPushService.ts` (`TipoNotificacao` + `"denuncia_tv"`), `backend/src/controllers/notificacoesController.ts` (`montarPush` do novo tipo), `src/lib/api.ts` (`denunciarMensagemTV`)
- Test: `backend/src/controllers/tvSalaController.test.ts`

**Interfaces:**
- Produces: `api.denunciarMensagemTV({ mensagemId, autorNome, autorId, texto, programaTitulo }): Promise<{ ok: boolean; erro?: string }>`.
- Aba `Denuncias_TV` na planilha **principal**, cabeçalho `["ID","Data/Hora","Mensagem_ID","Autor","Autor_ID","Texto","Programa","Denunciado_por","Denunciado_por_ID"]`.
- Notificação `registrarNotificacao({ evento: "denuncia_tv", ownerId: ADMIN_TG_ID, … })`, com push "🚩 Mensagem denunciada na Empire TV" e url `/tv?sala=ao-vivo`.
- Uma denúncia por pessoa por mensagem: a segunda responde `{ ok: true }` sem gravar de novo. A verificação usa uma memória do isolate e a aba.
- Nada é apagado nem escondido.

- [ ] **Step 1:** Testes:
  - sem sessão → 401;
  - denunciar a própria mensagem (`autorId === sessão`) → 400;
  - texto cortado em 500;
  - grava a linha e chama `registrarNotificacao` com `denuncia_tv`;
  - denúncia repetida não grava.
- [ ] **Step 2:** FAIL → implementar → PASS. Commit `feat(tv): denunciar mensagem avisa os admins e registra na planilha`.

### Task 9: Sala do Beta — vídeo, faixa fina, barra do admin e folhas (G4, parte 1)

**Files:**
- Create: `src/components/EmpireTV/beta/SalaBeta.tsx`, `VideoTopoBeta.tsx`, `FaixaPrograma.tsx`, `FolhasSala.tsx`
- Modify: `src/routes/tv.tsx`. Com `beta`, o `WatchView` renderiza `<SalaBeta>`; o ramo anterior não muda. Peças reaproveitadas (`RedCarpetPanel`, `ParticipantesPanel`, `EnquetesPanel`, `SobrePanel`, `AdminEventoBar`, `ParticipacaoCirculo`, `PlayerAppHls`, embed da Kick) são **exportadas** de `tv.tsx` sem mudar o que desenham.

**Interfaces:**
- Consumes: `programaDaSala`, `SalaAtual` (Task 4).
- Produces: `<SalaBeta programa sala onMinimizar onSair chat={ReactNode} />`. O `chat` vem da Task 10, e até lá é o `ChatPanel` de hoje.

Conteúdo, medido no protótipo `pages.tv()`:
- **Vídeo no topo**, só com botões por cima:
  - ⌄ minimizar;
  - selo "Ao vivo" (vermelho);
  - ⇄ trocar player (app ↔ Kick, `tvPlayerModo.ts`);
  - ⛶ tela cheia;
  - som.
  
  Os botões somem depois de 3 s sem toque (`tvAcordar`) e voltam com um toque.
- **Faixa fina:** nome do programa (`truncate`), "N assistindo · Sobre" (Sobre abre a folha) e `ParticipacaoCirculo` à direita.
- **Barra só-admin:** "Início do evento / Término" (`AdminEventoBar`), atuando no `sala.programaId`.
- **`ScrollRow`:** Red Carpet (só se `temRedCarpet`), Participantes, Enquetes, Sobre. Cada um abre `Folha` por cima do vídeo, com `useHistoryOverlay`.

- [ ] **Step 1:** Ler "Limites conhecidos" (`docs/beta-fundacoes.md`). Roteiro `scripts/navegador/tv-beta-voltar.mjs`, nesta ordem: entrar na sala → abrir a folha Enquetes → 1 voltar fecha só a folha → 1 voltar sai da sala → avançar não reabre a folha.
- [ ] **Step 2:** Rodar o roteiro. Esperado: FAIL (ainda não existe).
- [ ] **Step 3:** Implementar.
  - Se o voltar falhar por causa da marca antiga (`empurrarEntradaDaSala` troca o `state` inteiro), mudar **só no ramo Beta** a entrada da sala para `useHistoryOverlay`.
  - O roteiro passa nos dois casos.
- [ ] **Step 4:** Roteiro PASS. `anterior-igual.mjs` na sala sem diferença. Capturas `tv-sala` (390/768/1300) com legenda.
- [ ] **Step 5:** Commit `feat(beta): sala da TV — vídeo no topo, faixa fina e folhas`.

### Task 10: Chat do Beta — lista (G4, parte 2)

**Files:**
- Create: `src/lib/tv/chatBeta.ts`, `src/lib/tv/chatBeta.test.ts`, `src/components/EmpireTV/beta/ChatBeta.tsx`, `LinhaChatBeta.tsx`
- Modify: `src/components/EmpireTV/beta/SalaBeta.tsx`

**Interfaces:**
- Produces:
  ```ts
  export type PapelChat = "fa" | "artista" | "equipe" | "sistema";
  export function papelDaMensagem(m: { user_id: string | null }, ctx: { admins: Set<string>; artistas: Set<string> }): PapelChat; // "empire-tv" → sistema
  export type ItemChat =
    | { tipo: "separador"; rotulo: string }            // "Hoje · 20:00", quando a diferença ≥ 15 min ou o dia muda
    | { tipo: "redcarpet"; nome: string; id: string }  // pílula "chegou ao Red Carpet"
    | { tipo: "msg"; msg: MensagemChat; citacao: { nome: string; texto: string } | null };
  export function montarItensChat(msgs: MensagemChat[], agora: Date): ItemChat[];
  export function contarNovas(totalAntes: number, totalAgora: number, noFim: boolean): number; // 0 se noFim
  ```
- `ChatBeta` recebe `{ programaId, mensagens, onResponder, onMenu, reacoes }`, carrega com `CHAVE_CHAT_SALA` (lógica de busca extraída do `ChatPanel` para um hook `useChatSala`, **sem mudar o ChatPanel antigo**: o antigo passa a usar o mesmo hook só se o `anterior-igual` continuar sem diferença; senão o hook fica só no Beta).

Visual (protótipo `.tvMsg`):
- nome e texto na mesma linha;
- nome com a cor do papel: fã com a cor de `colorFor`, artista roxo (`text-destaque`), equipe âmbar com selo "equipe";
- separador de horário;
- citação acima da resposta;
- aviso do sistema como pílula centralizada (`.tvSys`);
- "↓ N novas" flutuando quando a pessoa não está no fim;
- carregar 50 mensagens antigas ao rolar até o topo (`range` do Supabase);
- arrastar a linha para a esquerda (> 56 px) para responder, com movimento por `MOLA`.

- [ ] **Step 1:** Testes:
  - separador só com intervalo ≥ 15 min ou troca de dia;
  - `papelDaMensagem` (admin → equipe, artista → artista, `empire-tv` → sistema, resto → fã);
  - citação montada de `reply_to`;
  - `contarNovas`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Roteiro:
  - 60 mensagens: rolar ao topo carrega as antigas sem pular a posição;
  - com 3 mensagens chegando longe do fim, aparece "↓ 3 novas", e tocar leva ao fim;
  - arrastar abre a resposta com a citação.
- [ ] **Step 4:** Capturas `tv-sala` (chat) com legenda. Commit `feat(beta): chat compacto da sala da TV`.

### Task 11: Chat do Beta — menu da mensagem, reações e caixa de mensagem (G4/G5/G11)

**Files:**
- Create: `src/components/EmpireTV/beta/MenuMensagem.tsx`, `CaixaMensagemBeta.tsx`
- Modify: `ChatBeta.tsx`, `LinhaChatBeta.tsx`

**Interfaces:**
- Consumes: `useReacoesTV`, `EMOJIS_REACAO` (Task 7), `api.denunciarMensagemTV` (Task 8), `NovaEnqueteSheet` e o seletor de GIF que já existem.
- Produces: nada usado por outras tasks.

Conteúdo:
- **Segurar a mensagem (500 ms) ou clicar com o botão direito** abre um `ActionSheet`:
  - fileira de 6 emojis (a minha em destaque; tocar alterna);
  - Responder;
  - Copiar texto;
  - **Denunciar**, só em mensagem de outra pessoa, por último e em vermelho, com confirmação "Denunciar esta mensagem para a moderação?";
  - Cancelar.
- **Reações embaixo da linha:** chips "❤️ 3". O meu fica com contorno roxo. Tocar no chip alterna.
- **Caixa de mensagem:**
  - **Aa** abre uma folha com Negrito / Itálico, que envolve a seleção com `**`/`_`; o formato é o mesmo que `renderFormattedText` já entende;
  - campo de texto;
  - **GIF** (o seletor de hoje);
  - 📊 só para admin (`useIsAdmin`), que abre a `NovaEnqueteSheet`;
  - enviar.

  Limite de 500 caracteres, como no banco.

- **Cor do nome escolhida pela pessoa** (pedido do dono em 2026-12-03; no chat todo mundo é usuário, não existe papel "artista"):
  - opções = as 8 cores de `NAME_COLORS` de `tv.tsx` (movidas para `src/lib/tv/chatBeta.ts` e exportadas) + "Automática" (a cor de hoje, `colorFor(nome)`);
  - escolha numa folha "Cor do seu nome" aberta pela folha **Aa** (prévia do próprio nome em cada cor), com `useHistoryOverlay`;
  - a cor vai **junto de cada mensagem** numa coluna nova `cor text null` de `tv_chat_messages` (migração nova `supabase/migrations/20261203_tv_chat_cor.sql`, com `check (cor is null or cor in (...8 nomes...))`), então todos veem na hora, sem leitura extra;
  - a preferência fica guardada no aparelho (`localStorage`, com try/catch);
  - ao desenhar, só aceita valor da lista (outro valor ou vazio → automática); equipe continua âmbar com o selo;
  - versão anterior ignora a coluna (continua com a cor automática) — idêntica;
  - teste puro `corDoNome({ cor, nome, papel })`: valor fora da lista → automática; equipe → âmbar; cor válida → ela;
  - roteiro: escolher cor → mensagem enviada leva `cor`; recarregar → a escolha continua;
  - o passo a passo para aplicar o SQL entra em `docs/empire-tv-sala-manual.md` junto do das reações.

- [ ] **Step 1:** Teste puro `envolverSelecao(texto, ini, fim, marca): { texto; ini; fim }` em `chatBeta.ts`:
  - seleção vazia insere `****` com o cursor no meio;
  - seleção que já está marcada desmarca.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Roteiro:
  - segurar → reagir ❤️ → o chip aparece; tocar no chip tira (POST `/api/tv/reacoes/tirar` simulado);
  - Denunciar não aparece na própria mensagem;
  - Denunciar → confirmar → POST `/api/tv/chat/denunciar`;
  - 1 voltar fecha só o menu;
  - Aa → Negrito;
  - 📊 só aparece para admin.
- [ ] **Step 4:** Capturas `tv-sala-menu` com legenda. Commit `feat(beta): menu da mensagem, reações e caixa de mensagem da sala`.

### Task 12: Sala do Beta — teclado, celular deitado e computador (G4, parte 3)

**Files:**
- Modify: `SalaBeta.tsx`, `ChatBeta.tsx` (reaproveitar `useVisualViewport` e `useMediaQuery` de `tv.tsx`, exportados)

Conteúdo:
- **Teclado aberto (celular):** o vídeo continua visível em cima, e o chat encolhe (`visualViewport`).
- **Celular deitado:** vídeo em tela inteira e chat semitransparente na lateral direita (largura do protótipo). Toque no vídeo mostra e esconde os botões.
- **Tablet e computador (≥ 768 px):** vídeo à esquerda, e à direita uma coluna com o chat e as abas (Chat · Red Carpet · Participantes · Enquetes · Sobre) **sem folhas**: o conteúdo troca dentro da coluna (`ScrollRow` no topo da coluna). Resolve a pendência "Largura da TV no computador" da 1b.

- [ ] **Step 1:** Teste puro `layoutSala({ largura, altura, tecladoPx }): "retrato" | "deitado" | "coluna"` em `chatBeta.ts`:
  - 390×844 → retrato;
  - 844×390 → deitado;
  - 768×1024 e 1300×800 → coluna;
  - teclado aberto em 390×844 → retrato.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Roteiro em 390×844, 844×390, 768 e 1300: nada cobre o vídeo; o campo de mensagem fica visível com o teclado simulado (`visualViewport` reduzido).
- [ ] **Step 4:** Capturas `tv-sala` nas 4 formas, com legenda. Commit `feat(beta): sala da TV deitada, com teclado e no computador`.

### Task 13: Aba Início › Empire TV do Beta: sala, calendário e Red Carpet (G6)

**Files:**
- Create: `src/lib/tv/calendario.ts`, `src/lib/tv/calendario.test.ts`, `src/components/EmpireTV/beta/AbaEmpireTV.tsx`, `CalendarioTV.tsx`
- Modify: `src/routes/tv.tsx` (com `beta` e sem sala aberta, mostra `<AbaEmpireTV>` no lugar de `BrowseView`), `backend/src/controllers/redCarpetController.ts` (`listarGaleriaRedCarpetController`), `backend/src/routes/api.ts` (`GET /api/tv/red-carpet/galeria`), `src/lib/api.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface DiaCalendario { data: string /*AAAA-MM-DD*/; doMes: boolean; hoje: boolean; programas: { id: string; titulo: string; horario: string; estado: "passou" | "ao-vivo" | "vem" }[] }
  export function montarMes(ano: number, mes0: number, programas: Programa[], sala: SalaAtual | null, agora: Date): DiaCalendario[]; // 35 ou 42 dias, semana começando no domingo
  ```
- `GET /api/tv/red-carpet/galeria` → `{ success, grupos: { programaId, titulo, data, posts: RedCarpetPost[] }[] }`, do mais novo ao mais antigo, com `Cache-Control: max-age=300` (o `relogio.ts` ignora respostas com `max-age`).

Conteúdo:
- **Cartão do alto:** capa, "● Ao vivo", nome, "N assistindo" e **Entrar na sala** (`?sala=ao-vivo`, empurra a entrada). Sem nada no ar: "Próximo: {programa} · {dia} {hora}" + `SinoLembrar` (Task 14; até lá, sem o sino).
- **Calendário:**
  - setas ‹ › e o nome do mês;
  - hoje marcado, e um ponto nos dias com programa;
  - tocar num dia lista abaixo "hora · nome", com "● ao vivo" ou "passou" (apagado);
  - nenhum botão de ação;
  - abre no mês de hoje, com hoje selecionado.
- **Red Carpet:** galeria por programa. Tocar numa foto abre o `RedCarpetCarousel` de hoje numa `Folha`.
- **Estados:** carregando (esqueleto), vazio ("Nenhum programa na agenda" / "Nenhum Red Carpet guardado ainda") e erro (`LoadErrorState`).

- [ ] **Step 1:** Testes de `montarMes`:
  - dezembro de 2026 começa na terça → 2 dias de novembro antes;
  - programa de 02/12 às 20:00 visto em 03/12 → "passou";
  - o programa de `sala.programaId` com `aoVivo` → "ao-vivo";
  - data inválida na Agenda é ignorada, sem erro.
- [ ] **Step 2:** Teste do controller da galeria: agrupa por `programaId`, ordena pelo mais novo e ignora posts apagados.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Roteiro: ‹ › muda o mês; tocar num dia lista os programas dele; "Entrar na sala" → 1 voltar volta à aba. `anterior-igual` em `/tv` sem diferença.
- [ ] **Step 5:** Capturas `tv-aba` com legenda. A forma do calendário é decisão do construtor: perguntar ao dono nas capturas. Commit `feat(beta): aba Empire TV com sala, calendário e Red Carpet`.

### Task 14: Sininho "Lembrar" (G7)

**Files:**
- Create: `backend/src/services/tvLembretes.ts`, `tvLembretes.test.ts`, `src/components/EmpireTV/beta/FolhaLembrar.tsx`, `SinoLembrar.tsx`
- Modify: `tvSalaController.ts` (`GET/POST /api/tv/lembretes`), `backend/src/routes/api.ts`, `src/server.ts` (`scheduled`), `webPushService.ts` (`"lembrete_tv"`), `notificacoesController.ts` (`montarPush`), `src/components/Inicio/ParaVoce.tsx` (Próximos eventos, linha ~315, só os eventos da TV), `AbaEmpireTV.tsx`, `src/lib/api.ts`

**Interfaces:**
- D1: `CREATE TABLE IF NOT EXISTS tv_lembrete (jogador_id TEXT NOT NULL, programa_id TEXT NOT NULL, antecedencia_min INTEGER NOT NULL, aviso_em INTEGER NOT NULL, titulo TEXT NOT NULL, enviado_em INTEGER, PRIMARY KEY (jogador_id, programa_id)) WITHOUT ROWID` + `CREATE INDEX IF NOT EXISTS tv_lembrete_aviso ON tv_lembrete (enviado_em, aviso_em)`. A tabela é criada sob demanda, no mesmo padrão de `tvEnquetes.ts`.
- Antecedências: `ANTECEDENCIAS = [0, 10, 30, 60, 1440]` ↔ "Quando começar", "10 minutos antes", "30 minutos antes", "1 hora antes", "1 dia antes".
- Funções:
  ```ts
  export function calcularAvisoEm(inicioMs: number, antecedenciaMin: number): number;
  export async function gravarLembrete(db, jogadorId, programaId, titulo, inicioMs, antecedenciaMin | null /*null apaga*/): Promise<void>;
  export async function lembretesDoJogador(db, jogadorId): Promise<{ programaId: string; antecedenciaMin: number }[]>;
  export async function enviarLembretesVencidos(db, agoraMs, enviar: (l) => Promise<void>): Promise<number>; // LIMIT 200, marca enviado_em, apaga enviados há mais de 2 dias
  ```
- `GET /api/tv/lembretes` → `{ ok, lembretes }`. `POST /api/tv/lembretes { programa_id, antecedencia_min | null }`: o servidor busca o início do programa na grade, sem confiar no cliente.
- O aviso vai por `registrarNotificacao({ evento: "lembrete_tv", ownerId: jogador, autorId: "empire-tv", autorNome: "Empire TV", tituloMedia: titulo, topicId: programaId, comentario: "começa às {hora}" | "começou" })`, com push url `/tv?sala=ao-vivo`.
- No cliente, `useLembretesTV()` (React Query, `opcoesConsulta("catalogo")`, sem intervalo) e `<SinoLembrar programa />`, que fica preenchido quando há lembrete.

Folha "Me avise antes de começar" (protótipo ~1742):
- título e linha "{programa} · {quando}";
- as 5 opções, com ✓ na escolhida;
- "O aviso chega no sino e, se você ativou, como notificação no celular.";
- "Não avisar mais" (vermelho) quando já existe lembrete;
- toast "Combinado: aviso {opção}" / "Lembrete removido".

- [ ] **Step 1:** Testes:
  - `calcularAvisoEm`;
  - gravar, trocar e apagar;
  - `enviarLembretesVencidos` envia só os de `aviso_em ≤ agora` e não enviados, marca e não reenvia;
  - lembrete de programa que já começou há mais de 1 h não é enviado e é marcado como enviado;
  - POST sem sessão → 401;
  - `programa_id` inexistente → 400.
- [ ] **Step 2:** FAIL → implementar → PASS. Chamar `enviarLembretesVencidos` no cron `*/10`.
- [ ] **Step 3:** Ligar o `SinoLembrar` no cartão "Próximo" da aba e nas linhas da TV de Próximos eventos (Para você). Os eventos de turnê ficam sem sino.
- [ ] **Step 4:** Roteiro:
  - sino → folha → "30 minutos antes" → o sino fica preenchido → reabrir mostra ✓ e "Não avisar mais";
  - 1 voltar fecha só a folha.
- [ ] **Step 5:** Capturas `lembrar` com legenda. Commit `feat(beta): sininho Lembrar dos programas da TV`.

### Task 15: Tela Notificações do Beta (G8)

**Files:**
- Create: `src/routes/notificacoes.tsx`
- Modify: `src/components/NotificationBell.tsx` (no Beta, tocar no sino navega para `/notificacoes` em vez de abrir o painel; a versão anterior não muda), `src/lib/casca/telasPorEntrada.ts` (entrada empilhada), `src/components/MeuImperio/MeuImperio.tsx` (linha do sino abre a tela no Beta)

**Interfaces:**
- Consumes: as leituras e ações que o `NotificationBell` já usa (`getNotificacoes`, `marcarNotificacoesLidas`, preferências, push) — extrair para `src/lib/notificacoes.ts` sem mudar o painel antigo; `SalaAtual` (cartão Ao vivo).

Conteúdo (`pages.notif()`):
- topo empilhado "Notificações", com ← (`useVoltarPara`);
- "Marcar todas como lidas" e "Configurar" (abre as preferências e o push de hoje numa `Folha`);
- cartão "Ao vivo · {programa} começou na Empire TV · Entrar" quando `sala.aoVivo`;
- a lista com ícone por tipo (Fórum, Social, Beta, `lembrete_tv`, `denuncia_tv`), não lidas em destaque e toque abrindo o destino;
- estados: carregando, vazio ("Nada por aqui ainda") e erro;
- o número no sino continua igual.

- [ ] **Step 1:** Teste puro `iconeETextoDaNotificacao(n)` para cada `TipoNotificacao`, inclusive `lembrete_tv` e `denuncia_tv`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Roteiro:
  - sino (Beta) → `/notificacoes` → tocar numa notificação abre o destino → 1 voltar volta à lista → 1 voltar volta à tela de antes;
  - na versão anterior o sino continua abrindo o painel (`anterior-igual` sem diferença).
- [ ] **Step 4:** Capturas `notificacoes` com legenda. Commit `feat(beta): tela Notificações`.

### Task 16: Fechamento da fase

**Files:** `scripts/navegador/casca-1d.mjs`, `docs/empire-tv-sala-manual.md`, `docs/beta-fundacoes.md` (seção "Fase 1d"), `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md`, tabela 8 do spec geral, `docs/superpowers/proximos-passos.md`.

- [ ] **Step 1:** Roteiro `casca-1d.mjs`: passa por toda entrada nova (sala, folhas, menu, reações, denunciar, aba, calendário, lembrar, notificações) nas duas versões. Esperado: tudo verde.
- [ ] **Step 2:** Auditoria `ux-ui-audit` em 320/390/1300 da sala, da aba e das notificações. Corrigir o que for de contraste, toque < 44 px ou texto cortado; listar o resto como pendência.
- [ ] **Step 3:** Capturas finais com legenda. Atualizar os manuais com o mapa novo da sala:
  - chave fixa;
  - limpeza;
  - reações;
  - denúncias;
  - lembretes e cron;
  - "como testar".
- [ ] **Step 4:** `bun test` inteiro e build. Commit `docs(1d): manual, cobertura e próximos passos`.
- [ ] **Step 5:** `superpowers:finishing-a-development-branch`: mostrar as decisões ao dono, lembrar do SQL do Supabase (Task 7) e **perguntar antes de juntar ao main**. O `f762816` (sair no meio do "Vendo como") vai junto.

### Task 17: Player do app com som confiável (G10, por último, dentro da semana)

Depende de evidência ao vivo; pode ir ao main separado, depois da 1d.

**Files:**
- Modify: a página de teste `src/routes/tv-teste-hls.tsx` (diagnóstico)
- Depois: o que a decisão escolher

- [ ] **Step 1:** Acrescentar à `/tv-teste-hls` (só admin):
  - o status que o Worker recebe da Kick (`/api/tv/kick-hls`: código HTTP, se veio `playback_url`);
  - a tentativa do **navegador** de buscar o mesmo canal direto (status/erro de CORS);
  - o primeiro erro do hls.js;
  - se o vídeo desbloqueou o som (`muted`, `volume`, `NotAllowedError`).

  Tudo numa caixa "Copiar diagnóstico".
- [ ] **Step 2:** Pedir ao dono que abra a página numa transmissão ao vivo e mande o diagnóstico (ou o print).
- [ ] **Step 3:** Com a evidência, apresentar ao dono 2–3 caminhos com custo e risco:
  - consertar o caminho atual;
  - pedir o link pelo navegador da pessoa;
  - cópia no R2 ou outro serviço.

  Recomendar um e esperar a escolha.
- [ ] **Step 4:** Implementar o escolhido com teste ou roteiro e confirmar numa transmissão. O botão "voltar para o player da Kick" continua.
