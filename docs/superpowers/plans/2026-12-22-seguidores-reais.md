# Seguidores reais (charts + redes do app) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada perfil de artista do Empire Social passa a mostrar uma base de seguidores calculada pela história nos charts (desde mai/2020, feats incluídos) e pela atividade nas redes do app, somada à conta de postagens que já existe, crescendo sozinha todo mês.

**Architecture:** Uma função pura (`src/lib/social/seguidoresCharts.ts`) faz toda a conta: créditos do título, força do mês, passo mensal, fator social. Um script bun local roda o retroativo uma vez e gera SQL para `social_seguidores_base`; o cron (10 min) avança um mês por vez em passos pequenos. A leitura do perfil soma a base quando a chave `seguidores-charts-config {ligado}` do KV está ligada.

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
- Tela nova/alterada só com tokens de tema (regra "nasce nos DOIS temas"); `bun scripts/cor-sem-token.ts --conferir` não pode subir.
- Commits pequenos, um por task; trailer de co-autoria da sessão.

## Review Focus

1. Título com "–"/"—" no lugar de " - ", "with" fora de parênteses ("Fight With Me") — não pode virar artista. Teste na Task 1.
2. Artista com base mas sem perfil naquela rede (TED só tem Instagram) — não pode criar número em rede que não existe; base fica guardada. Teste na Task 2.
3. Cron rodando duas vezes no mesmo mês / meio do passo derrubado — não pode aplicar o mês duas vezes. Teste na Task 4.
4. Mês sem nenhum chart (buraco de 2024) no cron — não pode zerar nem derrubar a base além da perda. Teste na Task 4.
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
  - `garantirTabelasSeguidoresBase(d: D1DatabaseLike): Promise<void>` — cria `social_seguidores_base(artista_norm TEXT, rede_norm TEXT, base INTEGER NOT NULL, fator REAL NOT NULL DEFAULT 1, atualizado_mes TEXT NOT NULL DEFAULT '', PRIMARY KEY(artista_norm, rede_norm))` e `social_fama_mes(mes TEXT, chart TEXT, artista_norm TEXT, fatia REAL NOT NULL, fatia_yt REAL NOT NULL DEFAULT 0, semanas_n1 INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(mes, chart, artista_norm))`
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

### Task 3: Script do retroativo (prévia e SQL)

**Files:**
- Modify: `src/lib/social/seguidoresCharts.ts` (simulação)
- Create: `scripts/seguidores-retroativo.ts`
- Test: `scripts/social-seguidores-charts.test.ts` (novos casos)

**Interfaces:**
- Consumes: tudo da Task 1
- Produces:
  - `interface LinhaChartMes { chart: string; mes: string; titulo: string; artistas: string[]; fatia: number; pontos: number; semanas: number; semanasEm1: number }` — `fatia` = soma no mês de `valor/total da semana`; `pontos` = soma de `101 − pos`
  - `interface SocialArtista { posts: number; curtidas: number; comentarios: number }`
  - `simularHistorico(a: { linhas: LinhaChartMes[]; semanasPorChartMes: Record<string, number>; mesInicio: string; mesFim: string; canonizar: (n: string) => string }): Map<string, Record<Rede, number>>` — por artista canônico; Billboard usa `pontos/5050`; fatia dividida pelas semanas do chart no mês; meses sem chart nenhum interpolados entre vizinhos conhecidos (0 nas pontas); estado inicial `K·f0·12` (ig), `K·f0·6` (tt), `K·f0·12` (tw); depois `passoMensal` com `ganhoDaRede` a cada mês
  - CLI: `bun scripts/seguidores-retroativo.ts --previa` imprime tabela (artista, IG, TT, TW, fator) ordenada; `--sql saida.sql` grava `DELETE FROM social_seguidores_base;` + `INSERT` por artista/rede com `base = round(valor·fator)`, `fator`, `atualizado_mes = mesFim` e, no fim, um comentário com o comando `wrangler kv key put seguidores-charts-mes <mesFim>`

- [ ] **Step 1: Write the failing tests**
  - artista só em mai/2020 com fatia 0.1 em SPOTIFY: base ig em `mesFim` é menor que no mês seguinte ao início (perda) e > 0
  - buraco: linhas em 2023-11 e 2024-04 para o mesmo artista; mês 2024-01 recebe força entre as duas (verificado por base ig de 2024-04 maior que com o buraco zerado — expor `simularHistorico(...)` com `mesFim` em cada mês)
  - Billboard sozinho com pos 1 numa semana: força = `100/5050` × 0.10/0.10
  - feat: música `"X - Y (feat. Z)"` só com Z como feat → Z recebe 30%

- [ ] **Step 2: Run** `bun test scripts/social-seguidores-charts.test.ts` — Expected: FAIL nos novos

- [ ] **Step 3: Implement** `simularHistorico`; o script consulta via `bunx wrangler d1 execute CATALOGO_DB --remote --json --command "<sql>"` (sem segredo no código):
  - chart: `WITH t AS (SELECT chart, data, SUM(valor) tot FROM chart_semana GROUP BY chart, data) SELECT s.chart, substr(s.data,1,7) mes, s.titulo, s.artistas, SUM(s.valor*1.0/t.tot) fatia, SUM(101-s.pos) pontos, COUNT(*) semanas, SUM(s.pos=1) semanas_em_1 FROM chart_semana s JOIN t USING(chart, data) GROUP BY s.chart, mes, s.titulo_norm`
  - semanas por chart-mês: `SELECT chart, substr(data,1,7) mes, COUNT(*) FROM chart_datas GROUP BY 1,2`
  - perfis: `SELECT artista, artista_norm, rede_norm, telegram_id FROM social_perfil`
  - social (só gente): posts + `json_extract(analytics_json,'$.likes')` de `social_post` e contagem de `social_comentario` por autor, desde 2026-05-01
  - `mesFim` = último mês completo; chave da tabela = `normalizeComparison(nomeCanônico)` (importar de `backend/src/services/googleSheetsService.ts`), rede via `normalizeComparison("Instagram"|"TikTok"|"Twitter")`. Grava linha para todo artista canônico × 3 redes (inclusive sem perfil).

- [ ] **Step 4: Run** tests — PASS. Rodar `bun scripts/seguidores-retroativo.ts --previa` e conferir com a prévia do spec (TED ≈ 100 mi IG, Marco ≈ 99 mi, Nicholas Cook sem linha → piso). Diferença acima de 5% em algum desses: parar e investigar.

- [ ] **Step 5: Commit** `feat(social): script do retroativo de seguidores pelos charts`

### Task 4: Passo mensal no cron

**Files:**
- Create: `backend/src/services/seguidoresChartsJob.ts`
- Modify: `src/server.ts` (bloco `scheduled`, ao lado de `processarFilaNpc`)
- Test: `scripts/social-seguidores-job.test.ts`

**Interfaces:**
- Consumes: Task 1 (`creditosDoTitulo`, `criarCanonizador`, `fatiasDaMusica`, `forcaDoMes`, `ganhoDaRede`, `passoMensal`, `fatorSocial`), Task 2 (`garantirTabelasSeguidoresBase`, `lerConfigSeguidoresCharts`)
- Produces: `rodarPassoSeguidoresCharts(agoraMs: number): Promise<{ feito: "nada" | "chart" | "aplicado"; mes?: string; chart?: string }>`

Comportamento:
- KV `seguidores-charts-mes` = último mês aplicado (`AAAA-MM`). Próximo mês `alvo` só é trabalhado se já terminou (`alvo < mês de agoraMs`). Sem marca no KV → `nada` (o retroativo ainda não rodou).
- Chave desligada → `nada` (nenhuma consulta além do KV).
- Para cada chart de `PESOS_CHART` ainda sem linhas em `social_fama_mes` para `alvo`: uma consulta do mês daquele chart (agrupada por `titulo_norm`), créditos, grava fatias (batch) e devolve `chart`. Marca de "chart sem dado no mês" = linha com `artista_norm = ''`.
- Todos os charts feitos: lê `social_fama_mes` do mês, `social_seguidores_base`, e posts/curtidas/comentários de gente por autor no mês; para cada artista × rede: `extra = posts do artista no mês == 0 && tem perfil naquela rede ? PERDA_SEM_POST : 0`; `ganho = ganhoDaRede(...)·fatorSocial(do mês)`; `passoMensal`; batch de upsert; apaga `social_fama_mes` do mês; grava KV = `alvo` **depois** do batch. Retorna `aplicado`.
- Mês com nenhum chart presente: força `null` → só perda (sem ganho), não zera.
- Máximo 10 consultas por chamada; nunca lança (erro vai para `console.error`).

- [ ] **Step 1: Write the failing tests** (fakeD1 + KV falso)
  - chave desligada → `nada`, nenhuma consulta D1
  - KV `2026-11`, agora em 2026-12-15 → `nada` (dezembro não terminou)
  - KV `2026-11`, agora 2027-01-01 → cinco chamadas devolvem `chart`, a sexta `aplicado`; base de TED sobe se ele teve fatia; KV vira `2026-12`
  - sétima chamada → `nada` (não aplica duas vezes)
  - mês sem nenhum chart → base = `base·(1−PERDA)` (e perda extra se sem post)
  - perfil que postou no mês com engajamento alto ganha mais que o mesmo artista sem post

- [ ] **Step 2: Run** `bash scripts/rodar-testes-isolados.sh scripts/social-seguidores-job.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement** e ligar em `src/server.ts` com `ctx.waitUntil(...)`, log só quando `feito !== "nada"`.

- [ ] **Step 4: Run** the test — PASS; `bash scripts/conferir-tv.sh` e `bunx tsc --noEmit -p .` sem erro novo.

- [ ] **Step 5: Commit** `feat(social): seguidores dos charts crescem todo mês pelo cron`

### Task 5: Admin — prévia, liga/desliga e documentação

**Files:**
- Modify: `backend/src/controllers/adminSocialPesosController.ts` (GET devolve `base`, `fator` por perfil e `chartsLigado`; novo POST `{ chartsLigado: boolean }` grava a config)
- Modify: `src/components/Beta/BlocoPesosSeguidores.tsx` (colunas "Base dos charts" e "Fator"; interruptor "Seguidores pelos charts"; prévia "antes → depois" usa `baseExibida` quando ligado)
- Create: `docs/social-seguidores.md` (o que é, fórmula, como rodar o retroativo, chave, KV `seguidores-charts-mes`, apelidos)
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

1. `bun scripts/seguidores-retroativo.ts --previa` → mostrar ao dono.
2. Aprovado: `--sql /tmp/base.sql`, `bunx wrangler d1 execute CATALOGO_DB --remote --file /tmp/base.sql`, gravar `seguidores-charts-mes`.
3. Dono liga o interruptor no admin. Revisão final do branch antes de pedir para juntar ao main.
