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
