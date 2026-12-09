# Orçamento diário do D1 e das requisições (plano gratuito) — análise

Data: 2026-11-27 · Base: código da branch `claude/nice-euler-1yslj3` (com a
`main` até `e5cbbcd`), o design `2026-11-26-d1-rows-read-reducao-design.md`
(números reais do painel em 25/11) e os recursos novos do Beta e da sala da TV.

## Limites que importam (Cloudflare, plano gratuito, por dia)

| Recurso | Limite | O que acontece ao passar |
|---|---|---|
| D1: linhas lidas | 5.000.000 | todas as consultas ao D1 falham até 00:00 UTC |
| D1: linhas gravadas | 100.000 | gravações falham até 00:00 UTC |
| Workers: requisições | 100.000 | o app inteiro dá erro até 00:00 UTC |
| KV: leituras / gravações | 100.000 / 1.000 | — |

Arquivos estáticos (JS, CSS, imagens do app) **não** contam nas requisições.
O vídeo do player do app vem direto da Kick: **não conta** em nada.

## 1. Onde estamos

- Em 25/11: **76% das leituras** (~3,8 M/dia). O top 10 somava ~4,5 M.
- Etapa 1 da redução (já na `main`: ticker, cron de vídeos 1×/hora, datas
  dos Charts): previsão de **~1,5 M/dia (30%)**. **Conferir no painel**
  (D1 › Métricas e Consultas) se caiu mesmo; daqui não dá para ler o painel.
- O que ainda pesa (etapa 2, ainda não feita):

| Consulta | Linhas/dia | Por quê |
|---|---|---|
| `SELECT * FROM musicas` (Catálogo) | ~560 mil | lê a tabela inteira (~1.000 músicas) a cada abertura do Catálogo, sem cache |
| catálogo dos Charts (`musicas`) | ~430 mil | idem, para cruzar os charts |
| semana por país (`chart_semana`) | ~375 mil | lê a semana inteira por chamada |
| cron de likes de vídeo | ~170 mil | recalcula todos os vídeos a cada 10 min |

## 2. Encontrado e corrigido agora (sala da TV, desta branch)

| Problema | Custo antes | Correção | Custo depois |
|---|---|---|---|
| O círculo "Sua participação" de **cada pessoa** lia a presença da **sala inteira** a cada 60 s | 200 pessoas × 2 h: **~4,8 M linhas** (quase o limite do dia num evento só) | lê só a linha da pessoa (busca pela chave) | ~50 mil linhas |
| Aba Participantes aberta: sala inteira a cada 30 s | 20 pessoas com a aba aberta × 2 h: ~1 M | a cada 60 s | ~480 mil (só se 20 pessoas ficarem 2 h na aba) |
| Aba Enquetes aberta atualizava a cada 5 s **mesmo sem enquete aberta** | 720 pedidos/hora por pessoa | a cada 5 s **só com enquete aberta**; enquete nova chega pelo aviso do chat | 0 fora das enquetes |

## 3. Conta de um dia típico (depois das correções)

Cenário: **500 jogadores ativos/dia** e **1 transmissão de 2 h com 200
pessoas** e 3 enquetes de 5 min.

**Leituras do D1**

| Fonte | Linhas/dia |
|---|---|
| Base atual (depois da etapa 1, a confirmar no painel) | ~1.500.000 |
| Sala: círculo (200 × 120 min × ~2 linhas) | ~50.000 |
| Sala: aba Participantes (estimativa: 10 pessoas × 2 h) | ~240.000 |
| Sala: enquetes (100 pessoas com a enquete na tela × 3 × 5 min × 12/min × ~3 linhas) | ~54.000 |
| Processamento da participação (1×, sala inteira) | ~200 |
| Beta: chart run e perfil do artista (mesma consulta de hoje) | 0 a mais |
| Beta: ouvintes mensais e ranking do mês (planilha mensal, não D1) | 0 |
| Beta: "Uso do app" (tela do admin, tabela somada) | < 5.000 |
| **Total** | **~1,85 M (37%)** |

**Gravações do D1**

| Fonte | Linhas/dia |
|---|---|
| Espelho das planilhas e ações do app (hoje) | a conferir no painel |
| Sala: presença (200 × 1 a cada 5 min × 2 h) | ~4.800 |
| Sala: votos (200 × 3 enquetes × 2 linhas) | ~1.200 |
| Beta: "Uso do app" (500 × ~60) | ~30.000 |
| **Total do que é novo** | **~36.000 (36% das 100 mil)** |

O "Uso do app" é o maior gasto novo de gravações. Já está previsto no design
(6.15): passar a enviar a cada 5 min ou amostrar 50% se passar de ~1.500
ativos/dia. **Recomendação:** começar com envio a cada 5 min. Gasta metade e
a tela do admin continua igual.

## 4. O risco maior não é o D1: são as requisições do Worker

Cada pessoa **dentro da sala** faz por minuto:

| Pedido | Por minuto | Desde |
|---|---|---|
| Grade da TV (`/api/tv/programas`) | 5 | já existia |
| "Está ao vivo?" na Kick (função do servidor) | 5 | já existia |
| Enquete antiga da planilha (`EnqueteBanner`) | 3 | já existia |
| Círculo de participação | 1 | novo (substitui o heartbeat de 30 s: −1/min) |
| Presença (envio a cada 5 min) | 0,2 | novo |
| Enquetes do chat (só com enquete aberta e na tela) | 12 | novo, só nesses minutos |

**~14 pedidos/min por pessoa** (antes desta branch eram ~17). Para uma
transmissão de 2 h:

| Pessoas na sala | Pedidos no evento | % das 100 mil/dia |
|---|---|---|
| 50 | ~84 mil | 84% |
| 100 | ~168 mil | **passa do limite** |
| 200 | ~336 mil | **passa do limite** |

Se as transmissões já passam de ~60 pessoas por 2 h, o limite diário de
requisições do Worker é o primeiro a estourar, com ou sem o Beta.
**Conferir no painel:** Workers › tanstack-start-app › Métricas ›
Requisições, no dia de um evento.

### Como reduzir sem perder fluidez (recomendado)

1. **Dentro da sala, grade e "ao vivo?" a cada 60 s** em vez de 12 s
   (−8/min por pessoa). O vídeo já toca pelo player; a grade só serve
   para notar mudança de status. Fora da sala (lista da TV), fica em 12 s.
2. **Desligar o `EnqueteBanner` antigo** (a enquete da planilha), que foi
   substituído pelas enquetes do chat (−3/min). Antes, confirmar que a aba
   "Enquete" da planilha não é mais usada.
3. **Juntar "grade + ao vivo" num pedido só** (o servidor já sabe os canais):
   −5/min.

4. **Enquetes do chat a cada 10 s** em vez de 5 s, só durante a enquete
   (o placar ainda parece ao vivo).

| Com | Pedidos/min por pessoa | 200 pessoas × 2 h (+ 3 enquetes) |
|---|---|---|
| hoje (branch) | ~14 | ~336 mil |
| 1 + 2 | ~3,2 | ~77 mil + ~18 mil das enquetes ≈ **95 mil** (no limite) |
| 1 + 2 + 3 + 4 | ~2,2 | ~53 mil + ~9 mil ≈ **62 mil** |

Nenhum deles muda o que o jogador vê. Só a grade passa a notar uma mudança
de status dentro da sala em até 60 s, e o placar da enquete se atualiza a
cada 10 s.

Outros pedidos periódicos do app (fora da sala):
- sininho de notificações a cada 60 s (inclusive com o app escondido);
- Charts › Ao vivo a cada 30 s;
- playlists do Catálogo a cada 30 s (só visível).

**Sugestão:** o sininho só com o app visível. É a mesma regra das
playlists.

## 5. Etapa 2 do D1 (quando quiser descer mais)

O D1 não tem cache compartilhado entre pedidos (cada pedido cai numa cópia
nova do Worker), e o cache da Cloudflare não funciona no domínio
`workers.dev`. A saída gratuita é o **KV**:

- O cron de 10 min (ou cada gravação do catálogo) gera **uma "foto" do
  catálogo de músicas** e guarda no KV (≤ 144 gravações/dia, limite 1.000).
- O Catálogo e o cruzamento dos Charts leem a foto do KV (1 leitura de KV)
  em vez de ~1.000 linhas do D1.
- O mesmo vale para a semana por país (2 a 4 MB: não cabe numa linha do D1,
  mas cabe no KV, que aceita até 25 MB por valor).
- Economia: ~1,36 M linhas/dia (de ~37% para ~10%).
- **Nenhuma regra ou cálculo dos charts muda**: só de onde os mesmos dados
  são lidos. Precisa de aprovação, porque mexe no caminho dos Charts.

## 6. Medido no painel (2026-11-27) e decisões

- **D1, linhas lidas:** 1,21 M em ~28 h (26/11 12h → 27/11 16h, horário de
  Brasília). Dá **~1 M/dia, ~20% do limite**: a etapa 1 funcionou (era 76%).
  Picos de ~50–60 mil por intervalo.
- **D1, linhas gravadas:** 2,84 mil no período (~2% do limite). O pico de
  ~1,3 mil no começo é de gravação em lote.
- **Requisições:** o gráfico enviado é o de **arquivos (assets)**, que são
  grátis e ilimitados (~4 mil em 25/11). O que conta no limite é o gráfico
  **"Solicitações" do Worker** (Workers & Pages › tanstack-start-app ›
  Métricas). Mesmo sem ele, o volume de arquivos indica uso moderado. Os
  ajustes da seção 4 foram feitos assim mesmo, para dar folga nos dias de
  evento.
- **Feito (decisão do usuário, "a melhor decisão de economia"):** itens 1 a 4
  da seção 4 (commit `c835e8d`): grade + Kick num pedido; 60 s dentro da
  sala; enquete antiga da planilha desligada; placar a cada 10 s. **De ~14
  para ~2 pedidos por minuto por pessoa** na sala.
- **Pendente:** etapa 2 com KV (seção 5), aguardando o usuário entender e
  aprovar.

## 7. Resumo das decisões pedidas ao usuário (histórico)

1. Conferir no painel da Cloudflare: linhas lidas do D1 (depois da etapa 1)
   e requisições do Worker num dia de transmissão.
2. Aprovar as reduções de requisições da sala (seção 4: itens 1 a 4).
3. Aprovar a etapa 2 do D1 com KV (seção 5).
4. "Uso do app" com envio a cada 5 min desde o início (seção 3).

---

## 8. Fase D — contas depois do desempenho (08/12/2026)

Medido em processo por `scripts/medir-custo-servidor.ts` (gravado em
`scripts/navegador/custo-servidor.json`; `--conferir` reprova piora). Cenário
da seção 3: **500 jogadores ativos/dia**.

### 8.1 Requisições do Worker — o sino

O sino (`/api/notificacoes`) rodava a cada 60 s **em toda tela**, inclusive com
a aba escondida. Agora o intervalo só roda com a aba visível
(`src/lib/intervaloVisivel.ts`).

| | Pedidos/dia do sino | % das 100 mil |
|---|---|---|
| Antes (60 s sempre, 30 min de app aberto por jogador) | 500 × 30 = **15.000** | 15% |
| Depois (só com a aba visível) | ~**5.000** | 5% |

> **Estimativa, não medição:** os 30 min de app aberto por jogador e a fração
> de ~1/3 desse tempo com a aba realmente visível são suposições do cenário,
> não número do painel. O que está medido é que o pedido **deixa de existir**
> com a aba escondida (`src/lib/intervaloVisivel.test.ts`). O número real sai
> do painel da Cloudflare (Workers › Métricas) depois de publicar.

Os carrosséis (banners, pré-save, spotlight) e o `/charts` ganharam a mesma
guarda — não fazem pedido, mas paravam de consumir CPU/bateria escondidos.
Catraca: `scripts/polling-sem-visibilidade.ts` (11 arquivos → 6 congelados).

### 8.2 Gravações de KV — o teto mais apertado (1.000/dia)

Cada chave do cache compartilhado (`backend/src/services/cacheKv.ts`) é
regravada quando o TTL vence **e** alguém pede a rota.

| TTL | Gravações/dia por chave | 7 chaves | 14 chaves |
|---|---|---|---|
| 10 min | 144 | **1.008 — passa** | passa |
| **30 min (adotado)** | **48** | 336 | 672 |

Chaves hoje: `awards:flat-all`, `acervo:<aba>` (2), `forum:comentarios-legado`,
`forum:comentarios-empireplay-legado`, `forum:topicos-empireplay-legado`,
`forum:fotos-por-jogador`, `edicaoCharts:semanas-por-codigo` → **8 chaves,
~384 gravações/dia (38% do teto)**. Sobra folga para dobrar.

Invalidação **não** gasta a mais de forma relevante: ela só acontece na ação
que mudou o dado (admin publicando, jogador trocando a foto), e um `delete` do
KV conta como operação de escrita — por isso a aba `Usuários`, escrita o tempo
todo por motivo que não tem relação com foto, **não** entra no índice
`DERIVADOS_POR_ABA`.

**Regra que sai disto:** TTL mais curto que 30 min precisa recalcular esta
tabela. Quem precisa de dado fresco invalida, não encurta o TTL.

### 8.3 Linhas lidas do D1 — o cache do catálogo

Três rotas (`/api/empire-play/musicas`, `/albuns`, `/playlists`) passaram a ler
o espelho `musicas` (~1.000 linhas) em vez da aba inteira. Sem cache isso
**triplicaria** a consulta mais pesada do app (Global Constraint 4 do plano:
não trocar lento por caro).

| | Linhas lidas/dia |
|---|---|
| Sem cache, 3 rotas × 500 jogadores × 2 aberturas (suposição) | ~3.000.000 (60% das 5M) |
| **Com cache de 60 s por isolate (adotado)** | ~**560.000** (11%) |

O cache é invalidado dentro de `buildMusicaUpsertStatement` — único ponto por
onde todos os caminhos de gravação passam.

### 8.4 Veredito

Nenhum dos três tetos é ultrapassado no cenário de 500 jogadores/dia:
requisições do Worker ~5% só do sino, gravações de KV 38%, linhas do D1 11%
pelo catálogo. **O que ainda pode estourar é o da seção 4** (sala da TV com
mais de ~60 pessoas por 2 h), que não é caminho de leitura e já tem decisão
própria.

### 8.5 Entrega D-III: percepção de velocidade não gasta pedido, gasta bytes

A D-III (esqueleto em vez de miolo branco) **não muda nenhuma conta das seções 8.1 a 8.4**:
não cria pedido, não lê aba, não grava no KV, não toca no D1. O esqueleto desenha com o
que o navegador já tem.

O custo que ela tem é outro, e o plano manda não trocar um problema por outro (Global
Constraint 4): a peça `EsqueletoTela` precisa estar **fora** do `lazy()` da tela — se
estivesse dentro, chegaria junto com o pedaço que ela existe para cobrir, e não cobriria
nada. Fora dele, ela entra no que o navegador baixa antes. Medido com dois builds (com a
peça e com ela devolvendo `null`), somando todo o JS de `dist/tanstack_start_app/assets`:

| | JS do app (minificado, sem gzip) |
|---|---|
| Sem a peça | 8.399.241 bytes |
| **Com a peça (adotado)** | **8.400.299 bytes** |
| **Custo** | **1.058 bytes (0,013%)** |

Mil bytes para tirar ~1 s de tela branca de 11 telas. **Regra que sai disto:** esqueleto de
tela é `div` com token de cor e nada mais — nenhum ícone de biblioteca, nenhum hook,
nenhum import de peça do Catálogo. Peça pesada ali troca branco por app mais lento, e aí a
conta vira negativa.

### 8.6 O que a fase D NÃO mexeu, de propósito

| Tela | Custo medido hoje | Quem resolve |
|---|---|---|
| `/social` (4 rotas) | **5 leituras de aba inteira**, 0 D1 (`SOCIAL_POSTS`, `SOCIAL_PERFIS` ×2, `SOCIAL_NEWS`, `SOCIAL_BANNERS`, todas `A:ZZ`) | **fase 4, entrega E1** (D1 + paginação). A fase D não repete o trabalho dela |
| `/api/busca` | 3 abas por busca digitada | pendência nomeada: precisa de ponto de invalidação no fluxo de publicação, que não existe hoje |
| `Comentarios_Musicas` na rota do tópico | 1 aba por tópico aberto (agora `A:H`, ~90% menos payload) | pendência nomeada: precisa de espelho no D1, do tamanho da migração de álbuns |
