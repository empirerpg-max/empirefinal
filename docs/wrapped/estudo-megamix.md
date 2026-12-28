# Estudo: o megamix que o dono chamou de perfeito

Referência: "AIN'T IN 2026", do Adamusic (13min55, mais de 125 músicas). Medido em 28/12
com separação de voz, detector de cortes e folhas de quadros. O arquivo não fica no
repositório; só a gramática foi aproveitada, nenhum som nem imagem.

## Som
| O que ele faz | Medida |
|---|---|
| Fica num tom só por muito tempo e troca as vozes por cima | 40 a 100 s em cada tom (Si, Fá# menor/Lá, Sol, Fá#, Si♭ menor, Lá♭) |
| O andamento sobe por ato e depois cai para as baladas | 113 → 126 → 130 → 138 → 150 → 160/80 → 136 → 113 |
| Voz sempre presente | 92% a 100% do tempo; silêncio máximo de 0,5 s |
| A cor da voz muda o tempo todo | cerca de 32 vezes por minuto, uma a cada 1,9 s |
| A base muda no meio da frase, sem parar a voz | 12 a 16 vezes por minuto |
| Começa baixo e cresce | −25 dB na abertura, −10 a −12 dB no meio |
| Som final alto | −10 LUFS |

A quantidade de músicas por minuto do nosso primeiro mashup era parecida (uma a cada 6,5 s).
O que faltava não era quantidade: era ficar no mesmo tom, trançar as vozes e trazer de volta
quem já cantou. Trocar de tom a cada bloco soa como playlist.

## Imagem
- Clipe em **tela cheia**; dois lado a lado só em momentos raros.
- 903 cortes: plano mediano de 0,77 s; 10% abaixo de 0,23 s; nas baladas, 1,2 a 1,7 s.
- Quem canta aparece. O corte vai e volta entre 4 a 6 clipes da mesma passagem.
- **Cada ato tem uma cor**: ouro e sépia, azul e verde de palco, colorido de estúdio, escuro
  com vermelho, 4:3 desbotado, pôr do sol. Os clipes são escolhidos pela cor também.
- Títulos raros e pequenos em cima da imagem: "2026", o nome do vídeo, "ACT I" a "ACT 6",
  "The End". Um letreiro por ato, por 2 a 4 s, sem cartela.
- Abre em 4:3, escuro e lento; a tela se alarga quando a música entra.
- Fecha com a capa do projeto e a lista das músicas.

## O que passa para o nosso
1. Seções com um tom e uma cor cada. Lado A e Lado B são os nossos atos.
2. Trança de 2 compassos: X, Y, X continua, Z. No auge, o refrão com a própria base e outra voz
   respondendo por baixo.
3. A imagem segue quem canta.
4. Volume do meio mais alto, abertura baixa.

## Como o nosso é feito (scripts/mashup/megamix)
1. `1-refroes.py` acha andamento, tom e o refrão de cada música; `2-primeiro-tempo.py` acerta o primeiro tempo do compasso.
2. `3-separar.py` separa voz, bateria e harmonia só em volta do refrão.
3. `4-casar.py` monta cada passagem (`secoes-*.json`): escolhe um tom e um andamento e decide quem canta sobre quem.
4. `7-vozes-finas.py` separa de novo, em três passadas, só o que foi usado.
5. `5-mixar.py` mixa; `6-conferir.py` mede batida, volume e buracos.
6. `marcas.py` diz quem canta quando e em que segundo do clipe; `8-buscar-imagem.py` busca esse segundo pelo link do app;
   `9-plano.py` decide os cortes; `scripts/filme/montagem.py` monta.

## O que deixava a voz com som de robô (pedido do dono em 28/12)
| Causa | Conserto |
|---|---|
| Trecho quase sem canto: o que se ouvia era só o resto da separação, aumentado | só entra voz que no original esteja a menos de 10 dB da base |
| Esticar 20% e subir ou descer 3 semitons | a música entra na passagem do andamento dela (até 8% para a base, 15% para a voz) e o tom da passagem é escolhido para que os refrões mudem no máximo 1 semitom |
| Mudar tom e velocidade com o motor simples | Rubber Band R3 (`rubberband -3`), com o timbre da voz preservado |
| Sussurro de separação entre as palavras | expansor suave abaixo de -28 dB do pico da frase |

E no instrumental: nos refrões com a própria base toca **a gravação original**, sem separar nada; nas outras bases,
o instrumental anda numa peça só (bateria e harmonia juntas), sem palma nem chimbal por cima e com menos compressão.

## O que a imagem ensinou (28/12)
- **Sincronia exata é possível**: o segundo cantado mais o mesmo segundo do clipe dão boca e voz juntas. O script confere pelo som (0 a 1 ms de diferença).
- **O instante certo nem sempre é um bom quadro.** `folha.py` mostra nove quadros de cada trecho; `escolher.py` guarda o que serve. Fora: cena íntima, legenda queimada, quase preto, letreiro. No lugar entra outra cena do mesmo clipe (`cenas-boas.json`), sem repetir enquanto houver opção.
- Procurar sempre arquivo que falta ou que acaba antes da janela: vira quadro vazio, e no vídeo pronto passa como piscada.
- Ler clipe aos pedaços pela rede trava. Baixar inteiro, cortar aqui e apagar. O Drive tem limite por dia: quem bateu nele usa as cenas que já estão no projeto.
- Cena muito escura some no telão: `montagem.py` abre a meia-luz sozinho, sem mexer no preto nem no branco.
- Base com um compasso vazio no meio derruba a música. A nota da base conta o pior compasso, não só a média.
- O refrão com a gravação original precisa começar no compasso certo dele, não no múltiplo de quatro mais perto.

## Conferir o filme pronto
- `scripts/filme/quadros-vazios.py filme.mp4`: trechos escuros, parados e piscadas de um quadro.
- `scripts/filme/quadros-perdidos.py filme.mp4 lado-a.mp4 514`: compara cada quadro do filme com a montagem. O render às vezes perde o clipe em um quadro só (aconteceu no 3483) e, a olho, parece uma piscada. Conserta-se com o quadro refeito por cima, sem renderizar tudo.
- `scripts/filme/quadros-lisos.py`: diz se a piscada é do próprio clipe (flash de montagem, fica) ou nossa.
- O nome do artista só fica na tela enquanto a imagem é dele. Se ficar durante a passagem inteira, dá nome errado a quem aparece no meio.
- Olhar a capa de cada lado com o título por cima, em tamanho grande: uma roupa tomara que caia cortada pelo título parece nudez.

## Acabamento do som (28/12, a partir de três referências do dono)
Lidas: `kajisho5/voice-enhance-skill`, `audio-quality-controller` (buildwithclaude) e `mastering-engineer` (claude-ai-music-skills).

| Ideia | O que medimos | Decisão |
|---|---|---|
| Isolar voz (DeepFilterNet) | é feito para fala e apaga o que não é fala | fora: apaga canto |
| Tirar vazamento entre faixas | o instrumental já está 20 a 39 dB abaixo na voz separada | fora: não há o que tirar |
| Tirar sala (WPE) | tira mais do canto (até 2 dB) que das pausas | fora |
| Medir antes e depois, voz por voz | `10-exame.py`: altura sobre a base, chiado do s, brilho, pico real, cliques, fase | dentro |
| Timbre parecido entre as faixas | as vozes variavam 8 dB no brilho e 4,5 dB no s | `timbre()` no `5-mixar.py`: hoje 2,5 e 1,1 |
| Curva de uma referência | agudo 2 dB acima do megamix | masterização pela curva dele, no máximo 2 dB |
| Pico real | -0,3 dBTP | `teto.py`: -1,5 dBTP, solta em 150 ms |

Voz robótica, na nossa medição, era voz **abafada**: a separação leva o que está acima de 10 kHz. Harmônicos feitos da própria voz devolvem.
Sílaba que salta se segura na voz. Se chegar ao teto final, a música inteira afunda junto.

## O nome na tela
"Tocando:" fica parado do começo ao fim do lado; só música e artista trocam, quando a música troca. Nome que entra e sai a cada corte cansa.

## Trocar uma música sem refazer o filme (SA5M no lugar da Amanda, 28/12)
Foi preciso: a música nova em `B.json` (tom e velocidade medidos), `7-vozes-finas.py`, `5-mixar.py`, `marcas.py`,
`8-buscar-imagem.py`, `9-plano.py`, e só depois montar as seções que mudaram.

- Escolher a passagem pela conta, não pelo gosto: *WISDOM TOOTH* vai de 140 para 125 bpm, o que já desce os 2 semitons que o trecho pedia. Quase nada é esticado.
- Voz quase falada não tem tom que case com outra base: vai com a gravação original dela.
- Mudar uma música mexe na sobra das outras cenas. Comparar o plano novo com o antigo, janela por janela, e devolver os cortes que já estavam aprovados.
- Refrão original que passa para outra base: a base nova entra subindo de zero. Cortada seca, estala (medido em 129,42 s; corrigido em `5-mixar.py`).
- Só o trecho mudado é renderizado de novo, entre dois cortes secos; o resto do filme é o mesmo arquivo.

## Mais artistas, menos repetição (28/12)
O dono sentiu o Marco repetido. Ele estava certo: 30 s de voz em cinco músicas, enquanto dois artistas com clipe no app não apareciam.
Antes de fechar um mashup, **somar os segundos de voz por artista** (de `marcas.py`) e cruzar com a lista de clipes do ano.

- Entraram Lisa O'Keeffe (*Stay Here With Me*), Tori Bellini (*Bussola*), RED (*3 AM*) e Sebastian (*Don't Look Back In Anger*, arquivo mandado pelo dono; entrou no tom original). Hayley e KYEH só apareciam; agora cantam.
- O fim do Lado B passou de *Home* para o refrão de *Theatrical*, com a base dela.
- `trocar.py` + um arquivo de trocas mudam só as frases pedidas; o resto do casamento fica como estava.
- Cada vaga foi medida: harmonia de 0,38 para cima e no máximo 15% de velocidade na voz. A vaga escolhe a música, não o contrário.
- Clipe com letra gravada na imagem: achar o trecho sem letra, ou recortar por clipe (`BORDA`, em `8-buscar-imagem.py`).
- `costurar.py` fecha o filme: recebe o filme anterior e só os pedaços novos, com o número dos quadros no nome.
