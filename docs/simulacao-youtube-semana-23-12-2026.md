# Simulação do YouTube — semana de 23/12/2026 (valor retroativo para inserir na fórmula)

Pedido do dono em 30/12/2026: *"preciso que você me traga uma simulação da semana
anterior do youtube pra que eu insira manualmente na fórmula"*. Nada foi gravado em
planilha nenhuma: isto é só a conta, para você digitar o valor onde quiser.

## O que faltou, e por quê

Quando um clipe estreia, a música começa a pontuar no YouTube. O clipe foi publicado,
mas a semana do vídeo nunca entrou em `EDIÇÃO CHARTS!G` ("WEEKS VIDEO") — nenhum caminho
do app escrevia essa coluna até 29/12/2026 (corrigido no commit `47c6a4f`). Resultado:
**quatro músicas com clipe publicado ficaram sem nenhum valor de YouTube na semana de
23/12**, embora estejam normalmente no Spotify, Apple, Digital Sales e Billboard.

| Música | Clipe publicado | Spotify em 23/12 | YouTube em 23/12 |
|---|---|---|---|
| Clara Kant - thorns | 17/12/2026 | 76.431.951 | **vazio** |
| Ashley Spring - Clean | 02/12/2026 | 7.956.484 | **vazio** |
| TED - speakers | 17/12/2026 | 4.219.808 | **vazio** |
| TED - told you so | 21/12/2026 | 3.813.667 | **vazio** |

## Como o valor foi estimado

Não inventei proporção: medi a sua própria série. Peguei **todas as 35 estreias de clipe
no chart YOUTUBE desde 30/09/2026** (`chart_semana`, `semanas = 1`) e comparei cada uma
com o Spotify da mesma semana.

Duas coisas apareceram:

1. **Houve uma virada de regime.** Até 23/09/2026 a razão YouTube/Spotify numa estreia
   ficava em 0,52–0,78. De 30/09 em diante ela caiu e estabilizou. Por isso só usei de
   30/09/2026 para cá — usar o ano inteiro inflaria tudo.
2. **A razão depende do tamanho da música**, porque música pequena tem piso de views:

| Faixa de Spotify na semana | Estreias | Razão mediana | Menor | Maior |
|---|---|---|---|---|
| 85 milhões ou mais | 16 | 0,3209 | 0,2909 | 0,3691 |
| 30 a 85 milhões | 12 | **0,3536** | 0,2966 | 0,4328 |
| abaixo de 30 milhões | 7 | **0,3715** | 0,2951 | 0,4360 |

Comparáveis diretos da mesma semana de 23/12, todos estreia de clipe: Kyeh - CLOSE
(0,3166), Anníbal Páris - L'au-delà (0,3160), Marco - One Road (0,3735).

## Os valores (é isto que vai na fórmula)

| Música | Valor estipulado | Faixa aceitável (mínimo – máximo das estreias) |
|---|---|---|
| **Clara Kant - thorns** | **27.027.132** | 22.670.210 – 33.077.637 |
| Ashley Spring - Clean | 2.955.833 | 2.347.990 – 3.469.031 |
| TED - speakers | 1.567.658 | 1.245.282 – 1.839.838 |
| TED - told you so | 1.416.777 | 1.125.428 – 1.662.761 |

Se quiser um número redondo para digitar: **27.000.000** para *thorns*, **3.000.000**
para *Clean*, **1.550.000** para *speakers* e **1.400.000** para *told you so*. Todos
caem dentro da faixa.

As quatro entram no chart com folga: o corte da posição 100 em 23/12 foi 317.286.

## Onde cada uma entraria no chart de 23/12

Com as quatro inseridas de uma vez (o resto desce na mesma proporção):

| Pos. | Valor YouTube | Música |
|---:|---:|---|
| 13 | 27.303.280 | Anníbal Páris - L'au-delà |
| **14** | **27.027.132** | **Clara Kant - thorns — ENTRA (NEW)** |
| 15 | 24.213.111 | Sebastian - Don't Look Back In Anger |
| … | | |
| 24 | 3.866.945 | Max Gorghan - Alchimia (feat. Samantha Cooper) |
| **25** | **2.955.833** | **Ashley Spring - Clean — ENTRA (NEW)** |
| 26 | 2.334.247 | Anníbal Páris - Bad Friend |
| 27 | 1.765.201 | Brida - Bastarda [FunkItaliaRemix] |
| 28 | 1.581.072 | Samantha Cooper - FUCKED UP |
| **29** | **1.567.658** | **TED - speakers — ENTRA (NEW)** |
| 30 | 1.488.917 | Alexxa Hills - Dance Till You Die |
| **31** | **1.416.777** | **TED - told you so — ENTRA (NEW)** |
| 32 | 1.322.060 | Max Gorghan - Follia |

Sem as quatro, o chart publicado de 23/12 tem Sebastian na 14, Anníbal - Bad Friend na
24, Brida na 25, Samantha na 26, Alexxa na 27 e Max - Follia na 28.

## A semana do vídeo (coluna G de EDIÇÃO CHARTS)

Para a contagem bater daqui para frente, junto do valor do YouTube:

| Música | WEEKS VIDEO hoje | Deveria ser em 30/12 |
|---|---|---|
| Clara Kant - thorns | 1 | **2** |
| Ashley Spring - Clean | vazio | **5** (clipe de 02/12) |
| TED - speakers | vazio | **2** |
| TED - told you so | vazio | **2** |

`/api/gestao/admin/conferir-semana-video?reparar=1&retroativo=1` grava essas semanas
sozinho (só onde a célula está vazia — a 1 do *thorns* você troca por 2 à mão, porque o
app nunca sobrescreve semana já contada). Daqui para frente a semana 1 entra sozinha ao
publicar, pelos três caminhos (app, fila da Empire TV, fila do Wrapped).

## A regra geral (serve para qualquer semana, não só esta)

Medindo o top 30 inteiro do chart de 23/12 (estreia e não-estreia juntas), a razão
YouTube ÷ Spotify da mesma semana fica em **0,35 de mediana** (0,29 a 0,43 na prática,
n = 29). Ou seja: **o YouTube de uma música é cerca de um terço do Spotify dela na mesma
semana.** Com a faixa por tamanho:

- Spotify de 85 milhões para cima: **× 0,32**
- de 30 a 85 milhões: **× 0,35**
- abaixo de 30 milhões: **× 0,37**

É só isso. Com o Spotify da semana na mão, dá para estipular o YouTube de qualquer música
sem precisar de mim.

## Semana 2 do thorns (chart de 30/12, o de hoje)

Como *thorns* deveria ter estreado em 23/12, o chart de hoje é a **semana 2** do vídeo
dela. O crescimento de semana 1 para semana 2 não tem padrão útil (medi: de 0,19× a 25×,
porque segue a curva da própria música, não um decaimento fixo), então o caminho certo é
o mesmo de cima: aplicar a razão ao Spotify de 30/12 quando ele sair.

Para referência, com o Spotify parado no mesmo patamar de 23/12 (76,4 milhões), a semana 2
ficaria por volta de **27 a 29 milhões**. Se o Spotify subir para ~85 milhões, 30 a 32
milhões. O comparável mais próximo é *TED - oliver*, que fez 59,6 milhões na estreia e
75,5 milhões na semana 2 (× 1,27).
