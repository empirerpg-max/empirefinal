# Empire Hub — instruções do projeto

## Onde o app roda (regra permanente)

**O aplicativo roda no Cloudflare (Workers), NÃO no Telegram.** O Telegram
não é mais usado. Nomes e comentários no código com "telegram" (ex.:
`src/lib/telegram.ts`, `useTelegramUser`, `haptic`, `telegramTopicId`,
`message_thread_id`, menções a "Telegram WebView") são resquícios da época
em que o app rodava lá — hoje são só identificadores/utilitários internos.
Nunca assumir ambiente, limitações ou comportamento do Telegram (WebView,
safe-area do Telegram, mini app etc.) ao projetar, explicar ou testar algo.

## EDIÇÃO CHARTS: o app só escreve de A até Q (regra permanente)

Na aba **EDIÇÃO CHARTS** (planilha edicaoCharts), o app só pode gravar ou
limpar células das colunas **A até Q**. Da R em diante são fórmulas da
planilha — inclusive o **Código único** em BD
(`=ARRAYFORMULA(IF(B2:B="";"";"EMP"&TEXT(ROW(B2:B)-1;"000")))`) — e
qualquer escrita ali, até `""`, quebra a fórmula (na linha ou na coluna
inteira). Também não apagar linhas dessa aba (desloca os códigos de todas
as linhas abaixo): pra "remover", limpar A:Q com `clearValues`.

Se BD estiver vazio numa linha, o código daquela linha é `"EMP" & (linha-1)`
(ver `backend/src/services/codigoUnicoEdicaoCharts.ts`) — usar esse valor
no app (Musicas!Z, D1), nunca gravá-lo em BD.

## Botões/pills/tabs com texto (regra permanente, não precisa repetir)

Todo botão, pill ou tab que tem texto (label, nome, título) precisa:

1. **Nunca deixar o texto escapar do botão.** Em qualquer container flex
   (linha de tabs, seletor horizontal etc.), o item que tem texto longo
   precisa de `min-w-0` (senão o texto força o item a crescer além do
   espaço disponível, mesmo com `truncate` no span — `truncate` sozinho
   não basta dentro de flex/grid sem `min-w-0` no ancestral direto).
2. **Margem de segurança**: padding horizontal real no botão (`px-1` pra
   cima, nunca `px-0`/sem padding), pra texto e ícone nunca colarem na
   borda.
3. Ícone com `shrink-0` (não deixa o ícone espremer quando o texto é
   longo) e o texto com `truncate` (corta com "..." em vez de quebrar
   layout).

Isso vale sempre que um botão/tab for adicionado ou um label for trocado
por um mais longo — não é preciso o usuário pedir de novo a cada vez.

### Barra de tabs com N itens de largura fixa (ex.: `grid-cols-N`)

**Regra explícita: texto nunca pode aparecer cortado com "..." numa barra
de tabs.** Um `grid-cols-N` de largura igual quebra assim que qualquer
label for mais longo que os outros (ex.: "Tá na Mídia" ao lado de "Feed",
"News") — em tela estreita, `truncate`+`min-w-0` só evita o texto
estourar o card, mas ainda corta a palavra, o que também não é aceitável.

Nesses casos, troca `grid-cols-N` por uma fileira ROLÁVEL horizontal (o
padrão já usado em várias telas do app: `useDragScroll` +
`StickyScrollArrowLeft`/`StickyScrollArrowRight`, ver exemplo em
`src/routes/social.tsx`, barra de tabs do Empire Social). Cada tab fica
com `shrink-0` + padding real (largura do próprio conteúdo, sem
truncar/cortar nada) e a fileira rola quando não cabe tudo. Isso garante
o texto sempre legível por inteiro, em qualquer tamanho de tela — é a
forma "ajustável, responsiva e bonita" que já foi pedida e deve ser
aplicada por padrão em qualquer barra de tabs nova ou quando um label
novo for adicionado a uma existente.

## Voltar = tela anterior (regra permanente, não precisa repetir)

Em **todo** o app, o gesto/botão de voltar do celular (e do navegador) leva
para a **tela imediatamente anterior**, nunca pula várias de uma vez. Ex.:
abrir uma playlist e, dentro dela, um clipe → voltar fecha só o clipe e
mostra a playlist; voltar de novo fecha a playlist.

Como fazer: toda tela/painel/modal aberto **por cima** de outra (tela
deslizante, player de vídeo, sheet, overlay) empurra a sua própria entrada
no histórico ao abrir (`history.pushState` com uma marca própria no
`state`), fecha no `popstate` **só quando a entrada dela saiu** (confere o
`history.state` atual) e, ao fechar pelo X/seta, chama `history.back()` se
a entrada dela ainda for a atual (para não deixar entrada órfã). Ver o
padrão em `src/routes/empire-play.index.tsx` (playlist) e
`src/components/EmpirePlay/VitrineClipes.tsx` (clipe por cima da playlist).
Vale para qualquer tela nova sem o usuário pedir de novo.

## Tela nova nasce nos DOIS temas (regra permanente, pedido do dono 13/12)

O app tem **Modo escuro e Modo claro**. Toda tela, peça, folha, modal,
player, card, selo ou produto **novo** já nasce funcionando nos dois — não
existe "depois a gente adapta pro claro". Vale mesmo quando o pedido do dono
não falar de tema nenhum, e vale para feature nova, produto novo e
redesenho de tela antiga.

Como fazer, na prática:

1. **Nunca escrever cor crua.** Nada de `text-white`, `bg-white/5`,
   `border-white/10`, `text-zinc-400`, `bg-neutral-800`, `#ffffff`,
   `rgba(255,255,255,.1)` nem `style={{ color: ... }}` com cor fixa. Sempre
   o token: `text-foreground`, `text-texto-secundario`, `bg-superficie-1`,
   `bg-superficie-2`, `border-linha`, `bg-folha`, `text-destaque` etc. O
   token já tem valor nos dois temas; a cor crua só tem no escuro.
2. **Precisa de uma cor que nenhum token tem?** Minta um token novo em
   `src/styles.css`: valor no bloco escuro E no bloco `.tema-claro`, e
   registro em `@theme inline` (`--color-<nome>: var(--<nome>)`). Nunca
   acrescentar cor crua "só dessa vez".
3. **Texto e ícone em cima de foto ou vídeo ficam IGUAIS nos dois temas** —
   a foto não muda de cor quando o tema muda. Esses usam os tokens de
   sobre-mídia (`text-texto-sobre-midia` e companhia), que têm o mesmo valor
   nos dois blocos. O mesmo vale para gradiente de artista e cor de marca.
4. **Contraste**: no claro, texto precisa passar AA (4,5:1) e borda/ícone
   precisam de 3:1 contra o fundo atrás. Cor que fica bonita no escuro
   costuma sumir no claro — conferir, não supor.

O que trava isso sozinho (rodar sempre, não custa token):

- `bun scripts/cor-sem-token.ts --conferir` — acusa cor crua nova por
  arquivo; o número só pode cair.
- `bun test scripts/tema-claro-contraste.test.ts` — contraste da paleta.
- `node scripts/navegador/tema.mjs` — pintura, troca e versão anterior.
- `node scripts/navegador/contraste-nao-texto.mjs` — borda e ícone no claro.
- `node scripts/navegador/tv-beta-auditoria.mjs` — contraste de texto nas
  cenas do Beta.

Toda cena de tela nova entra nessas auditorias junto com a tela, no mesmo
commit — é o que impede a próxima feature de nascer só no escuro. Mapa dos
arquivos e a regra "um token por valor escuro": `docs/beta-fundacoes.md`,
seção "Modo claro".

## O nome do artista mora no título (regra permanente, caso "thorns" 22/12)

Música (`Musicas`!H), álbum (`Albuns`!G) e clipe (`Music Videos`!B) **não têm
coluna de artista**: o nome do artista é o prefixo do título,
`"Artista - Título"`. Quem apaga esse prefixo apaga o artista. É o bug que já
voltou cinco vezes com nomes diferentes — "Max Gorghan" em *Fuori Rotta*,
"Lucas B." no álbum da Rayna, "Max" truncado no FOLLIA, os 16 clipes legados da
Jessica como "Artista Independente", e o clipe *thorns* da Clara Kant (publicado
certo pelo Junior em 17/12 e quebrado por uma edição em 18/12, porque o
`editController` regravava o título sem recolocar o prefixo).

Por isso, sem o dono precisar pedir de novo:

1. **Quem grava nunca grava título pelado.** Todo caminho que escreve título
   (criar, editar, renomear, migrar, consertar) recoloca o `"Artista - "`.
   `dedupeArtistPrefix` só existe pra evitar prefixo duplicado — **tirar** o
   prefixo sem recolocar é sempre bug. O artista vem, nesta ordem: do título já
   gravado na linha, do que o front mandou, e da música vinculada
   (`Music Videos`!P). Nunca confiar cegamente no `artista` do corpo do pedido
   (ele já chegou truncado em produção).
2. **Quem lê nunca tem fonte única.** Antes de cair em `"Artista Independente"`
   (ou em "Nome do criador", que é o JOGADOR, não o artista), tenta a segunda
   fonte da própria linha. Pra clipe, a resolução mora em
   `backend/src/controllers/videosArtistaIntegridade.ts` (`artistaDoClipe`) — é
   essa função que leitor, conferência e reparo usam; não reescrever a regex em
   outro lugar. São TRÊS fontes na própria linha, nesta ordem: prefixo do título
   (B), música vinculada (P) e Código único (U, resolvido no catálogo). Existe
   clipe com U e sem P (os antigos da Rayna, EMP544/EMP650) — por isso U conta.
3. **Conserto é rota, não controller novo — e NUNCA editando a planilha à mão.**
   Caso novo se repara com
   `/api/gestao/admin/conferir-videos-artista?reparar=1` (devolve o prefixo pela
   música vinculada da coluna P ou pelo Código único da coluna U, só na coluna
   B). Nunca mais um `adminFixAlgumaCoisaController` por clipe.

   **Erro cometido em 22/12, não repetir:** "Music Videos" (e Musicas, Albuns,
   Comentarios_*, Extra_*, Social — ver `catalogo_estado_aba`, estado `on`) é
   **D1-primeiro**. A fonte de verdade é a tabela `planilha_virtual` no D1; a
   planilha do Google virou **backup**. Editar a planilha direto (pela API, pelo
   navegador, por MCP) não conserta nada: o app continua lendo o D1 e o modelo
   derivado (`videos`) é regerado de `planilha_virtual`, desfazendo a "correção"
   sozinho em minutos. Quem decide o destino é `googleSheetsService`
   (`updateValues` → `gravarD1` quando o estado não é `off`), então **todo
   conserto passa por uma rota do app**. Antes de mexer em dado de catálogo,
   conferir o estado da aba.
4. **A catraca roda sozinha.** O cron diário (06h de Brasília, junto da
   conferência de álbuns) grava em LOGS todo clipe sem artista resolvível —
   ninguém mais descobre isso semanas depois. Teste que trava as duas pontas:
   `bun test scripts/video-artista-sem-prefixo.test.ts`.

## Publicar pela fila é publicar (regra permanente, caso "thorns" 29/12)

A Clara Kant lançou o clipe *thorns* pela **fila de pendentes** da Empire TV e
a semana 1 do vídeo nunca entrou no chart — o mesmo lançamento feito direto no
app funcionava. Causa: a coluna **G ("WEEKS VIDEO") de EDIÇÃO CHARTS nunca foi
escrita por caminho nenhum** do app; quem lançava pelo app contava com alguém
digitando à mão. Quatro músicas ficaram sem nenhum valor de YouTube na semana
(*thorns*, *Ashley Spring - Clean*, *TED - speakers*, *TED - told you so*).

1. **Publicar por qualquer porta faz a mesma coisa.** Lançar pelo app, pela
   fila da Empire TV e pela fila do Wrapped passam todos por
   `criarVideoNoCatalogo` (`gestaoController.ts`) — é lá que o efeito mora, não
   em cada rota. Efeito novo de publicação entra nesse caminho único, nunca
   num controller só. Quando um caminho "funciona no app e não funciona na
   fila", a pergunta certa é *qual passo mora fora do caminho comum*.
2. **Semana 1 se grava só uma vez.** `marcarSemanaUmDoVideo`
   (`services/vinculoVideo.ts`) escreve `G = 1` **apenas quando a célula está
   vazia** — semana já contada nunca é sobrescrita, porque G e F são valores
   digitados, não fórmula (e EDIÇÃO CHARTS só aceita escrita de A a Q).
3. **Falhar é avisar, não morrer calado.** Se a música não for achada no chart
   ou a planilha recusar, o lançamento continua e o aviso volta em `warnings`
   para a tela — publicar nunca quebra por causa disso.
4. **Conserto é rota + catraca.**
   `/api/gestao/admin/conferir-semana-video?reparar=1[&retroativo=1]` acha
   clipe publicado sem semana no chart e preenche só a coluna G; o cron diário
   (06h de Brasília) avisa em LOGS. Testes:
   `bun test scripts/video-semana-um-chart.test.ts`,
   `scripts/semana-video-integridade.test.ts` e
   `scripts/semana-video-conferir.test.ts`.

Valor retroativo e o método de estipular YouTube de uma semana que já passou:
`docs/simulacao-youtube-semana-23-12-2026.md`.

## Número de linha não é identidade (regra permanente, caso "Troublemaker" 22/12)

A edição de "Amanda Brokne - Troublemaker" foi gravada na linha de cima, a de
"Cowboy Fresh - Pero Tú" (álbum DERBY): sumiram o título e a letra dele, e os
charts passaram a creditar a música da Amanda ao Cowboy Fresh por 4 semanas.
O servidor confiava no `rowIndex` que a tela mandou.

1. **Toda rota que recebe número de linha confere de quem é a linha antes de
   gravar ou subir arquivo**, com `erroDeLinha` (`backend/src/services/linhaCerta.ts`):
   Código único, tópico e título mostrados na tela. Falha fechada: não leu a
   linha, ou a tela não disse qual é o lançamento = 409, sem gravar nada.
2. **Toda tela que manda `rowIndex`/`musicaRowIndex` manda junto título e
   `codigoUnico`** (e `topicId`, se tiver) do item mostrado.
3. **Conserto e catraca**: `/api/gestao/admin/conferir-musicas-trocadas`
   (`?reparar=1`, só admin). O cron diário (06h de Brasília) confere, conserta
   só o caso com prova nas duas abas e avisa em LOGS o resto. Testes:
   `bun test scripts/linha-certa.test.ts` e `scripts/musicas-trocadas.test.ts`.

## Ler o D1 custa LINHA, não consulta (regra permanente, caso 30/12)

O plano gratuito do D1 cobra **linhas lidas**: 5.000.000 por dia. Passou, o app
fica **sem catálogo até as 21h** (00:00 UTC). Já aconteceu três vezes (27/11
~1 M, 22/12 6,49 M, 30/12 6,75 M), e nas duas últimas **nenhum medidor acusou**:
`medidorCusto.ts` conta viagens ao D1, e a sentinela só gravava pedido acima de
25.000 linhas — enquanto o consumo real eram milhares de pedidos de ~1.000
linhas cada (`SELECT * FROM musicas`). Verificação que não mede a coisa certa
não protege.

1. **Consulta nova em caminho de usuário declara quanto lê no pior caso**, num
   comentário ao lado. `FROM <tabela>` sem `WHERE` nem `LIMIT` lê a tabela
   inteira — e `LIKE '%texto%'` também, por isso nunca em caminho de usuário.
2. **Tabela inteira só atrás de cache COMPARTILHADO.** Cache por isolate
   (`cachedRead`, `let cache` de módulo) não é teto: no Cloudflare cada pedido
   pode cair num isolate novo e frio. O compartilhado é o **KV** — ver
   `backend/src/services/fotoCatalogoKv.ts`, a "foto" do catálogo.
3. **Quem grava a foto é o cron, nunca um pedido de usuário.** Gravação de KV é
   o segundo teto mais apertado (1.000/dia). Pedido de usuário só LÊ a foto; se
   ela não existir, cai no D1 — o pior caso é o comportamento antigo.
4. **Catraca e olho**: `bun test scripts/d1-leitura-tabela-inteira.test.ts` (o
   número só pode cair) e `GET /api/gestao/admin/d1-leitura?dia=AAAA-MM-DD` (as
   rotas que mais leram no dia). O cron avisa em LOGS a 60% do teto.

Investigação completa, com os caminhos que ainda leem tabela inteira:
`docs/superpowers/specs/2026-12-30-d1-linhas-lidas-investigacao.md`.

## Cópia dos investimentos para os charts (caso "thorns" 30/12)

EDIÇÃO CHARTS S:V lê da aba **COM. EMPIRE GERAL**, que copia "ECOIN + INVESTIMENTO"
e "REGISTRO" por `IMPORTRANGE`. Essa cópia pode **congelar sem erro**: a música fica
com 0,20 (valor de "não achei"). Regravar a mesma fórmula não adianta (cache do
Google); mudar a última linha do intervalo adianta. O app confere e destrava sozinho
de hora em hora (`backend/src/services/copiaInvestimentos.ts`), e o admin confere na
hora abrindo `/api/gestao/admin/conferir-investimentos`. Teste:
`bun test scripts/copia-investimentos.test.ts`.

## Sala da Empire TV (referência)

Antes de mexer na sala da TV (`src/routes/tv.tsx`, `src/components/EmpireTV/*`,
`/api/tv/*`), ler `docs/empire-tv-sala-manual.md`: mapa dos arquivos, como o
player do app, a participação e as enquetes funcionam, limites do plano
gratuito (nada por pessoa a cada poucos segundos pode ler a sala inteira no
D1) e como testar pelo link de prévia sem publicar.

## Medição de uso (referência)

Antes de mexer na medição de uso (`src/lib/uso/*`, `backend/src/services/usoService.ts`,
`/api/uso*`, tela `/uso-do-app`), ler `docs/medicao-de-uso.md`: o que é medido e o
que não é, mapa dos arquivos, tabelas, liga/desliga no KV e custo. Todo novo POST
automático em segundo plano precisa entrar em `IGNORADOS` (`src/lib/uso/coletor.ts`)
e nenhum conteúdo de usuário pode entrar em `alvo`.

## Economia e melhoria contínua (regra permanente, pedido do dono 04/12)

Vale para qualquer IA, em qualquer tarefa deste projeto:

1. **Economizar tokens sem perder qualidade.** Uma conversa nova por fase;
   construtor no modelo mais barato, um por grupo de tarefas; uma revisão no
   modelo mais caro por fase (no fim); corrigir só Critical/Important (Minor
   vira pendência); capturas com legenda no fim da fase. Testes e conferência
   automática (`scripts/conferir-tv.sh` e roteiros) rodam sempre, a cada passo
   — não gastam token. Detalhes em `docs/superpowers/proximos-passos.md`,
   "Modo econômico".
2. **Melhorar a cada rodada.** Tudo o que uma revisão de IA precisou achar à
   mão vira checagem automática (script) para as próximas — cada fase mais
   rigorosa e mais barata que a anterior. Registrar em "Aprendizados de
   processo" no mesmo arquivo e usar esses aprendizados no plano seguinte.
3. **Commits pequenos a cada passo verificado** (o limite de uso pode derrubar
   o trabalho no meio).
4. Continua valendo: fidelidade ao protótipo, versão anterior idêntica,
   perguntar ao dono antes de juntar ao main.

## Redesenho em andamento (retomar daqui)

O redesenho do app (Beta) segue fases. Estado atual, próxima fase, jeito de
trabalhar que o dono pediu e processo: `docs/superpowers/proximos-passos.md`.
Ler antes de continuar qualquer fase e atualizar ao fim de cada uma.

## Fundações do Beta (referência)

Antes de criar ou mexer numa tela do Beta, ler `docs/beta-fundacoes.md`
(peças, exemplos, regras e limites; vitrine só admin em `/beta-pecas`).
Tela nova do Beta usa essas peças: `ScrollRow` em toda fileira de
abas/filtros, `useHistoryOverlay` em toda camada por cima (folha, modal,
player), `ActionSheet` em todo menu ⋯, `useIsAdmin`/`useJogador` para
admin/jogador, e ação de menu que muda de tela marcada `navega: true`.
Não misturar camada antiga (que troca o `history.state` inteiro, ex.:
`use-back-close.ts`, `VitrineClipes.tsx`, `tv.tsx`) com `useHistoryOverlay`
sem antes migrá-la, nem navegar com `replace: true` com camada aberta (ver
"Limites conhecidos" no doc).
A chave do Beta (`beta-config`), a escolha de versão por jogador e os
reportes (`/api/beta/*`, `/beta-admin`) estão documentados na mesma página,
na seção "Beta test: chave, escolha e reportes".
