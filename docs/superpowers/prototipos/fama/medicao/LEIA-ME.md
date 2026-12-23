# Quanto o Fama pesa (medido em 23/12/2026)

`node medir.mjs` — Chromium com freio de CPU de 6x (celular mediano), uma aba,
20 s por caso, métricas do próprio renderizador via CDP (`Performance.getMetrics`).

## O resultado

| Caso | CPU | layouts/s |
|---|---|---|
| nada animando | 0,03% | 0 |
| **spinner CSS (o que o app faz hoje)** | **0,15%** | **0** |
| a) só `transform` nas peças do SVG (`<g>`) | 27% | 60 |
| b) só o traço da lua (`stroke-width`) | 17% | 40 |
| c) os dois (o protótipo de hoje) | 27% | 60 |
| d) sem a máscara SVG | 28% | 60 |
| e) com `contain` + `will-change` no `<svg>` | 30% | 60 |
| f) CSS puro, sem JS | 23% | 60 |
| g) `transform` só no HTML de fora | 0,17% | 0 |
| **i) coroa e corpo em `<svg>` separados, `transform` nos `<div>`** | **0,18%** | **0** |
| **j) idem + piscar por `opacity` dentro da camada** | **0,18%** | **0** |

## O que isso quer dizer

**O Blink não compõe `transform` em elemento de SVG.** Mexer num `<g>`, no
`stroke-width` ou no `d` marca o SVG inteiro como sujo e força **recálculo de
estilo + layout a cada quadro** — 60 layouts por segundo, na linha principal.
O mesmo movimento aplicado a um `<div>` de HTML vai para a GPU e custa zero.

Não adianta `will-change`, `contain` nem trocar Motion por CSS (caso f: 0 ms/s
de script e ainda 23% de CPU). **Não é o JS, é o layout do SVG.**

## O desenho que resolve

1. Cada peça que se move é um `<svg>` próprio dentro de um `<div>` com
   `will-change: transform`. Coroa e corpo viram duas camadas.
2. Movimento (pulo, giro, respiração, tremida) = `transform` **no `<div>`**.
3. Troca de expressão = `opacity` entre camadas prontas, **dentro** de uma
   camada já promovida (sozinha, `opacity` em peça de SVG ainda custa 20% —
   caso h).
4. `stroke-width` e morph de `d` só em reação curta e rara, nunca em laço.

**Limite conhecido:** a camada do corpo com a lua e a boca pintadas na cor do
fundo (em vez de furo por máscara) só funciona sobre fundo chapado. Sobre foto,
a máscara continua necessária — e aí a camada é estática, o que também é de
graça, desde que nada dentro dela anime.

---

# O rig refeito (mesmo dia)

O rig foi reconstruído em camadas compostas. Mesmas 8 ações, mesma aparência,
mesma API. Medido de novo, com o código real das cenas:

| Cena | antes | depois |
|---|---|---|
| topo de plantão (22 px) | 11,6% · 60 layouts/s | **1,6%** · 2 layouts/s |
| carregando em laço (54 px) | ~15% · 50 recálculos/s | **0,10%** · 0 |
| dormindo (respirando) | 14,6% · 60 recálculos/s | **0,10%** · 0 |
| rir sem parar (pior caso) | 20,4% | 14,3% |
| *(referência)* spinner de hoje | 0,16% | 0,16% |

Os dois laços que ficam ligados sozinhos — o carregando e o dormir — passaram
a custar o mesmo que uma tela parada.

## A terceira descoberta, que faltava

Pôr o movimento num `<div>` tirou o layout, mas não bastou: o `animate()` do
Motion roda o laço em JS e escreve `style.transform` a cada quadro — 50
recálculos de estilo por segundo, 12% de CPU. Passar `transform` como texto
num keyframe só não muda (10,6%).

| | CPU | recálculos/s |
|---|---|---|
| Motion, `y` + `rotate` separados | 12,2% | 50 |
| Motion, `transform` em texto | 10,6% | 50 |
| **`element.animate()` (WAAPI)** | **0,15%** | **0** |
| **CSS `@keyframes`** | **0,17%** | **0** |

`element.animate()` é a mesma API que o Motion embrulha, mas entregue ao
compositor. Então: **movimento em WAAPI; o Motion fica para as molas do corpo
líquido**, que não dá pra compor de jeito nenhum (mexe em `d`).

## O que sobrou de custo, e por quê

- **1,6% do plantão** é o piscar: fechar o olho é `stroke-width`, que custa
  layout. Anda em 8 passos por piscada em vez de 37 quadros — 2 layouts/s em
  média. É o preço de ele piscar mesmo; dá pra zerar tirando a piscada.
- **14,3% do rir** é a boca (`d`) andando a 20 passos/s. Só aparece durante os
  2 s da comemoração, uma vez por conquista. Medido no pior caso: rindo sem
  parar.

## Defeito achado e consertado no caminho

Na variante leve, fechar o olho pinta um traço de até 258 unidades de largura
sobre a lua — e ele vazava pra fora do corpo, virando uma barra roxa solta ao
lado do Fama (visível em "Rir" e "Triste"). Na variante com máscara não
aparecia, porque a máscara já recorta. Conserto: o olho e a boca vão dentro de
um `clipPath` da própria silhueta. Recorte estático, não tira nada da GPU
(remedido depois: carregando e dormir seguem em 0,10%).
