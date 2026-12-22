# Fase 1d.2 — ajustes pedidos pelo dono depois da 1d — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** aplicar as cinco decisões do dono de 04/12 sobre a sala da Empire TV: tablet em pé igual ao celular, chips de reação com toque de 44 px, enquete **Nota** como 3ª opção, notificações autenticadas pela sessão e selo "equipe" que ninguém consegue imitar.

**Architecture:** mudanças pequenas e separadas. Layout e chips só no Beta (`src/lib/tv/chatBeta.ts`, `LinhaChatBeta.tsx`). A enquete Nota vira o tipo `nota` na mesma tabela D1 `tv_enquete` (opções = notas, voto = uma opção) e aparece nas duas versões, porque a sala é uma só. Notificações e envio de mensagem do chat passam a identificar a pessoa pela sessão (`verifySessionToken`) no Worker. O chat deixa de inserir direto no Supabase: as duas versões mandam a mensagem por `POST /api/tv/chat/enviar`, e o servidor grava com a chave de serviço, com `user_id` igual ao da sessão.

**Tech Stack:** TanStack Start, React 19, Tailwind 4, Cloudflare Workers + D1, Supabase (tempo real), bun test, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (6.19.4, 6.19.11) e `docs/superpowers/specs/2026-12-03-fase-1d-empire-tv-design.md`. Decisões do dono em `.superpowers/sdd/2026-12-03-fase-1d-empire-tv/progress.md` (04/12).

## Global Constraints

- Mesmas restrições globais da 1d: `.superpowers/sdd/2026-12-03-fase-1d-empire-tv/global-constraints.md`.
- **Versão anterior:** a tela fica idêntica (`anterior-igual` com 0 diferença). Há três diferenças declaradas: uma enquete Nota aparece nas duas versões (Task 3), e a identidade passa a vir da sessão no envio de mensagens (Task 5) e nas notificações (Task 4).
- **Ordem de publicação da Task 5:** primeiro se publica o app com a rota nova. Só depois o dono roda o SQL que fecha a inserção direta (o passo a passo vai no manual). Sem isso, o chat das duas versões para.
- **Verificação de toda task:** `scripts/conferir-tv.sh 2>/dev/null | grep -v "^        "` → `TUDO OK`.
- **Medição de uso:** POST novo que é ação da pessoa (enviar mensagem) não entra em `IGNORADOS`. Nenhum conteúdo de mensagem vai em `alvo`.
- **Vendo como:** um admin simulando outro jogador continua vendo as notificações do simulado. O servidor aceita `tgId` diferente da sessão só quando quem está na sessão é admin.

## Review Focus

- **Mensagem com sessão vencida:** quem tem a sessão vencida e tenta mandar mensagem recebe "Entre de novo para comentar". A mensagem não some em silêncio. Teste na Task 5.
- **App antigo em cache depois do SQL:** o envio falha, aparece o aviso de atualizar (`BotaoAtualizarPendente`) e nada quebra. Coberto pela ordem de publicação e pelo manual (Task 5).
- **Enquete Nota numa sala com o app da versão anterior aberto:** o cartão mostra as notas e o voto conta. Roteiro na Task 3.
- **Tablet girando de pé para deitado e de volta (768 ↔ 1024):** o layout troca sem perder o chat nem a rolagem. Teste em `layoutSala` e roteiro na Task 1.
- **Admin em "Vendo como" abrindo Notificações:** vê as do simulado. Um jogador comum mandando o `tgId` de outra pessoa recebe 403. Teste na Task 4.

---

### Task 1: Tablet em pé igual ao celular (6.19.11 revisto pelo dono)

**Files:**
- Modify: `src/lib/tv/chatBeta.ts:205-242` (`layoutSala`), `src/lib/tv/chatBeta.test.ts`
- Modify: `scripts/navegador/tv-beta-formas.mjs` (forma 768×1024 = retrato) e a legenda da cena `tv-sala`

**Interfaces:**
- Produces: `layoutSala({ largura, altura, tecladoPx }): "retrato" | "deitado" | "coluna"`. A assinatura não muda; só a regra da "coluna": `altura ≥ ALTURA_MIN_COLUNA_SALA` e (`largura ≥ 1024` **ou** `largura ≥ 760 e largura > altura`).

- [ ] **Step 1: Testes em `chatBeta.test.ts`** (`expect(layoutSala(...)).toBe(...)`):
  - 768×1024 → `"retrato"`
  - 820×1180 → `"retrato"`
  - 1024×768 → `"coluna"`
  - 1300×800 → `"coluna"`
  - 844×390 → `"deitado"`
  - 390×844 → `"retrato"`
  - 1024×1366 → `"coluna"`
- [ ] **Step 2: Rodar e ver falhar**
  - Comando: `bun test src/lib/tv/chatBeta.test.ts`
  - Esperado: FAIL em 768×1024 e 820×1180.
- [ ] **Step 3: Implementar a regra nova** e exportar `LARGURA_COLUNA_SEMPRE_SALA = 1024`.
- [ ] **Step 4: PASS.** Ajustar o `tv-beta-formas.mjs`:
  - 768×1024 passa a ser conferido como retrato;
  - acrescentar 1024×768 como coluna;
  - acrescentar a troca 768×1024 → 1024×768 → 768×1024, sem perder mensagens nem a posição de rolagem.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Captura `tv-sala` em 768 com legenda "sala igual à do celular (decisão do dono 04/12)". Commit `feat(beta): tablet em pé com a sala igual à do celular`.

### Task 2: Chips de reação com toque de 44 px (opção B do dono)

**Files:**
- Modify: `src/components/EmpireTV/beta/LinhaChatBeta.tsx:274-294`
- Modify: `scripts/navegador/tv-beta-chat.mjs`

**Interfaces:** nenhuma nova.

- [ ] **Step 1: Teste no roteiro `tv-beta-chat.mjs`.** Para cada `[data-reacao]` em 390×844:
  - a área de toque (`getBoundingClientRect` do `::before`, medida por `elementFromPoint` nos cantos) é de 44×44 px;
  - a área não cruza a linha da mensagem seguinte: `elementFromPoint` no centro da linha seguinte não acerta o chip;
  - o desenho do chip fica com a mesma altura e o mesmo raio de hoje.
- [ ] **Step 2: Rodar o roteiro e ver falhar** (hoje a área tem ~26 px de altura).
- [ ] **Step 3: Implementar.**
  - O `::before` do chip passa a ter 44×44, centralizado no chip.
  - A linha que tem reações ganha espaço embaixo (`pb`) só o suficiente para a área não invadir a próxima mensagem.
  - Linhas sem reação não mudam.
- [ ] **Step 4: PASS.** Rodar `tv-beta-menu.mjs` e `tv-beta-formas.mjs`: a âncora de rolagem e o "↓ novas" continuam certos.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Captura `tv-sala` com a legenda "chips com toque de 44 px; mais espaço embaixo das mensagens com reação (decisão do dono 04/12, sai um pouco do protótipo)". Commit `feat(beta): chips de reação com toque de 44 px`.

### Task 3: Enquete Nota como 3ª opção (6.19.4)

**Files:**
- Modify: `backend/src/services/tvEnquetes.ts` (tipo, tabela, validação e apuração), `backend/src/controllers/tvSalaController.ts` ou o controller das enquetes (validação do corpo), `src/lib/api.ts` (`EnqueteTV.tipo`)
- Modify: `src/components/EmpireTV/NovaEnqueteSheet.tsx` (o chip "Nota" aparece só com a prop `permitirNota`, passada só pela `SalaBeta`), `src/components/EmpireTV/EnquetesPanel.tsx` (`EnqueteCartao` desenha `nota`)
- Test: `scripts/tv-enquetes-rotas.test.ts` e um teste puro novo, `src/lib/tv/enqueteNota.test.ts`

**Interfaces:**
- Produces:
  - `export type TipoEnquete = "unica" | "multipla" | "nota"`.
  - `export function opcoesDaNota(min: number, max: number): string[]`. Devolve as notas de `min` a `max` em texto. Limites: inteiros, `0 ≤ min < max ≤ 10`, e no máximo 11 opções.
  - `export function mediaDaNota(opcoes: string[], contagem: number[]): number | null`. Média com 1 casa decimal; `null` sem votos.
- Na criação, `nota` recebe `notaMin`/`notaMax` (padrão **7** e **10**, como a Nota da planilha) no lugar de `opcoes`. O servidor grava `opcoes = opcoesDaNota(min, max)`, e o voto é uma opção só (igual a `unica`).
- **Tabela:** o `CHECK (tipo IN ('unica','multipla'))` já existe em produção. `garantirTabelasEnquete` reconstrói a tabela uma única vez quando o `sql` do `sqlite_master` não tiver `'nota'`: cria `tv_enquete_nova` com o CHECK novo, copia, apaga a antiga e renomeia, tudo num `db.batch`. Precisa ser idempotente.

- [ ] **Step 1: Testes.**
  - `opcoesDaNota(7,10)` → `["7","8","9","10"]`;
  - `opcoesDaNota(0,10)` tem 11 itens;
  - `opcoesDaNota(10,7)` lança erro;
  - `mediaDaNota(["7","8","9","10"],[1,0,0,1])` → `8.5`;
  - `mediaDaNota` sem votos → `null`;
  - rota: criar `nota` sem `notaMin`/`notaMax` grava 7..10; votar duas notas → `"invalida"`;
  - migração: tabela antiga com CHECK velho e 1 enquete → depois de `garantirTabelasEnquete`, a enquete continua lá e aceita inserir `nota`; rodar de novo não muda nada.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar o backend e as duas telas.**
  - Folha "Nova enquete" (Beta): o tipo ganha o 3º chip, "Nota". Com ele escolhido, os campos de opções viram "De [7] a [10]". As chaves Voto secreto, Resultado só no fim e Encerrar em N min continuam.
  - Cartão: notas em fileira (`ScrollRow` se não couber, toque ≥ 44). Depois de votar (ou no fim, com "Resultado só no fim"), mostra "Média {x}" e as barras por nota.
  - O aviso do chat ao encerrar diz "🏁 Enquete encerrada: média {x} · Ver resultado". Mexer em `textoVencedor`.
- [ ] **Step 4: PASS.**
  - Roteiro novo em `tv-beta-chat.mjs` (ou `casca-1d.mjs`): admin cria a Nota no Beta → o cartão aparece na faixa → votar 9 → aparece a média.
  - Mesma enquete aberta pela versão anterior (`VERSAO` padrão): o cartão mostra as notas e o voto conta.
  - Na versão anterior, a folha "Nova enquete" continua sem o chip Nota (`anterior-igual` 0).
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Capturas da folha com Nota e do cartão com média, em 390/1300. Manual §5 atualizado. Commit `feat(beta): enquete Nota como terceira opção`.

### Task 4: Notificações pela sessão

**Files:**
- Modify: `backend/src/controllers/notificacoesController.ts` (`GET /api/notificacoes`, `marcar-lidas`, `marcar-lida`, `preferencias`, `push/inscrever`, `push/desinscrever`)
- Create: `backend/src/services/donoDaRequisicao.ts`
- Test: `scripts/notificacoes-sessao.test.ts`

**Interfaces:**
- Produces: `export async function donoDaRequisicao(request: Request, tgIdPedido: string | null): Promise<{ ok: true; tgId: string } | { ok: false; status: 401 | 403 }>`.
  - Sem sessão válida → 401.
  - `tgIdPedido` vazio ou igual a `sessao.id` → ok, com `sessao.id`.
  - `tgIdPedido` diferente: ok só se a sessão for de admin. Reaproveitar a confirmação de admin já usada em `betaController.ts:106-115`, com o cache por isolate. Caso contrário → 403.
- O cliente não muda: o `fetch` de `__root.tsx:606-626` já manda o `Authorization: Bearer`, e o `tgId` continua no pedido.
- `admin/diag` e `admin/backfill-forum` continuam como estão.

- [ ] **Step 1: Testes** para cada rota da lista:
  - sem sessão → 401;
  - sessão do próprio → 200;
  - sessão de jogador com o `tgId` de outro → 403, sem ler nem gravar a planilha;
  - sessão de admin com o `tgId` de outro → 200.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar** usando `donoDaRequisicao` em todas as rotas da lista.
- [ ] **Step 4: PASS.**
  - Rodar `tv-beta-notificacoes.mjs` e `beta-test-base.mjs` com sessão.
  - Painel do sino da versão anterior: `anterior-igual` com o sino aberto mostra 0 diferença.
  - Conferir no roteiro que o painel continua listando as notificações com sessão.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Atualizar `docs/medicao-de-uso.md` se precisar. Tirar a pendência de `proximos-passos.md`. Commit `fix(seguranca): notificações só do dono da sessão`.

### Task 5: Selo "equipe" que ninguém imita — mensagens pelo servidor

**Files:**
- Create: `backend/src/controllers/tvChatController.ts` (`POST /api/tv/chat/enviar`), registrado em `backend/src/routes/api.ts`
- Modify: `src/components/EmpireTV/beta/useChatSala.ts:232-237` e `src/routes/tv.tsx:2062-2067` (enviar), `src/routes/tv.tsx:180-193` (chegada ao Red Carpet)
- Create: `supabase/migrations/20261204_tv_chat_insercao_servidor.sql` (o dono aplica depois de publicar)
- Test: `scripts/tv-chat-enviar.test.ts`

**Interfaces:**
- Produces: `POST /api/tv/chat/enviar { text: string, reply_to?: string | null, user_name: string, user_photo?: string | null, tipo?: "rc_chegada" }` → `{ ok: true, id, created_at }`.
  - O servidor exige sessão (401 sem).
  - Grava em `tv_chat_messages` com a chave de serviço, como `tvLimpezaChat.ts` já faz: `programa_id = CHAVE_CHAT_SALA` e **`user_id = sessao.id`**, ignorando qualquer `user_id` do corpo.
  - Limites de hoje: texto ≤ 500, nome ≤ 60.
  - Com `tipo: "rc_chegada"`, só admin pode mandar; grava `user_id = null`, e o texto precisa começar com o prefixo de chegada.
- **Cliente:** um helper `enviarMensagemChat(payload): Promise<{ id: string; created_at: string }>` em `src/lib/tv/enviarChat.ts`, usado pelas duas versões. A troca do id otimista pelo id definitivo continua igual. Erro 401 mostra "Entre de novo para comentar".
- **SQL (manual, depois da publicação):** `DROP POLICY` da política de inserção pública de `tv_chat_messages` e `REVOKE INSERT ... FROM anon, authenticated`. Idempotente. Leitura e tempo real ficam como estão.

- [ ] **Step 1: Testes.**
  - sem sessão → 401 e nada gravado;
  - corpo com `user_id` de admin, sessão de jogador → grava com o id do jogador;
  - texto > 500 → 400;
  - `rc_chegada` de jogador → 403;
  - `rc_chegada` de admin → gravado com `user_id` null;
  - `papelDaMensagem` de uma mensagem gravada assim só dá `"equipe"` quando a sessão é de admin. Juntar em teste puro com `chatBeta.ts`.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar a rota, o helper e as trocas nas duas versões.** Escrever o SQL e o passo a passo no manual: §6, "Ordem: publicar o app → rodar o SQL no Lovable Cloud → conferir com a consulta de checagem".
- [ ] **Step 4: PASS.**
  - Roteiros `tv-beta-chat`, `tv-beta-menu` e `casca-1d`: enviar, responder, GIF, enquete (a mensagem do bot vem do servidor e não muda) e chegada ao Red Carpet, tudo com sessão.
  - `anterior-igual` mostra 0 diferença.
  - `tv-estresse --checar` OK.
- [ ] **Step 5:** `conferir-tv.sh` → TUDO OK. Commit `fix(seguranca): mensagens do chat da TV pelo servidor; selo equipe não imitável`. No relatório, o passo do SQL fica destacado para o coordenador passar ao dono **depois** da publicação.

### Task 6: Fechamento

- [ ] `bun test src`, build e `conferir-tv.sh` → TUDO OK.
- [ ] Revisão do branch inteiro (1d.2) no modelo mais capaz.
- [ ] Atualizar `proximos-passos.md`, `beta-fundacoes.md` (Fase 1d) e o manual.
- [ ] Mostrar as capturas ao dono e perguntar antes de juntar ao main. Lembrar a ordem: **publicar → SQL da Task 5**.
