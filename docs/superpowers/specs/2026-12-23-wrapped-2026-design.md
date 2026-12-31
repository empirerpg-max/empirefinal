# Wrapped 2026 — fila de Performance com publicação na mão do Admin

Pedido do dono, 23/12/2026. Aprovado na conversa do mesmo dia.

## Intenção e porquê

De hoje (quarta, 23/12) até **segunda, 28/12, às 21:00 de Brasília**, quem
escolher a categoria **Performance** no formulário de enviar vídeo ganha um
botão a mais: em vez de publicar na hora, o vídeo fica **guardado e invisível**
até o dono publicar. Essas Performances são o material do **Wrapped 2026** — o
dono junta tudo durante esses cinco dias e solta na mão, no dia, por uma gestão
nova de admin chamada **Wrapped 2026**.

Nas palavras do dono (23/12): *"é como se o arquivo ficasse à espreita pra ser
lançado, esperando meu ok com o clique (...) a única mudança é essa"*. Ou seja:
**a única diferença é o momento da publicação.** O que acontece no clique é
exatamente o que acontece hoje quando uma Performance é publicada na hora —
nada a mais, nada a menos, nada de selo ou tópico diferente.

Não é mecânica nova: é a MESMA lógica que a fila do programa da Empire TV já
usa hoje (interruptor "Lançar em um programa dessa semana?" →
`/api/gestao/video-empire-tv-pendente` → aba própria invisível → tela
"Gestão > Empire TV" com "Publicar tópico"). O Wrapped 2026 é esse caminho
espelhado, com fila e tela próprias, e com uma janela de tempo.

## Objetivos

1. Interruptor **"Guardar para o Wrapped 2026"** no formulário de vídeo, só na
   categoria Performance e só dentro da janela.
2. O vídeo marcado não aparece para ninguém (nenhum tópico, nada no catálogo)
   até o Admin publicar.
3. Gestão nova **"Wrapped 2026"**, só admin, igual à da Empire TV: lista de
   pendentes, escolha da música vinculada quando faltar, botão de publicar.
4. A publicação sai **sempre em nome do jogador/artista que enviou**, nunca do
   Admin, e reaproveita `criarVideoNoCatalogo` sem nenhuma lógica paralela.
5. Fora da janela o interruptor some E o servidor recusa (falha fechada).
6. **Descartar** um envio da fila, só admin e com confirmação (decidido pelo
   dono, 23/12), para duplicado, arquivo errado ou teste não ficarem presos.
7. **Enquanto o vídeo está guardado, NADA é cadastrado** — e os bônus só
   entram depois da publicação efetiva do tópico (pedido explícito do dono,
   23/12). Ver a seção "Nada antes da publicação" abaixo.

## Não-objetivos

- **Nenhuma marca nova no vídeo publicado.** Ele sai igual a qualquer
  Performance de hoje: sem selo, sem tópico diferente, sem texto extra na
  descrição. Decidido na conversa de 23/12.
- Nenhuma pontuação nova e nenhuma regra de bônus nova. O que a publicação faz
  é o que `criarVideoNoCatalogo` já faz hoje para qualquer Performance — nem
  mais, nem menos. Bônus que o dono cadastra à mão continua sendo dele, e só
  faz sentido depois do tópico publicado.
- Nada de campo de data do programa: o Wrapped é um evento só.
- O interruptor não vale para outras categorias (só Performance), nem para
  música nem para álbum.
- Nada de editar a planilha à mão em nenhuma etapa (regra permanente do
  CLAUDE.md: catálogo é D1-primeiro; conserto é rota).
- Descartar NÃO apaga o arquivo do Drive: só tira o vídeo da fila. O arquivo
  continua onde está (pode ser reenviado pelo jogador, e nenhum arquivo é
  destruído por um clique de admin).

## Anti-objetivos (o que faria isso fracassar mesmo "funcionando")

- Vídeo guardado que **vaza** e aparece no app antes do dono publicar.
- **Bônus (ou prestígio, ou ponto, ou linha em "Music Videos") cadastrado
  enquanto o vídeo ainda está guardado.** O dono foi explícito: a Performance
  fica pendente e os bônus só são cadastrados depois da publicação efetiva do
  tópico.
- Vídeo que **perde a autoria** e sai em nome do Admin.
- Envio **perdido** por dois jogadores enviarem ao mesmo tempo (o "bug da
  Rayna": duas linhas calculadas iguais, uma sobrescrevendo a outra).
- Botão que **some junto com a fila** depois de segunda e deixa vídeo preso sem
  ninguém poder publicar.
- Botão que continua aparecendo depois do prazo, ou que o prazo esconde na tela
  mas o servidor ainda aceita.
- Vídeo descartado por engano, sem confirmação, ou descarte que apaga o arquivo
  do jogador.
- Janela que fecha com o formulário aberto e o vídeo acaba **publicado na hora**
  sem o jogador pedir.

## Restrições

- **`Gestao.tsx` (formulário da versão anterior) está sob catraca
  `original-intocado`.** Como não dá pra saber quem está na versão anterior e
  quem está no Beta, o botão entra nas DUAS telas, e a mudança na antiga ganha
  uma linha de motivo em `scripts/original-intocado.test.ts` (precedente: "caso
  Obsession", 21/12).
- `src/lib/gestao/novoVideo.ts` tem catraca de fidelidade
  (`novoVideo.test.ts`) que lê constantes direto do `Gestao.tsx`: o que nascer
  lá tem de nascer igual nos dois.
- Brasília é UTC−3 fixo, sem horário de verão (padrão já usado em
  `backend/src/services/tvLimpezaChat.ts` e `src/lib/tv/calendario.ts`).
- Fila em aba esparsa: **nunca `appendRow`** — linha calculada +
  `updateValues` com range explícito, dentro de `withWriteLock`.
- Regras permanentes do CLAUDE.md que valem aqui: nome do artista mora no
  título (`"Artista - Título"`, nunca gravar título pelado); botão com texto
  precisa de `min-w-0`, padding real, ícone `shrink-0`, texto `truncate`; tela
  nova nasce nos dois temas, sem cor crua, só token; camada por cima usa
  `useHistoryOverlay` e voltar fecha uma tela de cada vez.

## Abordagens consideradas

1. **Fila própria espelhada da Empire TV (escolhida).** Aba, rotas, controller
   e tela novos, copiando a estrutura da TV. Mais arquivos, mas separação
   total: o que é Wrapped não se mistura com a grade da TV, o dono vê uma lista
   só do Wrapped, e a janela de tempo não encosta no fluxo da TV, que é
   permanente. É também o que o pedido diz ("nova gestão... na mesma lógica").
2. **Reusar a fila da Empire TV com uma coluna "origem".** Menos código novo,
   mas mistura as duas listas na mesma aba e obriga a filtrar nas duas telas;
   qualquer erro de filtro faz um vídeo do Wrapped aparecer na grade da TV (ou
   o contrário). Descartada: o risco cai justo em cima do anti-objetivo de
   vazamento, e a economia é pequena.
3. **Sem fila: publicar como rascunho e esconder depois.** Precisaria de um
   estado "escondido" no catálogo, que não existe — e criar um é muito maior
   que o pedido, além de abrir caminho para vazamento. Descartada.

## Como funciona, parte por parte

### 1. A janela de tempo

Função pura nova, `src/lib/gestao/wrapped2026.ts`:

- `WRAPPED_2026_FIM_MS = Date.parse("2026-12-28T21:00:00-03:00")`
- `janelaWrapped2026Aberta(agoraMs = Date.now()): boolean` → `agoraMs < FIM`.

Às 21:00:00 em ponto a janela já está **fechada** (`<`, não `<=`). Usada pelas
duas telas (para mostrar o bloco) e pelo controller (para aceitar o envio), de
modo que esconder e recusar nunca discordem.

**Corte exato, sem folga** (decidido pelo dono, 23/12): quem apertar enviar
perto das 21:00 com arquivo grande pode ter o envio recusado quando o upload
terminar. Nesse caso o jogador vê **"A janela do Wrapped 2026 fechou às 21:00 —
o vídeo não foi publicado. Envie de novo sem o Wrapped para publicar agora."** e
o vídeo **não** é publicado normalmente por conta própria. Para a surpresa ser
rara, o bloco mostra o prazo ("Fecha segunda, 28/12, às 21:00") e, na última
hora, quanto falta.

### 2. Nada antes da publicação (requisito duro)

Pedido explícito do dono, 23/12: *"a performance fica pendente, ein. (...) e os
bônus só são cadastrados após a publicação efetiva do tópico"*.

O envio para a fila grava **uma linha e nada mais**: a linha da aba
`VIDEOS_PENDENTES_WRAPPED_2026` (com o payload guardado em JSON) e o registro em
LOGS. Em particular, o caminho do pendente **não pode**:

- gravar em `Music Videos` nem chamar `upsertMidiaD1`;
- chamar `criarVideoNoCatalogo`;
- chamar `somarPrestigio` (o `publicar_lancamento` de hoje);
- marcar a caixinha de videoclipe na aba `Pontos`
  (`marcarVideoclipeNaPontos`);
- copiar Código único, mexer em `EDIÇÃO CHARTS` ou em qualquer bônus de chart;
- criar tópico, notificação ou post.

Tudo isso acontece **uma vez só**, no `POST .../wrapped-2026-publicar`, e por
reaproveitamento de `criarVideoNoCatalogo` — nenhuma cópia paralela dessa
lógica. Se o dono nunca publicar, nada jamais foi cadastrado; se publicar na
quinta-feira, é na quinta que o bônus nasce.

**Catraca:** teste que lê o fonte do controller do pendente e reprova se ele
citar `criarVideoNoCatalogo`, `somarPrestigio`, `marcarVideoclipeNaPontos`,
`upsertMidiaD1` ou a aba `Music Videos`; e teste que prova que o controller de
publicar cita `criarVideoNoCatalogo`. Assim a regra vale para a próxima mexida,
sem depender de ninguém lembrar.

### 3. O formulário (as duas telas)

Com `categoria === "Performance"` **e** janela aberta, aparece um bloco com o
interruptor **"Guardar para o Wrapped 2026"**, logo ACIMA do bloco "Lançar em
um programa dessa semana?". Marcado, mostra:

> O vídeo não é publicado agora — fica guardado até o Admin publicar no
> Wrapped 2026, mantendo seus dados e sua autoria.

- **Exclusividade:** ligar o Wrapped desliga o interruptor da Empire TV (e
  limpa a data do programa); ligar o da Empire TV desliga o Wrapped. Um vídeo
  nunca fica em duas filas.
- **Troca de categoria:** sair de Performance desliga o Wrapped (mesma regra
  que `aoTrocarCategoria` já aplica ao programa da TV).
- **Música vinculada é opcional** com o Wrapped marcado, exatamente como na
  fila da TV: o Admin escolhe antes de publicar se o jogador não escolheu. As
  travas de "pelo menos uma música" e "Music Video só uma" não valem.
- **Endpoint:** `escolherEndpoint` passa a decidir entre três destinos —
  Wrapped vence a TV, que vence a publicação normal.
- **Mensagem de sucesso:** "Vídeo guardado! Fica pendente até o Admin publicar
  no Wrapped 2026."
- **Resumo (duplo aviso):** item "Wrapped 2026: sim" e o aviso de que o vídeo
  não será publicado agora.

Tudo isso mora em `src/lib/gestao/novoVideo.ts` (módulo puro já testado), e as
duas telas só vestem: `TelaNovoVideo.tsx` (Beta) e `Gestao.tsx` (versão
anterior), cada uma no seu visual, as duas com tokens de cor nos dois temas.

### 4. O servidor

Espelho de `gestaoEmpireTvController.ts`, em
`backend/src/controllers/gestaoWrapped2026Controller.ts`:

- Aba **`VIDEOS_PENDENTES_WRAPPED_2026`**, colunas A..H:
  `ID` (`WRAPPED26-xxxxxxxx`), `JogadorId`, `JogadorNome`, `Artista`,
  `Categoria`, `Titulo`, `CriadoEmISO`, `PayloadJson`. (Sem `DataPrograma`.)
- `POST /api/gestao/video-wrapped-2026-pendente` — grava o pendente.
  - Recusa com **403** e mensagem clara se a janela estiver fechada.
  - Recusa **400** sem `tituloVideo`/`artistaResponsavel`/`nomeJogador`.
  - Recusa **400** se a categoria não for Performance.
  - Título gravado com prefixo do artista (`"Artista - Título"`), como na TV.
  - `withWriteLock("linha-livre:VIDEOS_PENDENTES_WRAPPED_2026")`, linha
    calculada, `updateValues` com range explícito.
  - Registra em LOGS.
- `GET /api/gestao/admin/wrapped-2026-pendentes` — só admin
  (`requestProvesAdmin`), lista ordenada do mais antigo para o mais novo.
- `POST /api/gestao/admin/wrapped-2026-descartar` — só admin; limpa a linha da
  fila sem cadastrar nada e sem tocar no arquivo do Drive, e registra em LOGS
  quem descartou o quê (decidido pelo dono, 23/12).
- `POST /api/gestao/admin/wrapped-2026-publicar` — só admin; pega o payload
  guardado, completa a música vinculada escolhida pelo Admin **só quando o
  jogador não escolheu nenhuma**, chama `criarVideoNoCatalogo`, limpa a linha e
  registra em LOGS.

A publicação **não tem janela**: depois de segunda o dono continua publicando o
que está na fila, no ritmo dele. O prazo fecha só a entrada.

### 5. A gestão "Wrapped 2026"

Componente novo `src/components/EmpirePlay/GestaoWrapped2026.tsx`, desenhado
como `GestaoEmpireTv.tsx` (cartão por vídeo: categoria, título, artista, quem
enviou, link do arquivo, busca de música para vincular, botão de publicar
desabilitado enquanto não houver música).

Como se chega lá, igual ao "Empire TV" de hoje:

- aba nova `wrapped2026` no `TabType` de `Gestao.tsx`, com atalho na tela de
  início da Gestão (cartão só para admin, ao lado de Banners e Empire TV);
- ação nova `wrapped2026` em `src/lib/casca/criar.ts`, item do menu Criar
  marcado `soAdmin`, apontando para `/empire-play/gestao?acao=wrapped2026`.

O cartão e o item do menu ficam visíveis para o admin **mesmo depois do prazo**
(a fila continua de pé). Cor só por token, nos dois temas.

## O que fica a cargo de quem constrói

- Nome exato dos arquivos de teste e a divisão em passos, desde que cubram:
  o limite das 21:00 de Brasília (antes/depois/em ponto), a exclusividade dos
  dois interruptores, a categoria errada recusada, o servidor recusando fora da
  janela, o título saindo com prefixo do artista, e as duas catracas de "nada
  antes da publicação".
- Ícone do cartão/menu (algo já disponível no `lucide-react` e no
  `IconeProto`), desde que seja distinto do ícone da Empire TV.
- Microcópia dos estados vazio/erro da tela de admin, no mesmo tom da tela da
  Empire TV.
- Se a cópia do controller vira um módulo compartilhado com o da Empire TV ou
  segue como arquivo próprio — desde que a fila da TV não mude de
  comportamento.
