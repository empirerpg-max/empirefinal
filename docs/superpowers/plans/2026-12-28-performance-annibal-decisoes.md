# Performance do Anníbal — decisões tomadas na execução

Decisões que o plano aprovado não previa e que eu tomei sozinho durante a
montagem, cada uma com o motivo e **o que custa se estiver errada**. Estão
aqui para o dono poder desfazer qualquer uma sem ter que adivinhar por que
ela existe. O detalhe técnico de cada uma está no comentário do código e na
mensagem do commit que a introduziu.

## O que o dono vê na peça

- **O plano 21 saiu de "trompete médio" para "close".** Ele estava marcado
  como meio-termo e por isso escapava da regra do sopro: apareceu seis vezes
  com a música sem trompete nenhum. Visto num quadro grande é um close
  inequívoco — boca no bocal, dedos nos pistões. O meio-termo era meu, não do
  material. **Custo:** 3,6 s a menos de imagem livre.
- **Uma seção longa demais troca de cor no meio.** As viradas medidas deixam
  vãos de 68 s; uma cor por vão dava 38 s de tela quase preta seguida, 22
  cortes, metade do mesmo plano. Agora um vão acima de 16 s se divide — menos
  quando a divisão cairia dentro do solo de trompete, que não pode trocar de
  cor no meio. **Custo:** uma troca de cor a mais do que o dono imaginava, em
  média a cada 16 s.
- **O telão tem orçamento corrente, não total, e no máximo 3 cortes
  seguidos.** Os planos escuros estão todos no começo do show, então o teto
  de um sexto era gasto inteiro nos primeiros 43 s: 14 cortes seguidos de
  backdrop, o "excesso" que o dono pediu para evitar. Agora são 22 cortes
  espalhados pelos 230 s.
- **O backdrop do rosto vai no telão cheio, o abstrato vai atrás.** Um
  segundo rosto por trás do vocalista competiria com ele.
- **Nenhum plano ocupa mais de um décimo da peça.** O plano 43 chegava a
  24 s — catorze aparições de um fragmento de 1,9 s.
- **Quando um plano volta no corte seguinte, a imagem nunca recua.** Oito
  cortes repetiam meio segundo do que acabaram de mostrar. Proibir a volta de
  vez custava a cor em 158 s, estrago maior.
- **O plano 00 ficou praticamente de fora** (decisão do dono, 28/12): são
  41,4 s de close de trompete, 46% de todo o material de close, e a abertura
  natural do show — mas só pode entrar nos 5 s de sopro.
- **A música fecha em 230,04 s; a peça tem 230,000 s.** Os 0,04 s que sobram
  são cortados. Imperceptível.

## Qualidade e tamanho do arquivo

- **CRF 20, não 18.** O material é escuro, granulado e cheio de luz piscando,
  o pior caso para o compressor. Medido: CRF 18 dá 547 MB, CRF 20 dá 338 MB,
  CRF 22 daria 228 MB. O 18 passava do limite de envio e o 22 come o detalhe
  nas sombras, que são quase toda a peça. **Custo:** um pouco mais de
  artefato do que com 18.
- **A peça sai em oito blocos, não num comando só.** Um comando com os 133
  cortes de uma vez chegava a 13,6 GB de memória e era morto pelo sistema;
  por blocos o pico é 5,2 GB. A junção final não recodifica, então dividir
  não custa qualidade nenhuma.

## Medição

- **A cor de cada plano vem de medição, não de mim.** A primeira versão
  pesava a matiz pela saturação, e em HSV um pixel quase preto mas azulado
  tem saturação máxima: o fundo escuro do palco abafava a luz da cena e
  *todo* plano saía entre 150° e 250°. Com o croma como peso, a matiz
  espalhou de 64° a 345°. Conferido num quadro grande: a medição estava
  certa e **minha leitura visual é que estava errada**.
- **O compasso começa em 0,5675 s, não em zero.** Essa fase pega 13% mais
  energia de ataque.
- **A janela de sopro ficou na medição conservadora** (decisão do dono):
  97,7–99,13 s e 101,25–104,84 s.

## O que a revisão final encontrou

Três defeitos que eu tinha dado por verificados e não estavam:

- **O zoom nunca animou.** O filtro `crop` calcula a largura e a altura uma
  vez só, na montagem do filtro — só a posição é recalculada quadro a quadro.
  A rampa que eu escrevi na largura entregava um recorte fixo de 6% nos
  cortes pares e nenhum nos ímpares: um salto de enquadramento, não um zoom.
  Minha verificação "rodei no ffmpeg de verdade" contou os quadros de saída,
  e um recorte fixo entrega os mesmos quadros.
- **O telão de trás saía magenta.** A mistura era feita em espaço YUV, que
  embaralha a cor: o backdrop laranja virava magenta. É o mesmo defeito que o
  telão cheio já documentava no comentário ao lado — e minha conferência
  visual não viu porque usei um trecho do backdrop que já era magenta.
- **Um rename deixou o programa da peça anterior quebrado**, e as três suítes
  continuaram verdes porque nenhuma delas carregava esse trecho.

## Achados menores, deixados para depois

- O campo `luma` em `annibal-cor.json` é na verdade o valor do HSV; o limiar
  funciona, o nome engana.
- As viradas de seção são medidas em passos de 2 s, então uma virada pode
  estar até 1 s da virada musical real.
- `cand.reduce` sem semente lançaria erro se nenhuma cor tivesse 8 s de
  estoque — inalcançável com este material.
- Os dois backdrops são posicionais em `comandos()` e visualmente
  intercambiáveis: trocar a ordem produz a peça errada em silêncio.
- O ponto de entrada no backdrop só é seguro porque a duração máxima de um
  corte mais a sobra (3,75 s) é menor que o backdrop (4,011 s).
- `cmd_cor` escreveria `NaN` (JSON inválido) se um plano não devolvesse
  quadro nenhum.
- O laço do backdrop é inalcançável na prática: nenhum corte chega aos
  4,011 s. Fica como rede.
- `annibal/render.ts` repete os parâmetros de compressão e a limpeza de
  metadado de `performance/render.ts`, que é o que a decisão 5 do design
  queria evitar.
