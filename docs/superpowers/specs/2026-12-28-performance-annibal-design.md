# Performance do Anníbal Páris — design

**Data:** 28/12/2026
**Estado:** aguardando aprovação do dono

## Intenção

Montar uma performance em vídeo de "bad friend", do Anníbal Páris, para o
jogo. O material é um registro de show ao vivo, e os dois backdrops gerados
gerados fora do repositório entram como o telão da turnê, ao fundo do palco.

A peça da Clara Kant respondia a uma pergunta só: *ela está cantando agora?*
Esta responde a outra, e é o que o dono pediu de diferente: **as cenas
precisam ter lógica de continuação**. Não basta cada corte ser bonito; a
sequência precisa ler como uma apresentação acontecendo, não como um
apanhado de planos.

## Metas

1. **Continuidade.** O espectador nunca deve sentir que pulou de lugar.
2. **Coerência de instrumento.** Ninguém sopra um trompete em silêncio.
3. **Ritmo.** O corte e o zoom andam com a batida da música, não contra ela.
4. **O telão existe.** Os backdrops aparecem como parte do palco, com a
   aparência de algo que a câmera capturou de um painel de LED.
5. **Nada identifica a origem.** Nem na imagem, nem em arquivo, nem em
   metadado.

## Não-metas

- Lipsync. O vocalista aparece quase sempre de longe, de gorro e com o rosto
  pintado; a boca não se lê. Não há o que sincronizar.
- Separar o cantor do fundo (rotoscopia). Caro e desnecessário: há caminho
  melhor, descrito adiante.
- Mapa de canto. Medido e descartado — ver "O que foi medido e não serviu".

## Anti-metas

Coisas que, se acontecerem, tornam a peça um fracasso mesmo que tudo o mais
funcione:

- Um plano de alguém **tocando trompete em close** sobre um trecho da música
  sem sopro.
- O **logotipo** que aparece no bumbo da bateria, visível em qualquer quadro.
- Um **quadro branco estourado** ou **preto** solto no meio da peça.
- Corte que salta de uma cor de palco para outra sem a música virar junto.
- Transição decorativa (cortina, giro, brilho). Corte seco e fusão curta, só.

## Restrições permanentes

Valem sem exceção e vêm do pedido do dono, repetido em 22/12 e de novo aqui:

- **O nome do artista é Anníbal Páris.** Nenhum outro nome de pessoa, banda,
  casa de show, marca de instrumento ou programa aparece em lugar nenhum: nem
  no vídeo, nem em nome de arquivo, nem em JSON gerado, nem em comentário de
  código, nem em metadado do MP4. Os arquivos de origem não são nomeados em
  nada que vá para o git.
- O teste que protege isso é **invertido**: em vez de procurar uma lista de
  nomes proibidos — o que exigiria escrevê-los —, ele exige que a lista de
  cortes não contenha texto livre nenhum, só números. Pega qualquer nome, não
  só os que alguém lembrou de listar.
- O MP4 sai com `-map_metadata -1` e o áudio do vídeo de origem é descartado
  inteiro.
- Os quadros do material de origem não entram no repositório (`saida/annibal-*`
  está no `.gitignore`).

## O material, medido

**Vídeo base:** 232,29 s, 1920×1080, 23,976 fps, 5568 quadros.
**Música:** 230,04 s, 99,38 BPM, 381 batidas numa grade de 0,604 s, primeira
batida no zero. A diferença entre os dois é de 2,25 s — o vídeo cobre a
música inteira.
**Backdrops:** dois clipes de 4,011 s a 24 fps, 96 quadros cada. Oito segundos
no total, então qualquer uso passa por repetição.

O detector achou **76 planos**, mediana 1,93 s. Três ressalvas que a medição
sozinha não dá e que vieram de olhar os quadros:

1. **Flashes de estrobo viraram cortes falsos.** Entre 179 e 194 s há 14
   "planos" abaixo de 0,5 s, alguns de 0,07 s com luz 233. São flashes de luz
   branca, não cortes.
2. **O detector partiu planos contínuos.** A sequência de 167 a 175 s é um
   plano só do trompetista, quebrado em quatro pelo detector por causa de
   flashes dentro dele. O construtor funde planos adjacentes de mesma cor,
   mesmo enquadramento e separados só por um pico de luz.
3. **O plano 23 não é trompete**, é o vocalista no microfone. Erro de
   classificação meu, corrigido.

### Cor: a espinha da continuidade

Medi a cor dominante de cada plano, em matiz circular ponderado pela
saturação. O show se organiza em blocos limpos:

| trecho | cor |
|---|---|
| 41,4 – 77,0 s | azul |
| 90,9 – 106,5 s | azul |
| 117,0 – 129,0 s | verde |
| 129,0 – 136,9 s | ciano |
| 136,9 – 148,3 s | azul |
| 149,0 – 156,7 s | roxo |
| 167,2 – 180,0 s | quente (a sequência do trompete) |
| 181,0 – 191,0 s | roxo |
| 198,9 – 211,7 s | azul |

É disso que sai a regra de continuidade, e ela é testável sozinha.

### Trompete: 47% do vídeo

| categoria | planos | duração |
|---|---|---|
| close, bocal na boca | 16 | 89,6 s |
| plano aberto ou silhueta | 9 | 16,1 s |
| segurando, sem tocar | 1 | 4,0 s |

### Exclusões

| motivo | planos | perda |
|---|---|---|
| logotipo no bumbo, sem janela limpa | 17, 24, 28, 33 | 11,4 s |
| blackout | 6, 18, 35, 40, 52, 68 | 4,4 s |
| flash branco estourado | 51, 54, 56, 62, 63, 69 | 0,8 s |

Varri os 20 planos que mostram a bateria. Nos closes o bumbo aparece de cima,
liso, sem o símbolo; nos quatro acima ele é legível em todos os quadros, e
conferi quadro a quadro que não há janela limpa dentro deles.

### O orçamento fecha

| | |
|---|---|
| total | 232,2 s |
| exclusões | −16,6 s |
| utilizável | 215,6 s |
| closes de trompete (presos ao sopro) | 89,6 s |
| **livre** | **126,0 s** |
| música | 230,0 s |
| **reuso necessário** | **1,79×** (a Clara Kant precisou de 3,70×) |

Os 89,6 s de close de trompete não entram nessa conta de reuso: eles cabem
nos 5,0 s de sopro e nada mais. Na prática a peça inteira sai dos 126,0 s
livres, o que é folgado — mas significa que 39% do vídeo existe para preencher
cinco segundos.

## O que foi medido e não serviu

Registrado porque poupa a próxima pessoa de repetir.

**O mapa de canto.** A separação de voz funcionou — voz e base ficaram com
correlação de 0,12, o grave foi 99% para a base e a faixa vocal 70% para a
voz. Mas nesta música a voz é quase contínua: a faixa dinâmica dela é de
9,7 dB, contra os 35 dB da Clara Kant, que tinha intro instrumental e buracos
entre frases. A régua "canta / não canta" não separa nada aqui, e o detector
devolveu zero frases porque seu piso é o quantil 30% da própria faixa.

**A detecção de sopro por via indireta.** Três tentativas: brilho espectral,
pente harmônico no espectro, e autocorrelação no tempo com votação entre seis
limiares. A primeira deu zero trechos, a segunda deu dois, a terceira deu dois
diferentes. Um indicador que pula assim quando se mexe num número não é
medição. **Decisão do dono (28/12): seguir pela medição conservadora** — só o que
sobreviveu a todos os seis limiares, que é exatamente **97,70–99,13 s e
101,25–104,84 s, 5,0 s no total**. Os outros três resultados
(10,8 s em dois trechos; 16 s em sete) ficam registrados como descartados,
para ninguém reaproveitá-los por engano.

## Abordagens consideradas

### Como a peça se organiza

| | o que troca |
|---|---|
| **a) canto / não-canto**, como a Clara Kant | Não funciona: a voz é contínua nesta música. Descartada por medição, não por gosto. |
| **b) seção + batida + bloco de cor** ✅ | Usa o que esta música e este vídeo realmente oferecem: 381 batidas medidas, 15 viradas de seção, 9 blocos de cor. É a lógica de continuação que o dono pediu. |
| c) ordem cronológica do show | Honesta, mas joga fora a correspondência com a música e desperdiça os planos bons do fim. |

**Escolhida: (b).** Corte dentro do bloco de cor é invisível e pode cair em
qualquer batida; corte entre blocos é uma virada e só acontece numa virada de
seção da música. Essa é a regra inteira.

### O trompete

| | o que troca |
|---|---|
| a) todo plano com trompete preso ao sopro | Perde 47% do material de uma vez. A peça passa a repetir os mesmos poucos planos. |
| **b) três níveis** ✅ | Só os 16 closes com o bocal na boca ficam presos. Planos abertos e silhuetas andam livres, porque neles não se lê se o som está saindo. |
| c) zoom fechado no rosto para tirar o trompete do quadro | **Testada e rejeitada**: o bocal está encostado na boca em todos os closes, então não há enquadramento que mostre o rosto sem o instrumento. |

**Escolhida: (b)**, a mesma lógica que funcionou na Clara Kant, onde cada
plano foi classificado por quanto da boca dela dava para ler.

### O telão

| | o que troca |
|---|---|
| a) colar o backdrop como plano inteiro, sem tratar | A cor briga: o palco é azul, roxo, verde e ciano, e o backdrop é fogo laranja. Lê como material estranho colado. |
| **b) telão cheio, tratado** ✅ | Pixel de LED, grade, vinheta, contraste e grão de câmera. Testado: fica com cara de telão filmado. Para as viradas de seção. |
| **c) telão por trás, em screen a ~40%** ✅ | O backdrop entra onde o palco é escuro e o músico continua nítido na frente. Testado nos planos do vocalista e do trompetista. Para o meio das seções. |
| d) compor atrás da silhueta com máscara de luminância | **Testada e rejeitada**: os planos de contraluz são escuros demais, a máscara não preserva nada e o backdrop domina o quadro. |
| e) substituir só a área dos painéis de LED que já existem no palco | Exige máscara manual por plano, e os painéis são pequenos e irregulares. Custo alto, ganho baixo. |

**Escolhidas: (b) e (c) juntas.** O vermelho não é intruso: é a cor da capa
do single, então o telão vermelho atrás de um palco azul tem razão de existir
— é a identidade do artista projetada no palco.

Nota sobre realismo: o dono disse em 28/12 que o Anníbal é ao mesmo tempo o
vocalista do vídeo e o rosto do backdrop, e que **não é para se prender ao
realismo, porque é um jogo**. Então o rosto no telão pode aparecer junto com
o vocalista em cena sem que isso seja tratado como erro.

## Decisões tomadas na checagem de construtor

Um construtor fresco leu este documento e levantou dez pontos. Oito eram
decisões que cabiam a mim; ficam registradas aqui com o motivo, porque todas
mudam o que se constrói.

1. **"Mesmo bloco de cor" quer dizer mesma COR, não o mesmo bloco contíguo.**
   Contíguo é insatisfazível: a música tem um trecho de 61,4 s sem virada de
   seção (37,9 → 99,4 s), e o bloco azul de 41,4–77,0 s tem só ~19 s de
   material livre — daria 3,2× de reuso dentro de um trecho ininterrupto, que
   é justamente o que o número global de 1,83× esconde. Com a cor como
   etiqueta, o azul reúne ~75 s em quatro blocos e o trecho fecha.
2. **Todo plano carrega sua cor; não existe plano "fora de bloco".** Os
   blocos da tabela são leitura, não estrutura. Medi a cor dos 76, inclusive
   dos ~105 s que ficaram fora de bloco contíguo — entre eles o plano de
   abertura e os últimos 20 s.
3. **A exclusão vence a fusão.** Onde um plano fundido contiver quadros da
   lista de excluídos, vale o mecanismo de `janela` da Clara Kant: o pedaço
   só pode nascer dentro da parte limpa. Um corte nunca pode cair em quadro
   branco estourado, mesmo dentro de um plano que o detector partiu por flash.
4. **As medições vão para o git**, em `scripts/performance/dados/`, com nome
   próprio desta peça, e `medir.py` ganha os subcomandos que faltam (ritmo,
   cor, sopro). Hoje elas vivem só num rascunho de sessão, que some — e as
   listas de exclusão são por índice de plano, então uma re-exportação
   diferente renumeraria tudo e os índices passariam a apontar para o material
   errado, em silêncio. É exatamente a falha que a regra do logotipo existe
   para impedir.
5. **Um motor, não dois.** O `render.ts` (encode, metadados, contagem de
   quadros, folha de contato) é genuinamente comum e fica parametrizado. O
   agendamento é que difere: a Clara Kant agenda por frase, esta agenda por
   batida, então nasce um módulo de agendamento novo ao lado do existente, sem
   tocar no dela. Catálogo é por peça e nasce novo. Duplicar o render criaria
   duas cópias da lógica de metadado e de quadro que divergiriam.
6. **O limite do telão é um sexto no total**, somando os dois tratamentos.
   O tratamento (c) — telão por trás, em screen — **conta como pedaço novo**
   para a regra de não repetir: ele muda o que se vê, não só a cor. Isso alivia
   o orçamento de reuso de verdade, e o catálogo ganha esse eixo.
7. **Os dois backdrops não se misturam.** O do rosto tem movimento de câmera
   próprio dentro dos seus 4 s, então laço vai-e-volta o faria rebobinar à
   vista; ele entra inteiro, uma vez por aparição, e é o preferido para o
   tratamento (c) atrás do vocalista. O abstrato, sem rosto e sem movimento
   marcado, é o que faz laço e o que serve ao telão cheio.
8. **Zoom é rampa por corte, não pulso por batida.** Começa e termina em
   batidas medidas, amplitude até 6%, e **nunca abaixo de 100%**, para a borda
   do quadro não aparecer. Um pulso de 6% a 99,38 BPM seria um tremor visível;
   o pedido foi "mais bem produzido", e rampa é o que soa produzido.
9. **O fim do material é o fim da peça.** O plano 75 (20,47 s) fica reservado
   para o fecho, pelo mesmo mecanismo que a Clara Kant já usa para guardar um
   plano para a última frase; seus últimos ~8 s, que são preto puro, ficam fora
   por janela. O plano 74 (a plateia, 8,73 s) fica reservado para o ponto alto.
   Sem isso, ~25 s de material que lê como "o show acabou" entrariam em
   qualquer lugar da peça.
10. **Os trompetistas são dois.** O plano de abertura é um homem; os outros 25
    planos de trompete são outro, de camisa e barba diferentes. Nunca cortar de
    um direto para o outro: lê como erro de continuidade, que é o que esta peça
    existe para evitar.

## Decisões do dono (28/12, depois da checagem)

**Sopro: medição ao pé da letra.** Os closes ficam presos aos 5,0 s medidos,
sem exceção para a abertura. O custo foi dito e aceito: o plano 00, que são
41,4 s de trompete em close e a abertura natural do show, representa 46% de
todo o material de close e fica praticamente fora. A peça abre com outro
plano. Se o dono ouvir as seis amostras depois e aparecer sopro no começo da
música, essa decisão se revisita sem refazer nada — só muda a janela.

**Baterista: entra.** Ele toca de sunga e máscara em 9 planos (09, 12, 14,
16, 26, 32, 34, 71, 73). Levantei porque a regra permanente do dono fala em
evitar nudez em cena; ele decidiu que para esta peça os planos entram. Os
blocos verde e ciano ficam inteiros e o orçamento não muda.

## A peça: regras de montagem

1. **Grade.** Todo corte cai numa batida medida (0,604 s). Nenhum corte cai
   fora da grade.
2. **Continuidade.** Cortes consecutivos vêm do mesmo bloco de cor. Mudar de
   bloco só numa virada de seção da música.
3. **Trompete.** Close com bocal na boca, só dentro dos trechos de sopro
   medidos. Aberto, silhueta e o plano de segurar, livres.
4. **Zoom.** Zoom in e out lentos, ancorados na batida, amplitude pequena
   (até 6%). Serve para dar vida a plano repetido, e é o que permite usar o
   mesmo pedaço duas vezes sem que leia como repetição.
5. **Telão.** O telão cheio aparece nas viradas de seção; o telão por trás,
   dentro das seções. Nenhum dos dois ocupa mais de um sexto da peça, e os
   oito segundos de backdrop entram em laço vai-e-volta para não costurar.
6. **Duração.** Pedaços entre 0,8 s e 3,5 s, sem exceção. (A versão anterior
   abria uma exceção para o plano de abertura; ela morreu com a decisão do
   dono de prender os closes ao sopro, porque esse plano é justamente um
   close e não abre mais a peça.)
7. **Fusão.** Corte seco entre planos diferentes; fusão de oito quadros só
   entre pedaços do mesmo plano. Nenhuma transição decorativa.
8. **Saída.** 1920×1080, 30 fps, faixa de TV, número de quadros fixado pela
   lista de cortes, áudio normalizado perto de −14 LUFS.

## O que fica para o construtor

- A classificação dos 76 planos (tipo, cor, exclusão, nível de trompete) mora
  num arquivo só, como o `catalogo.ts` da Clara Kant: veio de olhar, não de
  medir, e duplicá-la faria uma cópia ser corrigida e a outra não.
- A fusão de planos que o detector partiu por flash.
- A escolha de qual pedaço entra em cada batida.

## Riscos

1. **A medição de sopro pode estar errada para menos.** Se a música tiver
   sopro em mais lugares, a peça desperdiça 89,6 s de bom material. É o erro
   escolhido conscientemente: erra para menos, nunca mostra alguém soprando em
   silêncio. O dono pode corrigir ouvindo as seis amostras que mandei.
2. **O detector de seções tem buracos.** Entre 37,9 e 99,4 s ele não achou
   virada nenhuma — 61 segundos. Pode ser a música, pode ser o detector. Se
   for o detector, a peça fica monótona nesse trecho.
3. **Os backdrops são curtos.** Oito segundos para uma peça de quase quatro
   minutos. Se o laço vai-e-volta ficar perceptível, é melhor usá-los menos do
   que o orçamento permite.
