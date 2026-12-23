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

## Recomendação

**Usar a fatia da semana como critério das categorias "do Ano" nos cinco charts
de volume, e mostrar o número absoluto ao lado, como informação.**

O motivo é o mesmo que o dono deu para o Hot 100: um prêmio precisa comparar
feitos comparáveis, e uma variação de 49× na régua entre uma semana e outra não é
desempenho, é mudança de medida. Pela fatia, dominar o chart vale o mesmo em
fevereiro e em junho.

O custo de adotar: o número que aparece no palco deixa de ser "3,48 bilhões de
streams" e passa a ser uma fração — por isso a recomendação é **mostrar os dois**,
com o absoluto no card e a fatia decidindo a ordem.

O custo de não adotar: *Lion's Den*, *deal with it* e *RELIC* ficam fora do top 10
de Spotify e YouTube por terem estourado no mês errado, e a cerimônia premia o
calendário.

Não implementado ainda — muda quem ganha cinco categorias, então é decisão do
dono.

## Achado colateral: duas semanas duplicadas no arquivo

**18/03/2026 e 14/04/2026 vêm duplicadas inteiras** no arquivo de charts: 200
linhas em vez de 100, cada posição repetida com valores idênticos. A apuração não
é afetada, porque deduplica por (chart, data, posição) e conta a primeira — e é
por isso que `scripts/wrapped-apuracao.test.ts` trava esse caso. Mas qualquer
contagem feita direto no arquivo, sem deduplicar, dobra essas duas semanas. Vale
corrigir na origem.
