# Performance em fotos (Fórum › Vídeos) + registro de lançamento de vídeo — desenho

Conversa de desenho: 23/12/2026. Decisões do dono marcadas com **(dono, 23/12)**;
tudo o mais é escolha minha, anotada como tal.

## Intenção e porquê

Hoje, pra registrar uma performance de um artista, o jogador precisa de **vídeo**. Quem não
produz vídeo fica de fora de um tipo de divulgação que vale 180.000. O molde que já existe pra
conteúdo em imagem é a **revista do Acervo** (`acervoController.ts`): o jogador manda páginas,
vincula pelo menos uma música do chart, e a publicação vira linha(s) em REGISTRO. O que falta
na revista é **comentário** — e é por isso que o pedido é tópico no Fórum, não revista nova.

Então: **"Performance em fotos"** é uma caixinha nova na tela de criar vídeo. Marcada, o
lançamento vira um tópico normal do Fórum, na aba Vídeos, mas com 3 a 10 imagens no lugar do
vídeo e um texto obrigatório; comenta-se nele como em qualquer tópico, e ele registra
`PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)` no lugar de `PERFORMANCE (EVENTOS & DIVULGAÇÃO)`.

No meio da conversa apareceu uma segunda coisa, que o dono disse ter esquecido: **publicar
vídeo não grava nada em REGISTRO hoje** (`criarVideoNoCatalogo`: "REGISTRO é só pra comentários
de OUTROS jogadores"). Ou seja, todo clipe, live, comercial e performance em vídeo depende de
alguém lançar o ponto à mão. **(dono, 23/12)**: vídeo deve registrar, "usa a mesma lógica do
registro de comentários". As duas coisas entram juntas porque usam o mesmo mecanismo.

## Metas

1. Caixinha **Performance em fotos** na tela "Novo vídeo" do Beta.
2. **3 a 10 imagens**, obrigatórias; e **texto de pelo menos 5 parágrafos**, obrigatório,
   mostrado em parágrafos e alinhado à esquerda.
3. **Música vinculada obrigatória**, igual ao vídeo de hoje (1 a 3).
4. Tópico no Fórum › Vídeos, com **comentário** como qualquer tópico.
5. REGISTRO da publicação: **uma linha por música vinculada** **(dono, 23/12)**, tipo
   `PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)`.
6. **Vídeo passa a registrar** em REGISTRO, pela tabela de tipos aprovada abaixo, também uma
   linha por música vinculada, **inclusive quando "Material antigo" está marcado** **(dono, 23/12)**.
7. **Edição depois de publicado**: trocar, reordenar e remover foto; corrigir o texto. (Regra do
   projeto desde o caso "Obsession": todo dado que o jogador grava ao publicar precisa de
   caminho de edição.)

## Não-metas

- **Versão anterior do app** **(dono, 23/12)**: não vê, não publica, não é tocada. Nenhuma linha
  de `Forum.tsx`, `Gestao.tsx` ou das telas antigas muda.
- Revista e Acervo seguem exatamente como estão.
- Empire TV: "Performance em fotos" **não** entra em programa da semana (a categoria não aparece
  no interruptor; escolha minha — galeria de fotos não vai ao ar na TV).
- Nenhuma pasta nova no Drive: as fotos vão pra pasta que o vídeo já usa (`DRIVE_FOLDERS.videos`).
- Não pontua no chart do YouTube (como toda categoria que não é Music Video).
- Não muda a caixinha VIDEOCLIPE da aba Pontos (isso é só de Music Video).

## Anti-metas (o que faz isso fracassar mesmo "funcionando")

- Tópico de performance em fotos aparecer na versão anterior e abrir um **player de vídeo vazio**.
- REGISTRO gravado com um tipo que **não existe** em `DADOS!U` da planilha registrosCharts:
  `REGISTRO!E` é `=IFERROR(VLOOKUP(D;DADOS!U:V;2;0);"")`, então a linha sai **sem valor** e o
  ponto se perde em silêncio.
- Gravar em "Music Videos" **sem o prefixo `Artista - `** no título (caso "thorns", 22/12).
- Edição gravar **na linha de outro lançamento** (caso "Troublemaker", 22/12).
- Dizer "publicado com sucesso" quando o REGISTRO não entrou (regra do comentário, 04/11).
- Nascer só no modo escuro, ou com cor crua.

## Restrições

- **"Music Videos" é D1-primeiro.** A fonte de verdade é `planilha_virtual` no D1; a planilha é
  backup. Toda escrita passa por `googleSheetsService.updateValues`. Corrigir dado editando a
  planilha à mão não funciona: o modelo derivado (`videos`) é regerado e desfaz a correção.
- Versão anterior intocada (catraca `original-intocado` compara commits; rodar
  `git fetch --unshallow` antes de `catracas.sh`).
- Dois temas desde o nascimento, só tokens de cor (`src/styles.css`), contraste AA no claro.
- Voltar = tela anterior: toda camada por cima usa `useHistoryOverlay`.
- Botão/pill/tab com texto: `min-w-0`, padding real, ícone `shrink-0`, texto sem corte.
- Plano gratuito: nada de leitura por pessoa a cada poucos segundos.

## Caminhos considerados

| Caminho | O que é | Por que não / por que sim |
|---|---|---|
| **A. Linha na própria aba "Music Videos"** | Tipo de vídeo `Performance em fotos`, texto na coluna I (Descrição), fotos numa coluna nova V (JSON de URLs) | **Escolhido (dono, 23/12).** Tópico, comentários (`Comentarios_MV`), Código único, lista do Fórum, filtro por tipo e o D1-primeiro vêm prontos. A coluna I já existe, já chega no app como `description` e hoje é gravada vazia. Coluna depois da U entra sozinha em `colunas_extra_json` e não faz a conferência de cabeçalho abortar. Custo: a aba de vídeo passa a guardar algo que não é vídeo. |
| B. Aba própria (`PERFORMANCES_FOTOS`), molde literal da revista, + linha em Music Videos só pro tópico | Dois lugares pra manter iguais, duas leituras por tópico, dois caminhos de conserto — a divergência que já causou "clipe sem artista" e "edição na linha de cima" |
| C. Só no D1, tabela própria | Mais barato de ler, mas quebra a regra da casa (planilha é backup do catálogo) e deixa esse conteúdo sem cópia de segurança |
| D. Esconder as fotos dentro da coluna M ("Link do vídeo") com prefixo, como a revista faz com `TXT::` | Descartado: M passa por validação de formato de vídeo (`erroVideoDoDrive`) e pelo proxy do player |

## Decisões do dono (23/12), na íntegra

1. REGISTRO sai **uma linha por música vinculada**, como a revista.
2. A tabela categoria → tipo de registro abaixo está certa.
3. Vídeo com 3 músicas vinculadas gera **3 linhas**.
4. **Material antigo registra igual.**
5. **Só no Beta.**
6. Dado na **aba "Music Videos"**.

Pendente do dono: **o valor** da linha `PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)` em `DADOS!V`.
Não trava a construção, mas **trava a entrega** (escolha minha): sem essa linha, toda publicação
sai com `REGISTRO!E` vazio e com chip inválido na validação de `REGISTRO!D`. A caixinha não vai ao
ar antes de a linha existir — é ordem de entrega, não chave de configuração.

### Tabela categoria → tipo do registro (aprovada)

| Categoria do formulário | Tipo do registro (`DADOS!U`) | Valor |
|---|---|---|
| Music Video, Lyric Video, Alternative Video, Alternative Version, Dance Video, Visualizer | VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS) | 180.000 |
| Performance | PERFORMANCE (EVENTOS & DIVULGAÇÃO) | 180.000 |
| Live | TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM) | 200.000 |
| Comercial | COMERCIAIS (VÍDEOS, BANNERS) | 150.000 |
| Video, Trailer, Behind the Scenes, Outro | VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN) | 150.000 |
| **Performance em fotos** (nova) | PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO) | a definir pelo dono |

## Como fica

### 1. O dado

Linha em **"Music Videos"**, igual à de um vídeo, com estas diferenças:

| Coluna | Performance em fotos |
|---|---|
| B Título do tópico | `Artista - Título` (prefixo obrigatório, como todo lançamento) |
| F message_thread_id | `video_<ms>_<rand>`, como hoje |
| H Tipo de vídeo | `Performance em fotos` |
| I Descrição | **o texto**, parágrafos separados por `\n` |
| M Link do vídeo | vazio |
| P Nome original nos charts | músicas vinculadas, `"; "` entre elas (como hoje) |
| T Thumb | capa; se o jogador não mandar capa, **a primeira foto** (escolha minha) |
| U Código único | copiado da primeira música vinculada (como hoje) |
| **V Fotos** (coluna nova) | **JSON array de URLs do Drive**, na ordem em que aparecem |

A coluna V é acrescentada **depois** da U de propósito: `VIDEOS_COLUNAS` (videosDbService.ts) vai
de A a U e a migração aborta se alguém **mover** uma coluna existente; o que aparece depois da U
vai inteiro pra `colunas_extra_json`, com o nome do cabeçalho. Nada fica pra trás e nada quebra.
O cabeçalho vai na linha 1 (`Fotos`).

Por que o texto na coluna I e não numa coluna nova: ela já existe, já tem esse nome, o mapeador
do servidor já a entrega como `description` — e hoje `criarVideoNoCatalogo` grava `""` nela
(o campo "Descrição do Vídeo" da tela é coletado e jogado fora). Nenhuma coluna a mais pra manter.

### 2. Servidor

- `buildCleanItem` (empirePlayController.ts) ganha **um campo**: `fotos: string[]`, lido da coluna
  `fotos` (JSON; qualquer conteúdo ilegível vira `[]`, nunca erro). `description` já existe.
- `criarVideoNoCatalogo` (gestaoController.ts) passa a aceitar `fotos: string[]` e a gravar
  `descricao`. Quando `categoriaVideo === "Performance em fotos"`:
  - **não** valida formato de vídeo (`erroVideoDoDrive`) nem exige `mediaUrl`;
  - exige **3 a 10 fotos** e texto com **pelo menos 5 parágrafos**;
  - grava I, V e T.
- **Serviço novo** `backend/src/services/registroDeLancamento.ts`: o mapa
  `TIPO_POR_CATEGORIA` da tabela acima e
  `registrarLancamentoNoRegistro({ nomeJogador, categoria, musicas })`, que chama
  `registrarAuditLog` **uma vez por música** (mesmo caminho do comentário: nome oficial do
  jogador, título canônico pelo Código único, LOGS quando falha).
  Chamado por `criarVideoNoCatalogo` (todas as categorias) e por
  `publicarVideoEmpireTvController` (fila da Empire TV), sempre em nome do jogador original.
- **Conferência barata do tipo** (escolha minha, por causa da anti-meta): antes de gravar, lê
  `DADOS!U:U` uma vez e confere que o tipo existe. Se não existir, grava em LOGS
  ("tipo X não está na tabela de valores — a linha sairá sem valor") e avisa no `warning` da
  resposta. Não bloqueia a publicação.
- **Falha do REGISTRO** (escolha minha, diferente do comentário): o comentário se desfaz quando
  o REGISTRO falha; um lançamento **não** se desfaz — o vídeo/galeria já está no catálogo, pode
  já ter comentário, e apagar isso é pior que uma linha faltando. Então: publica, avisa o jogador
  no `warning` ("o ponto não entrou, avise o Admin") e grava em LOGS.
- **Conserto do ponto perdido — módulo novo, não reaproveitado.** A rota
  `GET /api/registro/reconciliar-aditivo` **não serve** aqui: ela conta só comentários
  (`coletarComentariosResolvidos` lê apenas `Comentarios_Musicas/_MV/_Albuns` e grava apenas os
  tipos `COMENTÁRIOS (...)`, reconciliacaoRegistroController.ts:19-110). Sem conserto, a
  anti-meta "o ponto se perde em silêncio" volta pela porta dos fundos. Então entra no escopo
  uma reconciliação de **lançamento**: conta, por linha de "Music Videos", quantas linhas de
  REGISTRO daquele tipo existem pro jogador e pra cada música de `P`, e completa o que falta
  (aditivo, nunca apaga), com `?confirmar=1` e uma passada no cron diário das 06h, junto das
  conferências que já rodam lá.
- **A gravação é síncrona** (pra poder avisar o jogador na hora), com **uma leitura só** de
  EDIÇÃO CHARTS pras até 3 músicas — o caminho do comentário já estourou o tempo do Worker
  fazendo isso uma vez (forumController.ts:812-819), e aqui são até três.
- **Categoria fora da tabela** (linha legada ou rótulo digitado à mão; `criarVideoNoCatalogo`
  aceita qualquer string em `tipoVideo`): **nenhuma linha em REGISTRO + LOGS**. Ponto que não
  entra e fica registrado é consertável; ponto que entra com o valor errado, não.
- **Quem publica pela versão anterior também registra.** "Só no Beta" vale pra performance em
  fotos (tela e listas); a regra do registro é do servidor, e as duas versões postam no mesmo
  `POST /api/gestao/video`. Jogador que ainda não trocou de versão não pode perder ponto por isso.

### 3. Tela de criar (Beta, `TelaNovoVideo` + `useNovoVideo` + `src/lib/gestao/novoVideo.ts`)

Caixinha `Performance em fotos` na seção "O vídeo", logo abaixo de "Material antigo", mesmo
desenho de interruptor (`role="switch"`, `data-chave="performance-fotos"`). Marcada:

- **a categoria vira `Performance em fotos` e o seletor de categoria some** (escolha minha: a
  caixinha e o campo Categoria seriam duas verdades sobre a mesma coluna H);
- o interruptor "Lançar em um programa dessa semana?" desliga e some;
- a seção "Arquivos" troca o campo de vídeo/link por **"Fotos da performance (3 a 10)"**: escolher
  (vários de uma vez), prévia em fileira, reordenar, remover, contador "4 de 10";
- a capa continua existindo e continua opcional (sem capa, a primeira foto vira a capa);
- em "Sobre o vídeo", a Descrição vira **obrigatória**, rotulada como o texto da performance, com
  contador de parágrafos ("3 de 5 parágrafos no mínimo") e a trava correspondente;
- o resumo do duplo aviso ganha "Fotos: 6" e "Texto: 7 parágrafos".

As regras ficam no módulo puro `src/lib/gestao/novoVideo.ts` (a tela não decide nada):
`CATEGORIA_PERFORMANCE_FOTOS`, `MIN_FOTOS = 3`, `MAX_FOTOS = 10`, `MIN_PARAGRAFOS = 5`,
`contarParagrafos`, mais os ramos de `validarNovoVideo`, `montarResumo` e `montarPayload`.

**Parágrafo** = linha com conteúdo depois de `trim`, separada por quebra de linha; linhas vazias
não contam. (Medir "linha de tela" é impossível: depende da largura do aparelho.)

Envio das fotos: `subirFotosPerformance`, no molde de `subirArquivosVideo` — uma barra só,
`fatia(i, total)` por arquivo, pasta `video`, nome
`FOTO_PERF_<artista>_<titulo>_<i>_<ts>.jpg`. Se uma foto falha, **nenhum POST acontece** e as que
já subiram são descartadas (como o vídeo órfão de hoje, `descartarVideoEnviado`).

### 4. Tela do tópico (Beta, `PaginaLancamento` + `CabecalhoLancamento`)

- Com `fotos.length > 0` num tópico de vídeo, o cabeçalho mostra a **galeria** no lugar do player
  (`playerDoVideo` não é montado — hoje ele já é `null` sem mídia).
- O corpo mostra o **texto** em parágrafos (`text-left`, espaço entre parágrafos, tokens de cor),
  acima do "Mais vídeos" que já existe.
- Comentários: o cartão de hoje, sem mudança.
- **Peça nova** `src/components/Beta/GaleriaFotos.tsx`, nos moldes do `PostCarousel`
  (`src/components/Social/MidiaSocial.tsx`): rolagem com `snap`, setas, contador "3/7", toque abre
  a foto inteira com `VisualizadorFoto` (que já usa `useHistoryOverlay`, então voltar fecha só a
  foto). **Não editar `MidiaSocial.tsx`**: é compartilhado com a versão anterior.

### 5. Esconder da versão anterior

A lista de vídeos é a mesma pros dois. Pra versão anterior ficar intocada **e** não mostrar
tópico que ela não sabe desenhar: `/api/empire-play/videos` (e as leituras de lista equivalentes)
passam a **excluir** `Tipo de vídeo = Performance em fotos`, a não ser que o pedido traga
`incluirFotos=1`. A versão anterior não manda nada e, por isso, não muda uma linha. A rota do
tópico em si não filtra (quem tem o link abre; a versão anterior nunca lista).

**Quem manda `incluirFotos=1`** **(dono, 23/12: só no Fórum)**: o Fórum › Vídeos
(`useListasForum`) e **"Meus Lançamentos"** — sem o segundo não há como editar o que se publicou.
Só esses dois.

As listas do **Catálogo do Beta** (`src/lib/catalogo/leituras.ts` → `InicioCatalogo`,
`ListasBuscar`, `BibliotecaCatalogo`, `PaginaGenero`) e a página do artista **não** mandam, de
propósito: elas abrem vídeo com `playVideo`, então a galeria cairia num player de mídia vazia — a
mesma anti-meta, só que dentro do Beta. Como as duas pontas pedem coisas diferentes da mesma rota,
**a chave do React Query precisa carregar o parâmetro** (`["forum","lista","videos",{fotos:true}]`
ao lado de `["catalogo","videos"]`), senão uma tela serve a lista da outra a partir do cache.

### 6. Edição

`PUT /api/editar/video` (videoEditarController.ts) ganha `fotos?: string[]` e `descricao?: string`.
Antes de gravar, **`erroDeLinha`** (`backend/src/services/linhaCerta.ts`) confere Código único,
tópico e título mostrados na tela — falha fechada (409, sem gravar) se não der pra confirmar de
quem é a linha. O editor do Beta (`EditorLancamento`) ganha "Fotos" (trocar, reordenar, remover)
e "Texto da performance", com as mesmas travas de 3 a 10 e 5 parágrafos.

Editar **não** mexe em REGISTRO (o ponto é da publicação).

### 7. Fora do app, ação do dono

Linha nova em `DADOS` da planilha registrosCharts (`1wNbtP78...`), na tabela `T:W`:
`T = GERAL`, `U = PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)`, `V = <valor>`, `W = GERAL`.
Sem ela, toda linha desse tipo sai sem valor. A coluna `REGISTRO!D` tem validação por
`=DADOS!$U:$U`, então o tipo novo também precisa estar lá pra não virar chip inválido.

## Decisões que eu tomei sozinho (confira enquanto lê)

1. A caixinha **define** a categoria (`Performance em fotos`) e o seletor de categoria some.
2. Sem capa enviada, **a primeira foto** vira a capa.
3. Performance em fotos **não** entra em programa da Empire TV.
4. Parágrafo = linha com conteúdo depois do `trim`; linha vazia não conta.
5. Falha do REGISTRO **não desfaz** a publicação: avisa, grava em LOGS e o conserto é a
   reconciliação de lançamento (módulo novo, no escopo).
6. A gravação do REGISTRO é **síncrona**, com uma leitura só de EDIÇÃO CHARTS pras até 3 músicas.
7. Categoria fora da tabela: **nenhuma linha** + LOGS (nunca um valor chutado).
8. Quem publica pela **versão anterior também registra**.
9. A caixinha **não vai ao ar** antes de a linha existir em `DADOS`.
10. Peça nova `GaleriaFotos` em vez de editar `MidiaSocial.tsx` (compartilhado com a versão anterior).
11. A chave do React Query carrega o `incluirFotos`, pra uma tela não servir a lista da outra.

## A virada do registro de vídeo

**(dono, 23/12): só daqui pra frente.** Nenhum ponto retroativo e **nenhum backfill** — os vídeos
já publicados ficam como estão, e o Admin não precisa mexer em nada do que já lançou à mão.

O que isso quer dizer na prática, e que precisa ser avisado ao Admin no dia:

- O app começa a gravar a partir do **deploy**. A reconciliação de lançamento (acima) **só olha
  lançamentos publicados a partir dessa data**, senão ela "completaria" centenas de linhas antigas
  de propósito — a data de corte é uma constante do serviço, não um palpite em tempo de execução.
- **No dia da virada, o Admin para de lançar o ponto de vídeo à mão.** O app não tem como conferir
  isso sozinho: a linha manual em REGISTRO não tem nenhuma marca que a ligue ao lançamento, então
  um vídeo publicado e registrado à mão no mesmo dia sairia com o ponto dobrado. Se acontecer, o
  conserto é apagar a linha sobrando na planilha (REGISTRO não é aba D1-primeiro, então mexer ali
  à mão é legítimo, ao contrário do catálogo).

## Nada em aberto

As seis decisões da conversa, mais "só daqui pra frente" e "só no Fórum", estão todas acima.
A única coisa que falta de fora do app é **o valor** da linha nova em `DADOS!V`, que trava a
entrega mas não a construção.

## Testes e conferência (entram no mesmo commit da tela)

- `scripts/performance-fotos.test.ts`: 3 a 10 fotos, 5 parágrafos, categoria travada, programa
  desligado, payload, resumo, capa caindo pra primeira foto.
- `scripts/registro-lancamento.test.ts`: **toda** categoria do formulário tem tipo no mapa (se
  alguém acrescentar categoria e esquecer o tipo, o teste reprova), uma linha por música,
  material antigo registrando, fila da Empire TV registrando em nome do jogador original.
- `scripts/video-artista-sem-prefixo.test.ts` e `scripts/linha-certa.test.ts`: continuam valendo e
  passam a cobrir a galeria (título com prefixo; edição na linha certa).
- Roteiro `scripts/navegador/gestao-novo-video.mjs`: cena nova da caixinha marcada (320 px
  inclusive), com mutação provando que a asserção falha se a trava sumir.
- `node scripts/navegador/tema.mjs`, `contraste-nao-texto.mjs`, `tv-beta-auditoria.mjs`: cena nova
  do tópico com galeria, nos dois temas.
- `bun scripts/cor-sem-token.ts --conferir`: número não pode subir.
- `scripts/conferir-tv.sh` a cada passo.

## O que fica pro construtor

- Nome exato do cabeçalho da coluna V e ordem das seções na tela.
- Proporção e altura da galeria (seguindo as peças do Beta) e se a foto vertical aparece inteira
  ou cortada no cartão.
- Texto das mensagens de erro e dos rótulos.
- Se o envio das fotos aceita HEIC/WEBP além de JPG/PNG (seguir o que o Drive já aceita hoje).
