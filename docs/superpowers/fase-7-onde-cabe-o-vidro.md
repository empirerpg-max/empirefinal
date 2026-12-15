# Fase 7 — onde o vidro cabe, e quanto custa (análise, 15/12)

Feita depois de ler a documentação inteira do Liquid Glass UI (`llms-full.txt`, 5.267 linhas,
v3.4.13) e de **medir** o app, em vez de escolher a olho. Nada disto está no código.

## 1. A regra que a própria biblioteca dá, e que decide quase tudo

Da página "Building a screen":

> **Glass on the controls, plain panels.** … **Give clear glass something to bend.** Clear glass
> shows what is behind it: colour, an image, text, shapes. **Over a flat, empty panel it reads as
> a grey pill.**

Ou seja: vidro só se paga onde há **foto, vídeo, degradê ou cor** atrás do controle. Sobre painel
chapado ele é enfeite caro. Então a pergunta deixa de ser "que tela é bonita" e vira uma medição.

## 2. O inventário (medido, `scripts/navegador/onde-cabe-vidro.mjs`)

A sonda abre as **81 cenas** do Beta já existentes (`cenas-beta.mjs`), acha todo controle visível
(`button`, `a[href]`, `role=button/tab/radio/switch`, `input[type=range]`) e sobe pelos ancestrais
e pelos irmãos posicionados até achar fundo opaco, anotando o que encontra no caminho.

| O que há atrás do controle | Controles | Fatia |
|---|---|---|
| **Cor chapada** | **1.748** | **89 %** |
| Degradê | 145 | 7,4 % |
| **Foto ou vídeo** | **76** | **3,9 %** |

**O Empire Hub é um app de painel chapado.** Dos 145 degradês, a maioria é a faixa de 56 px das
setas da `ScrollRow` — não é fundo de nada, é a própria seta. Fora isso sobra pouco.

Onde estão os 76 com foto ou vídeo — a lista inteira, por cena:

| Cena | Controles sobre foto/vídeo |
|---|---|
| `social-tela-post` | 8 |
| `social-cartao-rente`, `lancamento-album-encarte` | 7 |
| `social-cartao-alta`, `social-explorar`, `social-menu-post`, `social-curtidas-reais` | 6 |
| `social`, `social-comentarios`, `social-interagir-como` | 4 |
| `lancamento-album-letra` | 3 |
| `lancamento-musicas`, `lancamento-albuns`, `folha-menu-lancamento`, `folha-avaliar` | 2 |
| `lancamento-videos`, `editor-*`, `imprensa-revista` | 1 |

**Todos rolam junto com a página** (dentro do `#app-scroll`). Um só, em todas as 81 cenas, é fixo
com algo atrás: o "Voltar" da playlist ao vivo.

**Fora da varredura** (têm roteiro próprio, olhados à mão): a sala da Empire TV — 3 ícones brancos
com sombra em cima de **vídeo ao vivo**, sem vidro nenhum hoje (`VideoTopoBeta.tsx:22`) —, o
"Tocando agora" e o visualizador de foto.

## 3. A economia: o motor é um custo ÚNICO

Medido com `bun build --minify` + gzip, React externo:

| O que se carrega | min | gzip | a mais que o anterior |
|---|---|---|---|
| Só o motor + Deslizar | 114 KB | **42 KB** | — |
| \+ Card + Badge | 136 KB | **50 KB** | **+8 KB (dois componentes)** |
| Action Button sozinho (arrasta o Sweep junto) | 190 KB | 70 KB | — |
| Os quatro | 216 KB | 79 KB | |

O motor (`engine.ts` 181 KB + `glass-layer.tsx` 73 KB + `dom-snapshot.ts` 48 KB) é 38 dos 42 KB
iniciais. **O segundo e o terceiro componente custam ~4 KB cada.** A conta de "quanto custa este
lugar" só existe para o PRIMEIRO lugar.

A exceção é o **Action Button**: +193 KB de fonte além do motor, porque traz o Sweep inteiro
(`glass-wave-model.ts` + `glass-wave-renderer.ts`) mesmo sem usar `sweep`. É o único componente
caro do catálogo.

Fora por dependência: **Slider, Switch e Checkbox exigem `three`** (three.js), que o app não tem.

## 4. Por que o Deslizar sobrevive à regra do item 1

Ele é o único componente do catálogo que **traz o próprio fundo**: o preenchimento que o botão
arrasta atrás de si. Por isso ele funciona sobre painel chapado — que é 89 % do app — e por isso a
prévia ficou bonita numa folha sem foto nenhuma. Os outros dependem do que já está na tela.

## 5. Dois lugares onde o vidro NÃO deve entrar, e o motivo

- **A barra de abas e o topo da casca.** São painéis, não controles — a biblioteca proíbe no
  primeiro parágrafo. E `GlassTabs` é um segmented control de largura fixa, que briga com a regra
  do `CLAUDE.md` de barra de abas rolável.
- **"Excluir tópico"** (`PaginaLancamento.tsx:506`). Hoje o botão só habilita quando o admin
  **digita o título exato**. Trocar isso por um deslizar seria **afrouxar** a trava, e a própria
  biblioteca diz que o deslizar não é para "consequências que a pessoa precisa ler antes".

## 6. Custo de desenho, por material (medido na prévia)

`material="clear"` tira uma foto do DOM atrás (Canvas2D, `dom-snapshot.ts`) e **refaz essa foto a
cada rolagem** quando o vidro está dentro da caixa que rola (`glass-layer.tsx:1288`).
`material="tinted"` **não tira foto nenhuma** e nem escuta a rolagem (`const clear = material ===
'clear'`, linha 566). Então vidro tingido dentro do `#app-scroll` é barato; vidro claro, não.

E de qualquer material: `shimmer` e `hint` ligados (o padrão) mantêm a mola viva e comem ~24 % da
thread principal **parados**. Ver os números em `capturas/fase-7-previa-vidro/README.md`.
