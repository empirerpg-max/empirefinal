# Prévia (fase 7): deslizar para confirmar, em vidro, na folha "Voltar para a versão anterior?"

Protótipo **descartável**, feito em 15/12 para o dono escolher. **Nada disto está no
código**: a árvore foi devolvida ao estado original depois das fotos (`git status` limpo).

## De onde veio a biblioteca

| | |
|---|---|
| Projeto | Liquid Glass UI — `bilalgursen/liquid-glass`, **MIT** |
| Versão | **v3.4.13**, de 2026-12-12 (lida do `changelog.md` no dia da prévia) |
| Item copiado | `https://liquidglass.onemorethink.dev/r/slide-to-confirm.json` |
| Arquivos | `engine.ts` (181 KB) · `glass-layer.tsx` (73 KB) · `dom-snapshot.ts` (48 KB) · `glass-slide-to-confirm.tsx` (52 KB) |
| Dependência npm | **nenhuma** (este componente não usa o UI SDK nem o `three`) |

Copiados **verbatim**, como a biblioteca exige; o ajuste foi só por prop e por classe
(`fillClassName="bg-destaque text-sobre-destaque"`, tokens nossos).

## O que as fotos mostram

| Arquivo | O que é |
|---|---|
| `fase-7-folha-voltar-escuro.png` | hoje \| com vidro, Modo ORIGINAL, 390 px |
| `fase-7-folha-voltar-claro.png` | hoje \| com vidro, Modo claro, 390 px |
| `fase-7-gesto-escuro.png` | parado → no meio → esperando, Modo ORIGINAL |
| `fase-7-gesto-claro.png` | o mesmo gesto, Modo claro |

## O que foi medido (não estimado)

**Peso.** O `router-*.js` — o pedaço que todo mundo baixa no arranque — foi de
3.820,67 kB para 4.001,94 kB: **+181 kB cru, +52 kB gzip** (738.275 → 791.327 bytes).
O vidro **não** virou pedaço separado: a folha é alcançável pela casca, então entrou no
arranque. Para comparar: a maior tela do app, `PaginaLancamento`, tem 18 kB gzip.

**CPU (contêiner sem GPU; não é o celular).** Tempo de tarefa da thread principal:

| Cena | `shimmer` e `hint` ligados (padrão) | desligados |
|---|---|---|
| Início, sem vidro nenhum | 43 ms / 3 s | 60 ms / 3 s |
| Folha aberta, vidro **parado** | **729 ms / 3 s** (script 526 ms) | **194 ms / 3 s** (script 14 ms) |
| Vidro em movimento (gesto) | 1.099 ms / 2,8 s | 1.101 ms / 2,8 s |

Ou seja: a promessa de "o laço para em repouso" **só vale com `shimmer={false}` e
`hint={false}`**. No padrão, a faixa de luz que cruza o rótulo mantém a mola viva e come
~24 % da thread principal com ninguém tocando em nada.

**Contraste do rótulo "Deslize para voltar"** (AA pede 4,5:1):

| | padrão | `shimmer={false}` |
|---|---|---|
| ORIGINAL (escuro) | 4,26:1 ❌ | **13,61:1** ✅ |
| Claro | 2,39:1 ❌ | **7,20:1** ✅ |

A mesma prop conserta as duas coisas.

## Como refazer a prévia

A receita está em `/tmp/.../scratchpad` da sessão (volátil): baixar o
`r/slide-to-confirm.json` para `src/components/liquid-glass/`, aplicar o patch em
`FolhaVoltarVersao.tsx` (deslizar no lugar de "Voltar agora", "Ficar no Beta" embaixo),
`bun run build`, subir o `laco.sh` e rodar os roteiros de captura.

---

## Rodada 2 (15/12) — prévia dos três lugares, nos dois temas

Montagem lado a lado: `HOJE` à esquerda, `COM VIDRO` à direita; linha de
cima ORIGINAL (escuro), linha de baixo CLARO.

| folha | lugar |
|---|---|
| `02-folha-publicar-faixa.png` | botão "Publicar faixa" → `GlassSlideToConfirm` |
| `02-folha-trilho-social.png` | trilho de ações do Social (curtir/comentar/repostar) → `GlassCard` clear |
| `02-folha-sala-tv.png` | controles do topo da sala da Empire TV → `GlassCard` clear |
| `02-trilho-contraste-recorte.png` | recorte do trilho nos 4 estados, lado a lado |

Protótipo **descartável**: os arquivos do kit foram copiados para
`src/components/liquid-glass/`, as três peças foram remendadas, as fotos
tiradas e **tudo foi revertido**. Nada disso está no ramo.

### Medido nesta rodada

**Empacotamento** (`bun run build`, mesmo commit, três builds):

| build | arranque (router+client, gzip) | pedaço do vidro |
|---|---|---|
| sem vidro (base) | 886.917 B | — |
| vidro em Social + Publicar faixa | 886.915 B (−2 B, ruído) | `glass-layer-*.js` 180.161 cru / **52.905 gzip**, sob demanda |
| vidro também na sala da TV | 933.970 B (**+47.053**) | nenhum — o Rollup joga tudo no arranque |

A sala da TV é alcançável pela casca, então o vidro lá entra no
`router-*.js` e todo mundo baixa, em qualquer tela. Nas duas telas lazy
(Social e lançamento) o Rollup cria um pedaço próprio sozinho: custo zero
para quem não abre essas telas.

**Contraste do trilho do Social** (branco sobre o fundo atrás dos números,
amostrado no PNG entre "312" e o ícone de repostar):

| | fundo | branco sobre ele |
|---|---|---|
| hoje (escuro **e** claro) | `rgb(3,111,157)` | 5,58:1 ✅ |
| com vidro, escuro | `rgb(21,113,159)` | 5,39:1 ✅ |
| com vidro, **claro** | `rgb(129,221,255)` | **1,53:1** ❌ |

Causa: o vidro do kit **segue o tema da página** (`bg-white/(--glass-card-tint)`,
`text-neutral-900`). A regra do projeto diz o contrário para qualquer peça em
cima de foto ou vídeo — tokens de sobre-mídia têm o mesmo valor nos dois temas,
porque a foto não muda de cor. Hoje o trilho usa `bg-vidro-acoes`, que é
sobre-mídia; por isso hoje passa nos dois e com vidro só passa no escuro.

### Por que a sala da TV não funciona

1. O cartão sai **chapado** nos dois temas (lousa cinza no escuro, lousa
   branca no claro — "AO VIVO" quase some). É o que a própria biblioteca
   avisa: vidro transparente precisa de algo com detalhe atrás; sobre um
   fundo liso vira uma pílula cinza.
2. `material="clear"` fotografa o DOM num Canvas2D e **só desenha o que o
   navegador deixa ler**: `dom-snapshot.ts` passa toda imagem e todo vídeo
   por `isClean()` (`ctx.drawImage` + `ctx.getImageData` num canvas de 1 px)
   e **pula a fonte quando ela suja o canvas**. Um `<video>` de outra origem
   sem CORS — o caso do stream ao vivo — não é lido, e o vidro cai para o
   preto da caixa.
3. Custa +47 KB gzip no arranque de todo mundo (tabela acima).

O vídeo das fotos é **simulado** (degradê injetado pelo roteiro: a sala de
prévia responde `stream_url: ''`).
