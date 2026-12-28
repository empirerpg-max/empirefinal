# O filme de boas-vindas: um disco que toca o ano

Decisão do dono em 28/12: sem narração. Uns 3 minutos, antes da abertura, com o ano
dividido em Lado A (janeiro a junho) e Lado B (julho a dezembro). O mashup é a trilha.
Substitui o roteiro narrado de `roteiro-boas-vindas.md` (o método do mashup continua lá).

| Momento | Tempo | Na tela | Som |
|---|---|---|---|
| 1. Prólogo | 20 s | A agulha a um fio do sulco. Letreiros: 2008. Orkut. / iCharts. / Music Wars. / Rise. / Hoje, somos todos Empire. | Chiado de vinil |
| 2. Lado A | 55 s | O disco sai da capa de vidro; clipes longos, um por vez | Mashup lento |
| 3. Maio | 5 s | O disco parado, no escuro: "Maio. Nenhum lançamento." | A música morre |
| 4. A virada | 5 s | O disco vira no ar e o Lado B rasga a imagem (defeito dos reels) | Silêncio, pancada |
| 5. Lado B | 75 s | A tela se divide a cada batida: 1, 4, 16, dezenas de clipes | Mashup cheio |
| 6. Final | 20 s | Todos os clipes viram o disco; no centro, a Fama dormindo. Mergulho nela e a abertura começa | A música para |

Dados (D1, 28/12): 52 músicas e 21 videoclipes no Lado A, 237 e 62 no Lado B. Entre 27/04
e 17/06 não há música nem vídeo novo. Nada de posição, prêmio ou número por artista.

Quadros-chave: composição `FilmeQuadros` (`video/src/filme/Quadros.tsx`), um quadro por
momento. Imagens em `video/public/filme/` (fora do git), refeitas com:

    disco.py cima cima.png 1400 12        # visto de cima: capa e disco de clipes
    rotulos.py geist.ttf cima.png         # rótulos A e B, e o disco com os 71 clipes
    disco.py agulha agulha.png 1920 8
    disco.py maio maio.png 1920 12 rotulo=rotulo-a.png giro=150 rot_luz=.03
    disco.py virada virada.png 1920 14 rotulo=rotulo-b.png giro=165

`lado-a.jpg` é o segundo 1,3 do trecho de EVA, Hot Lens 70mm; `lado-b.jpg`, o segundo 1 de
Amanda Brokne, Lighthouse.

Aprendizados: brilho de vinil não se pinta com degradê; cada sulco é uma valeta que
reflete caixas de luz, e os leques nascem sozinhos. Para acender um leque onde se quer, a
luz se calcula ao contrário (função `leque`). O pacote do Remotion copia a pasta pública
inteira (3,8 GB); com uma pasta mínima e `--public-dir`, cai de minutos para segundos.
