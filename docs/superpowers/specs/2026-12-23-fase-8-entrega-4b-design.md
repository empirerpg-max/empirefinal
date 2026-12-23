# Desenho — FASE 8, ENTREGA 4b: Performance Award e Material antigo no Beta

Data: 23/12/2026. Abertura: `docs/superpowers/abertura-fase-8-entrega-4b.md`.
Projeto: `docs/superpowers/projetos/telas-antigas-no-beta.md`.

## 1. Intenção e o porquê

A fase 8 leva para o Beta as telas do app antigo que o menu **Criar** ainda
alcança. Sobraram dois itens que o **jogador** usa: **Performance Award** e
**Material antigo**. Enquanto eles abrirem tela antiga, o Beta não é uma versão
inteira: o jogador sai do visual novo no meio de uma tarefa, e as telas antigas
seguem vivas (sem rótulo em campo, sem alvo de 44 px, sem tema claro conferido).

O porquê é o mesmo da fase: **nenhuma tela antiga alcançável de dentro do Beta**.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**

1. `/empire-play/gestao?acao=performance` abre, no Beta, uma tela nova com os
   mesmos campos, as mesmas opções e o mesmo POST do modal de hoje.
2. O item "Performance Award" do Criar passa a aparecer **só quando há
   pendência**, como a cobertura e o tutorial já prometem.
3. O álbum legado ganha, no Beta, uma tela de **editar e excluir**; ninguém
   cadastra legado novo pelo Beta.
4. "Material antigo" no Criar passa a abrir o álbum novo com o interruptor
   "Material antigo" já ligado — e o mesmo conserto vale para o "Retroativo",
   que tem o defeito hoje (decisão do dono, 23/12).
5. A edição de álbum legado para de poder perder faixa **no servidor**: grava
   antes de limpar, e sob trava de escrita (decisão do dono, 23/12).
6. A versão anterior continua **idêntica**, pixel a pixel.

**Não-objetivos**

- Endpoint novo ou coluna nova. O conserto do servidor (objetivo 5) é dentro do
  endpoint que já existe, sem mudar o corpo do pedido nem o que ele responde.
- Migrar os 27 álbuns legados para o catálogo de verdade.
- Tirar os legados do catálogo do Beta: eles continuam na busca, nas páginas de
  gênero, na biblioteca e no início, e continuam abrindo em
  `/empire-play/albuns-antigos/$id`.
- Banners, Grade da TV e Painel do catálogo (admin): são a entrega 5.
- As decisões em aberto da 4a (barra lateral/tutorial em `?acao=editar`, voltar
  durante o envio, a sonda que não reprova). Estão na seção 11.

**Anti-objetivos** (a entrega falha mesmo "funcionando" se)

- Um álbum legado perder faixa numa edição. O servidor **apaga e regrava** a
  lista inteira: mandar uma lista menor do que a lida destrói dado do jogador.
- A tela nova mandar número de linha para o servidor.
- Uma prova nova "passar" sem medir nada (aprendizado 1 da 4a).
- A versão anterior mudar de aparência ou de comportamento.

## 3. Restrições

- **`CLAUDE.md`**: botão com texto (`min-w-0`, `px-1`, `shrink-0`, `truncate`);
  barra de abas com rótulo longo é fileira rolável, nunca `grid-cols-N` cortando
  palavra; voltar leva à tela imediatamente anterior (`useHistoryOverlay`);
  **tela nova nasce nos dois temas**, só com token (nada de cor crua); "o nome do
  artista mora no título"; "número de linha não é identidade".
- **`docs/beta-fundacoes.md`**: peças do Beta (`PecasEditor`, `Folha`,
  `ScrollRow`, `ActionSheet`, `useHistoryOverlay`, `useIsAdmin`/`useJogador`);
  não misturar camada antiga com `useHistoryOverlay`.
- **Catraca `original-intocado`**: `src/components/EmpirePlay/*` tem catraca de
  byte e de pixel. Esta entrega **não toca** `Gestao.tsx` nem
  `PerformanceAwardModal.tsx`. `src/lib/casca/criar.ts` já tem exceção escrita
  (decisão 4 da 4a) e vai mudar de novo: o motivo escrito precisa cobrir também
  esta mudança.
- **Modo econômico**: construtor no modelo mais barato que dê conta, uma revisão
  cara no fim, só Critical/Important consertados, commits pequenos.

## 4. Caminhos considerados

### Performance Award

| Caminho | O que é | Troca |
|---|---|---|
| **A (escolhido)** | Tela própria no `?acao=performance`, molde da 4a: entra em `ACOES_TELA_PROPRIA`, o `?acao=` fica na URL, recarregar reabre | Nenhuma das quatro portas muda; custa o desvio na rota e a tela |
| B | Folha por cima do painel da Gestão, mais perto do modal de hoje | A folha teria de abrir a partir da URL (o "Pra fazer hoje" navega para lá), que é o nó que as fundações mandam evitar; recarregar não reabriria |
| C | Endereço novo (`/empire-play/gestao/performance`) | Obrigaria a mexer nas quatro portas e quebraria os testes `paravoce` e `pendencias` |

### Material antigo

| Caminho | O que é | Troca |
|---|---|---|
| **A (escolhido)** | A rota `/empire-play/gestao/album-antigo` escolhe por versão, como `empire-play.gestao.index.tsx`: Beta → tela nova só de editar/excluir; anterior → o componente de hoje | Os dois links que já existem seguem valendo e recarregar reabre |
| B | Folha dentro do `/meus-lancamentos` | O "Editar" da página do álbum legado aponta para um endereço com `?id=` que ficaria sem tela |
| C | Só tirar o item do Criar, deixando a rota antiga para as duas versões | Não cumpre a fase: tela antiga seguiria alcançável de dentro do Beta |

**Decisões do dono (23/12, nesta conversa)**

1. O catálogo de álbum legado está **aposentado para cadastro novo**; os 27 que
   existem continuam no app e continuam editáveis/excluíveis.
2. O Beta ganha uma tela só de **editar e excluir** legado ("Editor no Beta").
3. "Material antigo" no Criar passa a abrir **o álbum novo com o interruptor
   ligado** — material antigo vira lançamento de verdade, que entra nos charts na
   semana da data real, com as faixas pendentes.
4. As duas telas na **mesma entrega**.
5. Caminho **A** nas duas.

## 5. O que muda, onde e em quantos lugares

| # | Arquivo | Mudança |
|---|---|---|
| 1 | `src/lib/casca/telaGestao.ts` | `ACOES_TELA_PROPRIA` ganha `"performance"`; `TelaNova` ganha `"performance"`; `telaNovaDoCaso` devolve `"performance"` com `!tab && acao === "performance"` |
| 2 | `src/routes/empire-play.gestao.index.tsx` | `telaNova === "performance"` desenha a tela nova |
| 3 | `src/components/Gestao/beta/TelaPerformance.tsx` | **novo** — a tela |
| 4 | `src/components/Gestao/beta/usePerformance.ts` | **novo** — estado, leitura, upload e envio |
| 5 | `src/lib/gestao/performance.ts` | **novo** — regras puras e corpo do POST |
| 6 | `src/lib/casca/criar.ts` | `ACOES` ganha `"antigo"`; o item `antigo` passa a `rota(GESTAO, { tab: "album", acao: "antigo" })`; o item `performance` ganha a marca de "só com pendência" |
| 7 | `src/components/Casca/FolhaCriar.tsx` | esconde o item marcado quando não há pendência |
| 8 | `src/components/Gestao/beta/TelaNovoAlbum.tsx` e `RegistrarAlbum.tsx` | `materialAntigoInicial` repassado até `useNovoAlbum` |
| 9 | `src/components/Gestao/beta/useNovoAlbum.ts` | `useState(materialAntigoInicial)` em vez de `useState(false)` |
| 10 | `src/routes/empire-play.gestao.album-antigo.tsx` | a rota escolhe por versão; o componente de hoje vira o ramo "anterior", sem uma linha mudada |
| 11 | `src/components/Gestao/beta/TelaAlbumLegado.tsx` | **novo** — editar e excluir |
| 12 | `src/components/Gestao/beta/useAlbumLegado.ts` | **novo** |
| 13 | `src/lib/gestao/albumLegado.ts` | **novo** — regras puras, inclusive a guarda de faixa sumida |
| 14 | `backend/src/controllers/playlistsController.ts` | `editarAlbumAntigoController`: grava antes de limpar, sob `withWriteLock`, com o plano de linhas numa função pura exportada (seção 7.5) |
| 15 | `backend/src/controllers/albumLegadoRegravacao.test.ts` | **novo** — teste da função pura do plano de linhas |
| 16 | `docs/tutorial/tutorial-beta-test.md:152` | "Material antigo" passa a dizer que entra nos charts na semana da data real |
| 17 | `scripts/navegador/cenas-beta.mjs` | cenas novas (seção 10) |
| 18 | `scripts/navegador/gestao-performance.mjs` e `gestao-album-legado.mjs` | **novos** roteiros |
| 19 | `scripts/conferir-tv.sh` | duas etapas novas |
| 20 | `scripts/original-intocado.test.ts` | motivo da exceção de `criar.ts` atualizado |
| 21 | `scripts/navegador/casca-beta.mjs` | expectativas dos itens `antigo` e `performance` |

São **13 arquivos de app** (6 novos), **1 do servidor** (mais o teste dele) e 6
de prova/doc. Nenhum endpoint novo, nenhuma coluna nova. Nada em
`src/components/EmpirePlay/`.

## 6. Tela 1 — Performance Award

### 6.1 Endereço e portas

`/empire-play/gestao?acao=performance`. Quatro portas, todas já existentes e
nenhuma tocada:

1. Criar › Mais › Performance Award (`src/lib/casca/criar.ts:97`);
2. Início › Pra fazer hoje › "Performance Award pendente"
   (`src/lib/inicio/praFazer.ts:113`);
3. o botão "Performance Award" da Gestão de hoje (versão anterior);
4. o endereço colado ou recarregado.

Entrando em `ACOES_TELA_PROPRIA`, o `?acao=` **fica** na URL (a guarda da rota,
`(!tab && acaoTemTelaPropria(acao))`, já cobre isso) e recarregar reabre a tela.
Com `?tab=`, quem manda continua sendo a aba, como hoje.

### 6.2 O que escreve

- **Lê**: `GET /api/premiacoes/performance/pendentes?telegramId=…` →
  `{ awardId, premiacao, linha, artista }[]`. Varre todas as premiações ativas.
  **A tela ignora o `linha`** e não o guarda.
- **Grava**: `POST /api/premiacoes/performance/enviar`, corpo
  `{ awardId, artista, telegramId, link }`. O servidor
  (`performanceController.ts:185`) reencontra a linha pelo artista + coluna B
  `"Sim"` + coluna C vazia e grava **só a coluna C** da aba `Performances` da
  planilha daquela premiação. Confere também que o artista é do jogador (403).
  **Nenhum número de linha vai no corpo** — a regra "número de linha não é
  identidade" já está atendida no servidor, e a tela não deve introduzir um.
- **Upload** (quando a pessoa manda arquivo em vez de link): `POST
  /api/gestao/upload` com FormData `file`, `fileName`
  `PERFORMANCE_<artista>_<timestamp>_<nome do arquivo>` e `folderType`
  `performanceAward`; o `data.fileUrl` da resposta vira o `link` do POST acima.
  Falha de upload não envia nada.

Nada é gravado em EDIÇÃO CHARTS, em `Musicas`, em `Albuns` nem em BD.

### 6.3 O que aparece

Uma tela só, sem passos. Cabeçalho `TituloTela` ("Performance Award"), voltar
para a tela anterior.

```
┌─────────────────────────────┐
│ ‹  PERFORMANCE AWARD        │
├─────────────────────────────┤
│ QUAL ARTISTA?               │
│ ┌─────────────────────────┐ │
│ │ Nome do artista    VMA… │ │   ← uma linha por pendência
│ └─────────────────────────┘ │      (ListaOpcoes)
│                             │
│ ── escolhida ──             │
│ ✓ Nome do artista     VMA…  │   ← trocar artista volta à lista
│                             │
│ LINK DA PERFORMANCE         │
│ [ https://…              ]  │
│         ── ou ──            │
│ [ ⬆ Fazer upload do arquivo]│
│                             │
│ [      ENVIAR            ]  │
└─────────────────────────────┘
```

Estados, todos medidos (seção 10):

| Estado | O que mostra |
|---|---|
| carregando | "Carregando pendências…" com `role="status"` |
| erro de leitura | mensagem de erro + "Tentar de novo" (D2 da 4a), nunca "nenhuma pendência" |
| nenhuma pendência | "Nenhuma performance pendente de envio no momento." |
| uma pendência | já vem escolhida (como o modal de hoje) |
| várias | lista; escolher abre os campos |
| enviando | botão travado, com indicação de progresso |
| erro de envio | a mensagem do servidor, sem perder o que foi digitado |

Paridade com o modal de hoje, item a item: link **ou** arquivo (preencher um
desabilita o outro, como hoje), `accept="video/*"`, o nome do arquivo escolhido
aparece no lugar do rótulo, e o botão Enviar fica desligado sem link e sem
arquivo.

### 6.4 Divergências aprovadas (o que a tela nova faz diferente)

| # | Divergência | Por quê |
|---|---|---|
| P1 | campo e botão de arquivo ganham rótulo ligado (`<label htmlFor>`) | o modal de hoje tem campo sem rótulo; tela nova entra com 0 |
| P2 | alvos de 44 px no voltar, nas linhas de artista e nos botões | regra do Beta |
| P3 | falha de leitura vira erro visível com "tentar de novo" | D2 da 4a |
| P4 | recarregar reabre a tela (o `?acao=` fica na URL) | D4 da 4a |
| P5 | "trocar artista" explícito quando há mais de uma pendência | o modal não deixa voltar à lista depois de escolher |

**Sem folha de confirmação** (ao contrário da 4a): é um campo só e o modal de
hoje também não tem. Decisão minha, registrada aqui.

### 6.5 Item do Criar só com pendência

A cobertura (`2026-11-25-cobertura-funcionalidades.md:427`) e o tutorial de hoje
(`docs/tutorial/tutorial-beta-test.md:153`) já dizem "quando houver um
pendente". Hoje o item aparece para todo jogador e o modal responde "Nenhuma
performance pendente" — o Criar promete uma tarefa que não existe.

**Sem consulta nova**: o Início já faz exatamente essa chamada, em cache, na
chave `chaveInicio("performance", jogadorId)` (`src/hooks/useDadosInicio.ts:159`).
O Criar reusa a **mesma chave** com as mesmas opções (`CATALOGO`); abrir o Criar
não dispara rede quando o Início já carregou, e o pior caso é uma consulta que o
app faria de qualquer jeito. Sem dado ainda, o item **não** aparece (é o que o
tutorial promete) e aparece assim que a resposta chega.

## 7. Tela 2 — Editor de álbum legado

### 7.1 Endereço, portas e a porta que fecha

`/empire-play/gestao/album-antigo?id=ALB-…`. A rota passa a escolher por versão
(`useBeta`), como `empire-play.gestao.index.tsx` faz:

- **Beta** → `TelaAlbumLegado` (nova), **só com `?id=`**;
- **versão anterior** → o componente de hoje, sem uma linha mudada, com o
  cadastro inteiro.

Portas que continuam valendo, nenhuma tocada:

1. `/meus-lancamentos` › aba Álbuns › "Editar ou excluir"
   (`MeusLancamentos.tsx:213`);
2. a página do álbum legado › "Editar", para o dono e para o admin legado
   (`empire-play.albuns-antigos.$id.tsx:70`).

Porta que fecha: **Criar › Material antigo** deixa de apontar para cá (seção 8).
No Beta, chegar aqui **sem `?id=`** (endereço antigo guardado, link velho) manda
para `/meus-lancamentos` na aba Álbuns, que é onde os 27 estão — sem mensagem de
erro, porque não é erro da pessoa.

### 7.2 O que escreve

- **Lê**: `GET /api/albuns-antigos/:id` → artista, título, gênero, data,
  descrição, capa, contracapa, `telegram_id` e `faixas[]` (`numero`, `titulo`,
  `artistas`, `duracao`, `drive_url`, `letra`).
- **Grava**: `POST /api/playlists/albuns/editar`, corpo
  `{ id, tgId, artista, titulo, genero, data, descricao, capa_url, contracapa_url, faixas[] }`.
  O servidor acha a linha **pelo `id`** (nunca por número de linha), confere dono
  ou admin (403), grava `B:H` da linha do álbum em `Playlists_Albuns` e
  **substitui todas as faixas**: limpa `A:G` de cada linha daquele álbum em
  `Playlists_Faixas` e regrava a lista nova do zero.
- **Exclui**: `POST /api/playlists/albuns/deletar`, corpo `{ id, tgId }`. Limpa
  `A:K` da linha do álbum e `A:G` de cada faixa. Linhas são **limpas**, não
  apagadas.
- **Upload**: `POST /api/gestao/upload` — `folderType: "album"` para a capa e
  `"playlistTracks"` para o áudio de uma faixa, com o mesmo retrocesso para
  Base64 que a tela de hoje tem (FormData primeiro; Base64 se falhar).

Nada disso toca EDIÇÃO CHARTS: o álbum legado não entra nos charts. Nenhuma
escrita em `Albuns`, `Musicas` ou BD.

### 7.3 A guarda que esta tela precisa ter

Como o servidor **regrava** a lista de faixas inteira (e, depois do conserto da
seção 7.5, grava antes de limpar), mandar uma lista menor do que a lida destrói
faixa do jogador — e o único jeito de voltar seria digitar
tudo de novo. Então, em `src/lib/gestao/albumLegado.ts`:

1. A tela dá a cada faixa lida uma **identidade local** (um id só do app, que
   não vai no POST) e que sobrevive a reordenar, renomear e trocar o áudio. As
   faixas da planilha não têm id, e título, link e posição são todos editáveis —
   contar não basta.
2. Salvar sem alguma das faixas lidas só acontece depois de a pessoa confirmar,
   numa folha que diz **quantas** vão sair e **quais** (por título). A
   confirmação dispara por **faixa que sumiu**, não por contagem: tirar uma e
   acrescentar outra mantém o total e apagaria uma faixa e a letra dela sem
   aviso. (Achado do revisor-construtor; o desenho primeiro dizia "menos
   faixas", que deixava esse caso passar.)
3. Faixa sem título ou sem link é **recusada no formulário**, com o campo
   marcado — nunca filtrada em silêncio no envio (é assim que a tela de hoje
   perde faixa: `faixas.filter(...)` antes do POST).
4. Leitura que falhou **não deixa salvar**: sem a lista lida não há com o que
   comparar.

Essa guarda é o entregável principal da tela, não um detalhe.

### 7.4 O que aparece

```
┌─────────────────────────────┐
│ ‹  EDITAR ÁLBUM LEGADO   ⋯  │   ← ⋯ = ActionSheet com "Excluir álbum"
├─────────────────────────────┤
│ [capa]  Artista             │
│         Título              │
│                             │
│ ARTISTA   [ …            ]  │
│ TÍTULO    [ …            ]  │
│ GÊNERO    [ …            ]  │
│ DATA      [ dd/mm/aaaa   ]  │
│ DESCRIÇÃO [ …            ]  │
│ CAPA      [ trocar imagem ] │
│                             │
│ FAIXAS (10)                 │
│  1 ▲▼ Título        ⌄ letra │
│       Artistas  Duração  🗑 │
│  …                          │
│ [ + Adicionar faixa      ]  │
│                             │
│ [   SALVAR ALTERAÇÕES    ]  │
└─────────────────────────────┘
```

- **Excluir** sai do `confirm()` do navegador e vira folha de confirmação
  (`ActionSheet`/`Folha`), com o título do álbum escrito nela.
- **A caixa "quantidade de faixas" da tela de hoje não vem.** Lá ela corta a
  lista quando o número é menor (`faixas.slice(0, n)`), que é exatamente o
  acidente da seção 7.3. Num editor, mover/adicionar/remover dá conta. Decisão
  minha, registrada aqui.
- Letra de cada faixa num campo que abre e fecha, como hoje.
- Quem não é dono nem admin não chega aqui pelas portas do app; se chegar pelo
  endereço, o servidor recusa com 403 e a tela mostra a recusa.

### 7.5 O conserto no servidor (decisão do dono, 23/12)

`editarAlbumAntigoController` hoje grava assim: linha do álbum → **limpa** cada
linha de faixa daquele álbum, uma a uma → **escreve** a lista nova, uma a uma.
Sem `withWriteLock` (o de criação tem duas) e sem volta atrás: erro ou tempo
esgotado no meio deixa o álbum com faixa de menos, e nenhuma guarda de tela
evita isso, porque o estrago acontece depois do envio.

Conserto, dentro do endpoint que já existe, sem mudar corpo nem resposta:

1. **Grava antes de limpar.** As linhas novas vão para o fim da aba (depois da
   última linha com conteúdo, contando as deste álbum, que ainda estão lá), e só
   então as linhas **velhas** são limpas. Falha no meio da escrita deixa faixa
   **repetida**, não faixa faltando — e repetir o salvar converge, porque o
   servidor reencontra o álbum pelo `id`.
2. **As linhas velhas são as lidas antes de escrever**, pelos índices
   capturados — nunca "todas as linhas deste álbum" depois da escrita, que
   apagaria as novas junto.
3. **Tudo sob uma trava só**: `withWriteLock('playlists:Playlists_Faixas', …)`
   em volta do bloco inteiro "ler + calcular linha livre + escrever + limpar",
   como `criarAlbumAntigoController` já faz (manter a trava aberta do cálculo
   até a última escrita, nunca só em volta do cálculo).
4. **O plano de linhas sai numa função pura exportada** — que linha escrever,
   com que valores, e que linhas limpar, nessa ordem — testada em
   `backend/src/controllers/albumLegadoRegravacao.test.ts` com o padrão do
   projeto (`montarMeusAlbuns` em `meusAlbunsFaixas.test.ts`). É isso que prova
   a ordem "escreve antes de limpar" sem falar com o Sheets.

O que **continua** possível e fica registrado: falha no meio da **limpeza**
deixa faixa repetida até alguém salvar de novo. É o lado seguro da troca —
repetido se conserta, faltando não.

### 7.6 Divergências aprovadas

| # | Divergência |
|---|---|
| L1 | confirmação de faixa sumida, com quantas e quais (seção 7.3) |
| L2 | faixa incompleta recusada no formulário, não filtrada no envio |
| L3 | excluir confirma numa folha do Beta, não no `confirm()` do navegador |
| L4 | sem a caixa de "quantidade de faixas" |
| L5 | campos com rótulo ligado e alvos de 44 px |
| L6 | falha de leitura vira erro visível com "tentar de novo" |
| L7 | sem `?id=`, o Beta manda para `/meus-lancamentos` (aba Álbuns) |

## 8. Criar › Material antigo passa a abrir o álbum com o interruptor ligado

- `ACOES` (`src/lib/casca/criar.ts:11`) ganha `"antigo"`.
- O item `antigo` (linha 93) passa a `rota(GESTAO, { tab: "album", acao: "antigo" })`,
  e ganha `descricao` dizendo que entra nos charts na semana da data real — o
  jogador precisa saber que o resultado do clique mudou.
- `telaNovaDoCaso` já devolve `"album"` para qualquer `?tab=album`: nada a mudar
  lá. A rota repassa `materialAntigoInicial={acao === "antigo"}` para
  `TelaNovoAlbum`, que repassa para `RegistrarAlbum`, que o passa a
  `useNovoAlbum` como estado inicial de `materialAntigo`.
- **Estado inicial não basta** (achado do revisor-construtor): quem já está em
  `?tab=album` e toca em Criar › Material antigo **não remonta a tela** (o Beta
  não leva `key` por geração, só a Gestão de hoje leva), então o interruptor
  ficaria desligado. A tela precisa **reagir ao carimbo do Criar**
  (`useCarimboCriar`, que a rota já usa) e ligar o interruptor sem apagar o que
  a pessoa já digitou. Isso tem cena própria e teste. O `retroativo` tem hoje a
  mesma limitação, e o dono decidiu (23/12) **consertar os dois juntos**: a reação
ao carimbo serve aos dois interruptores, e a cena cobre os dois.
- O `?acao=` sai da URL depois de aplicado, como já acontece com `retroativo`;
  o interruptor permanece ligado porque é estado da tela.
- **A versão anterior não vê isso**: o Criar só existe na casca do Beta
  (`FolhaCriar` só é montado em `CascaBeta`). Quem colar
  `?tab=album&acao=antigo` na versão anterior cai no painel de início da Gestão
  — `Gestao.tsx` não conhece a ação nova e **não vai ser tocado**. Nenhuma porta
  do app leva a esse endereço na versão anterior.
- `docs/tutorial/tutorial-beta-test.md:152` muda de "cadastra um álbum de antes
  do app" para dizer também que ele entra nos charts na semana da data real.

## 9. O que fica para o construtor

- Como dividir em tarefas e em commits (modo econômico, commits pequenos).
- Nomes internos de função, ordem dos campos dentro de cada seção, e quais peças
  de `PecasEditor` usar em cada linha.
- Onde exatamente mora a guarda da seção 7.3 (função pura em
  `src/lib/gestao/albumLegado.ts`, nome à escolha).
- O texto exato das mensagens, desde que diga o que a tabela de estados diz.
- Se `usePerformance.ts` e `useAlbumLegado.ts` expõem mais ou menos do que a
  tela usa (a 4a deixou interface larga como dívida; aqui, expor só o que a tela
  usa).

## 10. Como esta entrega se prova

Regra da 4a que vale aqui: **toda asserção nova vem com mutação, e a mutação é o
entregável** — o relatório mostra o texto da FALHA que a asserção dá quando o
código é quebrado de propósito. Saída de roteiro vai **inteira para arquivo**,
nunca `| tail`.

| O quê | Onde |
|---|---|
| regras puras e corpo do POST das duas telas | `src/lib/gestao/performance.test.ts`, `albumLegado.test.ts` |
| paridade campo a campo com o modal de hoje (Performance) | teste do corpo do POST, valor a valor, contra `PerformanceAwardModal.tsx` |
| guarda de faixa sumida (7.3) | teste próprio: "leu 10, vai mandar 9", "tirou uma e pôs outra (total igual)" e "leitura falhou" |
| ordem "grava antes de limpar" no servidor (7.5) | `backend/src/controllers/albumLegadoRegravacao.test.ts`, na função pura do plano de linhas |
| interruptor que liga estando já na tela do álbum (seção 8) | cena própria + teste, nos dois interruptores (`antigo` e `retroativo`) |
| as duas telas no navegador, nos dois temas | `scripts/navegador/gestao-performance.mjs` e `gestao-album-legado.mjs`, na esteira |
| texto e alvo de toque das cenas novas | `tv-beta-auditoria.mjs` |
| borda e ícone das cenas novas | `contraste-nao-texto.mjs` (conferir o `semMedir` do resumo) |
| itens do Criar (`antigo` com destino novo, `performance` só com pendência) | `casca-beta.mjs SO=criar` |
| versão anterior idêntica | `anterior-igual` em `/empire-play/gestao?acao=performance` e `/empire-play/gestao/album-antigo?id=…`, 390 e 1300 px, jogador e admin |
| catracas | `catracas.sh`, com `cor-sem-token` sem subir |

Cenas novas em `cenas-beta.mjs`, todas com dados simulados próprios:

1. `gestao-performance` — várias pendências (a lista);
2. `gestao-performance-escolhida` — artista escolhido, campos à mostra;
3. `gestao-performance-vazio` — nenhuma pendência;
4. `gestao-album-legado` — o editor carregado, faixas à mostra;
5. `gestao-album-legado-excluir` — a folha de confirmação do excluir;
6. `gestao-album-legado-sumiu` — a folha de confirmação de faixa que vai sair.

**Antes de fechar**: juntar `origin/main` ao ramo e conferir o corpo de cada POST
campo a campo contra o modal/tela de hoje (aprendizado 2 da 4a — na 4a o servidor
ganhou uma trava no meio da entrega e o git juntou sem conflito).

**Quem relatar um número que mudou confere a causa** (aprendizado 5).

## 11. Riscos e o que eu sei que fica de fora

**Riscos**

1. *A guarda de faixa sumida ser contornável.* Se a validação viver na tela e não
   numa função pura testada, o próximo construtor a refaz errado. Por isso ela
   nasce em `src/lib/gestao/albumLegado.ts`, com teste e mutação.
2. *O main andar no meio da entrega* (aconteceu na 4a). Mitigação na seção 10.
3. *O item do Criar sumir para quem tem pendência*, se a chave do cache for
   escrita diferente da do Início. A cena `casca-beta SO=criar` cobre os dois
   casos (com e sem pendência).
4. *`?acao=antigo` na versão anterior* cair no painel de início da Gestão. Nenhuma
   porta leva lá; fica registrado em vez de consertado (consertar pediria mexer
   em `Gestao.tsx`, que tem catraca de byte e de pixel).
5. *Edição de legado que falha no meio* (achado do revisor-construtor,
   **consertado nesta entrega** por decisão do dono — ver seção 7.5).
   `editarAlbumAntigoController` **não tem trava de escrita** (o de criação tem
   duas) e grava assim: linha do álbum → limpa cada linha de faixa, uma a uma →
   escreve a lista nova, uma a uma. Erro ou tempo esgotado no meio deixa o álbum
   com faixa de menos, e a guarda da seção 7.3 não evita isso, porque o estrago
   acontece depois do envio. O servidor passa a gravar antes de limpar, sob
   trava (7.5), e a tela ainda trata o resto: **não perde o que foi digitado**,
   oferece "tentar de novo" (o servidor reencontra o álbum pelo `id`, então
   repetir conserta) e avisa para não sair da tela antes de dar certo. Sobra
   só o caso benigno: falha no meio da limpeza deixa faixa repetida.

**Fica de fora, para o dono decidir (as três da abertura, mais uma)**

1. A barra lateral (`NavBeta.tsx:420`) e o tutorial (`atalhos.ts:24`) ainda abrem
   `?acao=editar`, enquanto o Criar já vai para `/meus-lancamentos`.
2. Voltar à lista durante o envio limpa a faixa escolhida (4a, decisão 18).
3. A sonda de borda e ícone não reprova tela nenhuma na esteira
   (`conferir-tv.sh:296`).
4. A página do álbum legado (`empire-play.albuns-antigos.$id.tsx`) é tela antiga
   e **continua** sendo o destino dos legados no catálogo do Beta. Não está na
   tabela da fase 8. Achado desta conversa; não entra nesta entrega.
(As duas que estavam aqui — o interruptor "Retroativo" com o mesmo defeito e a
gravação sem trava — o dono mandou consertar nesta entrega, em 23/12. Viraram os
objetivos 4 e 5.)
