# Projeto: as telas que o Beta ainda mostra antigas

**Criado em 15/12**, depois de o dono abrir `/empire-play/gestao?tab=musica` pelo botão
**Criar** do Beta e encontrar a tela de sempre: casca nova por fora, tela antiga por
dentro. A pergunta dele foi: *"não foi modernizado e embelezado, avaliado o unslop e o
redesign que sugeri aqui pq?"*

A resposta honesta: **nenhuma fase do redesenho teve essas telas no escopo**, e nenhuma
auditoria olha para elas. Não foi uma decisão — foi um ponto cego.

---

## 1. Como isso passou despercebido até agora

Três coisas se somaram, e vale registrar para não repetir:

1. **O redesenho foi por área de consumo, não por app inteiro.** As fases cobriram
   casca (1b), Para você e companhia (1c), sala da TV (1d), Charts/Catálogo/Fórum (2+3),
   Social (4 e 4b), Modo claro (5), limpeza (6) e unslop+vidro (7). As telas de **criar e
   administrar conteúdo** nunca entraram em nenhuma.
2. **A navegação do Beta aponta para elas de propósito.** O menu Criar leva a
   `/empire-play/gestao?tab=musica`, `?tab=album`, `/empire-play/gestao-presave` e outras
   — está escrito em `docs/beta-fundacoes.md`, seção "Criar: destinos". O caminho foi
   redesenhado; o destino não.
3. **A auditoria não as enxergava.** O app tem 71 rotas; `cenas-beta.mjs` tinha 38 cenas.
   Tela sem cena não é medida por `tv-beta-auditoria` nem por `contraste-nao-texto`, nos
   dois temas. Elas passavam pela esteira inteira sem ninguém olhar.

   ⚠️ **Medido de novo em 16/12: isto mudou em parte.** A varredura do Modo claro (14/12)
   cadastrou cenas novas e hoje são **85 cenas cobrindo 41 rotas distintas**, com **16 das
   28 telas desta lista já medidas**: `/acoes/album`, `/acoes/tour`, `/acoes/cinema`,
   `/tours`, `/market`, `/market/leilao`, `/market/regras`, `/premiacoes`,
   `/premiacoes/votacao`, `/premiacoes/indicar`, `/ponto/valores`, `/ponto/distribuir`,
   `/ponto/playlists`, `/empire-play/playlists/nova`, `/empire-play/albuns-antigos` e
   `/artistas`. Elas já reprovam — é de onde vem boa parte do salto da auditoria de
   1119/1128 para 1608/1768. As que **ainda não** têm cena são as maiores da fase:
   `/empire-play/gestao`, `/empire-play/gestao-presave`,
   `/empire-play/gestao/album-antigo`, `/album/$id/editar`,
   `/empire-play/playlists/$id/editar`, `/tours/$nome`, `/ponto/playlists/planilha`,
   `/ponto/distribuir/planilha`, `/empire-play/presave/$id`, `/gestao-usuarios` e
   `/festivais/inscricao`. Cadastrar a cena de cada uma antes de redesenhar dá o número
   "antes" de graça.

E um erro meu, na fase 7, que atrasou a descoberta: eu classifiquei o que é "Beta" **pelo
nome do arquivo** (`/beta/`, `Beta...`) e concluí que "o Beta está em 0 e 0" nos eixos de
acessibilidade. O número estava certo para os arquivos batizados de beta e **errado para o
que o jogador vê no Beta**. `EmpirePlay/Gestao.tsx` era o PRIMEIRO colocado da minha lista
de achados (16 campos sem rótulo) e eu o carimbei como "app original", mandando-o para o
projeto de aposentar a versão anterior — quando é uma tela que o jogador do Beta usa hoje.

**Regra que fica:** "é do Beta" se o jogador alcança no Beta, não se o arquivo tem `beta`
no nome.

---

## 2. As 28 telas, por área

Peso = linhas do arquivo que de fato desenha a tela (rota ou o componente que ela monta).
Levantamento: rotas sem peça do Beta e sem desvio de versão (`DesvioCatalogo`).

### Criar / Gestão — a porta do botão "Criar" (5.713 linhas)

| Peso | Tela | Arquivo |
|---|---|---|
| 3.444 | `/empire-play/gestao` — nova música ✅ **entregue 16/12**, vídeo e álbum ainda não | `components/EmpirePlay/Gestao.tsx` |
| 2.043 | `/empire-play/gestao-presave` — campanhas de pre-save | `components/EmpirePlay/GestaoPreSave.tsx` |
| 517 | `/empire-play/gestao/album-antigo` | rota |
| 417 | `/empire-play/playlists/nova` e `/$id/editar` | `components/PlaylistEditor.tsx` |
| 400 | `/album/$id/editar` | rota |
| 323 | `/acoes/album` | rota |
| 163 | `/acoes/tour` | rota |
| 32 | `/acoes/cinema` | rota |

### Turnês (1.889)
`/tours/$nome` (1.164) · `/tours` (725)

### Market (1.326)
`/market` (907) · `/market/leilao` (312) · `/market/regras` (107)

### Premiações (1.425)
`/premiacoes/votacao` (874) · `/premiacoes/indicar` (322) · `/premiacoes` (229)

### Ponto (1.332)
`/ponto/playlists/planilha` (558) · `/ponto/distribuir/planilha` (526) · `/ponto/valores`
(123) · `/ponto/distribuir` (86) · `/ponto/playlists` (39)

### Catálogo antigo (477)
`/empire-play/presave/$id` (198) · `/empire-play/albuns-antigos/$id` (184) ·
`/empire-play/albuns-antigos` (95)

### Avulsas (708)
`/gestao-usuarios` (291, só admin) · `/festivais/inscricao` (226) · `/artistas` (191)

**Total: 28 telas, ~14.900 linhas.**

---

## 3. Por que não é só "arrumar as telas"

Essas telas são **compartilhadas com a versão anterior**, que continua no ar. Editá-las
muda a versão anterior de verdade, e a catraca `original-intocado` existe para barrar isso.

O projeto já tem o padrão certo, e ele foi usado na fase 2+3 com o Catálogo: **tela nova do
Beta + desvio por versão** (`src/components/Catalogo/DesvioCatalogo.tsx`). A tela antiga
fica intacta para quem está na versão anterior; o Beta é mandado para a nova. Nenhuma
exceção nova no `anterior-igual`, nenhuma linha mexida no original.

Nota: a maioria destas rotas **não é comparada** pelo `anterior-igual` hoje (ele cobre
`/`, `/perfil`, `/tv`, `/social`, `/charts`, `/empire-play/*`, `/artistas` e a sala). Isso
não é permissão para editá-las: quer dizer que a catraca não avisaria se a versão anterior
quebrasse. Mais um motivo para o desvio em vez da edição.

---

## 4. O que isto resolve de quebra

**45% dos 159 achados de acessibilidade do unslop estão nestas telas** — 49 campos sem
rótulo e 23 botões só-ícone sem nome, em 16 arquivos. Como tela nova nasce com rótulo e
com nome (e as catracas do unslop impedem o contrário), redesenhar estas telas derruba
quase metade daquela dívida sem uma passada de acessibilidade separada.

A outra metade continua onde está: em telas que só a versão anterior mostra, no projeto
`aposentar-versao-anterior.md`, seção 5.

---

## 5. Ordem sugerida

1. **Criar / Gestão** — é a porta do botão "Criar", a mais usada, a maior e a que o dono
   encontrou. Começar por `?tab=musica`, que é o destino do "Nova música".
2. **Premiações e Ponto** — telas de jogador, com fluxo de votar e distribuir.
3. **Turnês e Market** — telas grandes, de consumo e compra.
4. **Catálogo antigo e avulsas** — o resto, incluindo `/gestao-usuarios` (só admin, pode
   ficar por último).

Cada entrega: tela nova do Beta + desvio, cena em `cenas-beta.mjs` nos dois temas (é o que
faz a auditoria passar a olhar para ela), e `anterior-igual` rodado para provar que a
versão anterior não mudou.

---

## 6. O que NÃO entra

- **Mexer na tela antiga** para "melhorar um pouco": ou nasce tela nova do Beta com
  desvio, ou não se toca. Meio-termo quebra a versão anterior.
- **As 6 rotas de teste e diagnóstico** (`/tv-teste-hls`, `/tv-teste-som`,
  `/beta-peca-envio`, `/acesso-rapido`, `/uso-do-app`, `/registro-album-pendente`): não
  são tela de jogador.
- **A passada de acessibilidade do app escuro** (9 falhas pré-existentes, decisão do dono
  em 13/12).

---

## 7. Pendências já identificadas (consertar dentro da fase, não antes)

### "Álbum undefined" no Meu Império — decisão do dono em 15/12: fica como pendência

Achado na prova das peças no app real (`scripts/navegador/prova-pecas-no-app.mjs`), já
depois da fase 7 ter ido ao main. São 2 lugares:

- `src/components/MeuImperio/MeusLancamentos.tsx:175` —
  ``apoio={`${artista} • Álbum ${f.album}`}`` imprime literalmente **"Álbum undefined"**
  quando a faixa pendente não tem álbum (um single, por exemplo).
- `src/components/MeuImperio/FolhaPublicarFaixa.tsx:94` — `{faixa?.album}` no mesmo caso
  deixa o separador sozinho na tela (**" · ."**).

É slop legítimo, do mesmo tipo que a fase 7 caçou, e não entrou na lista daquela fase
porque o detector olha campo sem rótulo e botão sem nome, não texto interpolado. O dono
preferiu não consertar fora do escopo.

Quando esta fase tocar essas telas, fazer as duas coisas juntas:

1. Condicionar o trecho do álbum à existência do valor nos 2 lugares.
2. Escrever a **regra 6 do detector** (`scripts/unslop-detector.ts`): interpolação que
   pode imprimir `undefined`/`null` em texto visível. Com ela, os outros casos do app
   aparecem de uma vez, em vez de serem achados um a um por acaso — é o aprendizado 2 do
   "Economia e melhoria contínua": o que uma revisão achou à mão vira checagem automática.


---

## Entrega 1, fechada em 16/12: "Nova música"

A primeira fatia saiu: no Beta, `/empire-play/gestao?tab=musica` abre
`src/components/Gestao/beta/TelaNovaMusica.tsx` em vez da Gestão de hoje. Vídeo, álbum, o painel
de entrada e todo `?acao=` continuam na tela antiga, de propósito — ela guarda os modais de quase
todos os atalhos do Criar, e mandá-los para a tela nova quebraria o menu.

**O que a tela nova tem:** as cinco seções (O lançamento, No chart, Quem participa, Arquivos,
Extras) e o Publicar com duplo aviso. As regras de jogo foram copiadas para
`src/lib/gestao/novaMusica.ts`, com testes que conferem que não divergiram do original.
`Gestao.tsx` não foi tocado: 0 linhas de diff contra o main.

**O que ela prova, e onde:**

| Prova | Onde |
|---|---|
| Só aparece no Beta, só em `?tab=musica` sem `?acao=` | `scripts/navegador/gestao-nova-musica.mjs`, 178 verificações nos dois temas |
| O corpo do POST é igual ao da tela de hoje, campo a campo | mesma, cena 2 |
| Dois toques em Publicar mandam 1 POST só | mesma, cena 3 |
| Upload que falha não publica (zero POST) | mesma, cena 5; e `novaMusica.test.ts` sem navegador |
| A versão anterior não mudou em nenhuma das 16 combinações | `anterior-igual` |
| Contraste e alvos de toque, nos dois temas | 3 cenas em `cenas-beta.mjs` |

**A única divergência proposital** em relação à tela de hoje é o aviso de duplicata, que agora
enxerga hífen contra espaço ("Anti-Hero" casa com "Anti Hero"). Decisão do dono em 15/12; só faz
o aviso aparecer mais, nunca barra ninguém.

### Pendência que a entrega 1 revelou (não é dela)

A cena `gestao-nova-musica-foco` mede, pela primeira vez, o texto de ajuda do `FocoSelect`
("País onde você quer focar este lançamento…", `text-texto-secundario-2`, 11 px). **No escuro ele
dá 3,77:1 e reprova AA**; no claro passa (as 3 cenas novas deram 61/61 no claro). O texto e a
classe já estão no `main`, em `src/components/EmpirePlay/FocoSelect.tsx` — é a tela de HOJE que o
mostra, e ela nunca tinha sido medida. Entra no balaio das falhas de contraste do app escuro que
o dono decidiu em 13/12 não mexer; consertar exigiria editar arquivo do app original ou mudar o
valor de um token usado no app inteiro. **Não tocar sem o dono pedir.**


### Verificação final da entrega 1 (16/12)

| Verificação | Resultado |
|---|---|
| `gestao-nova-musica.mjs` (o roteiro da tela) | **178/178**, dois temas, rodado duas vezes |
| `bun test novaMusica` | **19 pass, 0 fail** |
| `bun test envioComProgresso` | **15 pass, 0 fail** |
| `catracas.sh` (todas) | **TODAS AS CATRACAS PASSARAM** |
| `anterior-igual` na Gestão (4 rotas × 2 larguras × 2 perfis) | **0 diferenças em 16 combinações** |
| `tv-beta-auditoria` CLARO, as 3 cenas novas | **61/61** |
| `tv-beta-auditoria` ESCURO, as 3 cenas novas | 56/61 — as 5 são o `FocoSelect` (pendência acima) |
| `contraste-nao-texto`, as 3 cenas novas, dois temas | **0 falhas** (controle 0, ícones 0) |
| `tema.mjs` | **TUDO OK — 69/69** |
| `unslop-detector` | 33 pass; **0 campo sem rótulo e 0 botão sem nome** nos arquivos novos |
| `cor-sem-token --conferir` | OK, 850 classes — não subiu; **0 cor crua** em `Gestao/beta` e `lib/gestao` |
| `Gestao.tsx` vs `main` | **0 linhas de diff** |

**O que NÃO foi possível concluir:** a esteira inteira (`conferir-tv.sh`). Ela travou numa etapa
ANTERIOR à da tela nova — `tv-beta-auditoria` derrubou o `workerd` local ("servidor caiu no meio,
arquivo de /assets/ sem resposta") e repetiu as 3 tentativas, consumindo o limite de tempo. É a
mesma queda conhecida que já derrubou etapas na fase 2+3 e que lá repassou rodando isolada. A
etapa nova fica perto do fim da esteira e não chegou a rodar por ela; rodada sozinha, passa
(178/178, duas vezes). **Antes de juntar ao main, vale rodar a esteira por partes** — ou aceitar
as verificações isoladas acima, que é decisão do dono.


---

## Entrega 2, fechada em 19/12: vídeo, álbum e o painel da Gestão

Plano e desenho: `docs/superpowers/specs/2026-12-17-fase-8-entrega-2-design.md`. Mesmo molde da
entrega 1 (tela + hook + regras de jogo copiadas para `src/lib/gestao/` com testes), sem tocar o
backend além do que está dito abaixo e sem editar a `Gestao.tsx`.

**O que existe e onde.** No Beta, `/empire-play/gestao` agora tem **cinco** telas novas, todas em
`src/components/Gestao/beta/`:

| Tela | Quando abre (só no Beta) |
|---|---|
| Nova música (`TelaNovaMusica`, entrega 1) | `?tab=musica`, sem `?acao=` |
| Novo vídeo (`TelaNovoVideo` + `useNovoVideo`) | `?tab=video`, sem `?acao=` |
| Novo álbum (`TelaNovoAlbum` + `useNovoAlbum` + `FaixaAlbumEditor`) | `?tab=album` e `?tab=album&acao=retroativo` |
| Substituir nos Charts (`TelaSubstituirAlbum` + `useSubstituirAlbum`) | `?tab=album&acao=substituir` |
| Painel de entrada (`TelaGestaoInicio`) | `/empire-play/gestao`, sem `tab` e sem `acao` |

A escolha de qual tela abrir mora em `src/lib/casca/telaGestao.ts` (testada), e a rota
(`src/routes/empire-play.gestao.index.tsx`) só tem um `if` depois de todos os hooks. **Continuam na
`Gestao.tsx`**: todo `?acao=` de modal (`editar`, `faixa-album`, `performance`, `banners`,
`empiretv`) — o menu Criar depende deles. A versão anterior nunca chega ao `if`. Regras de jogo
copiadas: `novoVideo.ts` e `novoAlbum.ts`, com testes contra a leitura escrita da tela de hoje.

<a id="entrega-2-backend"></a>
**Backend — única exceção ao "backend intocado", autorizada pelo dono em 18/12.** O desenho aprovado
(seção 7, "Leituras: nenhuma nova") e o plano ("nenhum endpoint novo, nenhuma coluna nova") previam
backend intocado. O dono pediu, em 18/12, que a tela "Substituir nos Charts" mostrasse "12 faixas
hoje" e numerasse a faixa nova "Nova faixa #13". Para isso:

- `GET /api/gestao/meus-albuns` (`backend/src/controllers/gestaoController.ts`, função
  `montarMeusAlbuns`, com teste em `meusAlbunsFaixas.test.ts`) passou a devolver `faixas: number | null`
  — quantas faixas tem a tracklist própria do álbum, lida de `Albuns!M`, **coluna que o endpoint já
  lia** (para o encarte, `J`, e o resto da linha vinha na mesma leitura). **Custo no caso normal: zero**
  leituras novas de planilha.
- Quando a contagem não vem (`faixas: null`), a tela busca sob demanda em `/api/gestao/album-faixas`,
  endpoint que **já existia** (o editor de lançamento já o usa). Esse caso custa **2 leituras de
  planilha**, só para álbum sem tracklist em `M`.
- O número que vai no `POST` continua 1, 2, 3…; muda só o rótulo e uma linha de texto.

**Limite conhecido:** álbum **sem tracklist em `Albuns!M`** (álbum antigo) pode mostrar uma contagem
**menor que a real, ou nenhuma** — quando o campo vem `null` e a busca sob demanda também não acha, a
linha "N faixas hoje" some em vez de mostrar 0 (zero se confundiria com "álbum vazio"). Nenhuma
coluna nova, nenhum endpoint novo, nenhuma escrita nova.

### O que prova, e onde

Medido em 18–21/12, sobre o código final do ramo. Onde a medida é mais antiga que o último conserto, a
própria linha diz; os roteiros e as auditorias desta tabela foram todos refeitos depois do conserto das
telas estreitas (HEAD `cd4e251a` em diante).

| Prova | Onde | Resultado |
|---|---|---|
| Nova música: desvio, POST, dois toques = 1 POST, upload que falha = 0 POST | `gestao-nova-musica.mjs`, dois temas | **180** verificações, 0 falha |
| Novo vídeo: campos, Empire TV, música vinculada, duplo aviso, corpo do POST, trava de dois toques, envios que falham | `gestao-novo-video.mjs` | **237**, 0 falha |
| Novo álbum e Substituir: desvio, `?acao=` que fica, a Gestão com atalho não vira tela nova, os 5 casos do Review Focus, POST campo a campo, e o "+" da quantidade cabendo na janela a 320 e 390 px | `gestao-novo-album.mjs` | **318**, 0 falha |
| Painel: só aparece no Beta sem `tab`/`acao`, blocos preservados, atalhos que navegam | `gestao-painel.mjs` | **72**, 0 falha |
| Pintura, troca e versão anterior nos dois temas | `tema.mjs` | **TUDO OK, 69/69** |
| A versão anterior não mudou | `anterior-igual`, 5 rotas da Gestão × 2 larguras × 2 perfis, contra o merge-base `eefefac6` | **0 diferenças em 20 combinações** |
| `Gestao.tsx` intocada | `git diff --numstat eefefac6..HEAD` nela | **0 linhas** |
| Testes puros | `bun test` | 2056 passam, 325 falham — **os mesmos 325** que falham no merge-base (1974 passam); são os que dependem de D1/bindings que o ambiente local não tem |
| Catracas | `catracas.sh` | só as 2 falhas herdadas do main (`cronJobs.ts`, `server.ts`) |
| Cor crua | `cor-sem-token --conferir` | **850** (catraca gravada 852; não regravei); `Gestao/beta` com 0 |
| Casca do Beta | `casca-beta.mjs` | **894/912, 18 falhas** — igual à linha de base commitada (o arquivo `saida/casca-beta-resultado.md` regenerado ficou idêntico) |

### Antes e depois

| Medida | Antes (17/12) | Depois (19/12) |
|---|---|---|
| Auditoria inteira do app, **escuro** | 1.683 de 1.848 OK, 165 falhas (89 alvo de toque, 67 contraste AA, 9 texto cortado, 0 rolagem lateral), 88 cenas / 42 rotas | **1.843 de 2.008 OK, 165 falhas** (89 / 67 / 9 / 0), **96 cenas / 42 rotas** |
| Auditoria inteira, **claro** | — (não registrada nesta forma) | **1.880 de 2.005 OK, 125 falhas** — 123 do app (89 alvo, 25 AA, 9 cortado, 0 rolagem) e 2 do servidor de prévia (ver abaixo) |
| Campos sem nome / botões só-ícone sem nome (`nomes-acessiveis`, Beta inteiro) | 14 campos e 8 botões, em 11 das 88 cenas | **14 e 8, em 11 das 96 cenas** — as mesmas 11 cenas antigas; nenhuma é da Gestão. Medido DEPOIS de endurecer a sonda duas vezes em 21/12 (`<label for>` e o `<label>` em volta só nomeiam com texto): o número não mexeu nenhuma das duas vezes, logo nenhuma tela do app dependia de label vazio |
| Idem, só as cenas da Gestão (`SO=gestao-`) | achados nas cenas da Gestão | **0 cena com achado** |
| Detector, regra 6 (interpolação que pode imprimir "undefined") | 21 achados em 14 arquivos | **20 em 14** (ver nota) |

Leitura honesta da auditoria (medida em 21/12 sobre o HEAD do ramo, `cd4e251a`): a entrega acrescentou
**8 cenas** (3 de vídeo, 4 de álbum, 1 do painel) e **160 verificações**; o total subiu de 1.848 para
2.008. As falhas ficaram em **165**, as mesmas de 17/12 e com a mesma divisão (89 alvo, 67 AA, 9 texto
cortado, 0 rolagem lateral): **a entrega fecha sem acrescentar nenhuma falha**, com 160 verificações a
mais passando. As 5 de contraste da `gestao-nova-musica-foco` já estavam na conta (é o `FocoSelect`, a
pendência da entrega 1). As telas de álbum e o painel fecham sem falha.

Isso vale depois do conserto das duas telas estreitas (defeitos 6 e 7 abaixo). Na medição de 19/12, antes
dele, o escuro dava **166** falhas: a única a mais era nossa, o "Selecionar a capa" cortado a 320 px em
`gestao-novo-video-confirmar`. Com o `flex-wrap` o "texto cortado" voltou de 10 para 9.

As 2 falhas a mais do tema claro **não são do app**: no meio da rodada o servidor de prévia respondeu 500
e `ERR_FAILED` a cinco pedaços de JS (`rocket-*.js`, `ForumBeta-*.js`, `pecas-*.js`, `Prateleira-*.js`,
`useListasForum-*.js`),
o que derrubou a cena `folha-menu-lancamento` deitada (as 3 verificações dela nem rodaram — daí 2.005 em
vez de 2.008) e sujou a checagem final "sem erro no console". Repetida isolada, a cena deu **21/21 OK** e
o asset respondeu 200. É a falha fantasma do aprendizado 52: roteiro longo com o servidor engasgando se
repete antes de investigar.

Nota da regra 6: o detector acha 20 em 14. Os 5 achados nas telas novas (`TelaNovoAlbum` 3,
`TelaSubstituirAlbum` 1, `TelaNovaMusica` 1) são `quantidade`/`num` (número) e `artista`/`titulo`
(texto de estado, nunca `undefined`) — falso positivo do detector, que não olha o tipo; os dois "Álbum
undefined" de verdade (`MeusLancamentos` e `FolhaPublicarFaixa`) estão consertados no código.

`contraste-nao-texto` (levantamento do app inteiro): nas **110** medições das cenas `gestao-*`
(tamanhos × dois temas), 0 borda de controle e 0 ícone abaixo de 3:1. O app inteiro continua com o
levantamento antigo (claro: 37 controles e 13 ícones; escuro: 68 e 24), que não é desta entrega.

### Defeitos reais que esta entrega achou

Todos consertados. Seis foram achados porque a verificação foi endurecida ou a cena passou a medir a
tela certa; o sétimo (o "+" fora da tela) nenhuma verificação pegava, e saiu da captura. Juntos, são o
melhor argumento do método — e o aviso de que ele ainda tem um buraco:

1. **Dois toques em "Publicar agora" mandavam 2 POSTs.** Achado na tela de vídeo quando a asserção
   "dois toques → 1 POST", que **passava sem conseguir reprovar**, foi endurecida (dois cliques no
   mesmo tick; deu `veio 2`, nos dois temas). A revisão viu que `useNovaMusica.ts` tinha o mesmo
   padrão — ou seja, **já estava no ar** na "Nova música" da entrega 1 e gravava a música duas vezes.
   Consertado nas duas com trava `useRef` (estado não serve: só vale no render seguinte).
2. **Com `?tab=video&acao=editar`, fechar o editor trocava a `Gestao.tsx` pela tela nova debaixo do
   jogador** — também já no ar (desde 17/12). Achado por leitura da rota, não por teste: o efeito
   tirava o `?acao=` e o `if` disparava em seguida. Consertado tirando a decisão da rota para um módulo
   testado (`src/lib/casca/telaGestao.ts`, com `travaAtalho`).
3. **O "Retroativo" do Criar não fazia nada** para quem já estava em "Novo álbum": mesma instância da
   tela, e o retroativo é lido só ao montar. Achado ao endurecer o roteiro ("roteiro sem asserção que
   não falha"). Consertado com `key` que leva o `?acao=`; a `key` só com a geração não bastava.
4. **Caixa "Abrir tópico próprio" com alvo efetivo de 20×20.** Escondida atrás de uma cena que
   esperava 1200 ms e media a folha no meio da animação de saída (43 px "reprovando" por motivo
   errado). Com a cena esperando por estado (`hidden`), a auditoria mediu a tela de verdade e achou o
   `<input>` pequeno dentro de um `label` grande — a auditoria mede por `elementFromPoint`, não pelo
   `label`. O input agora cobre a linha.
5. **"Álbum undefined" no Meu Império** (`MeusLancamentos.tsx` e o " · ." de `FolhaPublicarFaixa.tsx`),
   a pendência de 15/12. Consertado e preso pela regra 6 do detector.
6. **O botão "+" da "Quantidade de faixas" ficava FORA da tela** a 390 px (medido: x = 422, fim 466) e
   a 320 px (x = 352, fim 396) — inalcançável no celular, só dava para digitar o número. O campo levava
   `CAMPO_EDITOR` (que tem `w-full`) junto com `w-20`, e quem vence é a ordem dos utilitários do
   Tailwind no CSS gerado, não a ordem das classes. **Nenhuma auditoria pegava** (botão fora da janela
   não gera rolagem lateral nem entra na conta de alvo de toque, e o roteiro clicava por código):
   **quem achou foi a captura do fechamento**, olhada por uma pessoa. Consertado separando a largura
   (`CAMPO_EDITOR_BASE`, sem largura), nas três telas que tinham o par de classes. Agora o botão termina
   em 212 nas duas larguras. Junto saiu um erro que ninguém tinha visto: o campo "Disco desta faixa"
   estava com 302 px de largura em vez de 80 — o app original usa 56 (`w-14`, `Gestao.tsx:3003`).
   Preso pela cena `quantidadeCabe` do roteiro, que afirma a largura e a posição nas duas larguras; a
   primeira versão dessa asserção **não mordia** no campo Disco (358 e 288 já cabiam na janela) e foi
   trocada por "largura ≤ 80,5 px", com mutação que agora reprova 12 de 12.
7. **"Selecionar a capa" cortado com "…" a 320 px** na tela Novo vídeo (113,5 px de texto para 108 de
   caixa), a única falha que a entrega tinha acrescentado à auditoria. Achado pela auditoria de texto.
   Consertado com `flex-wrap` na linha da capa: em tela estreita o botão cai embaixo da miniatura e o
   texto aparece inteiro; a 390 e 1300 px nada muda. A tela Nova música não precisou (114 de caixa para
   114 de texto, com ~42 px de folga no contêiner).

Quatro deles (1, 3, 4 e a asserção do 6) só apareceram quando uma verificação que passava sem medir foi
endurecida — aprendizados 54 a 56 em `proximos-passos.md`. O 6 é o contrário e por isso vale o mesmo:
nenhuma verificação automática o pegava, só o olho na captura (aprendizado 58).

### Pendências que o fechamento revelou (medidas, NÃO consertadas aqui)

- **`FocoSelect`** (contraste AA no escuro, 5 falhas): a pendência da entrega 1, sem mudança.
- No Beta, o título "GESTÃO" do painel quebra no meio ("GEST / ÃO") ao lado do botão "Editar meus
  lançamentos" na captura a 390 px; a captura usa a fonte de reserva (sem rede), então pode ser
  efeito dela — conferir com a fonte real antes de mexer.

### As decisões que eu tomei no lugar do dono

As 49 decisões tomadas durante a execução (cada uma com o que custa se estiver errada), os 6 achados
Minor que ficaram parados de propósito e os 2 defeitos reais que exigem tocar o app original estão em
`docs/superpowers/projetos/fase-8-entrega-2-decisoes.md`. O dono lê e manda desfazer o que não quiser.

### Capturas

Lado a lado (versão anterior | Beta, 390 px, escuro) em `docs/superpowers/capturas/fase-8-entrega-2/`,
com legendas em `legendas.json`. Geradas por `scripts/navegador/capturas-fase8-entrega2.mjs`.
