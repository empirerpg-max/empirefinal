# Performance da Clara Kant — design

Montar uma performance para o jogo combinando um **vídeo base** (uma mulher
cantando, ao vivo) com uma **música diferente**: quando a voz canta, ela aparece
cantando; quando a voz cala, entram as cenas ao redor.

A artista é a **Clara Kant** (dono, 28/12). O caso concreto é um só, mas o
método é para repetir: é assim que uma performance nasce quando não existe
filmagem própria do artista.

**Regra do dono, 28/12:** o jogo não é uso comercial, então **toda referência a
marca, a nome real ou a outro programa sai** — alterada quando dá (recorte), ou
descartada quando não dá. A varredura está na seção "Marcas e referências".

## Por que

A cerimônia do Wrapped anuncia quem sobe ao palco em 12 s
(`video/src/performance/Performance.tsx`) e termina com a caixa crescendo até
virar a tela — "a performance começa de dentro da caixa, sem corte seco"
(`docs/wrapped/roteiro-performance-e-encerramento.md`). O que toca depois é esta
peça. Hoje existe um performer na lista (Max Gorghan); este é outro, com voz
feminina.

## O material, medido

Tudo abaixo saiu de medição, não de impressão. Os números se refazem com os
scripts da seção "Como foi medido".

### Vídeo base

Uma apresentação ao vivo no convés de um transatlântico, ao pôr do sol, com
quarteto de cordas e piano. 1920×1080, **25 fps, 108,1 s**, 23 planos
(mediana 3,8 s).

**O arquivo de origem não é nomeado aqui, de propósito** — pela regra do dono,
nome real e de outro programa não entram em nada que este trabalho gere, o que
inclui este documento, a lista de cortes e os metadados do MP4. Os dois arquivos
de origem vivem fora do repositório; quem for refazer recebe os caminhos à parte.

| # | Início | Dur | O que é | Uso |
|---|---|---|---|---|
| 00 | 0,00 | 6,47 | Ponte e Opera House do alto, pôr do sol | ao redor |
| 01 | 6,47 | 3,27 | Navio ao longe, mar alaranjado | ao redor |
| 02 | 9,73 | 2,33 | Mãos no piano, manga vermelha | ao redor — **recortar** |
| 03 | 12,07 | 4,20 | O navio, céu violeta | ao redor |
| 04 | 16,27 | 3,00 | Tripulação de vermelho no convés | ao redor |
| 05 | 19,27 | 4,87 | **Ela, perfil puro**, ponte atrás | canto — boca escondida |
| 06 | 24,13 | 4,80 | Proa do navio | **fora — marca** |
| 07 | 28,93 | 3,20 | **Ela, perfil, mic cruza a boca** | canto — boca escondida |
| 08 | 32,13 | 3,20 | Violoncelo, arco e mãos | ao redor |
| 09 | 35,33 | 3,40 | Convés aberto, tripulação, piano | ao redor |
| 10 | 38,73 | 6,07 | **Ela, 3/4, boom no queixo** | canto — boca média |
| 11 | 44,80 | 12,60 | O navio inteiro, gente no convés | ao redor — **recortar** |
| 12 | 57,40 | 4,87 | **Ela, mic de mão tapa a boca** | canto — boca escondida |
| 13 | 62,27 | 1,73 | Tripulante de farda | **fora — marca** |
| 14 | 64,00 | 4,60 | Opera House, ponte e navio do alto | ao redor |
| 15 | 68,60 | 1,73 | **Ela, mic tapa a boca** | canto — boca escondida |
| 16 | 70,33 | 3,80 | Quarteto de cordas, violinos | ao redor |
| 17 | 74,13 | 5,93 | **Ela, cabeça pra trás, braço no alto** | canto — nota longa |
| 18 | 80,07 | 1,47 | Trio de cordas e violoncelo no convés | ao redor |
| 19 | 81,53 | 2,60 | Proa do navio | **fora — marca** |
| 20 | 84,13 | 1,60 | **Ela, boca totalmente legível** | canto — só nota sustentada |
| 21 | 85,73 | 9,87 | **Ela pequena**, cidade, pianista, violinista | canto — boca ilegível |
| 22 | 95,60 | 12,47 | Cartela preta com letra de outra música | **fora — outro programa** |

Somas depois da varredura de marcas: **canto 38,1 s** (8 planos, todos limpos),
**ao redor 33,4 s** limpos de saída (00, 01, 03, 04, 08, 09, 14, 16, 18) mais
**14,9 s recuperáveis por recorte** (02 e 11), **fora 21,7 s** (06, 13, 19, 22).

O achado que decide a peça: **quase todo plano dela tem perfil ou microfone na
frente da boca.** Só o 20 mostra a articulação por inteiro, e tem 1,6 s.

### Marcas e referências

Varredura de todos os 23 planos, um quadro a 960 px cada
(`an/marca-A.jpg`, `an/marca-B.jpg`):

| Plano | O que aparece | O que fazer |
|---|---|---|
| 02 | Nome do fabricante no tampo do piano, à direita das mãos | **Recortar**: as mãos e a manga vermelha ficam à esquerda; o recorte perde o nome e guarda o gesto |
| 06 | Nome da companhia no casco **e** nome do navio na proa | **Fora** — os dois estão em pontas opostas, não há recorte que perca ambos |
| 11 | Nome do navio na proa, embaixo do centro | **Recortar** a faixa de baixo; o navio e a gente no convés continuam |
| 13 | Nome da companhia no crachá, no centro do peito | **Fora** — só 1,73 s, não compensa o recorte |
| 19 | Nome da companhia grande no casco, à esquerda | **Fora** — ocupa boa parte do quadro |
| 22 | Cartela preta com a letra da outra música | **Fora** |
| Demais 17 | Nada legível | Entram como estão |

Dois cuidados para quem construir:

1. **O recorte se confere no plano inteiro, não num quadro.** Os planos 02 e 11
   têm câmera em movimento; o nome pode entrar no quadro em outro momento.
   Conferir os extremos e o meio antes de aceitar o recorte.
2. **Recorte custa resolução.** Guardar 16:9 e subir de volta para 1920×1080.
   Em poucos segundos de plano aberto isso não se vê; se vir, o plano sai.

### Música

Um cover, 258,5 s (4:18), voz feminina. Também não nomeado aqui, pelo mesmo
motivo. No jogo, a obra é da Clara Kant.

Separada com **Kim_Vocal_2** (`Kim_Vocal_2.onnx`, de `seanghay/uvr_models` no
Hugging Face — o mesmo separador que `scripts/mashup/2-separar-voz.py` usa como
`dl/kim.onnx`), em 104 s de CPU. Sobre a faixa de voz isolada:
**154,1 s cantados (60%), 37 frases.**

```
0:00 ─── intro instrumental ─── 0:35
0:35 ─── verso 1 (frases de 1 a 4 s) ─── 0:57
0:57 ─ pausa 4,8s ─ 1:02 ─── REFRÃO 1 (frases de 10,5s e 12,8s) ─── 1:29
1:33 ─── verso 2 + refrão 2 ─── 2:23
2:30 ─── ponte (fragmentos curtos) ─── 2:53
2:58 ─── REFRÃO 3 (o maior: 10,4s e 13,8s) ─── 3:24
3:43 ─── reta final ─── 4:04
4:06 ─── frase final de 9,3s ─── 4:16 ─ fim
```

**Aviso para quem repetir isto:** o primeiro medidor, feito sem modelo
(centro-menos-lados + concentração espectral), errou feio — disse 31% cantado e
inventou um buraco de 37 s entre 2:21 e 2:58. Onde a voz está dobrada em
estéreo, o truque de centro-menos-lados a apaga. O espectrograma
(`showspectrumpic`) desmentiu na hora. **Mapa de voz se faz com separador, e se
confere com espectrograma.** Nunca com um medidor de banda só.

## A restrição que manda em tudo

**A música tem 4:18; o vídeo tem 1:48, dos quais 38,1 s são ela cantando.**

Duas saídas foram consideradas, e o dono escolheu a segunda, no mesmo dia:

1. Cortar a música para caber no material (~1:51, com uma emenda).
2. **Tocar a música inteira e repetir planos** — "você pode repetir cenas, tá?
   se quiser estender o vídeo e deixá-lo melhor. assim a música não perde tanto".

A segunda ganhou, e ganhou bem: **sem corte na música não há emenda, não há
fade, não há risco de áudio nenhum.** A música toca do primeiro ao último
compasso, como foi gravada.

O que fez a conta virar foi um reparo na própria contagem:
**um plano de 9,87 s não é um plano, são 3 ou 4 pedaços usáveis.** O
enquadramento se move dentro dele, então janelas de 2 a 3 s do mesmo plano leem
como planos diferentes. Contando assim, o material sai de 8 planos de canto para
**~15 pedaços** e de 11 cenas ao redor para **~20**.

Continua valendo o que derrubou a terceira saída: **gerar cenas novas no Flow dá
mais "ao redor", não dá mais "ela cantando"** — manter a mesma mulher, o mesmo
vestido e o mesmo lugar entre planos gerados é justamente onde esses modelos
falham. Material novo alongaria só o lado que já sobra.

## Metas

- Uma performance com **a música inteira, 4:18**, sem corte nem emenda.
- Ela aparece cantando **em cima das frases cantadas**, com erro abaixo de meio
  segundo. É o que faz o olho aceitar.
- Nos buracos sem voz, cenas ao redor que pertençam ao mesmo lugar e à mesma luz.
- Reproduzível por código: a lista de cortes é gerada das medições, não digitada.

## Não-metas

- **Lipsync.** Esta máquina não tem GPU (4 CPUs, 15 GB). LatentSync é difusão e
  não anda sem CUDA; MuseTalk é mais leve mas também é GPU, e a dependência
  (mmcv/mmpose) não se sustenta em CPU. E, pelo achado acima, o material não
  precisa: perfil e microfone já escondem a boca. Os ensinamentos de lipsync vão
  para o `editarvideos` como peça à parte, para quando houver GPU.
- Identidade visual do Wrapped (aurora, caixa, cartelas). A performance sai de
  dentro da caixa do anúncio e é a artista no palco, não mais uma cartela.
- Legenda, letra na tela, nome do artista. O anúncio de 12 s já nomeou.
- Cenas geradas no Flow. Pelo motivo acima.

## Anti-metas — o que faz a peça falhar mesmo rodando

- **O mesmo pedaço voltando logo, ou voltando sempre no mesmo lugar.** Repetir
  foi liberado pelo dono; repetir *em padrão* não. O que entrega a repetição não
  é um ângulo voltar — é ele voltar cedo, ou voltar sempre depois do mesmo
  vizinho. A ordem tem de variar, não só a distância.
- **Um plano de canto segurando uma frase de 13 s inteira.** Clipe nenhum segura
  um ângulo tanto tempo; e quanto mais tempo a boca fica na tela, mais a
  incompatibilidade aparece.
- **Gastar os melhores pedaços cedo.** O refrão final e a frase de 9,3 s do fim
  precisam dos planos mais fortes (17, de braço no alto; 21, aberto). Eles
  voltam ao longo da peça, mas o fim não pode ser sobra.
- **Marca, nome real ou outro programa em cena.** Regra do dono (28/12) e já
  escrita em `docs/eventos/erros-que-ja-custaram-caro.md`, no `editarvideos`:
  "evitar nudez, cartela de nomes e marca ou nome real na cena". Um quadro com
  logotipo legível condena a peça inteira, mesmo que dure meio segundo.
- **Emenda audível na música.** Se der para ouvir o corte, a peça morre ali.

## Restrições

- Sem GPU; 4 CPUs, 15 GB. Tudo é ffmpeg + numpy + onnxruntime em CPU.
- Vídeo base a 25 fps; as peças da cerimônia saem a 30 fps, 1920×1080.
- `saida/*.mp4` é ignorado pelo git (regra do repositório: vídeo se refaz pelo
  código). Vão para o git o script, a lista de cortes e este documento.
- O arquivo base e a música vivem fora do repositório; o script recebe caminhos.

## Caminhos considerados

**O que fazer com a música** (decidido pelo dono em 28/12, em dois passos):

| Caminho | O que dá | O que custa |
|---|---|---|
| **Música inteira, repetindo planos** ← escolhido | Nenhum corte, nenhuma emenda, nenhum risco de áudio. A obra chega ao jogador como foi gravada | Reuso de ~3,2× nos pedaços de canto |
| Início + final, uma emenda (~1:51) | Reuso de só 1,7× | Perde 2/3 da música, e a emenda é um risco |
| Miolo contínuo (~1:59) | Zero risco de emenda | Acaba no meio da música, com fade-out: soa como trecho |
| Só os refrões (~1:48) | Mais impacto por segundo | Duas emendas, e perde os versos |

O dono escolheu primeiro o corte de ~1:51 e, vendo a conta, voltou atrás no
mesmo dia: "você pode repetir cenas, tá? (...) assim a música não perde tanto".
Fica registrado porque a primeira escolha estava certa **para a contagem que eu
tinha na hora** — eu contava 8 planos de canto, não ~15 pedaços. A recontagem é
que mudou o que era possível, não o gosto.

**Como montar** (decisão do Claude; o dono pediu "mínimo de custo"):

| Caminho | O que dá | O que custa |
|---|---|---|
| **Script ffmpeg, lista de cortes gerada por regra** ← escolhido | Exato, reproduzível, roda em segundos, dá para re-rodar com outros parâmetros. É o estilo de `scripts/filme/montagem.py` | Nenhum movimento de câmera inventado — mas a peça não quer nenhum |
| Remotion, como as peças da cerimônia | Permitiria identidade Wrapped e títulos | Render de Chromium em horas, e a peça não usa identidade nenhuma |
| Rascunho de CapCut pelo MCP | O dono ajusta na mão | Precisa do CapCut na máquina dele; fica como extra, gerado da mesma lista de cortes |

## A música inteira

Sem corte, sem emenda, sem fade: **0:00 a 4:18,5**, como foi gravada. A estrutura
que a separação revelou vira o mapa da montagem:

```
0:00 ─── intro instrumental 34,9s ─── só cena ao redor: o lugar se apresenta
0:35 ─── verso 1, frases de 1 a 4 s ─── pedaços curtos dela, troca rápida
1:02 ─── REFRÃO 1 (10,5s + 12,8s) ─── os planos fortes, quebrados em 3
1:33 ─── verso 2 + refrão 2 ─── material do meio, o mais variado
2:30 ─── ponte, fragmentos ─── cena ao redor ganha espaço
2:58 ─── REFRÃO 3, o maior (10,4s + 13,8s) ─── volta dos planos fortes
3:43 ─── reta final ───
4:06 ─── frase final de 9,3 s ─── o melhor pedaço guardado para aqui
4:16 ─── fim
```

O intro de 34,9 s sem voz não é problema, é presente: são exatamente as aéreas
do porto, o navio ao pôr do sol e as mãos no piano. A performance abre
apresentando o lugar, e ela entra aos 0:35.

**A conta, com a repetição liberada e os planos contados por pedaço:**

| | Precisa | Tem | Reuso |
|---|---|---|---|
| Cantado | ~123 s (154,1 s menos o que vai para cena ao redor dentro de frase longa) | 38,1 s em ~15 pedaços | **3,2×** |
| Sem voz | ~135 s | 48,3 s em ~20 pedaços | **2,8×** |

Com ~15 pedaços de canto e ~20 de cena ao redor numa peça de 4:18, cada pedaço
aparece 3 vezes e volta a cada ~80 s. A 80 s de distância, num material que é
sempre o mesmo lugar e a mesma luz, o ângulo que volta lê como continuidade, não
como repetição — é assim que clipe musical funciona.

**O limite honesto:** 3,2× é confortável, não folgado. Se na folha de contato a
repetição aparecer, o caminho é encurtar — tirar o verso 2 ou a ponte leva a peça
para ~3:10 e o reuso para ~2,4× — e não encher com transição ou efeito. Isso se
decide olhando, antes de renderizar.

## A regra que gera a montagem

1. **Frase cantada → plano dela. Buraco sem voz → cena ao redor.** É o pedido do
   dono, literal.
2. **Frase acima de ~6 s quebra em 2 ou 3 planos.** Nenhum ângulo segura 13 s.
3. **Repetir pedaço pode; repetir em padrão, não.** Um pedaço não volta antes
   de ~20 s, e nunca volta depois do mesmo vizinho de antes. A ordem varia.
4. **Boca legível entra pouco:** o 20 (1,6 s) e o 17 só em nota sustentada; o 21
   (plano aberto) carrega as frases mais longas; perfil e mic-na-frente (05, 07,
   12, 15) fazem o grosso.
5. **Corte seco na virada de seção; fusão curta dentro de série.** É a regra
   medida nas 33 referências (`docs/wrapped/analise-ffmpeg-referencias.md`,
   seção 4): salto de 7 a 14 pede fusão de ~8 quadros, salto de 45 a 59 pede
   corte seco.
6. **Nada de transição decorativa.** Não há uma única no material de referência.
7. Planos 06, 13, 19 e 22 nunca entram; 02 e 11 só entram recortados.

8. **Plano longo se parte em pedaços de 2 a 3 s**, e pedaços diferentes do
   mesmo plano contam como material diferente — mas nunca entram colados, que
   aí vira salto dentro da mesma imagem.

Os parâmetros (os ~20 s, os ~6 s, o tamanho do pedaço, o tamanho da fusão) ficam
no alto do script, para re-rodar sem reescrever nada.

### Quando as regras brigarem, quem cede

As regras acima não cabem todas ao mesmo tempo o tempo inteiro. A ordem de
prioridade, da que **nunca** cede para a que cede primeiro:

1. **Nenhuma marca, nome real ou outro programa na tela.** Nunca cede. Se o
   recorte do 02 ou do 11 não ficar limpo, o plano sai e a falta se cobre com as
   regras de baixo.
2. **Boca legível nunca em cima de articulação rápida.** Nunca cede: é o que
   segura a ilusão. O plano 20 (1,6 s) só entra em nota sustentada.
3. **Ela aparece cantando nas frases cantadas.** Cede só na forma do item 5.
4. **Frase longa quebra em 2 ou 3 planos.** Cede antes do item 3.
5. **A janela de ~20 s entre repetições.** Cede primeiro — encolhe até 14 s
   antes de qualquer outra coisa quebrar. O que não cede nunca é a variação da
   ordem: dois pedaços não se repetem na mesma sequência.

A folga que faz a conta fechar está no item 4: dentro de uma frase longa (as de
10,5 s, 12,8 s, 13,8 s), **um dos 2 ou 3 pedaços pode ser cena ao redor** em vez
de mais um plano dela. É o que todo clipe musical faz, e alivia os dois lados da
conta de uma vez — gasta menos plano de canto e dá destino ao material ao redor.
Usado só dentro de frase longa, não como estilo da peça inteira.

**Aprovado pelo dono em 28/12**, com o limite que ele pôs: só dentro de frase
longa. Fora delas a regra original vale inteira — canta, é ela; cala, é cena ao
redor.

## Saída

- `saida/performance-clara-kant.mp4` — 1920×1080, **30 fps**, H.264, faixa de TV
  (16–235) do começo ao fim, áudio entre −14 e −17 LUFS (a régua de volume das
  peças da cerimônia, em `docs/eventos/regras-de-motion.md`).
- `saida/performance-clara-kant-cortes.json` — a lista de cortes, para refazer.
- Uma folha de contato com os quadros de cada corte, **vista antes de
  renderizar** (a regra de `erros-que-ja-custaram-caro.md`: "Folha com 4 quadros
  de cada corte novo antes de renderizar").

**O áudio do vídeo base é descartado inteiro.** Só a música entra. Isso não é só
estética: o original tem a voz dela cantando outra letra, e aplauso e locução
podem trazer nome real.

**Metadados limpos.** O MP4 sai com `-map_metadata -1`: nada de título, autor,
comentário ou software herdados do arquivo de origem. O nome do arquivo e a
lista de cortes também só falam em Clara Kant. É a regra do dono aplicada ao que
o script gera, não só ao que aparece na tela.

**Decisão do Claude, fácil de reverter:** 30 fps, para bater com as outras peças
da cerimônia, mesmo sabendo que subir de 25 para 30 duplica um quadro a cada
cinco. O material é quase todo movimento lento (aéreas, panorâmicas), onde isso
não se vê. Se a peça for tocar sozinha e não num timeline de 30 fps, 25 fps
nativo dá imagem melhor e é uma linha de mudança.

## O que fica para quem constrói

- A escolha fina de qual plano cai em qual frase, dentro da regra acima. A regra
  decide a família; o olho decide o resto, olhando a folha de contato.
- Os recortes dos planos 02 e 11: onde cortar, e conferir no plano inteiro.
- A ordem em que os pedaços voltam. A regra garante a distância; variar a
  vizinhança é trabalho de quem monta, e é o que separa repetição de padrão.
- Se a peça for entrar na cerimônia, uma linha em
  `video/src/performance/performers.ts` com `{ artista: "Clara Kant" }`. Isso é
  decisão do dono, não do construtor — a performance também pode viver sozinha.

## Peça à parte: os ensinamentos de lipsync

Pedido do dono no mesmo dia: guardar no `editarvideos` o que se aprendeu sobre
lipsync, para um caso futuro com GPU. Entra como documento em `docs/eventos/`
(quando vale a pena, o que cada modelo pede de máquina, o caminho de instalação,
e por que neste caso não foi preciso) mais um script pronto para rodar quando
houver GPU. Não é parte da performance; é entrega separada, no outro repositório.

## Como foi medido

| O quê | Como |
|---|---|
| Planos do vídeo | `partes()` de `scripts/filme/cenas.py`: decodifica a 96×54, 15 fps, corta onde o salto passa de 6 e de 2,8× a vizinhança |
| Folha de contato | 1 quadro por plano a 640 px (nunca miniatura: regra de `erros-que-ja-custaram-caro.md`) |
| Boca legível | 3 quadros por plano de canto (20%, 50%, 80%), recortados na vertical e vistos a 480×640 |
| Voz na música | `Kim_Vocal_2.onnx` em onnxruntime CPU, 4 threads, 104 s para 4:18 |
| Frases | energia da faixa de voz **contra** a da base (não energia absoluta), com histerese e junção de buracos abaixo de 0,4 s |
| Conferência | `showspectrumpic` e RMS por segundo |
