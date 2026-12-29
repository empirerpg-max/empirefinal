# Performance e encerramento: roteiro

As duas peças usam a sala, a caixa e o vidro medidos para as categorias
(`docs/wrapped/roteiro-categoria.md`). Um arquivo por peça, por
`scripts/render-premiacao.ts`.

## Anúncio de performance (12 s)

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 2,3 s | A caixa com vidro canelado: tem alguém atrás, não dá para ver quem. "Agora, no palco" | A música baixa, como de fora da sala |
| 2,3 a 4,7 s | O vidro limpa do meio para as pontas | A música abre |
| 3,2 a 9,6 s | O nome rompe a borda de baixo da caixa | Cheia |
| 9,6 a 12 s | A caixa cresce até virar a tela e escurece | Some |

O fim é a deixa: a performance começa de dentro da caixa, sem corte seco.

Para usar: uma linha por nome em `video/src/performance/performers.ts`, depois
`bun scripts/render-premiacao.ts performances`.

**Padrão aprovado pelo dono em 27/12** (exemplo: Max Gorghan, *Follia*). Ele
manda os nomes; a música e o trecho somos nós que escolhemos, sempre com som:

1. Cada um ganha um corte próprio em `PALCO` (clipe que não está nas categorias; não muda
   nenhuma delas nem o corredor) ou em `TRECHOS`, com `categoria: "Performance"`
   (dura 13,5 s: o anúncio tem 12). Depois, `bun scripts/cortar-clipes.ts`.
2. De 0 a 2,3 s o clipe está atrás do vidro: vale movimento, com mais gente ou
   de longe. De 2,3 s em diante o artista fica sozinho, de frente e no alto do
   quadro, porque o nome cobre a parte de baixo.
3. Evitar no trecho: legenda, cartela, nudez e corte de cena logo quando o vidro limpa.
4. Na tela vai só o nome do artista, nunca o da música: é o mistério da noite
   (pedido do dono, 27/12).
5. O rosto do artista precisa estar na tela em dois momentos: com o nome (3,2 a
   9,6 s) e quando a caixa cresce (9,6 s até o fim, a deixa da performance). Quando o
   clipe corta para outra pessoa ou para um plano vazio, `planos` troca só a imagem por
   outro trecho do mesmo clipe e a música segue corrida. Emendar em corte que já
   existe, medido quadro a quadro.
6. Conferir quadros parados antes do render: nome comprido ("Hayley Wonderwall")
   passava da borda. Clipe escuro demais para telão usa `clarear`.

**Ordem confirmada pelo dono em 29/12:** Max Gorghan, Hayley Wonderwall, Rayna, Marco,
Loreena, Cowboy Fresh, Kyeh, Anníbal Páris, Clara Kant e SA5M; no mesmo dia entraram a Samantha Cooper e, por último, a Eduarda Papper. A performance do Anníbal
é de *Bad Friend*; por isso o anúncio dele toca *L'au-delà*.

## A entrada da Música do Ano (29 s)

Pedido do dono (28/12): o corredor, mais curto, com salto alto no lugar da música, as luzes apagando, o telão ao fundo
e as categorias à vista. Vem logo antes do vídeo da Música do Ano, que fecha a noite. `bun scripts/render-premiacao.ts caminho`.

- 0 a 1,8 s: escuro, dois passos; no terceiro a sala acende.
- 1,8 a 12,7 s: 22 categorias nas paredes, com quem levou. A cada dois passos um par apaga; os quatro últimos caem em fila.
- 12,7 a 18,4 s: só o telão e as pegadas acesas no chão.
- 18,4 a 22,9 s: o telão com as 53 já entregues, que apagam uma a uma até a disparada.
- 23,7 a 27,1 s: acende a única que falta, no mesmo cartão em que o vídeo da categoria começa. Apaga, e dois passos vão embora.

Regras: nada revela quem ganhou (sem a música, sem o clipe dela; as três categorias que ela levou aparecem só com a cor
borrada). Tudo sai de `video/src/caminho/planta.ts`, até o som (`scripts/caminho-trilha.sh`). Trava: `scripts/caminho.test.ts`.

## Encerramento (64 s)

| Tempo | O que se vê |
|---|---|
| 0 a 2,8 s | O quadro da noite apagado. "54 categorias, 15 vencedores" |
| 2,8 a 48,3 s | A câmera vai de um vencedor ao outro, de quem levou 1 até quem levou 12. Cada palco tem um vidro por prêmio, e eles acendem um a um |
| 48,3 a 51,1 s | Recua e mostra a sala inteira acesa |
| 51,1 a 58,3 s | "Wrapped Empire 2026", "Até 2027". A Fama pisca, como na abertura, fecha o olho e a luz apaga junto |

A trilha é a música do ano, a partir da ponte: o último refrão entra quando a
câmera chega ao TED, quem levou mais (`scripts/cerimonia-trilha.sh`). Se os
pódios mudarem, a contagem se refaz sozinha, mas a trilha precisa ser cortada de
novo.
