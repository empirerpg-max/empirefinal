# Boas-vindas do dono, antes da abertura

16:9, uns 50 a 60 s. Ele fala sentado, no microfone. **Ele veio como ele mesmo, mas os
personagens não deixam.** Quem fala pelos artistas é ele, com a roupa normal: a
roupa, o cabelo e os acessórios entram na edição, com o rosto dele intacto, e a distorção
dos reels cobre a troca. Um relance do
clipe original de cada um ajuda a reconhecer. Não se troca nem se anima o rosto de gente real.

## Roteiro

| Quem | Fala | Como |
|---|---|---|
| Você | Oi, Empire! Antes de todo mundo entrar no personagem, vim dar um oi como eu... | Sorrindo, à vontade |
| Max Gorghan | ...mesmo. | Queixo erguido, sorriso convencido |
| Você | Calma. Ainda não. | Leva um susto, se recompõe |
| Você | Isso aqui começou em 2008, no Orkut. Eu cheguei em 2010. De lá pra cá... | Contando uma história |
| Annibal Paris | ...já fomos iCharts. | Sério, voz baixa |
| Alexxa Hills | Já fomos Music Wars! | Dramática, boca bem aberta |
| Cowboy Fresh | Já fomos Rise. | Um aceno de cabeça, devagar |
| Você | E hoje somos todos Empire. Dezoito anos, gente! | Orgulhoso |
| Paul Carter | Teve guerra. | Imóvel, cara de enterro |
| Dagny | Teve intriga. | Quase cochichando |
| Amanda Brokne | Teve gente que jurou que ia embora... | Revira os olhos |
| Raven | ...e tá aí, assistindo. | Olha de lado e volta para a câmera |
| Você | Só este ano, foram quase trezentas músicas... | Rindo da anterior |
| Sa5m | ...e mais de cento e vinte vídeos! | Animada |
| Você | Obrigado por tudo neste ano. Por cada lançamento, e por acreditarem no aplicativo. Em 2027 tem muito mais. | Calmo e sincero. Aqui não tem efeito nenhum |
| Rayna | Feliz ano novo! | Bem aberta |
| TED | Feliz ano novo! | Braço aberto, de mestre de cerimônias |
| Todos os outros | Feliz ano novo! | Uma vez cada; vira uma sequência rápida de rostos |
| Você | Agora, sim. Vamos voltar pro personagem? | Estica a mão e puxa a abertura |

Números do banco em 27/12: 289 músicas com data de 2026 no catálogo e 127 vídeos
enviados em 2026 (85 videoclipes; o resto é performance, lyric video e live, por isso
"vídeos"). 2008 a 2026 são 18 anos.

## O que entra nele, por personagem

| Quem | Visual |
|---|---|
| Max Gorghan | Chapéu bucket claro, óculos escuros pequenos, regata brilhante |
| Annibal Paris | Boné claro, óculos escuros, moletom claro com capuz |
| Alexxa Hills | Cabelo loiro liso, óculos escuros enormes, casaco brilhante |
| Cowboy Fresh | Chapéu de cowboy, camisa escura, luz verde |
| Paul Carter | Blazer preto, camisa branca, óculos escuros grandes |
| Dagny | Cabelo preto liso, camiseta preta, batom vermelho |
| Amanda Brokne | Cabelo loiro bagunçado, olho bem preto, colares, jaqueta preta |
| Raven | Boné preto virado para trás, blusa marrom |
| Sa5m | Boné branco com a aba baixa, regata cinza |
| Rayna | Cabelo loiro solto, camisa xadrez de flanela |
| TED | Terno vermelho fechado |

## Preparar

- Celular **deitado**, câmera traseira, 4K a 30 quadros, em tripé, na altura dos seus olhos.
- Enquadre do peito para cima, com você no centro. Deixe **um palmo livre acima da cabeça**, para caber chapéu e peruca.
- Camiseta lisa, clara e justa. Sem boné, óculos, colar ou capuz. Cabelo fora do rosto.
- Microfone vindo da **sua direita**, abaixo do queixo, sem cobrir a boca nem o peito. O lado esquerdo fica livre para a puxada.
- Luz suave de frente, igual dos dois lados do rosto. Um abajur quente ao fundo e a parede longe de você.
- Trave o foco e a exposição (segure o dedo na tela). Modo avião, ventilador desligado.

## Gravar

- O roteiro inteiro na ordem, três vezes. As falas dos personagens também são suas: mude a cara e a voz.
- Antes e depois de cada fala de personagem, 1 segundo parado, olhando para a câmera.
- Nas falas de personagem, nada de mão no rosto e cabeça quase de frente. A roupa e o cabelo seguem melhor.
- Depois, "Feliz ano novo!" onze vezes seguidas, uma com a cara de cada personagem.
- Se o som for gravado à parte, bata uma palma no começo de cada vídeo.

## A puxada

- Use a **mão esquerda**: na tela, ela sai pela direita.
- Estique o braço para o lado até a mão sumir do quadro e feche, como quem pega uma moldura.
- Traga até perto do ombro em 1 segundo e segure por 2 segundos. Grave três vezes.

## Enviar

- Os arquivos originais, pelo Drive. O WhatsApp comprime.
- Sem filtro e sem corte.

## Como a roupa entra

Skill oficial `fal-ai-community/skills` (fal.ai), edição de vídeo com o Kling O3:
`fal-ai/kling-video/o3/pro/video-to-video/edit`. Trechos de 3 a 10 s, 720p a 2160p, até
200 MB, `keep_audio` ligado, até 4 imagens de referência. Preço achado em 27/12:
US$ 0,168 por segundo. Referência sempre de **roupa e acessório**, nunca do rosto do artista;
o pedido manda manter o rosto, a boca e o fundo dele. Testar um personagem antes dos onze.
Falta o dono criar a conta e a chave. Runway Aleph saiu do ar em outubro.

## O teste

`OiTeste` (`video/src/oi/Teste.tsx`), 12 s, com uma silhueta no lugar dele:

    python3 scripts/oi-trilha.py oi.wav 372 36:96 128:196 puxa=236 cresce=284
    ffmpeg -i oi.wav -c:a aac video/public/oi/teste.m4a
    cd video && npx remotion render src/index.ts OiTeste ../saida/oi/teste-da-troca.mp4
