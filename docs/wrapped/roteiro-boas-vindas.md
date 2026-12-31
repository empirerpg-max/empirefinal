# Boas-vindas do dono, antes da abertura

**Substituído em 28/12 por `filme-lado-a-lado-b.md` (sem narração).** O mashup abaixo continua valendo.

**Decisão de 28/12:** ele só narra. Na tela passa a retrospectiva do ano, com os clipes
no ritmo de um mashup das músicas. Nada pago. (A versão com ele virando os artistas e o
teste da troca ficam no histórico; a distorção dos reels vira a passagem entre blocos.)

## Roteiro da narração (uns 60 a 70 s)

| Fala | Na tela | Mashup |
|---|---|---|
| Oi, Empire! Antes de todo mundo entrar no personagem, aqui sou eu mesmo. | Preto, só a legenda e um clipe pequeno acendendo | Abafado, ao longe |
| Isso aqui começou em 2008, no Orkut. Eu cheguei em 2010. Já fomos iCharts, já fomos Music Wars, já fomos Rise. Hoje somos todos Empire. | Os nomes, um a um, com a distorção dos reels | Abre devagar |
| Este ano teve guerra, teve intriga, teve gente que jurou que ia embora... e tá aí, assistindo. | Clipes de drama, um por frase | Só a base |
| E teve música. Quase trezentas. E mais de cento e vinte vídeos. Olha só. | Os clipes se multiplicam na tela | Sobe e para em "olha só" |
| *(sem fala, 15 a 20 s)* | Todos os clipes, cortados na batida | Cheio, com as vozes |
| Obrigado por tudo neste ano, por cada lançamento e por acreditarem no aplicativo. Em 2027 tem muito mais. | Clipes lentos, um de cada vez | Quase some |
| Feliz ano novo. Agora, sim... vamos voltar pro personagem? | Os clipes encolhem para uma caixa: é a Fama dormindo, e a abertura começa | Silêncio |

Sem posição, prêmio ou número por artista: não pode entregar resultado.
Números do banco em 27/12: 289 músicas de 2026 no catálogo e 127 vídeos enviados em 2026
(85 videoclipes; o resto é performance, lyric video e live, por isso "vídeos").

## O mashup

Regras tiradas de `UceyL1n/music-mashup-studio`: uma base só por bloco, nunca duas vozes
juntas, voz com o timbre preservado ao mudar o tom. O código é nosso, em `scripts/mashup/`,
na ordem dos números; roda numa pasta com `wav/` (músicas inteiras), `st/`, `g/`, `p/` e
`dl/kim.onnx` (separador `Kim_Vocal_2`, do release `all_public_uvr_models` de
`TRvlvr/model_repo`). Separar 30 s de música leva uns 24 s, sem placa de vídeo.

Amostra (`saida/oi/amostra-mashup.mp3`, 51 s, 130 batidas por minuto):

| Compassos | Base | Voz | Tom |
|---|---|---|---|
| 2 a 10 | Amanda Brokne, Lighthouse | Max Gorghan, Follia | sem mexer |
| 10 a 18 | Max Gorghan, Follia (+1) | Alexxa Hills, baddest of them all (-2) | |
| 18 a 26 | Rayna, Boys (+1) | Amanda Brokne, Lighthouse | voz sem mexer |

Aprendizados: `librosa.beat.beat_track` derruba o Python 3.13, daí a batida medida por
Fourier; quase toda música tem batida inteira (126, 128, 130, 132...); para saber quem
combina, comparar a voz de uma com a base da outra compasso a compasso, com a média
descontada (sem isso todo par parece bom); alinhar pelo bumbo, não pela batida geral.

## O teste

`OiTeste` (`video/src/oi/Teste.tsx`), 12 s, com uma silhueta no lugar dele:

    python3 scripts/oi-trilha.py oi.wav 372 36:96 128:196 puxa=236 cresce=284
    ffmpeg -i oi.wav -c:a aac video/public/oi/teste.m4a
    cd video && npx remotion render src/index.ts OiTeste ../saida/oi/teste-da-troca.mp4
