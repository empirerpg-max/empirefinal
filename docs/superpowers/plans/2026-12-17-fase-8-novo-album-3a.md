# Fase 8, entrega 3a — "Registrar álbum" no Beta (plano)

Desenho: `docs/superpowers/specs/2026-12-17-fase-8-novo-album-design.md`.
Decidido pelo dono em 17/12: dividir a entrega 3 (3a Registrar, 3b Substituir)
e **dar a folha de confirmação ao álbum**.

Escopo da 3a: o modo **Registrar** da aba Álbum (incluindo o retroativo e o
material antigo). O modo **Substituir** fica para a 3b e continua caindo na
Gestão de hoje.

Regra que vale em todas as tarefas: **nada é tocado em
`src/components/EmpirePlay/Gestao.tsx`** (a catraca `original-intocado` prova).
A única linha fora dos arquivos novos é o desvio da rota.

## Tarefa 1 — regras puras

`src/lib/gestao/novoAlbum.ts` + `novoAlbum.test.ts`.

- `TIPOS_ALBUM`, `TIPOS_ALBUM_MULTIDISCO`, `TIPO_INICIAL = "Álbum"`,
  `FAIXAS_INICIAL = 3`, `FAIXAS_MIN = 1`, `FAIXAS_MAX = 30`
- `FaixaAlbum` (o `TrackConfig` de hoje) e `FormularioAlbum`
- `faixaExigeFoco(f, retroativo)` — cópia fiel
- `recalcularOrdemPorDisco(faixas)` — cópia fiel
- `ajustarQuantidade(faixas, n)` — o efeito de hoje, **preservando**
  `mediaFile` e `letra` das faixas já preenchidas (o bug que a tela de hoje já
  corrigiu)
- `validarNovoAlbum(f)` — artista, título, data retroativa, e por faixa:
  título (mensagem diferente para inédita × existente), áudio, foco
- `montarResumo(f)` — itens + lista de faixas + aviso só do retroativo
- `montarPayload(f, jogador)` — campo a campo como hoje
- `mensagemSucesso(retroativo, esperadas, gravadas)` — inclui o aviso das
  faixas que não entraram

Travas que leem `Gestao.tsx` e quebram se ele mudar: os 4 tipos de álbum, os 2
multidisco, o padrão de 3 faixas, o máximo de 30.

**Verificação:** `bun test src/lib/gestao/`.

## Tarefa 2 — envio dos arquivos

`subirArquivosAlbum` no mesmo módulo: capa (pasta `musica`), encartes um por
vez com progresso "encarte N de M" (pasta `album`), áudio de cada faixa inédita
com arquivo local (pasta `musicaAudio`). Nomes exatamente como hoje. Link
colado tem prioridade sobre arquivo. **Sem recorte** (decisão registrada no
código: capa de álbum não recorta).

**Verificação:** testes do módulo, com enviador falso contando as chamadas e
conferindo pasta e nome de cada uma.

## Tarefa 3 — esqueleto, rota e roteiro

`useNovoAlbum.ts` e `TelaNovoAlbum.tsx` com cabeçalho, `FaixaEnvio`, erro
único e Publicar desabilitado. Desvio na rota:

```tsx
if (beta && tab === "album" && (!acao || acao === "retroativo")) …
```

com `retroativoInicial`. `scripts/navegador/gestao-novo-album.mjs` com os
ajudantes `tocar` e `abrirTela` já usados no roteiro do vídeo, cobrindo o
desvio nas três entradas do Criar.

**Verificação:** roteiro nos dois temas; `bun test rota-sem-cena`.

## Tarefa 4 — seção "O álbum"

Artista Responsável (folha de escolha, como nas duas entregas), Título, Tipo
(os 4, em `ScrollRow`).

## Tarefa 5 — faixa inédita

`src/components/Gestao/beta/FaixaAlbum.tsx`, lado inédito: título, tipo de
single, tipo de música, link de áudio **ou** arquivo local, participantes (até
5), letra, "abrir tópico", e o foco quando `faixaExigeFoco`.

## Tarefa 6 — faixa existente

O outro lado: busca no catálogo de charts do jogador (`myChartSongs`
equivalente), com o botão que alterna entre "Música Não Existente" e "Música
Existente" limpando título e busca, como hoje.

## Tarefa 7 — quantidade e lista de faixas

Os botões −/+ e o campo de quantidade (1 a 30), a lista rolável, e o multidisco
(campo "Disco desta faixa" e o cabeçalho "Disco N") só em Deluxe e Edição
Especial.

## Tarefa 8 — capa e encartes

Capa com prévia e link alternativo; encartes com a contagem de selecionados.

## Tarefa 9 — retroativo, confirmação e Publicar

O interruptor do retroativo, a data real (máximo hoje), a faixa de "Material
Antigo", a **folha de confirmação** e o envio: trava contra toque duplo,
uploads, POST em `/api/gestao/album`, material extra, focos das faixas, aviso
de faixa não gravada, limpeza parcial.

## Tarefa 10 — cenas, esteira e documentação

Cenas novas nas auditorias (`tv-beta-auditoria`, `contraste-nao-texto`), esteira
completa, `anterior-igual`, e a documentação do projeto atualizada.

## Foco da revisão final

1. A validação por faixa para na primeira que falha, com a mensagem certa
2. `recalcularOrdemPorDisco` reinicia em 1 a cada disco
3. Mexer na quantidade não apaga áudio nem letra das faixas preenchidas
4. Pasta e nome de cada upload
5. Link colado ganha do arquivo
6. Material antigo liga o retroativo e copia a data
7. O aviso de faixa inédita não gravada aparece
8. Dois toques em Publicar = um POST
9. A limpeza não apaga o artista
10. O atalho "Retroativo" chega na tela nova já ligado
