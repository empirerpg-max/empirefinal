# As referências do anúncio de categoria, medidas

As duas que o dono trouxe para os anúncios de categoria, lidas com a mesma
régua das três da abertura — e o resultado **inverte tudo** o que a abertura
pedia. Isso não é detalhe: é a diferença entre um modelo que funciona e um que
grita quando devia deixar ler.

## Os números, lado a lado

| | **A — o player** | **B — o catálogo** | *(a nossa abertura)* |
|---|---|---|---|
| duração | 8,0 s | 19,1 s | 20,0 s |
| quadros | 480 (60 fps) | 1.143 (60 fps) | 600 (30 fps) |
| formato | 720×720 | 720×720 | 1920×1080 |
| **luz média** | **35** | **51** | 122 |
| **movimento médio** | **0,16** | **0,95** | 9,48 |
| quadros parados | **98,7 %** | **72,2 %** | 16 % |
| **cortes** | **0** | **0** | 0 |
| paleta | `#b26f58` `#422115` `#0b0707` | `#c1bebf` `#5b3644` `#160c1d` | — |

## O que os números dizem, antes de olhar

**As duas são escuras e quase não se mexem.** Luz 35 e 51 contra os 122 da
nossa abertura; movimento 0,16 e 0,95 contra 9,48. A referência A passa 98,7 %
dos quadros praticamente parada — em oito segundos, quase nada acontece.

Isso é uma decisão, não preguiça. **Um anúncio de categoria é um momento de
leitura**, não de hype: quem assiste precisa ver um nome, uma pontuação e um
critério, e decidir se concorda. Movimento compete com leitura. A abertura
existe para arrebatar; a categoria existe para informar com peso.

**Nenhuma das duas corta.** Zero cortes em 27 segundos somados. Na B, as trocas
de obra são janelas de **24 quadros (0,4 s)** em que o movimento sobe e desce em
curva — a arte desliza e o fundo troca de cor junto. Entre uma troca e outra,
**4,1 e 4,5 segundos** de tela parada para ler.

## O que elas mostram

**A — o player.** Um card escuro: capa quadrada à esquerda, título e artista à
direita, forma de onda com o progresso, tempo decorrido e restante, e embaixo
uma fileira de miniaturas sob o rótulo "Up next", com o total ("8 tracks ·
27 min"). O fundo é um brilho difuso que assume a cor da capa — quando a faixa
troca, o brilho troca junto.

**B — o catálogo.** A arte ocupa a cena inteira; o título vem em tipo grande
sobre ela; abaixo, uma linha de metadados curta (`Season 1 | 2019 | fantasy |
15+ | ★★★★★`); embaixo, a fileira de episódios. O fundo inteiro assume a cor
dominante da arte: verde no Chernobyl, dourado no Knight Fall, roxo no Stranger
Things.

## As cinco peças que as duas têm em comum

É daqui que sai o nosso modelo. Cada peça já tem o seu lugar no que o dono
pediu:

| peça da referência | o que vira no nosso |
|---|---|
| a arte grande, ocupando a cena | **o vídeo do clipe**, que ele insere |
| o título em tipo grande sobre a arte | **o nome**: `Artista - Obra` |
| a linha curta de metadados | **a pontuação e os números** que a justificam |
| a fileira de miniaturas embaixo | **o top 5**, com a posição atual acesa |
| o fundo com a cor da obra | o acento do Wrapped, trocando a cada posição |

## As três regras que isto impõe ao nosso modelo

1. **Escuro e parado.** A cena de categoria fica entre 35 e 70 de luz, com
   movimento abaixo de 2. O que se move é o vídeo dentro do quadro, não o
   quadro. É o oposto da abertura, e de propósito.
2. **Nenhum corte entre posições.** A passagem da 5ª para a 4ª é um deslize de
   cerca de 0,4 s, com o fundo mudando de cor junto. Cortar entre posições
   transforma a contagem num slideshow.
3. **O top 5 fica na tela o tempo todo.** Na referência, a fileira de baixo
   nunca sai: é ela que diz onde você está na lista. Sem ela, cada posição é
   uma tela solta e ninguém sabe quantas faltam.
