# Performance do Anníbal — decisões tomadas na execução

Cada linha é uma decisão que o plano não previa, com o motivo e o que custa
se estiver errada. O dono pode reverter qualquer uma; estão aqui para ele poder.

## Decisões (rulings)

T3**:  FUSAO nao e redeclarado em annibal/montar.ts — e importado de
Task 1**:  t0 e 0,5675 s, nao 0,0 como o dado anterior trazia — a
Task 1**:  16 viradas de secao, nao 15 — a janela de 4 s que o plano
Task 1**:  ritmo.dur e 230,00 (o WAV decodificado), nao 230,04 (o que o
Task 1**:  annibal-planos.json tem QUATRO campos por entrada
Task 2**:  a COR de cada plano vem da medicao (dados/annibal-cor.json),
Task 2**:  cmd_cor pesa a matiz pelo CROMA, nao pela saturacao como eu a
Task 2**:  o plano 56 estava fora da lista de trompete por esquecimento
Task 2**:  o reuso real e 2,15x, nao os 1,79x do design. A conta do
Task 3**:  o corte de abertura comeca em 0,0, que nao e batida. A musica
Task 3**:  as bordas das janelas de sopro viraram PARADAS de corte, ao
Task 3**:  a escolha de pedaco e por "usado ha mais tempo", nao por
Task 3**:  o escore tambem penaliza o TIPO de imagem ja gasto, com peso
Task 3**:  as cores dos segmentos entram em rodizio, nao "a de maior
Task 4**:  rampaZoom recebe o INDICE do corte como terceiro argumento; o
Task 4**:  filtroTelao(modo) foi acrescentado ao modulo. O plano tinha as
Task 4**:  o telao por tras usa screen a 0,30 com o backdrop escurecido
Task 5**:  a peca sai em BLOCOS de 16 cortes, nao no grafo unico que o
Task 5**:  a parametrizacao de comandoFfmpeg (o clipe como quinto
Task 5**:  filtroTelao recebe um SUFIXO e nomeia todos os seus rotulos com
Task 5**:  o telao por tras usa o backdrop ABSTRATO e o cheio usa o do
Task 5**:  a fronteira de bloco nunca cai no meio de uma fusao, e os
Task 6**:  o plano 21 estava classificado como trompete "medio" (tipo tpm,
Task 6**:  um vao de secao maior que 16 s se divide, e a divisao conta como
Task 6**:  o orcamento do telao e CORRENTE, nao global, e no maximo 3
Task 6**:  o fecho dispara quando o que resta cabe no maior pedaco que o
Task 6**:  cada corte pede 0,25 s de material a mais e e cortado por
Task 6**:  o telao por tras usa screen a 0,30 com o backdrop escurecido
Final**:  o CRF caiu de 18 para 20. Medido num bloco: 18 projeta 547 MB

## Achados menores, deixados para depois

Final: minor (deferido): o campo chamado `luma` em annibal-cor.json e o VALOR do
Final: minor (deferido): `_secoes` quantiza as viradas em passos de 2 s, entao
Final: minor (deferido): `cand.reduce` sem semente lanca se nenhuma cor tiver
Final: minor (deferido): os dois backdrops sao posicionais em `comandos()` e
Final: minor (deferido): `inicio` do backdrop so e seguro porque
Final: minor (deferido): `cmd_cor` escreveria NaN (JSON invalido) se `quadros()`
Final: minor (deferido): a peca tem 6900 quadros (230,000 s) contra um MP3 de
Final: minor (deferido): annibal/render.ts duplica os parametros de encode e a

## Notas

- Task 2:  nenhum pedaco LIVRE e verde ou quente. Os livres sao azul 29,7s,
- Task 3:  22 dos 61 planos nunca entram porque nao tem pedaco de 1,21 s (a
- Task 3:  a peca saiu com ZERO fusoes. O espalhamento por LRU evita dois
- Task 4:  os cinco filtros foram rodados no ffmpeg de verdade, nao so
- Task 5:  o scale redundante por corte saiu. A fonte ja e 1920x1080, entao
- Final:  o laco de backdrop (lacoBackdrop) e inalcancavel em producao, porque
- Final:  numeros da Tarefa 3 ficaram obsoletos. Depois das correcoes finais
