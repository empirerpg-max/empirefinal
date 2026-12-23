# Fama — protótipo (23/12/2026)

**Nada disso está no app.** É material de brainstorming, para o dono olhar e decidir.

## Abra isto

`2026-12-23-fama-no-app.html` — abre em qualquer navegador, sem servidor.
Traz as 8 ações no logo vetorizado e 8 telas do app com o Fama no lugar certo.
Tem botão de **modo claro** e de **reduzir movimento**.

## O que já está resolvido

O passo que travava tudo: **o logo só existia em PNG**. Agora existe em SVG,
cortado nas peças do rig.

| Arquivo | O que é |
|---|---|
| `fama-rig.svg` | o Fama montado: coroa, corpo, lua (olho) e boca separados, 8,6 KB |
| `fama-pecas.json` | os caminhos e as medidas que o app precisa (corte, pivôs, traço que fecha o olho) |
| `ferramentas/vetorizar.py` | marching squares com subpixel + ajuste de Bézier; refaz o SVG se o logo mudar |
| `ferramentas/gerar_pecas.py` | separa coroa/corpo/lua/boca e mede os pivôs |
| `ferramentas/modelo.html`, `ferramentas/cenas.js` | as partes de que o protótipo é montado |

**Fidelidade conferida:** o rig remontado difere do `src/assets/logo-icon.png`
em **0,145% da área** — só o antialiasing. Em repouso é o logo oficial.

## Material do desenhista (entrega de 03/12)

`rig_acoes.json` (valores de pico, durações e curvas de cada ação),
`parametros_movimento.json` (molas e limites do corpo líquido),
`Fama_anatomia.png` e `Fama_acoes_prancha.png`.
O desenho em prosa está em `docs/superpowers/specs/2026-12-03-mascote-fama-design.md`.

Os WebM e os PNG quadro a quadro do pacote original (23 MB) ficaram **fora do
repositório** de propósito: são referência, e o protótipo não precisa deles —
ele anima o SVG com o `motion` que o app já usa.
