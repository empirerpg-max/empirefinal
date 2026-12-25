# Performance e encerramento: roteiro

As duas peças usam a sala, a caixa e o vidro medidos para as categorias
(`docs/wrapped/roteiro-categoria.md`). Um arquivo por peça, por
`scripts/render-premiacao.ts`.

## Anúncio de performance (12 s)

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 2,3 s | A caixa com vidro canelado: tem alguém atrás, não dá para ver quem. "Agora, no palco" | A música baixa, como de fora da sala |
| 2,3 a 4,7 s | O vidro limpa do meio para as pontas | A música abre |
| 3,2 a 9,6 s | O nome rompe a borda de baixo da caixa; a música embaixo | Cheia |
| 9,6 a 12 s | A caixa cresce até virar a tela e escurece | Some |

O fim é a deixa: a performance começa de dentro da caixa, sem corte seco.

Para usar: uma linha por nome em `video/src/performance/performers.ts`, depois
`bun scripts/render-premiacao.ts performances`.

## Encerramento (58 s)

| Tempo | O que se vê |
|---|---|
| 0 a 2,8 s | O quadro da noite apagado. "49 categorias, 13 vencedores" |
| 2,8 a 48,3 s | A câmera vai de um vencedor ao outro, de quem levou 1 até quem levou 12. Cada palco tem um vidro por prêmio, e eles acendem um a um |
| 48,3 a 51,1 s | Recua e mostra a sala inteira acesa |
| 51,1 a 58,3 s | "Wrapped Empire 2026", "Até 2027". A Fama pisca, como na abertura, fecha o olho e a luz apaga junto |

A trilha é a música do ano, a partir da ponte: o último refrão entra quando a
câmera chega ao TED, quem levou mais (`scripts/cerimonia-trilha.sh`). Se os
pódios mudarem, a contagem se refaz sozinha, mas a trilha precisa ser cortada de
novo.
