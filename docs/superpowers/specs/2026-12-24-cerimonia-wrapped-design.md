# Cerimônia do Wrapped Empire 2026 — direcionamento

> Data: 2026-12-24 · Status: **em aberto — só a abertura está fechada**.
> Abre a Etapa 4 do Wrapped (as três primeiras estão em `docs/wrapped/`).
>
> **Esta fase é a ABERTURA.** Os outros três modelos (categoria, performer,
> encerramento) estão aqui como lugares reservados: o dono traz a referência de
> cada um na sua vez, e cada um é medido e desenhado como a abertura foi. O que
> está escrito deles abaixo é estrutura, não desenho — não construir a partir
> daquilo.
> Base medida: `docs/wrapped/analise-ffmpeg-referencias.md` (as 33 referências
> e a referência de abertura), o pacote da mascote Fama e o repositório
> `empirerpg-max/editarvideos`.

---

## 1. O que é, e por que assim

Uma premiação em vídeo, **1920×1080 para o YouTube**, em três partes: abertura,
nove performances e as categorias do Wrapped.

São cerca de **31 peças** (1 abertura + 9 performances + ~20 categorias + 1
encerramento). O jeito óbvio — montar uma a uma — é onde a identidade escorrega:
na décima peça ninguém lembra o tamanho exato do nome do artista, e a vigésima
não se parece com a primeira. Por isso **quatro modelos que recebem dados e
devolvem vídeo pronto**, e não trinta e uma montagens.

Há uma razão prática junto: as performances só são conhecidas na segunda-feira.
Com modelo, a lista de nove nomes vira nove vídeos no mesmo dia; sem modelo,
vira nove montagens.

## 2. Metas, não-metas, anti-metas

**Metas**

- Quatro modelos parametrizados: abertura, categoria (top 5 crescente),
  anúncio de performer, encerramento.
- A identidade do app e das 33 referências **por construção**, não por
  imitação.
- Da lista de nomes ao vídeo pronto sem reabrir o código.

**Não-metas**

- A edição final — juntar os blocos na ordem, pôr a música, ajustar no olho —
  fica no CapCut, que é onde o dono vê e decide.
- O conteúdo das performances: os vídeos vêm de fora.
- Legendas e transcrição (o kit tem, mas não é desta fase).

**Anti-metas** (o que faz isto falhar mesmo "funcionando")

- A identidade do vídeo divergir da tela do app com o tempo. É o que acontece
  quando se copia componente em vez de importar.
- Um modelo que exija abrir o código a cada peça nova.
- Texto cortado, espremido ou ilegível. A regra do app (`CLAUDE.md`: texto
  nunca cortado com "…", margem de segurança real) vale no vídeo também, e
  num nome como "Raven - THE FAME (with Paul Carter)" ela é testada.

## 3. Restrições

- **1920×1080, 30 fps.** As 33 referências são verticais: delas vem a
  identidade (cor, tipografia, a carta, a aurora), **não** a composição.
  A composição vem da referência de abertura, que é 16:9.
- **Geist Variable**, a fonte do app, que existe local em `.woff2` — a mesma
  letra da tela, não uma parecida.
- **Tokens de cor, nunca cor crua** — a regra do `CLAUDE.md` vale aqui, com um
  porém registrado na seção 8.
- O render usa o Chromium pré-instalado da nuvem (a configuração já está em
  `remotion/remotion.config.ts` do kit, e foi conferida: renderiza 1920×1080).

## 4. Abordagens

**A. Remotion — os modelos como componentes React.** *(escolhida)*
Os componentes do Wrapped já existem (`CartaWrapped`, `ListaWrapped`, `Palco`,
a aurora, os tokens). O vídeo importa o mesmo código que a tela usa, então
mudar o acento no app muda o vídeo junto. Dados entram por props: as nove
performances são a mesma composição chamada nove vezes. Custo: ajustar tempo
é editar e renderizar de novo, uns minutos por peça.

**B. ffmpeg puro.** Controle absoluto e zero dependência, e é o que já gera os
fundos. Mas texto é `drawtext`: sem quebra de linha automática, sem tracking
fino, sem gradiente em letra. A carta do campeão — nome longo, aba girada
2,4°, gradiente — seria luta por pouco. **Continua sendo o caminho dos
fundos.**

**C. CapCut.** Controle manual e o dono vendo o que ajusta. Mas refazer a
identidade à mão em trinta peças é exatamente a anti-meta. **Continua sendo o
caminho da edição final.**

Escolhido: **A para os modelos, B para os fundos, C para juntar e sonorizar.**
Não competem — é uma cadeia.

### Onde as composições moram (decisão de quem escreve, não pedida)

O Remotion vem do kit `editarvideos`, mas os componentes do Wrapped vivem no
`empirefinal`. Copiar os componentes para o kit os faz divergir — a anti-meta
em pessoa. Então **as composições ficam no `empirefinal`, em `video/`**, e
importam os componentes direto; o `editarvideos` entra na etapa final, para o
que ele faz bem: CapCut, detecção de cena, transcrição, junção.

## 5. Os nomes das montagens

A ordem da cerimônia só fecha depois das performances. Se o número da ordem
estiver no nome do arquivo, qualquer troca renomeia tudo e quebra o que já foi
renderizado. Então:

**Cada peça se chama pelo que ela é.** A ordem mora num arquivo só.

```
abertura
perf-01 … perf-09

cat-musica-do-ano      cat-artista-do-ano
cat-spotify-musica     cat-spotify-artista
cat-apple-musica       cat-apple-artista
cat-youtube-video      cat-youtube-artista
cat-digital-musica     cat-digital-artista
cat-album-do-ano       cat-album-artista
cat-spotify-volume     cat-apple-volume
cat-youtube-volume     cat-digital-volume
cat-album-volume
cat-albuns-distintos   cat-albuns-permanencia
cat-hot-obras          cat-hot-permanencia

encerramento
```

E `video/roteiro.md`, uma linha por peça, na ordem de exibição. Trocar a ordem
é editar uma linha; nada é renderizado de novo.

Os nomes de categoria são, letra por letra, os 21 `id` de
`backend/src/services/wrapped/categorias.ts`, com o prefixo `cat-`: assim o
nome do arquivo e o dado do banco são a mesma palavra, e ninguém precisa de uma
tabela de tradução. São 12 famílias "do Ano", 5 de volume e 4 de presença.
**Quantas delas entram na cerimônia é decisão do dono** — a lista aqui é o
catálogo, não a alinhavada.

(A primeira versão desta lista trazia `cat-artista-albuns`, que não existe: o
`id` é `album-artista`. Vale conferir contra o arquivo, não contra a memória.)

## 6. Os quatro modelos

### 6.1 Abertura — 15,5 segundos, 465 quadros

A estrutura vem medida da referência, não de impressão. O que ela ensina, e
que não se vê assistindo: **63% do vídeo não tem corte nenhum**. Os 29 cortes
cabem em 4,4 segundos do meio. A forma é *calma longa → explosão → calma
longa*, e o brilho faz a mesma curva (abre em 43, termina em 173 e trava).

| Quadros | Tempo | Cortes | Brilho | O que acontece |
|---|---|---|---|---|
| 0–146 | 0 – 4,87s | **nenhum** | 43 → 99 | A aurora quase apagada. A Fama pequena ao longe, **dormindo** (a ação existe no rig). A câmera avança até ele, ele acorda e sobe — e o cenário troca **no meio do movimento**, sem corte (ver abaixo). Nada corta por quase cinco segundos: é o que faz a explosão valer. |
| 147–155 | 4,87 – 5,17s | 6 | ~90 | A Fama **acorda em susto**: a coroa salta, a lua arregala. Cortes de 1 e 2 quadros; cada um troca a família de cor da aurora. |
| 156–189 | 5,17 – 6,33s | nenhum | cai a 55 | Respiro. Escurece de novo. A Fama **estica**. |
| 190–197 | 6,33 – 6,57s | 4 | ~107 | Segunda rajada. |
| 213–241 | 7,10 – 8,03s | **15 a 2 quadros exatos** | 98 → 153 | A metralhadora. A Fama **estica e parte** (210 quadros no pacote). As quatro famílias piscando em rajada. O ritmo é mecânico, travado — é isso que dá a sensação de máquina. |
| 249 | 8,30s | 1 | 153 | Estouro branco de um quadro. |
| 255–277 | 8,50 – 9,27s | 2 | 55 | Blackout. O logo entra em gradiente sobre o preto. |
| 278–325 | 9,27 – 10,87s | **nenhum** | sobe a 173 | A chegada começa. A Fama se recompõe e **sorri** (ação `sorrir`, 48 quadros). |
| 326–364 | 10,87 – 12,17s | nenhum | 173 | A **piscadinha** (ação `piscar`, 39 quadros). |
| 365–389 | 12,17 – 13,00s | nenhum | 173 | Volta ao repouso — é o logo outra vez — e **desliza para a esquerda**, abrindo espaço. |
| 390–465 | 13,00 – 15,50s | nenhum | 173 | **Wrapped Empire 2026** entra no espaço aberto, à direita, com a data. Parado até o fim. |

**Sem corte não quer dizer parado, e é aqui que erramos a primeira leitura.**
Olhando a referência quadro a quadro no primeiro ato, o cenário muda por
inteiro entre 2,4s e 3,6s — de um campo de caixas escuras para um fundo
listrado claro — e **o detector não marca corte nenhum ali**. A troca é feita
por velocidade: o objeto sobe tão rápido que o fundo se dissolve em rastro ao
longo de vários quadros, e a mudança nunca acontece de um quadro para o outro.

(Esta tabela lista os trechos com evento, e por isso deixa lacunas entre eles;
em `video/src/abertura/fases.ts` as fases são contíguas, cada lacuna ficando
com a fase anterior. E a metralhadora são 15 cortes, não 14: contando os
quadros medidos, q213 a q241 de dois em dois, (241−213)/2+1 = 15 — com 14 a
soma dava 28 e a referência tem 29.)

Medido, para não ficar na impressão: nesse trecho a diferença entre quadros
vizinhos tem média 8,5 e **pico de 29,6** — e o pico é *menor que a média* da
zona de cortes (30,3, com picos de 144). O cenário troca por inteiro sem que
exista um único quadro de mudança brusca.

É mais difícil que cortar e é o que dá a sensação de um fôlego só. O primeiro
ato, então, não é um plano parado: é movimento contínuo e crescente, sem corte.
Quem construir precisa resistir a resolver essa passagem com um corte, que
seria mais fácil e entregaria outra coisa.

**A cor da chegada.** A referência termina em verde-limão chapado com o logo
roxo por cima: fundo berrante, marca escura, contraste altíssimo. A nossa
marca é violeta, então a tela final é **o violeta da marca clareado até o
nível de brilho 173 que a referência usa, com o logo em escuro por cima** — a
mesma mecânica, a nossa cor. (Chamada de quem escreve; é o ponto mais fácil de
mudar se o dono quiser outra.)

**A Fama é o logo.** Nada é desenhado por cima dele: todas as ações saem de
mexer as peças que o logo já tem (coroa, lua, fenda, corpo). Em repouso ele é
a marca intacta. É o que o `2026-12-03-mascote-fama-design.md` decidiu, e a
abertura o segue à risca.

### 6.2 a 6.4 — categoria, performer, encerramento

**Reservados.** Cada um ganha a sua referência do dono e passa pelo mesmo
caminho que a abertura passou: medir com `scripts/wrapped/pinterest.sh`, ler a
estrutura (onde há corte e onde não há, a curva de brilho, a paleta), guardar o
medido em `docs/wrapped/referencias/<modelo>/` e só então desenhar.

O que já se sabe, e que não depende de referência:

- **Categoria** recebe o rótulo, a frase do critério e cinco colocados (nome,
  número e o detalhe que a tela já mostra: "47 sem., 19 no top 10, 3× nº1"), e
  revela do 5º ao 1º. É o modelo que se repete mais, então é onde a composição
  errada custa mais caro.
- **Performer** recebe nome e foto, e entra antes do vídeo da performance.
  É o mais curto e roda nove vezes.
- **Encerramento** é fixo, com a data.

Tudo o mais — geometria no 16:9, duração de cada revelação, como a carta entra,
o que fazer com um vídeo de performance que chegar vertical — fica em aberto de
propósito. Decidir isso agora seria inventar, e inventar aqui custa refazer.

### 6.5 O material da Fama, medido

| Ação | Quadros | Duração | Tamanho |
|---|---|---|---|
| piscar | 39 | 1,3s | 514×857 |
| sorrir | 48 | 1,6s | 514×857 |
| susto | 51 | 1,7s | 514×857 |
| olhar, triste | 54 | 1,8s | 514×857 |
| rir | 60 | 2,0s | 514×857 |
| dormir | 72 | 2,4s | 514×857 |
| esticar | 210 | 7,0s | 720×1280 |
| esticar e partir | 210 | 7,0s | 720×1280 |

Tudo a 30 quadros por segundo, que é o da cerimônia — nenhuma conversão de
cadência. A cor do símbolo é `#957AF8` (está em `parametros_movimento.json`),
o mesmo violeta da marca.

**Até que tamanho a Fama aguenta.** Medido o símbolo dentro de cada quadro,
porque é isso que limita a composição e não a dimensão do arquivo:

| Material | Quadro | Símbolo | Serve até |
|---|---|---|---|
| Ações (susto, rir, dormir…) | 514×857 | **752 px de altura** | ~70% da altura do quadro |
| Líquido (esticar, partir) | 540×960 | 251 px em repouso | ~25%, porque o quadro reserva espaço para o esticão |
| Peças soltas (`pecas/`) | 1287×1880 | **1565 px** | qualquer tamanho |

Daí a regra de composição da abertura: **a Fama só é grande quando está parada
ou quando a animação vem das peças soltas.** Enquanto estica e parte, está
pequena e ao longe — que é exatamente onde a referência o põe nesse momento, e
é também onde a resolução baixa do líquido não aparece. Esticar essas
sequências para a tela toda borra, e não há gerador delas em nenhum dos dois
repositórios para refazer em alta.

**A tabela de cortes descreve a cor, não a Fama.** Comparar as janelas da
tabela com as durações do rig dá um conflito aparente — "susto" tem 51 quadros
e a janela da rajada tem 9. Não é conflito: os cortes acontecem na camada de
fundo (a aurora trocando de família), enquanto a Fama corre **contínua por
baixo**, sem corte. É o mesmo princípio do primeiro ato, onde o cenário troca
inteiro sem um corte sequer. Quem constrói escolhe a faixa de quadros da ação
que cabe no trecho, nunca acelera a ação para caber — a curva de movimento do
rig é parte do personagem.

**A armadilha: use as sequências PNG, nunca os WebM.** Os nove `.webm` do
pacote estão todos em `yuv420p`, **sem canal alfa** — inclusive os dois cujo
nome diz `_transparente`. Quem montar a abertura com eles põe a Fama num
retângulo preto chapado por cima da aurora, e isso só aparece quando a peça já
está pronta. As sequências PNG são `rgba` e têm a transparência de verdade; as
peças soltas em `pecas/` também.

**O tempo não bate de graça.** A abertura reserva 34 quadros para o respiro
(5,17 – 6,33s) e o `esticar` tem 210. O que a referência faz nesse trecho não é
tocar a animação inteira: é pegar o pedaço dela que cabe. Quem constrói escolhe
a faixa de quadros de cada ação, não encaixa a ação inteira no buraco — esticar
ou acelerar o movimento estraga a curva que o rig já tem.

## 7. O roteiro

`video/roteiro.md` é a ordem e nada mais — uma linha por peça. É ele que a
etapa final lê para juntar os blocos. A ordem de uma premiação costuma
alternar categoria e performance para não cansar; isso é chamada do dono, e o
arquivo existe justamente para ele mexer sem mexer em vídeo.

## 8. O que fica para quem constrói

- **O que a importação exige.** Conferido: `CartaWrapped`, `ListaWrapped` e
  `Palco` dependem só de `./acentos` e do `cn` de `@/lib/utils` — nada de
  rotas, dados ou contexto do app, então entram no Remotion sem adaptação.
  O que eles precisam é do **Tailwind ativo na composição** (as peças são
  classes) e do alias `@`. É o trabalho de infraestrutura da primeira peça;
  depois disso as outras três saem de graça.
- **Tokens no vídeo.** A regra do app proíbe cor crua, e vale aqui. Mas o
  vídeo não tem tema claro e escuro: renderiza sempre no escuro. Quem
  constrói importa os tokens do `styles.css` e fixa o tema escuro na
  composição, em vez de reescrever as cores.
- **A fonte.** Carregar o `.woff2` do Geist na composição, e conferir que o
  render não caiu para a fonte do sistema — é uma falha que passa
  despercebida e descaracteriza tudo.
- **Nome longo.** `tamanhoDoNome()` já encolhe o nome na carta; conferir com o
  pior caso real do ano ("Raven - THE FAME (with Paul Carter)") antes de dar
  qualquer peça por pronta.
- **Conferência automática, em duas medidas.** "Ilegível" se mede no quadro
  renderizado (contraste e altura de letra), como a auditoria do Wrapped já
  faz. "**Cortado**" não se mede no quadro: num quadro, um nome truncado é
  indistinguível de um nome que acaba ali. Isso se mede no DOM, num Chromium a
  1920×1080, que é o que os `scripts/navegador/*.mjs` já fazem. As duas, e cada
  uma onde funciona. E, pelo aprendizado de 24/12, **cada checagem nasce com um
  teste de controle** — quebrar de propósito, ver acusar.

## 9. O risco que se prova primeiro

O Remotion está instalado em `editarvideos/remotion/` e as composições vão
morar em `empirefinal/video/`. Juntar os dois não é trivial e **ninguém
verificou ainda** se o Tailwind v4, os tokens do `styles.css` e as unidades
`cqw` da carta funcionam dentro do bundler do Remotion. Duas saídas, nenhuma
grátis: acrescentar `remotion` e `@remotion/cli` às dependências do
`empirefinal`, que hoje builda para Cloudflare Workers (peso e risco no build
de produção), ou um alias de caminho, que não sobrevive a commit porque o
caminho absoluto muda de máquina.

**Primeiro passo do plano: uma peça mínima que importe um componente do app e
renderize.** Antes dela, qualquer prazo é chute. Renderizar 1920×1080 já foi
conferido (o `Teste` do kit sai certo); o que falta provar é o Tailwind e os
tokens atravessarem.

## 10. Adiado de propósito

- **Escalar `ListaWrapped` e a faixa da aurora.** Elas foram dimensionadas para
  cartão de telefone, em px fixos — `text-2xl` para o número do 1º lugar vira
  letra de 24 px num quadro de 1080 de altura, e a faixa de aurora de 88 px
  vira um filete de 8%. Ou o vídeo compõe num palco virtual e escala por fora
  (não toca no app), ou os componentes ganham unidades relativas (fiel à
  identidade medida, mas mexe na tela em produção e obriga a reconferir os dois
  temas). **A abertura não usa esses componentes**, então a decisão espera a
  referência de categoria.
- **De onde vêm os dados** na hora de renderizar, e se a cerimônia usa só o
  recorte `geral`. A abertura não tem dado nenhum; a categoria tem.
- **As fotos**: a `CartaWrapped` aceita `foto` e a tela do app não passa
  nenhuma. Quem entrega as dos campeões e as dos nove performers, e em que
  tamanho.
- **O formato dos vídeos de performance.** Se chegarem verticais, alguém
  desenha a moldura 16:9 — pode ser parte do modelo de performer ou ficar no
  CapCut.
- **A música.** Se houver trilha, os cortes caem na batida. Não muda a
  arquitetura: cada modelo recebe os instantes de corte como lista; sem trilha
  valem os tempos medidos da referência.

## 11. A chegada, decidida

A Fama volta **sorrindo**, dá uma **piscadinha**, volta a ser o logo e
**desliza para o lado, abrindo espaço** para o nome. Decisão do dono, e é o que
fecha a emenda: a quebra não foi destruição, foi ela se mostrando viva.

Duas coisas boas caem no colo com isso:

**Onde a emenda se esconde.** Há um vão: `esticar_e_partir` termina com ela
quebrada, e `sorrir` começa com ela inteira. Nada no pacote liga as duas. A
saída é a mesma que a referência usa e que custa zero: **o estouro branco cobre
a recomposição.** No quadro 249 a tela lava de branco, e quando volta ela já
está inteira. Ninguém vê a emenda porque não há nada para ver — é para isso que
serve um flash numa montagem, e é por isso que ele está ali na referência.

A alternativa seria tocar `esticar_e_partir` de trás para frente, e fica pior:
movimento invertido se reconhece na hora, e a reconstituição roubaria o tempo
que o sorriso precisa.

**A chegada sai do material pronto.** `sorrir` (48 quadros) e `piscar` (39) já
existem no rig, na resolução boa (514×857, símbolo a 752 px) — nada de animar à
mão, nada de upscale.

**A composição 16:9 se resolve sozinha.** O logo centralizado nunca ia preencher
um quadro largo; "abrir espaço ao lado" dá a divisão natural da tela —
**o logo à esquerda, o nome à direita**:

```
┌──────────────────────────────────────────────┐
│                                              │
│      ╭────╮        WRAPPED EMPIRE            │
│      │Fama│        2026                      │
│      ╰────╯        <data>                    │
│                                              │
└──────────────────────────────────────────────┘
   ~30% largura        ~60%, alinhado à esquerda
```

**O preço: a peça fica mais longa que a referência.** Essa chegada são 187
quadros (6,2s) e a janela da referência tinha 83. Esticar as ações para caber
estragaria a curva do rig, e cortar a aproximação inicial tiraria justamente o
que faz a explosão valer. Então a abertura vai a **15,5s**, com a chegada em 40%
do tempo contra os 23% da referência. É uma escolha, não um descuido: a
referência fecha num cartaz, a nossa fecha num personagem — e personagem pede
tempo de tela.

### Duas conferências de nome

O dono escreveu "Empire Wrapped 2026" ao descrever esta cena; o projeto e a
tela do app usam **"Wrapped Empire 2026"** desde a Etapa 1. O documento segue o
do app. Se for para inverter, inverte na tela junto — nunca só no vídeo.

E a Fama é **ela**: o dono disse "voltando a ser ela", e o app já falava assim
("a fama engoliu os dados"). O direcionamento do mascote, de 03/12, trata no
masculino; este documento segue o dono e o app.

Duas chamadas de quem escreve, fáceis de mudar: a tela de chegada usa o
**violeta da marca clareado** até o nível de brilho que a referência usa (173),
com a letra escura por cima; e o logo da chegada é a própria Fama em repouso
(`logo-icon.png`, ou o último quadro da ação `piscar`), não o lockup — porque é
ela que acabou de piscar, e trocá-la por outro desenho no último segundo
quebraria a emenda que o dono pediu.
