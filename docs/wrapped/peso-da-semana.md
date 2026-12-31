# O peso da semana — por que somar valor absoluto premia a data, não o feito

Análise pedida pelo dono: *"preciso que os resultados sejam todos baseados em
realidade (...) mas que quando preciso, analise o peso da semana"*. Ele já tinha
dado o diagnóstico antes, sobre o Hot 100: *"se somar ponto, fica injusto, pq tem
semana que os cálculos mudaram, o melhor pra hot 100 é sempre posição"*. Esta
página mede o tamanho do problema nos charts de volume, onde a apuração ainda
soma valor absoluto.

## O tamanho do problema

Quanto valeu o **nº 1** de cada chart, do mínimo ao máximo do ano:

| chart | nº 1 mais fraco | nº 1 mais forte | razão | 1º trim. → 4º trim. |
|---|---|---|---|---|
| Billboard Hot 100 | 32 pts | 2.250 pts | **70×** | 0,86× |
| Spotify | 10,1 mi | 499,7 mi | **49×** | 0,97× |
| Apple Music | 993 mil | 47,7 mi | **48×** | 1,12× |
| YouTube | 6,6 mi | 300,2 mi | **45×** | 0,53× |
| Digital Sales | 107,7 mil | 5,2 mi | **48×** | 0,76× |
| Billboard 200 | 2.703 | 3.261.109 | **1.206×** | 1,27× |

Não é uma curva suave: o Spotify teve um **buraco de sete semanas** entre 19/05 e
07/07, em que o nº 1 fez de 10 a 28 milhões, contra 400–500 milhões em
fevereiro e março. Quem foi nº 1 em fevereiro levou quarenta e cinco vezes mais
unidades do que quem foi nº 1 em junho **pelo mesmo feito**. O YouTube terminou o
ano valendo metade do que valia no começo.

Somar o ano inteiro em valor absoluto, portanto, não mede quem foi mais ouvido:
mede **quem teve a sorte de estourar na época em que a régua era grande**.

## O que muda se o critério for a fatia da semana

"Fatia" = valor da música ÷ total daquela semana no chart. Somada no ano, diz
quantas semanas de chart inteiro a música valeu.

### Spotify

| # | por valor absoluto (hoje) | pela fatia da semana |
|---|---|---|
| 1 | EVA - Hot Lens 70mm — 3,48 bi | **Rose Thompson - Marilyn Monroe** — 1,45 |
| 2 | Rose Thompson - Marilyn Monroe — 2,58 bi | EVA - Hot Lens 70mm — 1,44 |
| 3 | TED - Prize of the Year — 2,57 bi | TED - Prize of the Year — 1,21 |
| 4 | Anníbal Páris - Bad Friend — 1,67 bi | **Paul Carter - Lion's Den** — 1,13 *(era #24)* |
| 5 | Rayna & Paul Carter - Kids Are Alright — 1,61 bi | **Alexxa Hills - deal with it** — 1,07 *(era #25)* |
| 6 | Samantha Cooper - CURSED BLESSED — 1,59 bi | **Raven - RELIC** — 0,99 *(era #19)* |

A virada no topo é de 1,45 contra 1,44 — um empate técnico entre a *Marilyn* e o
*Hot Lens*. Mas três músicas saltam vinte posições: *Lion's Den*, *deal with it* e
*RELIC* foram grandes **dentro do buraco**, quando o chart inteiro valia pouco.
Pela régua de hoje elas quase somem; pela fatia, disputam o pódio. No YouTube o
efeito é o mesmo (*Lion's Den* sai de #20 para #3).

### Billboard 200

| # | por valor absoluto | pela fatia da semana |
|---|---|---|
| 1 | Max Gorghan - FOLLIA — 2.350.888 | **Paul Carter - Judas's Last Words** — 3,76 |
| 2 | Rayna - Lasso — 2.185.374 | Rayna - Lasso — 3,00 |
| 3 | Paul Carter - Judas's Last Words — 2.040.822 | **Raven - Losing is the new Winning!** — 2,67 *(era #13)* |

(O absoluto acima já exclui a Jessica Johnson, banida.)

## A fatia não resolve — testei

A primeira ideia era normalizar pela fatia da semana (valor ÷ total do chart
naquela semana). Medindo a fatia do nº 1 de cada semana:

| chart | fatia do nº 1: mínima | máxima | razão |
|---|---|---|---|
| Spotify | 3,1% | 26,2% | **8,4×** |
| Apple Music | 2,1% | 29,7% | **14,1×** |
| YouTube | 3,1% | 29,8% | **9,6×** |
| Digital Sales | 2,9% | 20,1% | **7,0×** |
| Billboard 200 | 11,4% | 83,9% | **7,4×** |

A fatia corrige de 49× para 8×, mas não zera: **não é só a escala que muda, é a
concentração**. Em algumas semanas o nº 1 leva 3% do chart; em outras, 26%. Ser
nº 1 numa semana concentrada continua valendo oito vezes mais do que numa semana
espalhada. A fatia é menos injusta, não justa.

## A única medida imune: a posição

Posição 1 é posição 1 em qualquer semana — não depende de escala nem de
concentração. É exatamente o critério que o dono já escolheu para o Hot 100, e é
o que a Billboard usa quando a régua não é confiável (o *inverse point system*,
em que cada semana no chart vale pontos pela colocação; foi o método do Year-End
do Hot 100 até 1991 e segue em uso em paradas como Dance Club Songs e Social 50).

Aplicando aos charts de volume o mesmo `pontosDaCorrida` do Hot 100:

### Spotify, os três métodos lado a lado

| # | valor absoluto | fatia da semana | **pontos de posição** |
|---|---|---|---|
| 1 | EVA - Hot Lens 70mm | Rose Thompson - Marilyn Monroe | **TED - Prize of the Year** — 1.790 |
| 2 | Rose Thompson - Marilyn Monroe | EVA - Hot Lens 70mm | EVA - Hot Lens 70mm — 1.690 |
| 3 | TED - Prize of the Year | TED - Prize of the Year | Rose Thompson - Marilyn Monroe — 1.680 |
| 4 | Anníbal Páris - Bad Friend | Paul Carter - Lion's Den | Raven - RELIC — 1.260 *(era #18)* |
| 5 | Rayna & Paul Carter - Kids Are Alright | Alexxa Hills - deal with it | Rayna & Paul Carter - Kids Are Alright |
| 6 | Samantha Cooper - CURSED BLESSED | Raven - RELIC | Paul Carter - Lion's Den — 1.220 *(era #23)* |

**Os três métodos concordam sobre quem são os três grandes do ano** e discordam só
da ordem entre eles — o topo é robusto. Do quarto lugar em diante, a fatia e a
posição concordam (sobem *Lion's Den* e *RELIC*) e o **absoluto é o método
desviante**. No YouTube acontece o mesmo.

E a posição devolve um número que a cerimônia consegue anunciar: *Prize of the
Year* não é "2,57 bilhões de streams", é **49 semanas no chart, 24 delas no top 10,
3 em primeiro**.

## Decisão

**Pontos de posição passam a ordenar todas as categorias de obra e de artista, nos
seis charts, com o volume aparecendo ao lado no card.**

Mas isso cria um problema de nome: "Música **Mais Ouvida** do Spotify" ordenada por
posição é mentira — o nome promete volume. Por isso, junto com a mudança de
critério:

1. As famílias por chart passam a se chamar **"Música/Álbum/Artista do Spotify no
   Ano"** (e equivalentes), que é o que elas passam a medir.
2. Entra uma família nova e barata, **"Maior Volume do Ano"**, uma por chart,
   ordenada por valor absoluto — é lá que o *Hot Lens 70mm* ganha com os seus 3,48
   bilhões, e é onde o número grande deve brilhar. A categoria fica honesta: ela
   mede volume bruto e diz isso no nome.

Fica em 21 famílias (12 por posição + 5 de volume + 4 de presença), cada uma
medindo o que o nome dela promete.

### O caso que essa decisão sacrifica

No Billboard 200 por posição, o **FOLLIA sai do top 10** — ele foi o segundo em
volume (2.350.888) porque vendeu muito em poucas semanas, enquanto
*HollyWouldn't* (1º por posição, 2.180 pontos) ficou as 49 semanas com 25 delas no
top 10. É a tensão real entre pico e permanência, e não há critério que premie os
dois. Com a família "Maior Volume do Ano" o FOLLIA continua ganhando um prêmio —
o do pico, que é o mérito dele.

## Achado colateral: duas semanas duplicadas no arquivo

**18/03/2026 e 14/04/2026 vêm duplicadas inteiras** no arquivo de charts: 200
linhas em vez de 100, cada posição repetida com valores idênticos. A apuração não
é afetada, porque deduplica por (chart, data, posição) e conta a primeira — e é
por isso que `scripts/wrapped-apuracao.test.ts` trava esse caso. Mas qualquer
contagem feita direto no arquivo, sem deduplicar, dobra essas duas semanas. Vale
corrigir na origem.
