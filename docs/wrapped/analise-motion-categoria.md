# As duas referências de categoria — motion, glass e transições

A primeira leitura que fiz destas duas mediu ritmo, luz e cortes, e com isso
construí um layout genérico: retângulo com borda de um pixel, texto ao lado,
fileira embaixo. O dono apontou, e tinha razão — números agregados não dizem
**o que acontece**. Esta página é o que faltou: as transições quadro a quadro,
o motion, e o vidro.

## 1. O vidro, medido em pixels

Varredura vertical cruzando a borda de cima do card da referência A
(720×720, quadro 60, coluna x=200):

| y | rgb | luz | o que é |
|---|---|---|---|
| 100–127 | `(65, 15, 6)` | 22–25 | o fundo |
| **130** | `(35, 3, 0)` | **9,6** | **1 px escuro** — a sombra de contato |
| **131–132** | `(136, 104, 100)` | **110–115** | **2 px claros** — o fio da borda |
| **133** | `(36, 9, 4)` | **14,4** | **1 px escuro** — a sombra interna |
| 134+ | `(49, 15, 14)` | 22 | o interior |

Três coisas que isso fixa:

**O fio da borda não é branco.** É `rgb(136,104,100)` — branco a cerca de 45%
sobre um fundo escuro e quente, então ele **toma a cor do fundo**. Uma borda
`white/10` fixa, como eu tinha feito, nunca produz isso.

**O fio vem entre duas linhas escuras.** Sombra, luz, sombra: é isso que dá a
impressão de espessura, de que o painel tem um canto físico. Sem as duas
sombras, o fio vira um contorno desenhado.

**O brilho do fio cai conforme desce.** No topo ele mede 110; nas laterais,
menos; embaixo, quase nada. É luz vindo de cima batendo numa quina.

## 2. O interior é vidro fosco, não translucidez

A razão entre a luz do interior e a do fundo logo acima, em cinco colunas:

| x | fundo | interior | razão |
|---|---|---|---|
| 120 | 18,4 | 16,9 | 0,92 |
| 240 | 29,1 | 23,0 | **0,79** |
| 360 | 28,4 | 23,8 | 0,84 |
| 480 | 18,4 | 21,2 | 1,16 |
| 600 | 11,2 | 14,2 | **1,27** |

Se o card fosse um preto translúcido, a razão seria constante e menor que 1 em
toda a largura. Ela não é: onde o fundo é claro, o interior **escurece**
(0,79); onde o fundo é escuro, o interior **clareia** (1,27).

Isso é o que um borrão faz: ele **achata o contraste do que está atrás**. O
card não tem cor própria — ele tem o fundo, misturado consigo mesmo. É
`backdrop-filter: blur()`, e nenhum valor de opacidade reproduz isso.

**Raio do canto**: a borda esquerda vai de x=74 em y=132 a x=46 em y=156 —
raio de cerca de 28 px em 720, ou **3,9 % da largura**. Num quadro de 1920,
são 75 px. O que eu tinha posto: 18 px.

## 3. A transição: a caixa cai passando pela câmera, a próxima já estava atrás

> **Correção de 24/12.** A primeira versão desta seção dizia que a tela "sai por
> cima", que a próxima "entra por baixo" e que "a cena nunca está parada". As
> três coisas estavam erradas: foram lidas em miniaturas de 250 px. O que segue
> foi relido em quadros de 600 px e medido.

Referência B, a 60 fps:

| quadros | o que acontece |
|---|---|
| 37–46 | a caixa começa a crescer e a **descer**; as miniaturas caem primeiro, uma depois da outra |
| 52 | por cima dela aparece a próxima caixa, **já parada lá atrás**, menor e escura |
| 56–66 | a que sai passa pela câmera, borrada na vertical, e some **por baixo** |
| 66–120 | a nova cresce até o lugar; o título sobe por trás de uma borda, depois as miniaturas |
| 147–307 | **parada** (diferença entre quadros abaixo de 0,35) |

Movimento em cinco janelas (37–147, 307–423, 584–646, 668–745, 816–826) e
parada entre elas. Nada de zoom contínuo.

## 4. O que faz as duas não parecerem feitas em série

1. **São feitas de imagem.** A arte enche a caixa e o texto mora em cima dela. O
   nosso modelo tinha uma letra num círculo sobre um vazio preto.
2. **A cor do ambiente sai da imagem em cartaz**, e muda junto com ela.
3. **Algo rompe a borda da caixa.** Na B, a cabeça do personagem.
4. **A fileira de miniaturas cavalga a borda de baixo** (B) e fica na tela o
   tempo todo, com só uma acesa (A).
5. **Tipografia calada**: dois pesos, frases em caixa normal, metadados
   separados por um fio. Sem sobretítulo em maiúsculas espaçadas.

## 5. Como cada coisa virou regra na peça

| referência | na peça |
|---|---|
| arte enchendo a caixa | o clipe do catálogo, cortado por `scripts/cortar-clipes.ts` |
| cor do ambiente | o próprio quadro do clipe, borrado no corte |
| cabeça rompendo a borda | o número da posição, meio fora da caixa |
| miniaturas na borda | caixinhas que nascem fechadas e abrem na vez de cada uma |
| caixa que cai pela câmera | `aQueSai` e `aQueEntra`, em `motion.ts` |
| vidro | `fioDeVidro` por cima do conteúdo, `fundoDeVidro` por trás |

**O que não foi copiado:** na referência o personagem é recortado do fundo e
salta para fora da caixa. Fazer isso com clipe em movimento exige recorte quadro
a quadro.
