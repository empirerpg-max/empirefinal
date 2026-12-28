# O filme de boas-vindas: um disco que toca o ano

Decisão do dono em 28/12: sem narração. Uns 3 minutos, antes da abertura, com o ano
dividido em Lado A (janeiro a junho) e Lado B (julho a dezembro). O mashup é a trilha.
Substitui o roteiro narrado de `roteiro-boas-vindas.md` (o método do mashup continua lá).

Filme e abertura viraram **uma peça só** ("grande abertura", pedido do dono), de 3min14.
Os instantes vivem em `video/src/filme/roteiro.ts`; imagem e trilha leem de lá.

| Momento | Tempo | Na tela | Som |
|---|---|---|---|
| 1. Prólogo | 0:00 | A agulha desce. Letreiros: 2008. Orkut. / iCharts. / Music Wars. / Rise. / Hoje, somos todos Empire. | Colchão escuro; aos 13,4 s a agulha encosta e o Lado A começa dentro do sulco |
| 2. Lado A | 0:17 | A capa abre e vira a tela; um clipe por vez, cortes na batida | Mashup a 112: 3 bases, 6 vozes |
| 3. Maio | 1:15 | O disco parado: "Maio. Nenhum lançamento." | Só chiado |
| 4. A virada | 1:20 | O disco vira no ar e o Lado B rasga a imagem | Raspada, subida, pancada |
| 5. Lado B | 1:24 | A tela se divide conforme os meses enchem | Mashup a 130: 7 trechos, 9 vozes |
| 6. A parede | 2:34 | Todos os videoclipes do ano; a parede se enrola e vira o disco, com a Fama de rótulo | A música para; sobra a base de longe, a 120 |
| 7. O sono e a abertura | 2:53 | A Fama do disco é a que acorda na abertura; 2026 se revela no refrão mais forte | Volta do mashup a 120 na pancada (9 compassos exatos depois da parada) |

**Emenda com a abertura:** ela entra aos 1,5 s (dormindo), pula de 5,93 para 11,93 s (três
compassos inteiros, dentro do borrão da câmera) e segue até o fim. Dos saltos com nome fica
só o primeiro, porque o filme já mostrou o ano.

Refazer, na ordem (S = pasta de trabalho; dentro dela `mash/` e `filme/`):

    scripts/filme/afinar.py batidas.json                # batida de cada clipe (já aplicado em batidas.json)
    scripts/filme/plano_a.py a.json ; plano_b.py b.json # os cortes e os créditos (creditos.json)
    scripts/filme/montagem.py a.json batidas.json lado-a.mp4   # idem lado-b
    scripts/filme/parede.py batidas.json parede.mp4
    scripts/filme/sequencia.py agulha|maio|virada ...   # o disco em movimento
    scripts/mashup/7-lado.py plano-a.json ladoA.wav     # idem ladoB; final com SB=s120
    scripts/filme/trilha.py pasta-do-mashup trilha.wav
    scripts/filme/conferir_batida.py trilha.wav         # tem de dar "fora da grade: 0"
    remotion render Filme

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

Aprendizados:

- **Medir a batida pelo ataque ouvido.** O detector de batidas errava de 20 a 120 ms, diferente
  em cada música; somadas, as bases embolavam. `scripts/mashup/8-grade.py` mede e
  `ajuste.json` corrige: a trilha inteira ficou a menos de 10 ms da grade.
- Música sem pulso firme (nitidez perto de 1 no `8-grade.py`, como BABYLON) não serve de base
  nem de voz: não há andamento para casar.
- Bases de músicas diferentes colam com uma percussão comum discreta (chimbal no contratempo,
  palma no 2 e no 4); o rufo e uma batida de silêncio antes da queda fazem a volta parecer maior.
- Quem canta aparece na tela enquanto canta (Lado A inteiro).
- Clipe com legenda queimada: cortar a faixa de baixo (`LEGENDA` em `montagem.py`).
- Folha de cenas antes de escolher: evita nudez, títulos e quadros pretos.
- Brilho de vinil não se pinta com degradê; cada sulco é uma valeta que
reflete caixas de luz, e os leques nascem sozinhos. Para acender um leque onde se quer, a
luz se calcula ao contrário (função `leque`). O pacote do Remotion copia a pasta pública
inteira (3,8 GB); com uma pasta mínima e `--public-dir`, cai de minutos para segundos.
