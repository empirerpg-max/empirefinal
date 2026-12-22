# Comentários e curtidas automáticas no Empire Social — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quem posta no Social escolhe "sem / fãs / fãs e haters". Perfis inventados (NPCs) curtem e comentam o post ao longo do dia, gerados por uma chamada de IA por post, sem contar para seguidores.

**Architecture:** São duas partes, e cada uma vai ao ar sozinha. A **Parte A** (Tasks 1–4) entrega as curtidas de NPC sem IA: a meta é gravada uma vez numa tabela à parte (`social_npc_post`) e o número visível é calculado no cliente por uma curva de tempo. A **Parte B** (Tasks 5–10) adiciona o elenco de NPCs, a fila no D1 processada pelo cron de 10 min com Gemini (e Workers AI de reserva), os comentários de NPC numa tabela própria liberados por `libera_em_ms` na leitura, e as tréplicas. Nada de NPC entra em `social_post.analytics_json`, `social_comentario`, `social_contador`, prestígio ou na fila de cópia para a planilha.

**Tech Stack:** Cloudflare Workers + D1 (`CATALOGO_DB`), KV (`FLAGS`), TanStack Start/React, `bun:test`, Gemini API (AI Studio, plano gratuito), Workers AI (binding `AI`).

**Spec:** `docs/superpowers/specs/2026-11-30-comentarios-automaticos-social-design.md`

## Global Constraints

- O engajamento de NPC **nunca** conta para seguidores, prestígio, ranking ou notificação. `subirContador`, `somarPrestigio` e `registrarNotificacao` nunca são chamados por código de NPC.
- `analytics.likes` continua significando só curtidas reais. As curtidas de NPC são somadas apenas na exibição.
- Nada de NPC vai para `fila_backup_planilha` (a planilha não conhece NPC).
- No máximo **100** comentários de NPC por post. O primeiro sai no mínimo **2 min** depois da geração.
- Curva de liberação: **40%** em 0–2 h, **30%** em 2–6 h, **20%** em 6–14 h, **10%** em 14–24 h. Silêncio de 2 h às 7 h (Brasília), com **70%** menos, e o que cai ali é empurrado para 7–9 h.
- Engajamento parte dos seguidores (spec §6, revisto em 22/12): curva de taxa de curtidas (padrão, configurável no KV) 100 → 0,12 · 1.000 → 0,08 · 10.000 → 0,05 · 100.000 → 0,03 · 1.000.000+ → 0,015, interpolação em log10(x+1), presa nas pontas; `fator = 0.6 + impacto*0.08`; curtidas ≤ 25% dos seguidores; comentários = curtidas / razão (8–25), entre min(3, curtidas) e 100.
- Proporção na opção "fãs e haters": **70% fã / 10% neutro / 20% hater**, com haters até **40%** se `polemico`.
- Tréplica: probabilidade **0,35**, no máximo 1 por NPC por fio, só quando quem responde é o dono do artista, liberada **5–90 min** depois.
- Fila: até **3** tentativas, depois `falhou`. Item com mais de **24 h** vira `expirado`.
- Toda configuração viva fica no KV `FLAGS`, chave `ia-social-config`. Limites do Gemini nunca ficam fixos no código.
- A chave do Gemini é o *secret* `GEMINI_API_KEY`, lido por `readRuntimeEnv`. Nunca vai para o cliente nem para o log.
- Nenhum dado pessoal de jogador (id, e-mail) vai no prompt.
- Telas do Beta: `ScrollRow` em fileiras, `useHistoryOverlay` em toda camada por cima, `ActionSheet` nos menus ⋯ (ver `docs/beta-fundacoes.md`). Seguir as regras de botão/pill do `CLAUDE.md`.
- Toda tabela nova entra também em `d1/schema.sql`, senão a catraca `schema-vs-servico` reprova.
- Testes: `bun test <arquivo>`. Arquivos com `mock.module` rodam por `bash scripts/rodar-testes-isolados.sh <arquivo>`. Antes de cada commit, `bash scripts/catracas.sh` precisa passar.

## Review Focus

1. **Post apagado com fila pendente ou NPC gravado:** o item da fila some, `social_npc_post` e os comentários de NPC do post são apagados, e o cron não recria nada. Teste na Task 7.
2. **Saída da IA malformada ou parcial** (linha sem `|`, número de NPC inexistente, `resp_a` apontando para si mesmo ou para frente, cabeçalho `NOTA` ausente): a linha é descartada, a nota cai para 5 e nada lança. Teste na Task 5.
3. **Elenco sem fãs suficientes para a opção "só fãs"** (artista com relações quase todas `hater`): o post recebe menos comentários, sem criar relação nova puxada para o lado pedido nem repetir NPC acima de 2 linhas. Teste na Task 5.
4. **Relógio do cliente adiantado ou atrasado na curva de curtidas:** `curtidasNpcVisiveis` com `agora < geradoEm` devolve 0 e, depois de 24 h, devolve o total, nunca mais que isso nem negativo. Teste na Task 1.
5. **Cron rodando duas vezes sobre o mesmo item** (dois ciclos sobrepostos): o item só é processado por quem o marcou como `processando` com `UPDATE ... WHERE status='pendente'` e `changes = 1`, e não há comentários duplicados. Teste na Task 7.

---

## Parte A — curtidas de NPC (sem IA)

### Task 1: Lógica pura do engajamento e das curvas

**Files:**
- Create: `src/lib/social/npc/engajamento.ts`
- Test: `scripts/social-npc-engajamento.test.ts`

**Interfaces:**
- Produces:
  - `type ModoNpc = "nenhum" | "fa" | "fa_hater"`
  - `interface ConfigNpc { ligado: boolean; curvaTaxaCurtidas: [number, number][]; chamadasDiaMax: number; postsPorRodada: number; probTreplica: number; modelo: string }` e `CONFIG_NPC_PADRAO: ConfigNpc` (`chamadasDiaMax: 200`, `postsPorRodada: 5`, `probTreplica: 0.35`, `modelo: "gemini-flash-lite-latest"`, `ligado: false`)
  - `taxaDeCurtidas(seguidores: number, curva: [number, number][]): number` (fração, sem arredondar)
  - `metaEngajamento(a: { seguidores: number; taxa: number; impacto: number; sorte: number; razaoComentarios: number }): { comentarios: number; curtidas: number }` (fórmula do spec §6)
  - `tetoPedido(seguidores: number, taxa: number): number` = comentários da meta com `impacto: 10, sorte: 1.3, razaoComentarios: 8`
  - `fracaoCurtidas(msDesdeGeracao: number): number`, de 0 a 1, contínua e não decrescente, que bate 0,40 em 2 h, 0,70 em 6 h, 0,90 em 14 h e 1 em 24 h
  - `curtidasNpcVisiveis(total: number, geradoEmMs: number, agoraMs: number): number`

- [ ] **Step 1: Write the failing tests**

```ts
test("taxa de curtidas nos pontos do spec", () => {
  const c = CONFIG_NPC_PADRAO.curvaTaxaCurtidas;
  expect(taxaDeCurtidas(1_000, c)).toBeCloseTo(0.08, 3);
  expect(taxaDeCurtidas(10, c)).toBeCloseTo(0.12, 3);
  expect(taxaDeCurtidas(5_000_000, c)).toBeCloseTo(0.015, 3);
});
test("meta parte dos seguidores", () => {
  expect(metaEngajamento({ seguidores: 1_000, taxa: 0.08, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 80, comentarios: 8 });
  expect(metaEngajamento({ seguidores: 120, taxa: 0.1168, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 14, comentarios: 3 });
  expect(metaEngajamento({ seguidores: 1_000_000, taxa: 0.015, impacto: 10, sorte: 1.3, razaoComentarios: 8 }).comentarios).toBe(100);
  expect(metaEngajamento({ seguidores: 100, taxa: 0.5, impacto: 5, sorte: 1, razaoComentarios: 10 }).curtidas).toBe(25);
  expect(metaEngajamento({ seguidores: 0, taxa: 0.12, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 0, comentarios: 0 });
});
test("fração de curtidas nos marcos e nas bordas", () => {
  const h = 3_600_000;
  expect(fracaoCurtidas(-5 * h)).toBe(0);
  expect(fracaoCurtidas(2 * h)).toBeCloseTo(0.4, 2);
  expect(fracaoCurtidas(6 * h)).toBeCloseTo(0.7, 2);
  expect(fracaoCurtidas(14 * h)).toBeCloseTo(0.9, 2);
  expect(fracaoCurtidas(30 * h)).toBe(1);
});
test("visíveis nunca passam do total nem ficam negativas", () => {
  expect(curtidasNpcVisiveis(500, 1000, 0)).toBe(0);
  expect(curtidasNpcVisiveis(500, 0, 48 * 3_600_000)).toBe(500);
});
```

- [ ] **Step 2: Run and see them fail.** `bun test scripts/social-npc-engajamento.test.ts`. Expected: FAIL, módulo inexistente.
- [ ] **Step 3: Implement** em `src/lib/social/npc/engajamento.ts`. Interpolação linear em log10(seguidores+1) entre os pontos da curva. `fracaoCurtidas` é linear dentro de cada faixa (0–2 h, 2–6 h, 6–14 h, 14–24 h). Sem silêncio de madrugada aqui: o silêncio vale só para comentários, na Task 5.
- [ ] **Step 4: Run and see them pass.** Mesmo comando. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "npc: lógica pura do engajamento e da curva de curtidas"`

### Task 2: Tabela `social_npc_post`, gravação na criação e leitura no feed

**Files:**
- Create: `backend/src/services/socialNpcDb.ts`
- Modify: `backend/src/controllers/socialController.ts` (criação no D1, `createSocialPostController`), `backend/src/services/socialDbService.ts` (`lerPostsDoD1`, `excluirPostNoD1`), `src/lib/social/tipos.ts`, `d1/schema.sql`
- Test: `scripts/social-npc-post.test.ts` (usa `scripts/helpers/fakeD1.ts`)

**Interfaces:**
- Consumes: `ModoNpc`, `taxaDeCurtidas`, `metaEngajamento`, `ConfigNpc`, `CONFIG_NPC_PADRAO` (Task 1).
- Produces:
  - Tabela: `social_npc_post(post_id TEXT PRIMARY KEY, modo TEXT NOT NULL, artista TEXT NOT NULL, rede TEXT NOT NULL, curtidas_total INTEGER NOT NULL DEFAULT 0, comentarios_total INTEGER NOT NULL DEFAULT 0, impacto INTEGER NOT NULL DEFAULT 5, gerado_em_ms INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`
  - `lerConfigNpc(): Promise<ConfigNpc>` (KV `ia-social-config`, mesclado sobre `CONFIG_NPC_PADRAO`)
  - `registrarNpcDoPost(a: { postId: string; modo: ModoNpc; artista: string; rede: string; agoraMs: number }): Promise<void>`: lê os seguidores do artista com `lerPerfilDoD1`, usa `impacto: 5`, `sorte` aleatória em [0,7; 1,3] e `razaoComentarios` aleatória em [8; 25], e grava a linha. Com `modo="nenhum"`, ou com a config desligada, não grava nada.
  - `PostSocialApi.npc?: { modo: ModoNpc; curtidasTotal: number; comentariosTotal: number; geradoEmMs: number }`, preenchido por `LEFT JOIN social_npc_post` em `lerPostsDoD1`
  - Payload do post aceita `npc_modo?: ModoNpc` e `npc_artista?: string`. O artista é o `autor`, ou `npc_artista` quando o perfil é de mídia (`telegram_id === "Todos"`). Mídia sem `npc_artista` é forçada para `nenhum`.

- [ ] **Step 1: Write the failing tests:** `"post com modo fa grava social_npc_post com curtidas > 0 e nenhum contador sobe"` (confere `social_contador` intacto e `analytics_json` com `likes: 0`), `"modo nenhum não grava nada"`, `"post de imprensa sem npc_artista vira nenhum"`, `"lerPostsDoD1 devolve npc só para quem tem linha"`, `"excluir o post apaga a linha de social_npc_post"`.
- [ ] **Step 2: Run and see them fail.** `bash scripts/rodar-testes-isolados.sh scripts/social-npc-post.test.ts`
- [ ] **Step 3: Implement.** O `CREATE TABLE` entra em `SOCIAL_CREATE_STATEMENTS` e em `d1/schema.sql`. `registrarNpcDoPost` roda depois de `gravarPostNoD1` com `.catch` que só loga: falha de NPC nunca derruba o post. A gravação na planilha (D1 desligado) ignora NPC.
- [ ] **Step 4: Run and see them pass**, e depois `bash scripts/catracas.sh`.
- [ ] **Step 5: Commit.** `git commit -m "npc: social_npc_post gravado ao postar e lido no feed"`

### Task 3: Opção no compositor

**Files:**
- Modify: `src/components/Social/SocialPostComposer.tsx`
- Test: `scripts/social-npc-compositor.test.ts` (lógica pura `opcaoNpcPermitida`)

**Interfaces:**
- Produces: `opcaoNpcPermitida(a: { perfilDeMidia: boolean; artistaMarcado: string }): boolean` em `src/lib/social/npc/engajamento.ts`. O compositor manda `npc_modo` e, quando o perfil é de mídia, `npc_artista`.

- [ ] **Step 1: Write the failing test:** `opcaoNpcPermitida({ perfilDeMidia: true, artistaMarcado: "" })` dá `false`, com artista marcado dá `true`, e perfil de artista dá `true`.
- [ ] **Step 2: Run and see it fail.**
- [ ] **Step 3: Implement.** Rádio de 3 opções sob a legenda, com os rótulos exatos "Sem comentários automáticos", "Fãs" e "Fãs e haters". Padrão "Sem comentários automáticos", lembrando a última escolha em `localStorage` com try/catch. Em perfil de mídia sem artista marcado, as duas últimas opções ficam desabilitadas. Cada item com `min-w-0`, `px-2` e texto inteiro.
- [ ] **Step 4: Run and see it pass.** Conferir a tela com a skill `run` (prévia).
- [ ] **Step 5: Commit.** `git commit -m "npc: escolha de comentários automáticos no compositor"`

### Task 4: Exibir as curtidas de NPC

**Files:**
- Modify: `src/components/Social/beta/TrilhoAcoes.tsx`, `src/components/Social/beta/TelaPost.tsx`, `src/lib/social/cartao.ts`
- Test: `scripts/social-cartao.test.ts` (acrescentar)

**Interfaces:**
- Consumes: `curtidasNpcVisiveis` (Task 1), `PostSocialApi.npc` (Task 2).
- Produces: `curtidasExibidas(p: Pick<Post, "analytics" | "npc">, agoraMs: number): number` em `cartao.ts`, igual a `analytics.likes + curtidasNpcVisiveis(...)`.

- [ ] **Step 1: Write the failing tests:** `"sem npc o número é o likes real"` e `"com npc soma as visíveis e o selo continua só com as reais"` (usa `curtidasDeJogador`, que já existe).
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Trocar `post.analytics.likes` por `curtidasExibidas(post, Date.now())` no número grande. O selo `data-selo-real` fica como está.
- [ ] **Step 4: Run and see them pass**, mais o roteiro `BLOCOS=trilho node scripts/navegador/social-4b.mjs`.
- [ ] **Step 5: Commit.** `git commit -m "npc: número de curtidas soma as de NPC; selo segue só com as reais"`

> **Ponto de entrega A:** já dá para ligar `ia-social-config.ligado = true` e ter curtidas de NPC no ar.

---

## Parte B — elenco, comentários com IA e tréplicas

### Task 5: Lógica pura de sorteio, prompt, leitura da saída e agenda

**Files:**
- Create: `src/lib/social/npc/geracao.ts`
- Test: `scripts/social-npc-geracao.test.ts`

**Interfaces:**
- Produces:
  - `interface NpcPerfil { id: string; nome: string; handle: string; foto_url: string; estilo: string; escrita: 1|2|3|4|5; humor: string; verbosidade: 1|2|3; atividade: number; gosto_generos: string[]; ativo: boolean; bio: string }`
  - `type Lado = "fa" | "neutro" | "hater"`; `interface Relacao { npc_id: string; artista: string; lado: Lado; intensidade: 1|2|3; gancho: string }`
  - `relacaoInicial(npc: NpcPerfil, generosArtista: string[], rnd: () => number): Relacao` (ponderada só pelo gosto)
  - `sortearElenco(a: { modo: ModoNpc; polemicoEsperado: boolean; quantos: number; elenco: NpcPerfil[]; relacoes: Map<string, Relacao>; recentes: Set<string>; rnd: () => number }): string[]`
  - `montarPrompt(a: { post: { rede: string; artista: string; descricaoArtista: string; texto: string; midia: string; imprensa: boolean }; linhas: { n: number; lado: Lado; intensidade: number; estilo: string; gancho: string }[] }): string` (formato do spec §8.2)
  - `lerSaida(texto: string, totalNpcs: number): { nota: number; polemico: boolean; linhas: { n: number; respA: number | null; texto: string }[] }`
  - `filtrarLinhas(linhas, a: { proibidas: string[]; nomesJogadores: string[] }): { aceitas; descartadas: number }`
  - `agendarLiberacao(qtd: number, geradoEmMs: number, rnd: () => number): number[]` (ms em ordem crescente)
  - `INSTRUCOES_FIXAS: string` (texto fixo do prompt, ~350 tokens, redação livre)

- [ ] **Step 1: Write the failing tests:**
  - `"lerSaida descarta linha sem |, n fora do intervalo, respA >= própria posição; NOTA ausente vira 5"`
  - `"lerSaida aceita 'NOTA 8 POLEMICO s' e devolve polemico true"`
  - `"filtro: descarta proibida, @ ou nome de jogador, duplicata e >280; mantém nome de artista"`
  - `"sortear só fãs sem fãs suficientes devolve menos que quantos e nenhum hater"`
  - `"sortear fa_hater respeita 70/10/20 com tolerância de ±1 em 50"`
  - `"agenda: primeiro >= 2 min, 40% até 2 h, nenhum depois de 24 h, quase nada entre 2 h e 7 h de Brasília"`
  - `"relacaoInicial é determinística com o mesmo rnd"`
- [ ] **Step 2: Run and see them fail.** `bun test scripts/social-npc-geracao.test.ts`
- [ ] **Step 3: Implement.** O mesmo NPC aparece em no máximo 2 linhas. `sortearElenco` pondera por `atividade` e evita `recentes` quando há alternativa.
- [ ] **Step 4: Run and see them pass.**
- [ ] **Step 5: Commit.** `git commit -m "npc: sorteio, prompt, leitura da saída e agenda (puros)"`

### Task 6: Cliente de IA com reserva e orçamento diário

**Files:**
- Create: `backend/src/services/iaTexto.ts`
- Modify: `wrangler.jsonc` (binding `"ai": { "binding": "AI" }`)
- Test: `scripts/social-npc-ia.test.ts` (`fetch` e `AI` falsos)

**Interfaces:**
- Consumes: `lerConfigNpc` (Task 2).
- Produces:
  - `gerarTexto(prompt: string, a: { maxTokens: number }): Promise<{ texto: string; fonte: "gemini" | "workers-ai" }>`, que lança `SemCota` quando as duas falham por cota
  - `reservarChamada(hojeUtc: string): Promise<"ok" | "folga-baixa" | "esgotado">` (KV `ia-social-chamadas:<AAAA-MM-DD>`; folga baixa a partir de 90% de `chamadasDiaMax`)

- [ ] **Step 1: Write the failing tests:** `"429 do Gemini cai no Workers AI"`, `"chave ausente vai direto ao Workers AI"`, `"a chave nunca aparece no erro lançado"`, `"reservarChamada passa a folga-baixa em 180 de 200 e a esgotado em 200"`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Chamar `generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent` com a chave no cabeçalho `x-goog-api-key` e `temperature` 1.0. Na reserva, usar `env.AI.run` com um modelo instruct de Workers AI (escolha de quem constrói).
- [ ] **Step 4: Run and see them pass.** Depois, pedir ao dono para cadastrar o *secret* `GEMINI_API_KEY` (`wrangler secret put`). Não é este passo que cadastra.
- [ ] **Step 5: Commit.** `git commit -m "npc: cliente de IA (Gemini + Workers AI) com orçamento diário"`

### Task 7: Elenco, relações, fila e o job do cron

**Files:**
- Modify: `backend/src/services/socialNpcDb.ts`, `src/server.ts` (ramo `scheduled`), `d1/schema.sql`, `backend/src/services/socialDbService.ts` (`excluirPostNoD1`)
- Create: `backend/src/services/socialNpcJob.ts`
- Test: `scripts/social-npc-job.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 5 e 6.
- Produces:
  - Tabelas: `npc_perfil` (campos de `NpcPerfil`, `gosto_generos` em JSON), `npc_relacao(npc_id, artista, lado, intensidade, gancho, atualizado_em_ms, PRIMARY KEY(npc_id, artista)) WITHOUT ROWID`, `ia_fila(id TEXT PRIMARY KEY, tipo TEXT CHECK(tipo IN ('post','treplica')), ref TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente', tentativas INTEGER NOT NULL DEFAULT 0, criado_em_ms INTEGER NOT NULL)` com índice `(status, criado_em_ms)`, e `social_comentario_npc(id TEXT PRIMARY KEY, post_id TEXT NOT NULL, npc_id TEXT NOT NULL, texto TEXT NOT NULL, resp_a TEXT, libera_em_ms INTEGER NOT NULL, curtidas_npc_total INTEGER NOT NULL DEFAULT 0, oculto INTEGER NOT NULL DEFAULT 0, denuncias INTEGER NOT NULL DEFAULT 0)` com índice `(post_id, libera_em_ms)`
  - `registrarNpcDoPost` (Task 2) passa a inserir também `ia_fila(tipo='post')` no mesmo batch
  - `processarFilaNpc(agoraMs: number): Promise<{ feitos: number; falhas: number; expirados: number }>`, chamado em todo ciclo do cron de 10 min (não no cron do pre-save)
  - `elencoEmCache(): Promise<NpcPerfil[]>` (KV `npc-elenco`, invalidado pela Task 10)

- [ ] **Step 1: Write the failing tests:**
  - `"gera um post: grava no máximo a meta, recalcula curtidas com a nota, marca feito, contador e prestígio intactos"`
  - `"dois processamentos simultâneos do mesmo item gravam uma vez só"` (Review Focus 5)
  - `"post apagado: fila, social_npc_post e comentários de NPC somem; cron não recria"` (Review Focus 1)
  - `"erro da IA: tentativas+1; na 3ª, falhou"`
  - `"item com mais de 24 h vira expirado sem chamar a IA"`
  - `"esgotado: nada é chamado; folga-baixa: só tréplicas e artista sem NPC hoje"`
  - `"mais de 40% descartado refaz uma vez"`
- [ ] **Step 2: Run and see them fail.** `bash scripts/rodar-testes-isolados.sh scripts/social-npc-job.test.ts`
- [ ] **Step 3: Implement.** Ordem: marcar `processando` (com `changes = 1` como trava), montar e chamar, filtrar, agendar e gravar em **um** `batch` (comentários + `social_npc_post` atualizado + fila `feito`). Os gêneros e a descrição do artista vêm do catálogo que já está no D1 (`artistasD1.ts`).
- [ ] **Step 4: Run and see them pass**, e depois `bash scripts/catracas.sh`.
- [ ] **Step 5: Commit.** `git commit -m "npc: fila no D1 e geração pelo cron"`

### Task 8: Comentários de NPC na tela, mini-perfil, ocultar e denunciar

**Files:**
- Modify: `backend/src/services/socialDbService.ts` (`lerComentariosDoD1`), `backend/src/controllers/socialController.ts`, `backend/src/routes/api.ts`, `src/components/Social/beta/FolhaComentarios.tsx`, `src/lib/social/tipos.ts`, `src/lib/social/cartao.ts`
- Create: `src/components/Social/beta/FolhaPerfilNpc.tsx`
- Test: `scripts/social-npc-comentarios.test.ts`

**Interfaces:**
- Consumes: Task 7 (tabelas e `elencoEmCache`).
- Produces:
  - `ComentarioSocialApi` ganha `npc?: { id: string; handle: string; foto: string; bio: string }`, `respA?: string`, `curtidasNpc?: number`, `liberaEmMs?: number`
  - `lerComentariosDoD1(postId, agoraMs)` junta os reais com os de NPC que têm `libera_em_ms <= agoraMs AND oculto = 0`, ordenados por data
  - `comentariosExibidos(p, agoraMs)` em `cartao.ts` = `analytics.comments + round(comentariosTotal * fracaoCurtidas(...))`
  - Rotas `POST /api/social/npc/ocultar { comentarioId }` (só o dono do post; confere a sessão como o `editSocialCommentController` faz) e `POST /api/social/npc/denunciar { comentarioId }` (soma `denuncias`)

- [ ] **Step 1: Write the failing tests:** `"comentário de NPC futuro não aparece; o liberado aparece com npc preenchido"`, `"oculto some só daquele post"`, `"ocultar por quem não é dono dá 403"`, `"comentário de jogador não ganha curtidasNpc"`, `"contador do cartão soma a fração de NPC"`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** O comentário de NPC é desenhado igual ao de jogador. Tocar no autor abre `FolhaPerfilNpc` com `useHistoryOverlay` (foto, nome, @ e bio, sem seguidores). O ⋯ do comentário usa `ActionSheet` com "Ocultar" (só para o dono) e "Denunciar".
- [ ] **Step 4: Run and see them pass**, mais a conferência visual com a skill `run`.
- [ ] **Step 5: Commit.** `git commit -m "npc: comentários liberados na folha, mini-perfil, ocultar e denunciar"`

### Task 9: Tréplica do NPC à resposta do artista

**Files:**
- Modify: `backend/src/controllers/socialController.ts` (comentar), `backend/src/services/socialNpcJob.ts`, `src/lib/social/npc/geracao.ts`
- Test: `scripts/social-npc-treplica.test.ts`

**Interfaces:**
- Consumes: Tasks 5–8.
- Produces:
  - O corpo de comentar aceita `respondeA?: string` (id de comentário de NPC)
  - `montarPromptTreplicas(itens: { n: number; estilo: string; lado: Lado; gancho: string; original: string; resposta: string }[]): string` e `lerSaidaTreplicas(texto: string, total: number): Map<number, string>`
  - Tréplicas pendentes são processadas em **uma** chamada (até 30) no início de `processarFilaNpc`

- [ ] **Step 1: Write the failing tests:** `"resposta do dono do artista enfileira com rnd < 0.35"`, `"resposta de outro jogador não enfileira"`, `"segunda resposta no mesmo fio não enfileira"`, `"30 tréplicas viram uma chamada; libera em 5–90 min; resp_a aponta para a resposta do artista"`, `"tréplica não muda lado da relação"`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** A tréplica grava em `social_comentario_npc` com `resp_a` = id do comentário real do artista.
- [ ] **Step 4: Run and see them pass.**
- [ ] **Step 5: Commit.** `git commit -m "npc: tréplica às respostas do artista, em lote"`

### Task 10: Criação do elenco e tela de admin

**Files:**
- Create: `backend/src/controllers/adminNpcController.ts`, `src/routes/admin.npcs.tsx`, `scripts/npc-criar-elenco.mjs`
- Modify: `backend/src/routes/api.ts`
- Test: `scripts/social-npc-admin.test.ts`

**Interfaces:**
- Consumes: `gerarTexto` (Task 6), tabelas (Task 7), `useIsAdmin`.
- Produces: rotas admin `GET/POST /api/admin/npc/elenco` (listar, editar, ativar, gerar lote de 25), `GET /api/admin/npc/fila` (pendentes, falhas, contador do dia), `POST /api/admin/npc/fila/reprocessar`, `GET /api/admin/npc/denuncias`, `POST /api/admin/npc/config` (grava `ia-social-config`). Toda escrita no elenco invalida `npc-elenco`.

- [ ] **Step 1: Write the failing tests:** `"rotas recusam quem não é admin"`, `"gerar lote rejeita nome igual a nome de jogador"`, `"editar NPC invalida o cache do elenco"`, `"config grava e lerConfigNpc devolve mesclado"`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** O lote pede à IA uma distribuição explícita (idades, regiões, estilos, `escrita` de 1 a 5, humores), no formato de uma linha por NPC com `|`. Fotos: campo editável, e a geração fica para quem constrói. A tela lista NPCs em `ScrollRow`/lista, edita em folha (`useHistoryOverlay`) e mostra o contador do dia e o liga/desliga.
- [ ] **Step 4: Run and see them pass.** Gerar o elenco de **400** pela tela, em lotes, e revisar.
- [ ] **Step 5: Commit.** `git commit -m "npc: criação do elenco e painel de admin"`

> **Ponto de entrega B:** com o elenco criado e `ligado = true`, os comentários aparecem.

---

## Fora deste plano (spec §15)

- Job semanal de mudança de lado: depende das regras de seguidores e charts do app novo. O campo `atualizado_em_ms` já fica pronto.
- Ordenação final dos comentários no feed novo.
- Geração das fotos dos NPCs e a lista final de palavras proibidas (a Task 5 recebe a lista por parâmetro e começa com uma lista curta de quem constrói).
