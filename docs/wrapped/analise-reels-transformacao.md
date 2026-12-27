# Os dois reels da transformação, medidos

Referências do dono (27/12): `DZSSy6PI-bT` (109 s, 1440×2560) e `DYcc8yooO6s`
(104 s, 720×1280), 30 quadros por segundo, na vertical. Baixados pela página
pública, sem login; o Instagram não entregou o som, então nada aqui fala dele.

**Quem faz a pessoa mudar não é a edição.** No segundo reel aparece a marca
"KlingAI 3.0": uma IA de vídeo refaz a cena com outra pessoa no lugar dele, no
mesmo quarto e com os mesmos gestos. A edição só esconde a costura.

## A troca

| | Entra (ele vira outro) | Sai (volta a ser ele) |
|---|---|---|
| Dura | 13 quadros (0,43 s) | 14 quadros (0,47 s) |
| Defeito | Arquivo de vídeo corrompido | TV antiga |
| O que se vê | Blocos verde-limão, ciano, magenta e laranja; faixas esticadas de lado a lado; negativo em 1 quadro; cinza quase cheio em 2 | Linhas a cada 11 px (de 1280), chuvisco cinza, blocos azuis e brancos |
| Ritmo | 5 quadros sujos, 3 limpos, 5 sujos | Alterna quadro limpo com linhas e quadro coberto |
| Quando troca | No **primeiro** quadro: a pessoa nova já está embaixo da sujeira | No **último**: um quadro com os dois meio a meio |

A troca cai no fim da frase, quando ele para com a boca quase fechada. A fala não
para: a frase seguinte já é "do outro".

## A imagem

- Preto que não fecha e branco que não estoura: 90% da imagem entre 35 e 178 (de 255).
- Sombra puxada para o marrom (49, 34, 34); branco quente (187, 182, 173).
- Cor contida: saturação média de 0,25. Pele é o que há de mais colorido na cena.
- Fundo desfocado, uns 2 m atrás, com um ponto de luz quente à direita.
- Sem grão nenhum (0,6 de desvio na parede) e pele levemente suavizada.
- Bordas mais escuras que o centro.

## O enquadramento

Busto, olhos no terço de cima. A cada frase o tamanho do plano muda, do peito
para cima até o rosto cheio. É corte seco, sem zoom animado: é o que dá ritmo.

## O texto

- Legenda numa pílula marrom translúcida, a três quartos da altura, 2 a 3 palavras.
  A palavra acende quando é dita; as próximas ficam a um terço da força.
- Nome da pessoa em duas linhas, sem fundo, no canto vazio ao lado da cabeça.
  Entra uns 7 quadros depois da troca e sai antes de ela voltar.

## O ritmo

No primeiro reel, nove trocas em 109 s; cada pessoa fica de 4 a 8 s, metade do vídeo.

## O que levamos

`video/src/oi/Troca.tsx` refaz as duas trocas em 16:9; `scripts/oi-trilha.py` faz
os efeitos sonoros. **No nosso, o artista vem do clipe dele** e a voz do dono
continua por cima. Não pomos o rosto de uma pessoa real no corpo de outra.
