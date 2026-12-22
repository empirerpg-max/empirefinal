# Seguidores reais (charts + redes do app) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada perfil de artista do Empire Social passa a mostrar uma base de seguidores calculada pela história nos charts (desde mai/2020, feats incluídos) e pela atividade nas redes do app, somada à conta de postagens que já existe, crescendo sozinha todo mês.

**Architecture:** Uma função pura (`src/lib/social/seguidoresCharts.ts`) faz toda a conta: créditos do título, força, passo mensal/semanal, fator social. O retroativo roda uma vez, localmente, sobre os dados de chart **já extraídos** nesta análise (sem reler o D1) e gera SQL para `social_seguidores_base`; daqui pra frente o cron (10 min) lê só cada semana nova de chart, uma vez, e aplica um passo semanal. A leitura do perfil soma a base quando a chave `seguidores-charts-config {ligado}` do KV está ligada.

**Tech Stack:** TypeScript, Cloudflare Workers + D1 + KV (`globalThis.__FLAGS_KV__`), bun test, wrangler.

**Spec:** `docs/superpowers/specs/2026-12-22-seguidores-reais-design.md`

## Global Constraints

- Tetos da base: Instagram 120_000_000, TikTok 60_000_000, Twitter 50_000_000.
- Piso: 50_000 por rede para perfil de artista sem base (ou base menor).
- Pesos de chart: SPOTIFY 0.35, YOUTUBE 0.25, APPLE MUSIC 0.15, DIGITAL SALES 0.15, BILLBOARD HOT 100 0.10; chart ausente no mês divide o peso entre os presentes.
- K: ig 60e6, tt 25.2e6, tw 21e6. Perda/mês: ig 0.004, tt 0.012, tw 0.008. Perda extra mensal sem post: 0.003.
- Crédito: principais 70% / feats 30%; sem feat, 100%. MAX ≠ Max Gorghan.
- Fator social: `min(1.15, 0.92 + 0.035·√posts) × clamp(0.9, 1.12, (eng/9)^0.35)`, `eng = (curtidas + 2·comentários)/posts`; 0 posts → 0.90. Só gente: nada de `social_comentario_npc` / `social_npc_curtida`.
- Perfil de mídia (`telegram_id === "Todos"`) segue com `seguidores_fixo`, intocado.
- Chave desligada (padrão) → número exibido idêntico ao de hoje.
- Plano gratuito: no máximo 50 consultas D1 por execução do cron; nenhuma leitura de chart inteiro dentro do Worker.
- Decisão do dono: o passado não é relido do D1. Retroativo usa os arquivos já extraídos; o cron lê só semanas novas (data > marca no KV `seguidores-charts-semana`).
- Passo semanal: perda `1 − (1 − perda_mês)^(12/52)` (inclui a perda extra sem post), ganho `K · força · 12/52`. Fator social e "sem post" = 7 dias antes da data do chart.
- Tela nova/alterada só com tokens de tema (regra "nasce nos DOIS temas"); `bun scripts/cor-sem-token.ts --conferir` não pode subir.
- Commits pequenos, um por task; trailer de co-autoria da sessão.

## Review Focus

1. Título com "–"/"—" no lugar de " - ", "with" fora de parênteses ("Fight With Me") — não pode virar artista. Teste na Task 1.
2. Artista com base mas sem perfil naquela rede (TED só tem Instagram) — não pode criar número em rede que não existe; base fica guardada. Teste na Task 2.
3. Cron rodando duas vezes / semana reenviada (`ingerirSemana` regrava a mesma data) — não pode aplicar a semana duas vezes. Teste na Task 4.
4. Semana antiga fora de ordem (data ≤ marca) — ignorada. Teste na Task 4.
5. Número total acima do teto por causa da conta de posts — a base é presa no teto; a parte de posts soma por cima (aceito pelo dono). Teste na Task 2.

---

### Task 1: Conta pura — créditos, força do mês, passo, fator

**Files:**
- Create: `src/lib/social/seguidoresCharts.ts`
- Test: `scripts/social-seguidores-charts.test.ts`

**Interfaces:**
- Produces:
  - `type Rede = "ig" | "tt" | "tw"`; `TETOS: Record<Rede, number>`; `PISO = 50_000`; `PESOS_CHART: Record<string, number>`; `K: Record<Rede, number>`; `PERDA: Record<Rede, number>`; `PERDA_SEM_POST = 0.003`
  - `APELIDOS: Record<string, string>` (chave = `chaveNome(nome)`)
  - `chaveNome(nome: string): string` — sem acento, casefold, espaços simples, sem `.()` nas pontas
  - `creditosDoTitulo(titulo: string, artistasBase: string[]): { principais: string[]; feats: string[] }` — nomes já canonizados por `canonizar`
  - `criarCanonizador(nomesPerfis: string[], nomesBase: string[]): (nome: string) => string`
  - `fatiasDaMusica(c: { principais: string[]; feats: string[] }, fatia: number): Map<string, number>` (70/30)
  - `forcaDoMes(porChart: Record<string, number>, chartsPresentes: string[]): number` (média ponderada; retorna `null` se nenhum chart presente → tipo `number | null`)
  - `passoMensal(base: number, rede: Rede, ganho: number, extraPerda: number): number` — `base·(1−PERDA−extra) + K·ganho·max(0, 1−base/TETO)`
  - `ganhoDaRede(rede: Rede, forca: number, forcaYt: number, semanasEm1: number, mes: string): number` — ig `forca`; tt `(0.5·forca + 0.5·forcaYt)·(mes < "2022-01" ? 0.6 : 1)`; tw `forca·(1 + 0.25·min(semanasEm1, 4))`
  - `fatorSocial(posts: number, curtidas: number, comentarios: number): number`
  - `baseExibida(base: number | null, rede: Rede): number` — `min(TETO, max(PISO, base ?? 0))`

- [ ] **Step 1: Write the failing tests** (`bun:test`)
  - `creditosDoTitulo("TED - Mind Maze (feat. Rayna)", ["TED"])` → principais `["TED"]`, feats `["Rayna"]`
  - `"Luke & MAX - Better Days (feat. Annibal Paris)"`, base `[]` → principais `["Luke","MAX"]`, feats `["Anníbal Páris"]`
  - `"TED – Clown Rodeo (Cowgirl Version with Rayna)"` → feats `["Rayna"]`
  - `"Raven - Fight With Me"` → feats `[]`
  - `"KIM vs RED - X"` → principais `["KIM","RED"]`
  - canonizador com perfis `["Max Gorghan"]`: `"MAX"` → `"MAX"`; `"max gorghan"` → `"Max Gorghan"`; `"A Young"` → `"A-Young"`; `"Toonya"` → `"Toonya Parker"`
  - `fatiasDaMusica({principais:["A","B"],feats:["C"]}, 1)` → A 0.35, B 0.35, C 0.3; sem feat → A 0.5, B 0.5
  - `forcaDoMes({SPOTIFY:0.1}, ["SPOTIFY","YOUTUBE"])` ≈ `0.1·0.35/0.60`; `forcaDoMes({}, [])` → `null`
  - `passoMensal(120e6, "ig", 1, 0)` ≤ `120e6`; `passoMensal(0, "ig", 0.01, 0)` = `600_000`
  - `fatorSocial(0,0,0)` = 0.9; `fatorSocial(400, 99999, 99999)` = `1.15·1.12`; `fatorSocial(4, 20, 2)` ≈ `(0.92+0.07)·max(0.9,(6/9)^0.35)`
  - `baseExibida(null,"ig")` = 50_000; `baseExibida(2e9,"tw")` = 50e6

- [ ] **Step 2: Run** `bun test scripts/social-seguidores-charts.test.ts` — Expected: FAIL (module not found)

- [ ] **Step 3: Implement** in `src/lib/social/seguidoresCharts.ts`. Parsing (mesmo do protótipo `retro.py`): trocar " – "/" — " por " - "; separar no primeiro " - "; separador `/\s*(?:,|&|\bx\b|\bvs\.?\b|\band\b|\+)\s*/i`; feats por `/\b(?:feat\.?|ft\.?|featuring)\s+([^)\]([]+)/i` em qualquer ponto depois do " - " e `/[([][^)\]]*?\b(?:with|com)\s+([^)\]]+)[)\]]/i`; nomes do `artistasBase` (também separados) que não estiverem em principais entram como feats; principais vazios + base → primeiro da base vira principal. `APELIDOS`: `a young`, `ayoung` → A-Young; `alexxa` → Alexxa Hills; `abigal` → Abigail; `annibal paris` → Anníbal Páris; `toonya` → Toonya Parker. Canonizador: perfis vencem, depois a primeira grafia vista na base, depois apelidos, senão o próprio nome aparado.

- [ ] **Step 4: Run** the test — Expected: PASS. Run `bunx tsc --noEmit -p .` sem erro novo.

- [ ] **Step 5: Commit** `feat(social): conta pura dos seguidores pelos charts`

### Task 2: Tabela da base e soma na leitura do perfil (atrás da chave)

**Files:**
- Create: `backend/src/services/socialSeguidoresBase.ts`
- Modify: `backend/src/services/socialDbService.ts` (`SELECT_PERFIL_COM_CONTADOR`, `LinhaPerfilComContador`, `perfilDaLinha`, `lerPerfisDoD1` e a leitura de um perfil)
- Test: `scripts/social-seguidores-base.test.ts` (padrão de `scripts/social-seguidores.test.ts`, `instalarFakeD1`)

**Interfaces:**
- Consumes: `baseExibida`, `Rede` (Task 1)
- Produces:
  - `garantirTabelasSeguidoresBase(d: D1DatabaseLike): Promise<void>` — cria `social_seguidores_base(artista_norm TEXT, rede_norm TEXT, base INTEGER NOT NULL, fator REAL NOT NULL DEFAULT 1, atualizado_em TEXT NOT NULL DEFAULT '', PRIMARY KEY(artista_norm, rede_norm))`
  - `lerConfigSeguidoresCharts(): Promise<{ ligado: boolean }>` — KV `seguidores-charts-config`, padrão `{ ligado: false }`, cache curto como os outros do Social
  - `definirConfigSeguidoresCharts(c: { ligado: boolean }): Promise<void>`
  - `redeCurta(redeNorm: string): Rede | null` (`instagram`→ig, `tiktok`→tt, `twitter`→tw)
  - Na `perfilDaLinha`: novo campo da linha `base_charts: number | null` (LEFT JOIN `social_seguidores_base b ON b.artista_norm = p.artista_norm AND b.rede_norm = p.rede_norm`); `perfilDaLinha(p, pesos, ligado: boolean)`

- [ ] **Step 1: Write the failing tests**
  - chave desligada: perfil de artista com contador `{posts:2,curtidas:10}` → `seguidores = 2·120 + 10·15` (igual a hoje), mesmo com linha na base
  - ligada, base 98_700_000 no instagram → `98_700_000 + 2·120 + 10·15`
  - ligada, sem linha na base → `50_000 + 390`
  - ligada, base `200_000_000` → `120_000_000 + 390`
  - ligada, perfil de mídia (`telegram_id "Todos"`, `seguidores_fixo 777`) → `777`
  - ligada, base existe só para `(ted, twitter)` e TED só tem perfil instagram → lista de perfis não ganha perfil twitter; instagram usa o piso se não houver linha ig
  - `garantirTabelasSeguidoresBase` duas vezes não falha

- [ ] **Step 2: Run** `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores-base.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement.** `garantirTabelasSocial` chama `garantirTabelasSeguidoresBase`. `lerPerfisDoD1` e a leitura de um perfil leem a config junto dos pesos (`Promise.all`). Rede desconhecida → sem base.

- [ ] **Step 4: Run** the new test and `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores.test.ts scripts/social-perfil-api.test.ts scripts/social-npc-post.test.ts` — Expected: all OK (com a chave desligada nada muda)

- [ ] **Step 5: Commit** `feat(social): base de seguidores dos charts na leitura do perfil (chave desligada)`

### Task 3: Retroativo a partir dos dados já extraídos (prévia e SQL)

**Files:**
- Modify: `src/lib/social/seguidoresCharts.ts` (simulação)
- Create: `scripts/seguidores-retroativo.ts`
- Test: `scripts/social-seguidores-charts.test.ts` (novos casos)

**Entradas (já existem, não reler o D1)** — o controlador passa os caminhos:
- charts por chart×mês×música: JSON `[{"results":[{c, m, t, r, sh, pp, w, p}]}]` — `c` chart, `m` `AAAA-MM`, `t` título, `r` JSON de artistas, `sh` soma da fatia semanal (`valor/total da semana`), `pp` soma de `101−pos`, `w` semanas, `p` melhor posição
- semanas por chart×mês: JSON `[{"results":[{c, m, sem}]}]`
- perfis: JSON `{ "<nome do perfil>": ["ig","tt","tw"...] }` (só perfis de artista)
- social: texto `artista|rede|MM|posts|curtidas|comentarios;...` (meses de 2026, só gente)

**Interfaces:**
- Consumes: tudo da Task 1
- Produces:
  - `interface LinhaChartMes { chart: string; mes: string; titulo: string; artistas: string[]; fatia: number; pontos: number; semanas: number; semanasEm1: number }` (do arquivo: `semanasEm1 = p === 1 ? 1 : 0`)
  - `simularHistorico(a: { linhas: LinhaChartMes[]; semanasPorChartMes: Record<string, number>; mesInicio: string; mesFim: string; canonizar: (n: string) => string }): Map<string, Record<Rede, number>>` — Billboard usa `pontos/5050`; fatia dividida pelas semanas do chart no mês; meses sem chart nenhum interpolados entre vizinhos conhecidos (0 nas pontas); estado inicial `K·f0·12` (ig), `K·f0·6` (tt), `K·f0·12` (tw); depois `passoMensal` com `ganhoDaRede` a cada mês
  - CLI: `bun scripts/seguidores-retroativo.ts --charts A --semanas B --perfis C --social D --previa` imprime tabela (artista, IG, TT, TW, fator); `--sql saida.sql` grava `DELETE FROM social_seguidores_base;` + `INSERT`s (lotes de até 50 linhas) por artista canônico × 3 redes (inclusive sem perfil) com `base = round(valor·fatorSocial)`, `fator`, `atualizado_em = '2026-12-16'`. Chaves via `normalizeComparison` (de `backend/src/services/googleSheetsService.ts`) do nome canônico e de `"Instagram"`/`"TikTok"`/`"Twitter"`.

- [ ] **Step 1: Write the failing tests**
  - artista só em 2020-05 com fatia 0.1 em SPOTIFY: base ig em 2026-12 > 0 e menor que em 2020-06
  - buraco: linhas em 2023-11 e 2024-04; base ig em 2024-04 maior que a mesma simulação com 2024-01..03 zerados à força
  - Billboard sozinho, pos 1 numa semana do mês com 1 semana: força = `100/5050`
  - `"X - Y (feat. Z)"` → Z recebe 30% da fatia

- [ ] **Step 2: Run** `bun test scripts/social-seguidores-charts.test.ts` — Expected: FAIL nos novos

- [ ] **Step 3: Implement** `simularHistorico` e o CLI (sem rede, sem wrangler, sem segredo).

- [ ] **Step 4: Run** tests — PASS. Rodar `--previa` com os arquivos do controlador e conferir com a prévia do spec (TED ≈ 100 mi IG, Marco ≈ 99 mi, Samantha Cooper ≈ 71 mi). Diferença acima de 5%: parar e relatar.

- [ ] **Step 5: Commit** `feat(social): retroativo de seguidores a partir dos charts já extraídos`

### Task 4: Passo semanal no cron (só a semana nova)

**Files:**
- Create: `backend/src/services/seguidoresChartsJob.ts`
- Modify: `src/server.ts` (bloco `scheduled`, ao lado de `processarFilaNpc`)
- Test: `scripts/social-seguidores-job.test.ts`

**Interfaces:**
- Consumes: Task 1 (`creditosDoTitulo`, `criarCanonizador`, `fatiasDaMusica`, `forcaDoMes`, `ganhoDaRede`, `fatorSocial`, `K`, `PERDA`, `PERDA_SEM_POST`, `TETOS`), Task 2 (`garantirTabelasSeguidoresBase`, `lerConfigSeguidoresCharts`)
- Produces:
  - em `seguidoresCharts.ts`: `passoSemanal(base: number, rede: Rede, ganho: number, extraPerdaMensal: number): number` — perda `1 − (1 − PERDA[rede] − extra)^(12/52)`, ganho `K·ganho·12/52·max(0, 1 − base/TETO)`
  - `rodarPassoSeguidoresCharts(agoraMs: number): Promise<{ feito: "nada" | "aplicado"; data?: string }>`

Comportamento:
- Chave desligada ou KV `seguidores-charts-semana` vazio → `nada` (só a leitura do KV).
- `SELECT MIN(data) FROM chart_datas WHERE data > ?marca` → nenhuma → `nada`.
- Lê só aquela semana: `SELECT chart, pos, titulo, artistas, valor FROM chart_semana WHERE data = ?`. Fatia = `valor / soma do chart na semana`; Billboard `(101 − pos)/5050`; créditos e 70/30; `forcaDoMes` com os charts presentes; força só do YouTube; `semanasEm1` = 1 se pos 1 em algum chart.
- Lê `social_seguidores_base`, perfis de artista e, por autor, posts/curtidas (`analytics_json.likes`)/comentários de `social_comentario` nos 7 dias antes da data (só gente).
- Para cada artista com base ou força > 0, × rede: `extra = tem perfil na rede && 0 posts nos 7 dias ? PERDA_SEM_POST : 0`; `ganho = ganhoDaRede(...) · fatorSocial(7 dias)`; `passoSemanal`; upsert em lote; **depois** grava KV = data. Um passo por chamada (semanas atrasadas vão uma por rodada).
- No máximo 8 consultas por chamada; nunca lança (`console.error`).

- [ ] **Step 1: Write the failing tests** (fakeD1 + KV falso)
  - chave desligada → `nada`, nenhuma consulta D1
  - marca `2026-12-16`, `chart_datas` só até `2026-12-16` → `nada`
  - semana `2026-12-23` nova com TED em 1º no Spotify → `aplicado`, base ig de TED sobe, KV vira `2026-12-23`; chamada seguinte → `nada`
  - mesma data regravada (`ingerirSemana` de novo) → `nada`
  - semana antiga `2026-11-01` inserida depois → nunca aplicada
  - artista com base e sem música na semana: base cai só pela perda (com extra se sem post)
  - mesmo artista com posts de engajamento alto nos 7 dias ganha mais que sem posts
  - `passoSemanal` aplicado 52 vezes com ganho fixo ≈ `passoMensal` 12 vezes (diferença < 2%)

- [ ] **Step 2: Run** `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores-job.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement** e ligar em `src/server.ts` com `ctx.waitUntil(...)`, log só quando `aplicado`.

- [ ] **Step 4: Run** the test — PASS; `bunx tsc --noEmit -p .` sem erro novo.

- [ ] **Step 5: Commit** `feat(social): seguidores crescem a cada semana nova de chart`

### Task 5: Admin — prévia, liga/desliga e documentação

**Files:**
- Modify: `backend/src/controllers/adminSocialPesosController.ts` (GET devolve `base`, `fator` por perfil e `chartsLigado`; novo POST `{ chartsLigado: boolean }` grava a config)
- Modify: `src/components/Beta/BlocoPesosSeguidores.tsx` (colunas "Base dos charts" e "Fator"; interruptor "Seguidores pelos charts"; prévia "antes → depois" usa `baseExibida` quando ligado)
- Create: `docs/social-seguidores.md` (o que é, fórmula, retroativo feito uma vez, passo semanal, chave, KV `seguidores-charts-semana`, apelidos)
- Test: `scripts/social-seguidores.test.ts` (casos novos do controller)

**Interfaces:**
- Consumes: Task 2 (`lerConfigSeguidoresCharts`, `definirConfigSeguidoresCharts`), Task 1 (`baseExibida`, `formatarSeguidores` já existe)

- [ ] **Step 1: Write the failing tests**
  - GET devolve `chartsLigado: false` e, por perfil, `base` (ou `null`) e `fator`
  - POST `{ chartsLigado: true }` → GET seguinte `true`; POST com `chartsLigado: "sim"` → 400
  - POST `{P,C,M,R}` continua funcionando como antes

- [ ] **Step 2: Run** `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores.test.ts` — Expected: FAIL nos novos

- [ ] **Step 3: Implement.** Tela só com tokens (`text-foreground`, `text-texto-secundario`, `bg-superficie-1`, `border-linha`); interruptor com texto segue a regra de botão (`min-w-0`, `truncate`, `px-1`+). Tabela larga rola na horizontal em vez de cortar.

- [ ] **Step 4: Run** tests — PASS; `bun scripts/cor-sem-token.ts --conferir`, `bun test scripts/tema-claro-contraste.test.ts`, `bun run lint` sem piora.

- [ ] **Step 5: Commit** `feat(social): admin liga seguidores pelos charts e mostra base e fator`

### Depois das tasks (com o dono)

1. `bun scripts/seguidores-retroativo.ts ... --previa` → mostrar ao dono.
2. Aprovado: gerar o `.sql`, aplicar no D1 (lotes), gravar KV `seguidores-charts-semana = 2026-12-16`.
3. Dono liga o interruptor no admin. Revisão final do branch antes de pedir para juntar ao main.
