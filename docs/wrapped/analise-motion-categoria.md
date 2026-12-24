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

## 3. A transição é um card que estoura e sai, não um deslize

Referência B, quadros 38 a 70 (a 60 fps, 0,55 s):

| quadros | o que acontece |
|---|---|
| 38–50 | a tela do Chernobyl **cresce continuamente**; o título desce junto |
| 50–55 | ela já estourou as bordas; o título fica grande e sai por baixo |
| **56–61** | ela **sai por cima**, em escala grande e **visivelmente borrada**, enquanto a do Knight Fall **entra por baixo**, menor, crescendo |
| 62–70 | o Knight Fall assenta; o Chernobyl termina de sair |

Três coisas que eu tinha errado:

**A cena nunca está parada.** O zoom corre o tempo todo, devagar. É por isso
que a referência mede movimento 0,95 e 72 % de "quadros parados" ao mesmo
tempo: parado por quadro, nunca parado no total. O meu modelo entrava, assentava
e congelava — o que dá exatamente o oposto: picos na entrada e nada depois.

**As duas telas coexistem.** Por seis quadros, a que sai e a que entra estão na
tela juntas, em escalas diferentes. Não há um instante em que só uma esteja
visível. É o que faz parecer navegação, e não slide.

**Há borrão de movimento.** Os quadros 56–61 estão nitidamente borrados — não é
compressão, é borrão de movimento aplicado de propósito à tela que sai.

## 4. O que isto muda no nosso modelo

| eu tinha feito | o que a referência faz |
|---|---|
| borda `1px solid var(--wrapped-linha)` | sombra + fio claro de 2 px + sombra, com o fio tomando a cor do fundo |
| card opaco sobre o palco | vidro fosco: `backdrop-filter: blur()`, achatando o contraste de trás |
| raio 18 px | raio de 3,9 % da largura — 75 px em 1920 |
| entra, assenta, congela | zoom lento e contínuo durante a cena inteira |
| cada posição isolada, deslize de 12 quadros | as duas posições coexistem; a que sai cresce, borra e sobe |
| nenhum borrão | borrão de movimento na tela que sai |
