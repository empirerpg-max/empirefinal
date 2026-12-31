# D1: 6,75 M de linhas lidas por dia — investigação, proposta e solução

**Data:** 30/12/2026
**Gatilho:** terceira vez. A Cloudflare bloqueou as leituras do D1 às ~17h30
(horário de Brasília) e o app ficou sem catálogo até 21h (00:00 UTC), quando o
teto diário de 5.000.000 de linhas lidas do plano gratuito reinicia.

---

## 1. O que o limite cobra (e o que o app media)

O plano gratuito do D1 cobra **linhas LIDAS**, não consultas. Uma consulta que
devolve 10 linhas mas varre 1.000 custa 1.000.

Histórico medido:

| Quando | Linhas lidas/dia | Situação |
|---|---|---|
| 27/11/2026 | ~1,0 M (20% do teto) | depois da "etapa 1" de redução |
| 22/12/2026 | 6,49 M | **estourou** ("sem causa visível") |
| 30/12/2026 | 6,75 M | **estourou** (este caso) |

## 2. Por que ninguém viu chegando (a causa da causa)

Existem dois medidores no app, e **nenhum dos dois cobre o que o limite cobra**:

1. `backend/src/services/medidorCusto.ts` conta **viagens** ao D1 (quantas
   consultas), não linhas. Uma consulta de 1.000 linhas conta igual a uma de 1.
2. `backend/src/services/sentinelaD1.ts` conta linhas de verdade
   (`meta.rows_read`) e grava em `d1_leitura_pesada`, mas só registra o pedido
   **que sozinho passar de 25.000 linhas** (`LIMIAR_PEDIDO`). Está ligada em
   `/api` e no cron desde 22/12.

O consumo real deste app **não é feito de pedidos gigantes**. É feito de muitos
pedidos de ~1.000 a ~3.000 linhas — 8 a 25 vezes ABAIXO do limiar. A sentinela
foi construída depois do caso de 22/12 para dar nome ao próximo pico e **não
registrou nada**, porque o pico não tem a forma que ela procura.

> É o mesmo erro da catraca do medidor da sala, achado hoje de manhã: a
> verificação existia, rodava e passava, porque media outra coisa. Aprendizado
> 14 de `docs/superpowers/proximos-passos.md`.

Agravante: **nada no app lê a tabela `d1_leitura_pesada`**. Não existe rota nem
tela. Mesmo quando ela registra, só se enxerga consultando o D1 na mão — o que
custa mais leitura.

## 3. De onde vêm as linhas (achado no código)

Todos os caminhos abaixo leem **tabela inteira** e são protegidos apenas por
**cache por isolate** (memória de uma instância do Worker). No Cloudflare, cada
pedido pode cair num isolate novo e frio: esse cache não limita nada de forma
garantida — é sorte, não teto.

| Caminho | O que lê | Linhas por falha de cache | Cache |
|---|---|---|---|
| `musicasDoD1OuPlanilha()` (`empirePlayController.ts:130`) | `SELECT * FROM musicas` | ~1.000 | 60 s, por isolate |
| `readMusicasFromD1()` **direto** (busca, `:2605`, outros) | `SELECT * FROM musicas` | ~1.000 | **nenhum** |
| `obterIndiceBusca()` (`buscaController.ts:74`) | músicas + clipes + álbuns + artistas | ~2.000 a 3.000 | 60 s, por isolate |
| Feed do Empire Social (`socialDbService.ts:1359`) | todos os posts, sem `LIMIT` | ~1 por post, mais subconsultas | nenhum |
| `lerD1(id, aba, "A:ZZ")` (`planilhaVirtualD1.ts:232`) | a aba inteira do catálogo | milhares | depende do chamador |

Aritmética que fecha a conta sem precisar de mais nada: **7.000 leituras de
catálogo por dia × 1.000 linhas = 7 M**. 7.000 leituras/dia é pouco para um app
com dezenas de jogadores ativos, telas que recarregam e um cache que falha
sempre que o isolate é novo. Nenhuma delas chega perto de 25.000 linhas, então
nenhuma aparece na sentinela.

**Não é um culpado único.** É o desenho: ler tabela inteira e confiar em cache
de isolate.

## 4. O que NÃO é a causa (verificado, não suposto)

- **Não é o cron de 10 min por si só.** As duas rodadas (`*/10` e `2-59/10`)
  usam consultas com `WHERE` indexado ou tabelas pequenas
  (`seguidoresChartsJob.ts`, `socialNpcJob.ts`). Uma exceção pequena:
  `SELECT ... FROM social_seguidores_base` sem filtro.
- **Não são as conferências de IA desta sessão rodando em produção.** O ramo
  `claude/amazing-pascal-3tww0m` não está no `main`, e o servidor de teste local
  roda `wrangler dev --local` (D1 em disco, nesta máquina).
- **Contribuíram, sim, 18 consultas manuais** feitas por mim no D1 de produção
  entre 10h48 e 11h35 (BRT) de 30/12, três delas com `LIKE '%...%'`, que varrem
  a tabela inteira. Custo estimado: centenas de milhares de linhas. Não explica
  o pico de 1,4 M das ~15h, quatro horas depois da última.
- **Não é `.first()`/`.raw()` fugindo da sentinela.** O app não usa nenhum dos
  dois.

## 5. Proposta (do mais barato e seguro para o mais invasivo)

### A. Enxergar — pré-requisito de tudo (risco: nenhum)

1. **Sentinela passa a somar TODO pedido, não só o que passa de 25.000.** Um
   acumulador por rota na memória do isolate, descarregado no D1 em UMA gravação
   em lote a cada N segundos (ou no fim da vida do isolate, pelo `waitUntil`).
   Gravação é o teto folgado (100 mil/dia); o que acaba é leitura.
2. **Rota de admin para ler `d1_leitura_pesada`** (`/api/gestao/admin/d1-leitura`,
   dia + top rotas + top consultas). Hoje a prova existe e ninguém alcança.
3. **Aviso antes do bloqueio**: quando o total do dia passar de 60% do teto, uma
   linha em LOGS. Chegar no limite não pode mais ser descoberto por e-mail da
   Cloudflare depois que o app já caiu.

### B. Cortar o grosso (risco: baixo, mexe no caminho do catálogo)

4. **Etapa 2 de novembro, nunca feita**: a "foto" do catálogo de músicas vai
   para o **KV**, que é compartilhado por todos os isolates, em vez de ser
   relida do D1 a cada isolate frio. Está desenhada em
   `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`, seção 5,
   com economia estimada de **~1,36 M linhas/dia**. Era o item "aguardando o
   usuário entender e aprovar".
5. **Tapar as chamadas sem cache nenhum**: `readMusicasFromD1()` chamado direto
   passa pelo mesmo caminho com cache.
6. **Feed do Social com `LIMIT`**: a tela consome tudo hoje; passar a paginar
   (ou ao menos limitar ao que cabe na primeira tela) corta o custo por abertura.

### C. Não repetir (risco: nenhum)

7. **Catraca**: um teste que falha se um caminho quente ganhar uma leitura de
   tabela inteira nova — a lista de consultas sem `WHERE`/`LIMIT` em serviços não
   administrativos vira um número que só pode cair, como
   `scripts/cor-sem-token.ts`.
8. **Regra permanente no `CLAUDE.md`**: toda consulta nova em caminho de usuário
   declara quantas linhas lê no pior caso; tabela inteira só com cache
   compartilhado (KV), nunca com cache de isolate.

## 6. O que foi feito (30/12, mesmo dia)

- **A1, A2, A3** (commit `9c48bff`): conta do dia por rota na sentinela, rota
  `GET /api/gestao/admin/d1-leitura` e aviso em LOGS a 60% do teto.
- **B4** — a foto do catálogo no KV (`services/fotoCatalogoKv.ts`): o catálogo
  lê a foto antes do D1; só o cron de 10 min a gera (≤ 144 gravações/dia);
  gravar música a invalida na hora, então edição não espera o cron; foto velha
  (30 min) ou vazia é ignorada, e aí o D1 responde como sempre — o pior caso
  desta mudança é o comportamento de antes.
- **B5** — a busca montava o índice com `readMusicasFromD1()` chamado direto,
  fora de qualquer cache; passa pelo mesmo caminho.
- **C7** — catraca `scripts/d1-leitura-tabela-inteira.test.ts`: 42 leituras de
  tabela inteira hoje em caminho de usuário, e o número só pode cair. Conferida
  contra uma leitura nova (reprovou com 43) e contra o código de hoje (passou).
- **C8** — regra permanente no `CLAUDE.md`.

- **B6** — o Social: a paginação dos posts já existia (20 por página, rolagem
  infinita, cursor keyset). O que ninguém tinha visto é que **cada página
  relia a tabela de PERFIS inteira** só para pôr o @ e a fotinha em uns poucos
  autores. Agora `lerPerfisDosAutores` busca só os perfis dos autores daquela
  página, pelo índice `idx_social_perfil_norm`. **Medido** (200 perfis, 5
  rolagens de 20 posts): 1.000 → 100 linhas de perfil, **90% a menos**. A
  resposta é idêntica — o jogador continua vendo @ e fotinha em todo post,
  inclusive de artista com um post só e de autor que só aparece numa página
  lá na frente. Os comentários não leem perfis (nada a corrigir lá) e visitar
  um perfil já era `WHERE ... LIMIT 1`.

**Lição que se repete**: filtrar só economiza linha se houver índice para o
filtro — sem índice o D1 varre a tabela igual e a economia é imaginária. Por
isso a catraca do Social confere o plano da consulta (`EXPLAIN QUERY PLAN`
precisa dizer SEARCH, nunca SCAN), não só que o `WHERE` existe.

**Não foi feito**: a lista de perfis do diretório (`SELECT_PERFIL_COM_CONTADOR`
sem `WHERE`, uma vez por abertura de tela, não por rolagem) — candidata à foto
no KV, como o catálogo.

## 7. Decisão para o dono

O item **A** eu faço agora: não muda comportamento nenhum, só passa a enxergar.
O item **B.4** é o que corta milhões por dia, mas mexe no caminho do catálogo
(era exatamente o que ficou esperando aprovação em novembro).

Observação honesta: mesmo com tudo isso, o app está num plano cujo teto diário
é 5 M de linhas. O plano Workers pago (US$ 5/mês) dá 25 bilhões. As correções
valem por si — elas deixam o app mais rápido e mais barato — mas a decisão de
continuar no gratuito é uma aposta que vai ser cobrada de novo no próximo
evento grande.
