# Boas-vindas do dono, antes da abertura

16:9, uns 45 s. Ele fala para a câmera; os artistas escapam dele no meio da fala.
Ideia: **ele veio como ele mesmo, mas os personagens não deixam.** Por isso a
última frase tem graça, e por isso ele puxa a abertura.

| # | Fala | Na tela |
|---|---|---|
| 1 | Oi, Empire! Antes de todo mundo entrar no personagem, vim dar um oi como eu mesmo. | Em "eu mesmo" ele vira um artista |
| 2 | Calma. Ainda não. | Volta. Plano mais fechado |
| 3 | Isso aqui começou em 2008, no Orkut. Eu cheguei em 2010. | Só ele |
| 4 | A gente já foi iCharts. Já foi Music Wars. Já foi Rise. | Um artista por nome, 1 s cada |
| 5 | Hoje a gente é Empire. E fez dezoito anos. | Volta em "Empire" |
| 6 | Teve guerra, teve intriga, teve gente que jurou que ia embora... e tá aí, assistindo. | Vira em "intriga", volta em "e tá aí" |
| 7 | Só este ano foram quase trezentas músicas e mais de cento e vinte vídeos. | Relâmpago de vários clipes |
| 8 | Obrigado por cada lançamento, e por acreditarem no aplicativo. Em 2027 tem muito mais. | Só ele, plano aberto. Sem efeito: é a parte séria |
| 9 | Feliz ano novo! Agora, sim... vamos voltar pro personagem? | Estica a mão para fora do quadro, fecha e puxa a abertura |

Números do banco em 27/12: 289 músicas com data de 2026 no catálogo e 127 vídeos
enviados em 2026 (85 videoclipes; o resto é performance, lyric video e live, por isso "vídeos"). 2008 a 2026 são 18 anos.

## Como gravar

- Celular deitado (a cerimônia é 16:9), na altura dos olhos, em tripé. 4K a 30 quadros;
  1080p serve. Câmera traseira, sem filtro e sem zoom digital.
- Luz suave de frente e de lado (janela sem sol direto). Um abajur quente no fundo, à
  direita. Uns 2 m entre ele e a parede. Modo Cinema, se tiver.
- Camisa clara e lisa. Microfone de lapela; sem ele, outro celular gravando perto.
- Enquadrar do peito para cima, com espaço livre dos dois lados da cabeça.
- Onde há troca: terminar a frase, parar 1 s parado olhando para a câmera, seguir.
- **A puxada:** esticar a mão para a direita da tela até sair do quadro, fechar como quem
  pega uma moldura, trazer até perto do ombro em 1 s e segurar 2 s. Gravar três vezes.
- Três tomadas da fala inteira. Mandar o arquivo original pelo Drive (WhatsApp comprime).

## O teste

`OiTeste` (`video/src/oi/Teste.tsx`), 12 s, com uma silhueta no lugar dele:

    python3 scripts/oi-trilha.py oi.wav 372 36:96 128:196 puxa=236 cresce=284
    ffmpeg -i oi.wav -c:a aac video/public/oi/teste.m4a
    cd video && npx remotion render src/index.ts OiTeste ../saida/oi/teste-da-troca.mp4
