# Elenco de NPCs, rivalidades e opções de comentário — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** curtidas de NPC em todo post de artista (com retroativo), quatro opções de comentário com trava
de servidor, e um elenco fixo de ~500 NPCs escrito à mão com torcidas fixas, rivalidades e comparações.

**Architecture:** reaproveita a parte A/B de 30/11 (`social_npc_post`, `npc_perfil`, `npc_relacao`, fila da
IA). As curtidas passam a ter interruptor próprio (`curtidasLigado` no KV `ia-social-config`). A trava é uma
tabela nova `social_post_trava`. O elenco vive em arquivos JSON versionados, é carregado no D1 por uma ação
de admin, e o mapa de torcidas sai de uma função pura determinística.

**Tech Stack:** TypeScript, Cloudflare Workers + D1 + KV, React (TanStack), bun test.

**Spec:** `docs/superpowers/specs/2026-12-22-elenco-npc-rivalidades-design.md` (ler junto). Manual atual:
`docs/social-npc.md`.

## Global Constraints

- D1: ≤ 50 consultas por chamada; listas grandes vão num único `INSERT … SELECT … FROM json_each(?)`.
- NPC nunca conta para seguidores/contadores/analytics/fila de cópia (já é regra; não quebrar).
- Perfil de mídia = `telegram_id` "Todos"; só participa com artista marcado.
- Tela alterada: só tokens de cor, dois temas; botões com texto: `min-w-0`, `px-1`+, ícone `shrink-0`, texto `truncate`.
- Rodar sempre: `bun scripts/cor-sem-token.ts --conferir`, os testes `scripts/social-npc-*.test.ts` e `bunx tsc --noEmit -p .` (só o erro antigo de `adminAlbunsD1Controller.ts` é aceito).
- Commits pequenos com o trailer da sessão (ver CLAUDE.md / instruções da sessão).
- Rótulos exatos das opções: "Fãs, haters e jogadores" (`fa_hater`), "Fãs e jogadores" (`fa`), "Apenas jogadores" (`nenhum`), "Trancado para comentários" (`trancado`). Aviso no post trancado: "Comentários desativados".

## Review Focus

1. Post trancado recebendo comentário por chamada direta à API (sem a tela) → 403, nada gravado.
2. Ligar `curtidasLigado` duas vezes (ou retroativo rodando de novo) → nenhum post ganha curtidas em dobro.
3. Carga do elenco repetida → nenhum NPC duplicado, `ativo` de quem já existia preservado.
4. Artista que cria perfil depois da carga → ganha torcida no primeiro post, sem passo manual.
5. Foto do NPC que não carrega (id do Picsum inexistente) → avatar com a inicial, sem ícone quebrado.

---

### Task 1: Quatro opções e "trancado" no compositor (as duas versões)

**Files:**
- Modify: `src/lib/social/npc/engajamento.ts` (`ModoNpc`, `camposNpcDoPost`)
- Modify: `src/components/Social/OpcaoComentariosNpc.tsx` (OPCOES, `npcModoSalvo`)
- Modify: `src/components/Social/SocialPostComposer.tsx` (mostrar nas duas versões)
- Test: `scripts/social-npc-compositor.test.ts`

**Interfaces:**
- Produces: `type ModoNpc = "nenhum" | "fa" | "fa_hater" | "trancado"`; `camposNpcDoPost(a: { ligado; blackout; story; perfilDeMidia; modo; artistaMarcado; artistasValidos })` (sem `beta`) → `{ npc_modo: ModoNpc; npc_artista?: string }`.

- [ ] **Step 1: testes que falham** em `social-npc-compositor.test.ts`:
  - `camposNpcDoPost({...base, modo: "trancado", ligado: false})` → `{ npc_modo: "trancado" }` (trava vale com a chave de comentários desligada).
  - `modo: "fa"` com `ligado: false` → `{ npc_modo: "nenhum" }`; com `ligado: true` → `{ npc_modo: "fa" }`.
  - perfil de mídia, `modo: "nenhum"`, artista válido → `{ npc_modo: "nenhum", npc_artista: "<artista>" }` (artista marcado segue para as curtidas).
  - `story: true` ou `blackout: true` → `{ npc_modo: "nenhum" }` sem `npc_artista`.
  - `npcModoSalvo()` com `"trancado"` no localStorage → `"trancado"`.
- [ ] **Step 2:** `bun test scripts/social-npc-compositor.test.ts` → FAIL.
- [ ] **Step 3:** implementar. OPCOES na ordem dos rótulos (fa_hater, fa, nenhum, trancado). No compositor, `npcMostrar = !npcStory` (sem depender de `beta` nem de `npcLigado`); as opções "fa"/"fa_hater" ficam visíveis sempre. O campo "Artista marcado" aparece para perfil de mídia em qualquer opção exceto "trancado". As pills seguem a regra de botões do CLAUDE.md (fileira rolável `ScrollRow` se não couber).
- [ ] **Step 4:** testes passam; `bun scripts/cor-sem-token.ts --conferir` OK.
- [ ] **Step 5:** commit `feat(social): quatro opções de comentário no compositor`.

### Task 2: Trava de comentários no servidor e aviso na tela

**Files:**
- Modify: `backend/src/services/socialDbService.ts` (schema + SELECT do feed)
- Modify: `backend/src/controllers/socialController.ts` (`createSocialPostController`, `comentarSocialPostController`)
- Modify: `src/lib/social/tipos.ts` (`PostSocialApi.trancado?: boolean`)
- Modify: `src/components/Social/beta/FolhaComentarios.tsx` e a caixa de comentário da versão anterior
- Test: `scripts/social-trava.test.ts` (novo, no padrão de `scripts/social-npc-post.test.ts`)

**Interfaces:**
- Produces: tabela `social_post_trava (post_id TEXT PRIMARY KEY, criado_em_ms INTEGER NOT NULL) WITHOUT ROWID`; coluna `trancado` (0/1) no SELECT do feed via `EXISTS(SELECT 1 FROM social_post_trava t WHERE t.post_id = social_post.id)`.

- [ ] **Step 1: testes que falham:**
  - criar post com `npc_modo: "trancado"` grava a linha em `social_post_trava`;
  - `comentarSocialPostController` nesse post → status 403, corpo `{ ok: false, error: "Comentários desativados neste post." }`, e `social_comentario` sem linha nova (Review Focus 1);
  - post sem trava continua aceitando comentário;
  - o feed devolve `trancado: true` só para o post trancado.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar (checagem de trava = 1 consulta antes de gravar; só no caminho D1). Na tela, post trancado mostra "Comentários desativados" (`text-texto-secundario`) no lugar do campo; contador de comentários some.
- [ ] **Step 4:** testes passam; `node scripts/navegador/tema.mjs` sem regressão.
- [ ] **Step 5:** commit `feat(social): post trancado para comentários`.

### Task 3: Curtidas de NPC em todo post (interruptor próprio)

**Files:**
- Modify: `src/lib/social/npc/engajamento.ts` (`ConfigNpc.curtidasLigado: boolean`, padrão `false`)
- Modify: `backend/src/services/socialNpcDb.ts` (`lerConfigNpc`, `registrarNpcDoPost`)
- Modify: `backend/src/services/socialNpcAdmin.ts` (`gravarConfigNpc` aceita `curtidasLigado`)
- Modify: `backend/src/controllers/socialController.ts` (`registrarNpcDaCriacao`)
- Modify: `src/routes/admin.npcs.tsx` (interruptor "Curtidas automáticas")
- Test: `scripts/social-npc-post.test.ts`, `scripts/social-npc-admin.test.ts`

**Interfaces:**
- Produces: `registrarNpcDoPost(a: { postId; modo: ModoNpc; artista; rede; agoraMs; seguidores?; cfg? }, rnd?)` — grava a linha de `social_npc_post` quando `cfg.curtidasLigado || (cfg.ligado && modo ∈ {fa, fa_hater})`; enfileira `ia_fila` só quando `cfg.ligado && modo ∈ {fa, fa_hater}`.

- [ ] **Step 1: testes que falham:**
  - `curtidasLigado: true, ligado: false, modo: "nenhum"` → linha em `social_npc_post` com `curtidas_total > 0`, nada em `ia_fila`;
  - mesmo com `modo: "trancado"` → linha de curtidas, sem fila;
  - `curtidasLigado: false, ligado: false` → nada;
  - `ligado: true, modo: "fa"` → linha + fila (comportamento atual preservado);
  - perfil de mídia sem `npc_artista` → nada; com artista → curtidas pelos seguidores do perfil de mídia (spec, "Decisões do revisor");
  - `gravarConfigNpc({ curtidasLigado: true })` persiste e `lerConfigNpc()` devolve `true`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar; `registrarNpcDaCriacao` deixa de sair cedo para modos que não são fã.
- [ ] **Step 4:** testes passam (todos os `scripts/social-npc-*.test.ts`).
- [ ] **Step 5:** commit `feat(social): curtidas de NPC em todo post, com interruptor próprio`.

### Task 4: Curtidas retroativas

**Files:**
- Modify: `backend/src/services/socialNpcDb.ts` (nova função)
- Modify: `backend/src/services/socialNpcAdmin.ts` (`gravarConfigNpc` chama ao virar `curtidasLigado` de false→true)
- Test: `scripts/social-npc-retroativo.test.ts` (novo)

**Interfaces:**
- Produces: `aplicarCurtidasRetroativas(agoraMs: number, rnd?: () => number): Promise<{ posts: number }>`.

- [ ] **Step 1: testes que falham:**
  - 3 posts de artista sem meta + 1 de mídia + 1 que já tem meta → `{ posts: 3 }`; o de mídia e o que já tinha ficam como estavam;
  - `gerado_em_ms` de cada linha ≤ `agoraMs - 2 * 86_400_000`, então `curtidasNpcVisiveis(total, gerado, agoraMs) === total`;
  - rodar de novo → `{ posts: 0 }`, totais iguais (Review Focus 2);
  - no máximo 5 consultas ao D1 (contador igual ao de `scripts/social-seguidores-job.test.ts`).
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar: `lerPerfisDoD1()` uma vez (seguidores por artista+rede, fora mídia), um SELECT dos posts sem meta (exceto stories), metas por `metaEngajamento` com `impacto: 5`, um `INSERT … FROM json_each(?) ON CONFLICT(post_id) DO NOTHING` com `modo = 'nenhum'`.
- [ ] **Step 4:** testes passam.
- [ ] **Step 5:** commit `feat(social): curtidas retroativas ao ligar as curtidas automáticas`.

### Task 5: Rivalidades e mapa de torcidas (função pura)

**Files:**
- Create: `src/lib/social/npc/rivalidades.ts`
- Create: `src/lib/social/npc/torcidas.ts`
- Test: `scripts/social-npc-torcidas.test.ts`

**Interfaces:**
- Produces:
  - `RIVALIDADES: { a: string; b: string; peso: number }[]` e `AMIZADES: { a: string; b: string; peso: number }[]` com os valores do spec ("Rivalidades e amizades"); Samantha Cooper × SA5M com `peso: 100`; Matthew + Alexxa Hills em AMIZADES (`peso: 6`).
  - `interface NpcElenco { id: string; nome: string; handle: string; bio: string; estilo: string; escrita: 1|2|3|4|5; tom: TomNpc; tendencia: 1|2|3|4|5; verbosidade: 1|2|3; atividade: number; gosto_generos: string[]; foto: string }` e `type TomNpc` (lista fechada: "elogia-tudo", "fa-exigente", "ironico", "debochado", "desanimado", "analitico", "fofoqueiro", "nostalgico", "fofo", "polemico").
  - `montarMapaTorcidas(a: { elenco: NpcElenco[]; artistas: { nome: string; genero: string; seguidores: number }[]; semente: number }): Relacao[]` (`Relacao` de `geracao.ts`; `lado` "fa" | "hater"; indiferença = sem linha).
  - `torcidaParaNovoArtista(a: { elenco: NpcElenco[]; relacoes: Relacao[]; artista: { nome; genero; seguidores }; semente: number }): Relacao[]`.

- [ ] **Step 1: testes que falham** (elenco sintético de 500 e ~40 artistas com seguidores variados):
  - determinístico: mesma `semente` → mesmo resultado;
  - nenhum NPC fã e hater do mesmo artista; cada NPC com 0–3 "fa" e 0–2 "hater";
  - 13–17% dos NPCs sem nenhuma linha (neutros);
  - todo artista com ≥ 8 fãs e ≥ 3 haters; o de mais seguidores tem mais fãs que o de menos;
  - ≥ 70% dos haters da Samantha Cooper são fãs da SA5M e vice-versa; ≥ 60% dos haters de um artista com rival são fãs de algum rival dele;
  - nenhum par de AMIZADES aparece como "fã de um, hater do outro" no mesmo NPC acima de 10%;
  - `torcidaParaNovoArtista` devolve ≥ 8 fãs e ≥ 3 haters, tirados primeiro dos neutros e de quem gosta do gênero, sem criar fã+hater do mesmo artista.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar (PRNG com semente, ex.: mulberry32). Intensidade 1–3 puxada pela `tendencia` no lado hater e pela atividade no lado fã.
- [ ] **Step 4:** testes passam.
- [ ] **Step 5:** commit `feat(social): rivalidades e mapa fixo de torcidas`.

### Task 6: Elenco de ~500 NPCs (dados, escrito à mão)

**Files:**
- Create: `src/lib/social/npc/elenco/lote-01.json` … `lote-10.json` (50 NPCs cada, `NpcElenco[]`)
- Create: `src/lib/social/npc/elenco/index.ts` (`ELENCO: NpcElenco[]` juntando os lotes)
- Test: `scripts/social-npc-elenco.test.ts`

**Interfaces:**
- Consumes: `NpcElenco`, `TomNpc` (Task 5).
- Produces: `ELENCO`. Ids fixos `npc-001` … `npc-500`.

- [ ] **Step 1: teste de checagem que falha** (antes dos lotes):
  - 480 ≤ `ELENCO.length` ≤ 520; ids, `handle` e `nome` únicos (sem diferenciar maiúsculas/acentos);
  - escrita: 1 = 12%, 2 = 25%, 3 = 35%, 4 = 18%, 5 = 10%, cada uma ±4 pontos;
  - nenhum `tom` acima de 15%; todos os 6 gêneros presentes;
  - `foto` vazia em 25–35%; o resto no formato `https://picsum.photos/id/<n>/200/200`, sem número repetido;
  - `bio` ≤ 160 caracteres, `estilo` com pelo menos um tique concreto (≥ 20 caracteres);
  - nenhum nome de artista do jogo (lista de `artista_info`/perfis) usado como nome de NPC.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** escrever os 10 lotes (pode ser um construtor por lote). Antes de cada lote, usar as skills `social-media-skills:voice-builder` e `social-media-skills:writing-style-and-tone`; revisar o lote com `anti-ai-writing`. Cada NPC: nome inventado (países e idades variados), @ plausível, bio com uma vida concreta, `estilo` com tiques (erros típicos, abreviações, caixa alta, emoji ou não, bordão), `tom`, `tendencia`. Escrita 1 erra de propósito ("vc nao intende nd"); escrita 5 escreve como crítico. Nada de pessoa real.
- [ ] **Step 4:** teste passa.
- [ ] **Step 5:** um commit por lote `feat(social): elenco de NPCs, lote NN`.

### Task 7: Carga do elenco e mapa no D1; job usa só o mapa

**Files:**
- Modify: `backend/src/services/socialNpcAdmin.ts` (nova ação)
- Modify: `backend/src/controllers/*` da tela `/admin/npcs` (ação "carregar-elenco") e `src/routes/admin.npcs.tsx` (botão "Carregar elenco do projeto")
- Modify: `backend/src/services/socialNpcJob.ts` (sem `relacaoNova`; torcida de artista novo)
- Test: `scripts/social-npc-admin.test.ts`, `scripts/social-npc-fila.test.ts`

**Interfaces:**
- Consumes: `ELENCO` (Task 6), `montarMapaTorcidas`, `torcidaParaNovoArtista` (Task 5).
- Produces: `carregarElenco(agoraMs: number): Promise<{ npcs: number; relacoes: number }>`.

- [ ] **Step 1: testes que falham:**
  - primeira carga: `npc_perfil` com 500 linhas, todas `ativo = 0`; `humor` = `"<tom>; crítica <tendencia>/5"`; `foto_url` = `foto`;
  - segunda carga: mesmas 500 linhas, quem estava `ativo = 1` continua 1 (Review Focus 3); `npc_relacao` igual à da primeira;
  - artistas do mapa = perfis não-mídia + nomes de RIVALIDADES/AMIZADES; seguidores de `social_seguidores_base` (Instagram), gênero de `artista_info`;
  - ≤ 15 consultas ao D1 na carga;
  - job: post de artista sem nenhuma relação "fa" → grava a torcida de `torcidaParaNovoArtista` antes de sortear (Review Focus 4); NPC sem relação com o artista não vira fã/hater (entra como indiferente, `lado: "neutro"`, intensidade 1, não gravado).
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar; invalidar o cache do elenco (`invalidarElenco`) ao fim da carga.
- [ ] **Step 4:** testes passam.
- [ ] **Step 5:** commit `feat(social): carga do elenco e torcidas fixas no D1`.

### Task 8: Comparações com fatos dos charts e regras anti-IA

**Files:**
- Modify: `src/lib/social/npc/geracao.ts` (`INSTRUCOES_FIXAS`, `montarPrompt`)
- Create: `src/lib/social/npc/fatos.ts`
- Modify: `backend/src/services/socialNpcJob.ts` (buscar fatos: 1 consulta da semana mais recente)
- Modify: `src/components/Social/beta/AvatarSocial.tsx` só se o fallback da inicial não cobrir erro de imagem
- Test: `scripts/social-npc-geracao.test.ts`, `scripts/social-npc-fatos.test.ts` (novo)

**Interfaces:**
- Produces: `fatosDeComparacao(a: { artista: string; rivais: string[]; amigos: string[]; semana: { chart: string; pos: number; titulo: string; artistas: string[] }[]; seguidores: Record<string, number> }): string[]` (no máximo 3 frases curtas); `montarPrompt` ganha `post.rivais: string[]`, `post.amigos: string[]`, `post.fatos: string[]`.

- [ ] **Step 1: testes que falham:**
  - artista #3 e rival #1 no SPOTIFY da semana → fato contendo "#3" e o nome do rival;
  - sem nenhum dos dois na semana → só fato de seguidores (ou lista vazia sem rival);
  - nunca mais de 3 fatos;
  - `montarPrompt` inclui as linhas "Rivais:", "Amigos:" e "Fatos:" só quando houver conteúdo;
  - `INSTRUCOES_FIXAS` contém as regras: crítica é sobre música/números/atitude pública, nunca ataque pessoal; sem frase de efeito genérica; sem emoji em fila; comparação usa os fatos dados e não inventa número;
  - `AvatarSocial` com foto que falha mostra a inicial (Review Focus 5) — teste de componente ou checagem do `SmartImg` existente.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar; a consulta da semana usa `chart IN (...) AND data = (SELECT MAX(data) FROM chart_datas WHERE chart = 'SPOTIFY')`.
- [ ] **Step 4:** testes passam.
- [ ] **Step 5:** commit `feat(social): comparações entre artistas nos comentários de NPC`.

### Task 9: Manual e conferência final

**Files:**
- Modify: `docs/social-npc.md` (interruptor de curtidas, retroativo, trancado, carga do elenco, rivalidades, fotos)

- [ ] **Step 1:** atualizar o manual (como ligar na ordem: carregar elenco → revisar/ativar → ligar curtidas → ligar comentários).
- [ ] **Step 2:** rodar tudo: `scripts/social-npc-*.test.ts`, `scripts/social-trava.test.ts`, `scripts/social-seguidores*.test.ts`, `bunx tsc --noEmit -p .`, `bun scripts/cor-sem-token.ts --conferir`, `node scripts/navegador/tema.mjs`.
- [ ] **Step 3:** commit `docs(social): manual do elenco, curtidas e trava`.
