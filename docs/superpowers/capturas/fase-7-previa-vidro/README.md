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
