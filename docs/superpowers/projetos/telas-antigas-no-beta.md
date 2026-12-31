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
| 3.444 | `/empire-play/gestao` — nova música ✅ **entregue 16/12**, vídeo ✅ **entregue 17/12**, álbum ainda não | `components/EmpirePlay/Gestao.tsx` |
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

## Pendência achada na entrega 2 (17/12): a lista de sugestões cobre o botão seguinte

No campo de artista participante, a lista de sugestões (inclusive o aviso "Nenhum artista
encontrado — o nome digitado será usado") fica **aberta por cima** do botão "Adicionar
participante" logo abaixo. Quem digita um nome precisa tocar fora antes de conseguir
acrescentar o próximo.

Vem de `ArtistaParticipanteInput`, a peça da **entrega 1**, que já está no main — não é da tela
de vídeo, que só a usa. O roteiro fecha a lista com `Escape` antes de clicar, que é o que um
dedo faz.

Achado ao trocar um `dispatchEvent('click')` do roteiro por um clique de verdade: o
`dispatchEvent` passava por cima da checagem de alcançabilidade do Playwright e escondia isto.
**Não consertado** — é fora do escopo desta entrega e precisa do OK do dono.

---

## Entrega 2, fechada em 17/12: "Novo vídeo"

A segunda fatia saiu: no Beta, `/empire-play/gestao?tab=video` abre
`src/components/Gestao/beta/TelaNovoVideo.tsx` (estado em `useNovoVideo.ts`, regras de jogo em
`src/lib/gestao/novoVideo.ts`) em vez da Gestão de hoje. Álbum, o painel de entrada e todo
`?acao=` continuam na tela antiga, pelo mesmo motivo da entrega 1. `Gestao.tsx` não foi tocado.

**O que ela prova, e onde:**

| Prova | Onde |
|---|---|
| Só aparece no Beta, só em `?tab=video` sem `?acao=` | `scripts/navegador/gestao-novo-video.mjs`, **398 verificações** nos dois temas |
| O POST sai campo a campo igual ao de hoje, nos **dois** endpoints (vídeo e Empire TV pendente) | mesma |
| Folha de músicas (1 a 3 conforme a categoria), recorte 16:9 da capa e duplo aviso | mesma + 4 cenas em `cenas-beta.mjs` |
| Regras de jogo iguais às do original | `src/lib/gestao/novoVideo.test.ts` |
| Contraste e alvos de toque, nos dois temas | 4 cenas: `gestao-novo-video`, `-musicas`, `-recorte`, `-confirmar` |

A esteira (`conferir-tv.sh`) ganhou a etapa "novo vídeo no Beta (fase 8)".

### Pendências que a entrega 2 deixou (nenhuma consertada)

- **Lista de sugestões cobre o botão seguinte** no campo de artista participante (peça da entrega
  1, `ArtistaParticipanteInput`): ver a seção acima, "Pendência achada na entrega 2".
- **O recorte de capa (`ImageCropModal`, peça do app original) reprova na cena
  `gestao-novo-video-recorte`**: alvo de toque (✕ 32×32, slider 160×16, "Cancelar" e "Usar original"
  com 36 px de altura; deitado, o ✕ sai com 14×2 ou 30×10) nos dois temas, e, no escuro, o texto de
  ajuda "Arraste pra posicionar…" com 3,78:1 (`text-texto-secundario-2`, 11 px). No claro aparecem
  ainda falhas de contraste do **texto da tela que está atrás** do modal (título, "O vídeo"…): o
  fundo do modal é translúcido (`bg-veu-85`) e a sonda mede o texto escuro da página sobre ele —
  provável artefato de medição, não texto que alguém leia. Tudo herdado: é o mesmo modal que a tela
  de hoje mostra e que nunca tinha sido medido.
- **"Selecionar a capa" aparece cortado em 320 px** (só a cena `-confirmar` pega — a da tela mede antes de rolar até ali; mede 113,5 px de texto
  para 106,2 px de espaço; `px-4` do botão em `TelaNovoVideo.tsx`). É da tela nova: o conserto é
  reduzir o padding ou deixar o rótulo quebrar linha; não feito na Tarefa 9.

### Verificação final da entrega 2 (17/12)

| Verificação | Resultado |
|---|---|
| `gestao-novo-video.mjs` | **398/398**, dois temas |
| `tv-beta-auditoria`, 4 cenas, ESCURO | 74/81 — as 7: recorte (herdado, acima) e "Selecionar a capa" em 320 |
| `tv-beta-auditoria`, 4 cenas, CLARO | 70/81 — as 11: recorte (herdado) e "Selecionar a capa" em 320 |
| `contraste-nao-texto`, 4 cenas, dois temas | **0 falhas** (controle 0, ícones 0) |
| `tema.mjs` | **TUDO OK — 69/69** |
| `cor-sem-token --conferir` | OK, 850 classes (não subiu) |
| `Gestao.tsx` vs `main` | 0 linhas de diff |

## Achados da auditoria das cenas novas (17/12) — nenhum consertado sem o OK do dono

A entrega 2 cadastrou a primeira cena que **abre o modal de recorte** (`ImageCropModal`). Ele
nunca tinha sido medido, porque nenhuma cena o abria — nem a da Nova música, nem a tela de hoje.
Agora que foi, apareceram três coisas, **todas em `src/components/ImageCropModal.tsx`, arquivo
do app original**, que a tela de hoje, a Nova música (entrega 1, já no main) e a Novo vídeo usam
igualmente:

1. **O título do modal some no tema claro.** `ImageCropModal.tsx:190` tem
   `<h3 className="text-sm font-black text-white">`, cor crua, dentro de um cartão
   `bg-fundo-neutro-900`. Esse token vale `oklch(20.5% 0 0)` no escuro e **`#ffffff` no claro**
   (`styles.css:704` e `:1130`), então no claro é **branco sobre branco: contraste 1,00:1**.
   A auditoria mediu isso na cena `gestao-novo-video-recorte`.
   **CONSERTADO em 17/12, autorizado pelo dono.** `text-white` → `text-texto-principal`, que no
   bloco escuro vale `var(--color-white)`, exatamente `#ffffff`: **no escuro nada muda, em pixel
   nenhum**, e no claro o título passa a ser legível. Escolhi esse token em vez de
   `text-foreground` justamente por isso (`--foreground` no escuro é `oklch(0.98 0 0)`, quase
   branco mas não igual). Como é troca de cor crua por token, a catraca `original-intocado`
   aceita sem exceção escrita, e o `cor-sem-token` **caiu de 850 para 849**. O modal é usado por
   **17 telas** do app (turnês, social, banners, perfil, market, artistas, TV, acervo,
   lançamento, a Gestão de hoje e as duas telas novas do Beta), então a linha conserta o título
   em todas elas no tema claro.
2. **Alvos de toque abaixo de 44 px**, nos dois temas e em todas as larguras: o ✕ de 32×32, o
   slider de 160×16, "Cancelar" 78×36, "Usar original" 99×36 e "SALVAR ALTERAÇÕES" 160×36.
3. **Contraste do texto de ajuda no escuro**: "Arraste pra posicionar, use o zoom…",
   `text-texto-secundario-2`, 11 px, **3,78:1**. É da família que o dono decidiu em 13/12 não
   mexer (contraste do app escuro).

As demais falhas de contraste no claro na mesma cena são **artefato da sonda**: ela mede o texto
da página que fica ATRÁS do véu do modal (`bg-veu-85`), que ninguém lê.

### Consertado nesta entrega (era da tela nova)

**"Selecionar a capa" saía cortado com "…" em 320 px.** Ao lado da prévia 16:9 sobravam ~106 px e
o rótulo pedia 114. Tirado o `truncate` do rótulo (`TelaNovoVideo.tsx`): o texto quebra em duas
linhas e o `min-h-11` do `BOTAO_SEC` mantém o alvo de toque. A auditoria do escuro caiu de 7
falhas para 6 e a do claro de 11 para 10 — a diferença é exatamente esta.

## Verificação final da entrega 2 (17/12, tudo rodado depois do último conserto)

| Verificação | Resultado |
|---|---|
| `scripts/navegador/gestao-novo-video.mjs` | **398 verificações, 0 falhas**, nos dois temas |
| `bun test src/lib/gestao/` | **45 pass, 0 fail** (19 da música + 26 do vídeo) |
| `bun test original-intocado` | 191 pass, **2 fail herdadas do main** (`cronJobs.ts`, `server.ts`) |
| `bun test rota-sem-cena` | 2 pass |
| `bun test unslop-detector` | 33 pass, 0 fail |
| `cor-sem-token --conferir` | OK, 850 (2 abaixo da catraca; não regravei) |
| `tv-beta-auditoria`, 4 cenas, ESCURO | 75/81 — as 6 são o `ImageCropModal` herdado |
| `tv-beta-auditoria`, 4 cenas, CLARO | 71/81 — 1 real (título do modal) + 5 artefato do véu + as de toque |
| `contraste-nao-texto`, 4 cenas, claro e escuro | **0 falhas** (controle 0, ícones 0 nos dois) |
| `tema.mjs` | **TUDO OK — 69/69** |
| `anterior-igual` (4 rotas da Gestão × 2 larguras × 2 perfis) | **0 diferenças em 16 combinações** |
| `Gestao.tsx` diff contra o main | **vazio** |

A esteira inteira (`scripts/conferir-tv.sh`) **não** rodou numa tacada nesta entrega — a etapa nova
está cadastrada e com `bash -n` conferido, mas a esteira completa leva ~1 h e já derrubou o
servidor no meio em fases anteriores.

### Decisões do dono em 17/12

- **A frase do corte de músicas FICA.** Trocar a categoria para Music Video com mais de uma
  música escolhida corta para a primeira e mostra "Music Video aceita uma música só — as outras
  foram tiradas.". A tela de hoje corta calado; esta é a única divergência proposital da entrega.
- **O título do modal de recorte foi consertado** (acima).

### Verificação depois desses dois consertos

| Verificação | Resultado |
|---|---|
| `gestao-novo-video.mjs` | **398 verificações, 0 falhas**, dois temas |
| `bun test src/lib/gestao/` | 45 pass, 0 fail |
| `bun test original-intocado` | 191 pass, 2 fail (só as herdadas do main) |
| `cor-sem-token --conferir` | **849** (caiu 1: a cor crua do título) |
| `tv-beta-auditoria` CLARO, 4 cenas | o título **saiu** da lista de falhas de contraste |
| `anterior-igual` (4 rotas × 2 larguras × 2 perfis) | **0 diferenças em 16 combinações** |

## A pílula da linha 217 — investigada a pedido do dono (17/12)

**Conclusão: é defeito real, e achei outro junto.** Tudo medido no navegador, não deduzido.

As pílulas de proporção ("Quadrado / Retrato / Alto") só aparecem quando `proporcoes` vem nas
opções do `useImageCrop` — e **só o `SocialPostComposer` passa isso**. Por isso nenhuma auditoria
as tinha medido: a única cena que abre o modal de recorte é a `gestao-novo-video-recorte`, que
vem da capa de vídeo e não tem proporções.

### 1. No tema claro, a pílula marcada some — e o significado inverte

Medido com `getComputedStyle` nos dois temas:

| | claro | escuro |
|---|---|---|
| fundo da pílula marcada | `rgb(255,255,255)` | `rgb(255,255,255)` |
| borda da pílula | `rgba(0,0,0,0)` (transparente) | transparente |
| **cartão atrás** | **`rgb(255,255,255)`** | `oklch(0.205 0 0)` |

No claro é **branco sobre branco sem borda: 1,00:1**. Na captura, "Quadrado" (a escolhida)
aparece como **texto solto**, enquanto "Retrato" e "Alto" (as NÃO escolhidas, que têm
`bg-superficie-2` e `border-linha-3`) aparecem como botões. Quem olha entende o contrário do que
está acontecendo. No escuro está perfeito.

Conserto sugerido: trocar `bg-white text-black` por um par de tokens que inverta nos dois temas
(ex.: `bg-foreground text-background`), que no escuro vale quase o mesmo e no claro fica escuro
sobre claro. **Não feito** — é arquivo do app original e precisa do OK do dono.

### 2. "SALVAR ALTERAÇÕES" escapa do modal, nos DOIS temas

O botão vai até **x=419** e o cartão do modal termina em **x=374**: **escapa 45 px** numa tela de
390. O texto sai pela borda direita ("SALVAR ALTERAÇÕ…" na captura). É a regra permanente de
botão com texto do CLAUDE.md. Pré-existente, nada a ver com esta entrega. **Não consertado.**

### 3. O conserto do título funcionou (prova visual)

Na captura do claro, "Editar imagem do post" aparece preto sobre branco, legível. Era o
`text-white` sobre `bg-fundo-neutro-900` (`#ffffff` no claro) que ficava invisível.

### Os dois consertados em 17/12, com o OK do dono ("Sim")

**1. A pílula marcada agora inverte as cores do cartão, nos dois temas.**
`bg-white text-black` → **`bg-texto-principal text-fundo-neutro-900`**. É o par simétrico: o
cartão do modal é `bg-fundo-neutro-900`, então a pílula escolhida veste o contrário dele.
Medido depois, no navegador:

| | antes (claro) | depois (claro) | escuro antes | escuro depois |
|---|---|---|---|---|
| fundo da pílula | `rgb(255,255,255)` | **`rgb(22,19,31)`** | `rgb(255,255,255)` | **`rgb(255,255,255)`** |
| cartão atrás | `rgb(255,255,255)` | `rgb(255,255,255)` | `oklch(0.205 0 0)` | `oklch(0.205 0 0)` |

No claro deixou de ser branco-sobre-branco; **no escuro o fundo continua o mesmo `#ffffff`**,
porque `--texto-principal` vale `var(--color-white)` lá. Só o texto da pílula passou de `#000000`
para `oklch(0.205 0 0)` no escuro — sobre branco, 21:1 vira ~17:1, os dois muito acima de AA.
Duas cores cruas a menos: `cor-sem-token` caiu de 430 para **428**.

**2. "SALVAR ALTERAÇÕES" cabe dentro do modal.** `flex-wrap` no rodapé e no grupo de botões: os
três tinham `whitespace-nowrap` e nada podia encolher, então o botão saía pela direita. Medido:

| | antes | depois |
|---|---|---|
| direita do botão | x=419 | **x=334** |
| direita do cartão | x=374 | x=374 |
| **escapa** | **+45 px** | **−40 px (sobra dentro)** |

Em tela larga nada muda, porque cabe tudo numa linha; em 390 px o botão desce em vez de sair do
modal. Por não ser troca de cor, está escrito em `EXCECOES` do `original-intocado.test.ts`.

**Verificado depois dos dois:** roteiro `gestao-novo-video.mjs` **398/398, 0 falhas**;
`original-intocado` **197/197, 0 fail**; 45 testes puros; `unslop-detector` 33/33;
`anterior-igual` **0 diferenças em 20 combinações** (com `/social`, que é onde essas pílulas
aparecem — só o composer passa `proporcoes`).

## Entrega 3, aberta em 17/12: "Novo álbum" — dividida em 3a e 3b

Levantamento em `docs/superpowers/specs/2026-12-17-fase-8-novo-album-design.md`.
A aba Álbum é quase o dobro do vídeo: **695 linhas** de interface (contra 369),
**dois** formulários, 329 linhas de handler, mais o `FaixaEditor` (205) e 92
linhas de ajudantes puros.

### Decisões do dono (17/12)

1. **Dividir:** 3a = Registrar álbum (com retroativo e material antigo),
   3b = Substituir nos Charts.
2. **O álbum ganha a folha de confirmação** que música e vídeo já têm. É a
   única mudança de comportamento da entrega, e foi pedida. Não é desenho novo:
   é a mesma peça das entregas 1 e 2 (`montarResumo` + `<Folha
   titulo="Confirmar publicação">`).

### Dois achados do levantamento

**O "Substituir nos Charts" funciona.** `handleSubmitAlbum` começa com uma
guarda que diz *'Substituir álbum nos charts ainda não está disponível — use
"Registrar" por enquanto.'* — e essas 5 linhas **nunca rodam**: quando
`albumObjetivo === "b"` a tela mostra **outro** formulário (linha 3128), com
envio próprio (`handleSubstituirAlbum`), que funciona. A mensagem é resíduo de
quando o modo não existia, e não vai para o Beta.

**O desvio da rota não pode copiar o do vídeo.** O menu Criar tem **três**
entradas para o álbum (`src/lib/casca/criar.ts` 109–112): Registrar novo
(`?tab=album`), Substituir (`&acao=substituir`) e Retroativo
(`&acao=retroativo`). Usar `!acao` como no vídeo mandaria o Retroativo para a
tela antiga, e o retroativo é parte do Registrar. Na 3a fica
`(!acao || acao === "retroativo")`.

Plano: `docs/superpowers/plans/2026-12-17-fase-8-novo-album-3a.md` (10 tarefas).

### Entrega 3a construída em 17–18/12 (Tarefas 1 a 9)

| Tarefa | O quê | Commit |
|---|---|---|
| 1 e 2 | regras puras e envio dos arquivos (28 testes) | `399bc620` |
| 3 e 4 | esqueleto, desvio da rota, seção "O álbum" | `cab397be` |
| 5 e 6 | o editor de faixa, inédita e existente | `98609b5f` |
| 7 e 8 | quantidade, multidisco, capa e encartes | `400f6dde` |
| 9 | retroativo, folha de confirmação e Publicar | `dce99858` |

O roteiro `scripts/navegador/gestao-novo-album.mjs` cresceu com a tela:
78 → 186 → 282 → **400 verificações**, sempre nos dois temas.

Arquivos novos: `src/lib/gestao/novoAlbum.ts` (+ testes),
`src/components/Gestao/beta/{useNovoAlbum.ts,TelaNovoAlbum.tsx,FaixaAlbum.tsx}`,
`scripts/navegador/gestao-novo-album.mjs`. Fora deles, só uma linha de
desvio (mais a trava) em `src/routes/empire-play.gestao.index.tsx`:
`Gestao.tsx` segue intocado, e a catraca `original-intocado` prova.

#### O que o roteiro pegou que nenhuma catraca de código veria

1. **A tela nova tomava o lugar da Gestão de hoje no Substituir.** O
   `?acao=` sai da URL depois de aplicado, e a condição voltava a casar.
   Medido: certo aos 0 ms, trocado aos 750 ms. Virou o aprendizado 58.
2. **Um campo esticado empurrava um botão 44 px para fora da tela**, nos
   dois temas e nas duas larguras — `${CAMPO_EDITOR} w-16` não estreita
   nada. Aprendizado 60.
3. Três falhas que eram do próprio roteiro, não da tela: seletor de folha
   para um `select` que não usa folha, comparação de POST sensível à ordem
   das chaves (aprendizado 61) e uma verificação que envelheceu sozinha na
   virada do dia (aprendizado 62). Mais o `innerText` com `uppercase`
   (aprendizado 59).

#### Divergências de hoje, todas registradas no código

- **Teto de 30 faixas no campo digitável** — autorizado pelo dono em
  17/12. Hoje o teto vale só para o botão `+`; digitando dá para pedir 99
  faixas e a tela cria as 99 linhas. A tela de hoje fica como está.
- **Folha de confirmação no álbum** — pedida pelo dono em 17/12. Música e
  vídeo já tinham; o álbum publicava direto.
- **Falha ao carregar o chart vira erro visível** com "tentar de novo".
  Hoje o `.catch` só faz `console.error` e a busca fica eternamente vazia,
  sem avisar. É o que o catálogo das entregas 1 e 2 já faz.
- **`revokeObjectURL` na prévia da capa** — a tela de hoje vaza a URL;
  estava anotado como pendência desde a entrega 2.
- **A guarda morta** do `handleSubmitAlbum` (*"Substituir álbum nos charts
  ainda não está disponível"*) não foi levada: ela não roda na tela de hoje.

#### Pendência nova, não consertada

`ListaOpcoes` (a lista de escolha dentro das folhas) está duplicada em
três telas do Beta: Nova música, Novo vídeo e agora o editor de faixa do
álbum. Extrair mexeria nas duas primeiras, que já estão no main, e não foi
pedido. **Decisão do dono.**

#### Tarefa 10 — as cenas nas auditorias (18/12)

Quatro cenas novas em `scripts/navegador/cenas-beta.mjs`:
`gestao-novo-album`, `-multidisco`, `-faixa-single` e `-confirmar`. As três
últimas existem porque as peças delas **só aparecem sob condição** e nenhuma
auditoria as mediria sem isso: o campo de disco e o cabeçalho "Disco N" só em
Deluxe/Edição Especial, o bloco do foco só com faixa inédita + tópico + tipo ≠
TRACKLIST ALBUM, e a folha de confirmação só com o formulário válido.

**A auditoria achou dois defeitos reais da tela nova, nenhum visível no código:**

1. **O botão de alternar faixa, marcado, ficava com 1,42:1** — cinza com texto
   quase preto, praticamente ilegível. Era `${BOTAO_SEC} bg-destaque`: o
   `bg-destaque` não vence o `bg-superficie-2` da peça. **A mesma armadilha do
   aprendizado 60, noutra peça**, encontrada no mesmo dia em que ela foi
   escrita. Agora alterna ENTRE `BOTAO_PRI` e `BOTAO_SEC`.
2. **A caixa de seleção do tópico tinha alvo de toque de 20×20** (mínimo 44). O
   `<input>` nativo virou um botão com `role="checkbox"`: a caixinha continua
   com 20 px de desenho e quem recebe o toque é o botão inteiro.

Também: `/api/gestao/musicas-em-chart` entrou nos dados simulados das cenas
(`dados-editor-2-3.mjs`). Sem ele a tela registrava "Erro ao carregar músicas
em chart" e a auditoria acusava erro de console — a tela certa, sem o que
carregar.

**Resultado das auditorias, nas 4 cenas:**

| Auditoria | Resultado |
|---|---|
| `tv-beta-auditoria` ESCURO | **76/81** (antes dos consertos: 65/81) |
| `tv-beta-auditoria` CLARO | **81/81, zero falhas** |
| `contraste-nao-texto`, dois temas | **0 falhas** (controle 0, ícones 0) |
| `tema.mjs` | **TUDO OK — 69/69** |

A única falha que sobra no escuro é o texto de ajuda do `FocoSelect`
(*"País onde você quer focar este lançamento…"*, 3,91:1), componente da tela
ANTIGA reaproveitado pelo Beta e usado também em `EditModal` e
`LancarFaixaAlbumModal`. É da família que o dono decidiu em 13/12 não ser desta
fase (contraste do app escuro, pré-existente). **Não consertado.**

#### Revisão final da entrega 3a (18/12)

Uma revisão, no fim da entrega, como o modo econômico pede. Achou **1
Important** e 3 menores.

**Important, consertado:** o bloco **"Botões do Tópico (Opcional)"**
(`ExtraMaterialEditor`, loja/info/arte) tinha sumido da tela nova. A aba de
hoje tem o bloco no modo Registrar (`Gestao.tsx` ~3101, pasta
`materiaisAlbum`) e a Nova música do Beta também. O pior é que **nada
quebrava**: a canalização do hook continuava inteira (`extra`,
`saveExtraMaterial(..., "album", ...)`), só que nunca era alimentada — logo
`extra.shopAtivo` era sempre falso e o POST do material extra nunca saía. Quem
publica álbum com botão de loja perderia isso em silêncio, e só perceberia
depois de publicado.

Virou trava automática (`novoAlbum.test.ts`): se a aba de hoje tem o editor de
material extra no álbum, a tela nova precisa ter, com a mesma pasta, e o hook
precisa continuar ligando-o ao envio.

**Menor, consertado junto** (uma linha, e era inconsistência interna da própria
tela): o campo de encartes não zerava o `value`, enquanto o da capa 30 linhas
acima zera justamente para isso. Sem zerar, escolher OS MESMOS arquivos depois
de publicar não dispara `change` — e o álbum seguinte subia sem encarte nenhum,
sem avisar.

**Duas pendências, para o dono decidir (não consertadas):**

1. **O resumo da confirmação pode discordar do que vai no POST.** O resumo só
   renumera por disco nos tipos multidisco; o payload renumera sempre. Trocar
   "Deluxe" de volta para "Álbum" não limpa o `disco` das faixas (igual a hoje),
   então a folha mostra "Faixa #3" e o servidor recebe aquela faixa como
   `disco: 2, num: 1`. Conserto seria usar `recalcularOrdemPorDisco` também no
   resumo, deixando folha e POST sempre de acordo.
2. **Digitar na quantidade apaga faixas preenchidas** (herdado de hoje): com 12
   faixas cheias, selecionar o campo e digitar "15" faz o "1" cortar para 1
   faixa — levando título, áudio e letra das outras 11 — e o "5" recriar 15
   vazias. É o mesmo comportamento da tela de hoje; a tela nova é onde ainda dá
   para fechar (por exemplo, só valendo ao sair do campo).

#### A 3a está no main (18/12)

Juntada em `74b92f93`, com o main daquele dia já dentro (os 5 ícones do "Pra
fazer hoje" no claro chegaram pelo ramo `dazzling-noether` enquanto a 3a era
construída). O merge não teve conflito, e o único cruzamento real entre os dois
lados — o main mexeu em `editor-2-3.mjs` e `meus-lancamentos-2-3.mjs`, eu mexi
em `dados-editor-2-3.mjs` — foi conferido rodando os três roteiros, verdes.

Duas coisas vistas na junção, nenhuma da 3a:

- **A catraca `original-intocado` chegou vermelha pelo main.** O conserto dos
  ícones mudou `src/components/Inicio/ListaPraFazer.tsx` além de trocar cor por
  token (nasceu o mapa `TINTA_PRA_FAZER`), e a catraca exige motivo escrito na
  lista `EXCECOES` dela — o motivo ficou no próprio arquivo. Provado no
  `origin/main` puro, sem nada da 3a: 197 pass / 1 fail. Com o "Sim" do dono, o
  motivo foi escrito e juntado ao main em `fff57760` — 200 pass, consertado.
- **Um flake meu, consertado** (`6ca26e31`): o roteiro do álbum esperava 2,5 s
  no relógio depois de publicar e reprovava com o app CERTO quando o envio da
  capa + 2 encartes demorava mais. Agora espera a condição — terminou quando o
  recado na tela não é mais de progresso. É o aprendizado 62 mordendo de novo,
  agora no mesmo arquivo que o registrou.

### Entrega 3b construída em 18/12 (Tarefas 1 a 8)

Levantamento: `docs/superpowers/specs/2026-12-18-fase-8-substituir-album-3b.md`.
Plano: `docs/superpowers/plans/2026-12-18-fase-8-substituir-album-3b.md`
(8 tarefas, 4 grupos). Decisão do dono na abertura: **os dois modos moram na
mesma tela**, com o seletor, como é hoje.

Os quatro grupos, um commit cada, com a medição que fechou o grupo:

| Grupo | Commit | O que entrou | Medição |
| --- | --- | --- | --- |
| 1 (tarefas 1-2) | `9ebc73bc` | regras puras (`src/lib/gestao/substituirAlbum.ts`, 24 testes) e o seletor de modo virando radiogrupo de teclado | 30/30 no navegador |
| 2 (tarefas 3-4) | `36cd9577` | busca do álbum lançado e o fim do silêncio quando a lista não carrega | 36/36 |
| 3 (tarefas 5-6) | `0cdcf8bc` | encarte editável, faixas novas, capa, chart lido sob demanda | 48/48 |
| 4 (tarefas 7-8) | `859a3f67` | folha "Confirmar alterações", `POST /api/gestao/album/substituir`, as 3 cenas nas auditorias | 46/46 |

**A regra que importa, e o porquê do comentário longo no módulo:** o encarte tem
três estados, não dois. `encartesFinais` devolve `undefined` quando ninguém
mexeu (a chave nem vai no corpo do POST — o servidor não toca na coluna) e `[]`
quando a pessoa apagou tudo (limpa a coluna). São opostos, e trocar um pelo
outro apaga encarte de álbum alheio. Hoje a tela manda o campo SEMPRE,
regravando as mesmas URLs — a divergência está registrada no código.

Divergências da 3b em relação à tela de hoje, todas de propósito: o título
acompanha o modo; o seletor vira radiogrupo acessível (hoje é `<div onClick>`);
o botão de tirar encarte tem 44 px (hoje 24); erro visível quando a lista ou o
perfil não carrega (hoje silêncio); o chart só é lido quando há faixa nova.

**Desperdício que a 3b criou e o conserto:** com os dois modos no mesmo
componente, `useNovoAlbum` rodava também no Substituir — duas leituras do chart
à toa. `RegistrarAlbum.tsx` foi extraído de `TelaNovoAlbum.tsx` (que virou um
hospedeiro de 79 linhas: título, seletor e o `?:` entre os dois modos), então o
hook só roda se o modo dele estiver montado. Medido: o Substituir caiu para a 1
leitura que a rota já fazia. A trava do material extra, criada na revisão da 3a
de manhã, pegou essa extração à tarde — era o trabalho dela; passou a apontar
para o arquivo novo.

**Catracas ao fim da construção:** `anterior-igual` 0 diferenças em 20
combinações; `gestao-novo-album.mjs` 400/400 nos dois temas; `tv-beta-auditoria`
61/61 nos dois temas nas 3 cenas novas; `contraste-nao-texto` 0 controle e 0
ícone nos dois temas; `bun test src/lib/gestao/` 102 pass; `original-intocado`
202 pass; `rota-sem-cena` e `unslop-detector` verdes; `cor-sem-token --conferir`
428 (2 abaixo da catraca de 430).

#### Revisão final da entrega 3b (18/12)

Uma revisão só, no fim, como o modo econômico pede. Ela confirmou o essencial
— as regras puras são fiéis ao `handleSubstituirAlbum` de hoje (mesmas
mensagens, mesma ordem, mesmos campos), o contrato dos três estados do encarte
bate com `gestaoController.ts:3252`, `novaCapaUrl: ""` é inofensivo para o
servidor, e a extração do `RegistrarAlbum.tsx` é mudança de lugar, não de
comportamento (conferida linha a linha) — e achou cinco coisas. Duas foram
consertadas no mesmo dia; três ficaram escritas, com o dono decidindo.

**Consertado 1 — as 160 verificações não existiam no repositório.** As medições
de cada grupo rodaram à mão, em scripts de rascunho, e ninguém conseguiria
reproduzi-las a partir do projeto — o contrário do que o CLAUDE.md manda. Viraram
`scripts/navegador/gestao-substituir-album.mjs` (as 77 chamadas de `checar()`
idênticas byte a byte às dos rascunhos, conferido por `diff`), com etapa na
esteira. O roteiro da 3a (`gestao-novo-album.mjs`) estava na mesma situação e
também ganhou a sua etapa: as entregas 1 e 2 puseram a delas, a 3a tinha ficado
de fora.

**Consertado 2 — trocar de modo apagava o que já tinha sido digitado.** Na tela
de hoje os dois formulários moram no mesmo componente, então ir ao outro modo e
voltar devolve tudo. Na 3b, com um componente por modo, quem tivesse preenchido
12 faixas e encostasse em "Substituir nos Charts" perdia o formulário inteiro,
sem aviso — e bastava uma seta do teclado com o seletor em foco. Conserto: os
DOIS modos ficam montados o tempo todo (o que está fora da tela desenha `null`,
e por isso guarda o preenchido), e cada um recebe `ativo`; `jaAtivou`, nos dois
hooks, libera as leituras na primeira vez que o modo aparece e nunca mais
desliga. Resolve de quebra o segundo achado da revisão (cada troca de modo
relia a planilha). Provado pelo grupo 5 do roteiro, 12 verificações por tema:
o título e a faixa voltam preenchidos, o álbum escolhido volta escolhido, e as
leituras são contadas **em relação à casca** — que, medida ali mesmo abrindo
`?tab=musica`, já lê `musicas-em-chart` e `meus-albuns` uma vez com nenhum dos
modos montado. (Escrevendo esse grupo eu repeti o aprendizado 65 e medi por
número absoluto: três falsas falhas.)

**Pendências escritas, para o dono decidir:**

- **O modo não sobrevive a sair da rota e voltar.** Dentro da tela ele persiste
  (o `?acao=` sumir da URL não mexe nele), mas quem abre o Substituir, navega
  para outra rota e volta cai no Registrar: o `?acao=` já não está na URL e o
  `modoInicial` volta ao padrão. O plano dizia que a 3b resolvia isso; resolve
  só a parte de dentro da tela. O comentário da rota passou a dizer a verdade.
- **Jogador sem id de login** vê "Você ainda não tem álbum lançado para
  substituir" em vez de um recado de erro — a mesma falha disfarçada que a
  entrega foi matar, por outro caminho. A revisão classificou como mínima.
- As cinco do levantamento continuam de pé (duplicata impeditiva, quantidade que
  apaga o preenchido, "Trocar" que não limpa, `toLowerCase` no filtro, leitura
  dupla de `user/me`).

#### A 3b está no main (18/12)

Juntada em `8454b1b1`, com o OK do dono ("sim") e com o main do dia já dentro
(os 7 commits da outra frente, que isentou na sonda de não-texto as bordas de
controle com rótulo legível). O merge não teve conflito. O único cruzamento era
a própria sonda, que mede as cenas desta entrega: rodada de novo, na versão
nova, nas 4 cenas do álbum — **0 controle e 0 ícone nos dois temas** (26 bordas
isentas). Os aprendizados 63–65 e a seção que o main acrescentou ficaram os
dois, sem renumerar nada: a outra frente escreveu seção, não item da lista.

### O painel de entrada da Gestão e os consertos que vieram da frente paralela (22/12)

De 17 a 21/12 uma segunda frente construiu a mesma entrega (vídeo, álbum e o
painel) num ramo próprio, sem saber desta. Quando as duas se encontraram, o
main já tinha as três telas pelas entregas 2, 3a e 3b, e por um caminho
diferente no álbum (um modo dentro da `TelaNovoAlbum`, e não duas telas). O dono
decidiu: **aproveitar do outro ramo só o que falta aqui**, sem reconciliar as
duas versões do álbum. Foi o que estes commits fizeram.

**O que entrou, e por quê:**

1. **Nova música: dois toques em "Publicar agora" mandavam 2 POSTs.** A trava
   era `if (enviando) return`, com ESTADO — e o estado só vale no render
   seguinte, então dois toques no mesmo instante leem o `false` antigo e a
   música era cadastrada duas vezes. Estava no ar desde 16/12. O vídeo e o álbum
   já usavam `travado = useRef(false)`; a Nova música ficou para trás. A
   verificação do roteiro que deveria pegar isso **não conseguia falhar**: eram
   dois `click()` em sequência e, depois do primeiro, a folha já tinha fechado.
   Agora são dois toques no mesmo instante, dentro do próprio botão.
2. **Regra 6 do detector** (interpolação que imprime "undefined" em texto
   visível) e os dois casos reais que ela existe para pegar, ambos no ar:
   "Fulano • Álbum undefined" numa faixa pendente sem álbum, e a frase do
   publicar que terminava em " · ." quando a faixa não tem álbum.
3. **O painel de entrada** (`TelaGestaoInicio.tsx`): `/empire-play/gestao` sem
   `tab` ainda caía na Gestão de hoje. Com ele veio a trava que o painel EXIGE
   (`lib/casca/telaGestao.ts`): ligar o painel sozinho **quebrava "Sincronizar
   letra"** — o atalho vai para `?acao=editar`, a rota tira o `?acao=` da URL
   depois de aplicá-lo, e aí o painel assumia e o editor nunca abria. O módulo
   separa "o que a URL pede" de "tem atalho do Criar em andamento". De quebra,
   fecha um buraco que já existia: `?tab=video&acao=editar` abria a tela nova de
   vídeo e engolia o editor (pela interface não dava para chegar lá — o Criar
   troca a busca inteira, então o `tab` cai —, só por URL digitada).
4. **"12 faixas hoje" e "Nova faixa #13"** no Substituir: a faixa nova de um
   álbum que já tem 12 é a #13, não a #1. O número sai de `Albuns!M`, que a
   resposta de `meus-albuns` **já lia** (nenhuma leitura de planilha a mais), e
   `numeroNovaFaixa` é o único jeito de calculá-lo — cabeçalho, placeholder,
   nome acessível, as quatro frases de validação e a barra de envio passam todos
   por ele. O `num` do POST continua 1, 2, 3…

**Medido (números fechados, com o main intocado como base):**

| | main intocado | com estes commits |
|---|---|---|
| `bun test` | 326 fail / 8 errors / 2442 testes | 326 fail / 8 errors / **2461** |
| `casca-beta` | 864/912 (48 falhas: 36 Criar, 12 Links diretos) | 864/912 (as mesmas 48) |
| `anterior-igual` | — | **0 diferenças em 20 combinações** |
| auditoria da cena nova `gestao-inicio` | não existia | **40 de 40** (5 tamanhos × 2 temas) |
| `catracas.sh` | saída 0 | saída 0 |

Roteiros: `gestao-nova-musica` 180, `gestao-novo-video` 398, `gestao-novo-album`
400, `gestao-substituir-album` 204 (eram 164) e `gestao-painel` 72 — todos 0
falha nos dois temas. Cada conserto tem a sua mutação: a trava do POST dá
"veio 2" nos dois temas; o painel sem a trava dá 8 FALHA(S); `numeroNovaFaixa`
devolvendo `num` dá 3 FALHA(S) (rótulo, placeholder e frase de erro).

**O que NÃO foi trazido, de propósito:** as duas telas separadas do álbum
(`TelaSubstituirAlbum`, `FaixaAlbumEditor`) — o main escolheu um modo dentro da
`TelaNovoAlbum`, e trocar isso seria desfazer o que já está no ar.

**Pendências escritas, para o dono decidir:**

- **`casca-beta` no main está em 864/912 (48 falhas).** No merge-base da outra
  frente eram 894/912 (18). As 30 a mais são das telas que entraram pelas
  entregas 2, 3a e 3b: o roteiro procura o título antigo da Gestão (`<h2>` "Nova
  Música") e as telas novas não o desenham. Não toquei: é expectativa do roteiro
  a atualizar, não defeito do app — mas, do jeito que está, essas 48 escondem
  qualquer falha nova que apareça ali.
- **A catraca `leituras-sem-faixa` conta o TEXTO, comentário incluído.** Um
  comentário meu citava a chamada de leitura entre crases e virou "leitura nova
  de aba inteira" (19 → 20). Reescrevi o comentário; a catraca continua cega
  para a diferença entre código e comentário.
- **A catraca `cor-sem-token` está gravada em 430 e o main mede 428** (medido
  também no main intocado, então não é desta frente): o arquivo gravado pede
  `--gravar`.

---

## As 48 falhas do `casca-beta` (22/12) — 39 eram do roteiro, 9 são do app

O `casca-beta` vinha acusando **48 falhas em 912** (e o main intocado dava o
mesmo número, com a mesma divisão: 36 em [Criar] e 12 em [Links diretos]), o
que deixava qualquer falha NOVA invisível no meio delas. Triagem caso a caso,
cada uma reproduzida no navegador antes de mexer — são 18 casos distintos
(× 3 larguras em [Criar], × 2 em [Links diretos]):

| Caso | Por quê | Quem estava errado |
|---|---|---|
| `musica`, `video`, 3× `album-*` ("tela certa"), links `?tab=musica` e `?tab=album&nome=` | `tituloForm` procura o `<h2>` da Gestão antiga; as telas novas não o desenham | roteiro → marca `data-tela` |
| 3× `album-*` ("sem erro no console") e o link `?tab=album&nome=` | faltavam mocks: `/api/gestao/musicas-em-chart`, `/api/gestao/meus-albuns`, `/api/user/me` — sem eles a tela mostra, com razão, o erro de leitura | roteiro (dados) |
| link `/empire-play/forum?tab=musicas&id=abc` | a tela nova lê o tópico por id (`/api/empire-play/forum/musicas/abc`), não a lista | roteiro (dados) |
| link `/social?postId=p1` | a folha de comentários é um `role=dialog` chamado "Comentários · N"; `heading` não existe mais | roteiro |
| link `/social?aba=News` e `Mais › noticia` | a News mudou de casa: o Social manda para a Imprensa (`/acervo?aba=News`, `replace`), de propósito | roteiro |
| `post` e `presave-nova` ("1 voltar") | as duas telas abrem uma CAMADA (`?novo=1`, `?aba=nova`): a 1ª volta fecha só ela, a 2ª sai da tela | roteiro → `voltas: 2` (ver correção abaixo) |
| `Mais › revista` | **defeito do app**: o item leva a `/acervo` sem aba e a Imprensa do Beta abre em News (na versão anterior, `/acervo` abria em Revistas) | app (consertado em 22/12) |

Depois: **[Criar] 224/233 + 9 pendências, [Links diretos] 45/45, 0 falha.**
A prova de que as asserções novas mordem: renomear `data-tela="novo-album"`
na tela faz o roteiro dar **9 FALHAS limpas** (os 3 itens do álbum × 3
larguras) e sair com código 1.

### Correção do mesmo dia (22/12): uma das "pendências" era erro de medição

Ao consertar as duas, a do voltar **não era defeito**. Eu tinha comparado só os
90 primeiros caracteres do texto da tela — que são o cabeçalho, igual com a
camada aberta ou fechada — e concluí que a 1ª volta não fazia nada. Medindo o
texto inteiro: em `?aba=nova` o formulário "Nova campanha de pre-save" some e
fica a lista ("Nenhuma campanha de pre-save ainda"); em `?novo=1` o composer
("LANÇAR HYPE / SELECIONE ONDE O HYPE VAI ROLAR") some e fica o Feed. Ou seja,
**a 1ª volta fecha a camada e a 2ª sai da tela** — exatamente a regra do
`CLAUDE.md`, e o mesmo que o item "letra" já declarava com `voltas: 2`.

Lição (vale para qualquer prova futura): **comparar texto por prefixo não prova
que a tela não mudou.** O que entrou no lugar: os itens de camada ganharam
`voltas: 2` e, melhor que contar voltas, um passo novo que **mede o passo do
meio** — depois da 1ª volta, a camada tem de estar fechada E a URL tem de ser
ainda a da tela (9 verificações novas: `post`, `presave-nova` e `letra` × 3
larguras). Contar voltas sozinho não morde: duas voltas chegam ao início mesmo
que a primeira não tenha feito nada. Mutação: pôr `voltas: 2` no "editar", que
não tem camada, dá 6 FALHAS limpas.

### O conserto do "Criar › Revista"

Uma linha em `src/lib/casca/criar.ts`: o destino passou de `rota("/acervo")`
para `rota("/acervo", { aba: "revistas" })`. O valor em minúsculo já era
previsto (`ANTIGOS` em `src/lib/social/imprensa.ts`, feito justamente para os
links antigos do Criar), e a versão anterior continua reconhecendo `revistas`
como sempre. Travado por um teste que vale para os próximos itens também:
**todo item do Criar que leva ao `/acervo` precisa dizer a aba**
(`scripts/casca-criar.test.ts`); sem o conserto ele falha.

### Pendências conhecidas (mecanismo novo do roteiro)

Os 3 casos que são defeito do app saem como **PENDENTE**, não FALHA, com o
motivo escrito na saída e na tabela; o código de saída volta a ser 0, então o
roteiro serve de catraca de novo e uma falha nova aparece sozinha. A lista
(`PENDENCIAS` no topo de `scripts/navegador/casca-beta.mjs`) **só pode
encolher**: quando um passo dali volta a passar, o roteiro avisa para tirar o
item ("PENDÊNCIAS QUE NÃO FALHARAM MAIS"). **Está vazia desde 22/12**, quando o
dono mandou consertar os dois casos:

1. ~~**Voltar que não volta**~~ — não era defeito (ver a correção acima): a
   camada fecha na 1ª volta. O roteiro é que pedia uma volta só.
2. **Criar › Revista cai em News** — consertado: o destino nunca teve
   `?aba=revistas` (funcionava porque `/acervo` abria em Revistas na versão
   anterior, e a Imprensa do Beta abre em News). O vizinho "Entrevista" já
   mandava `?aba=entrevistas`.

Depois dos dois: **[Criar] 242/242, 0 falha e 0 pendência** (9 verificações a
mais que antes).

### Pendência menor que ficou (não consertada, não pedida)

Quando a camada fecha, o `?novo=1` e o `?aba=nova` **continuam na URL** — quem
recarregar ou compartilhar esse endereço vê a camada abrir de novo. Não fere a
regra do voltar (a volta já faz um passo visível só) e não foi tocado.

---

## Entrega 4a, construída em 22–23/12: "Lançar Faixa de Álbum" (✅ no main em 23/12, com o OK do dono: "Juntar no main", merge `b4edf5e3`, publicada pelo Deploy Empire Hub)

No Beta, `/empire-play/gestao?acao=faixa-album` abre uma tela nova
(`src/components/Gestao/beta/TelaFaixaAlbum.tsx` + `useFaixaAlbum.ts` +
`src/lib/gestao/faixaAlbum.ts`), com os mesmos campos, opções e POST do modal de
hoje. A versão anterior continua abrindo o modal. O item "Sincronizar letra" do
Criar passou a abrir `/meus-lancamentos`. A entrega não mudou o backend.

### A trava de linha do servidor, que chegou no meio da construção

O main andou enquanto a tela era construída. O commit `2e615dc2` (22/12) pôs no
servidor a "trava de linha errada" (`backend/src/services/linhaCerta.ts`): quem
grava por número de linha diz qual faixa a tela mostrou, e sem isso o servidor
**recusa (409)**. O modal passou a mandar `titulo` e `codigoUnico`.

O main (`3b092616`) foi **juntado ao ramo** (nada foi para o main), e
`montarPayload` passou a mandar os dois, logo depois de `musicaRowIndex`, com os
mesmos valores do modal: os que vieram na lista. Código único vazio vai `""`
(o servidor confere pelo título) e nada é gravado em BD. Sem o conserto, todo
"Lançar faixa" do Beta responderia "Seu app está desatualizado". O git juntava
sem conflito no código, e quem acusou foi o teste de paridade com o modal.

### O que a entrega prova, e onde

| O quê | Onde |
|---|---|
| regras puras e corpo do POST | `src/lib/gestao/faixaAlbum.test.ts` |
| lista, passo 2, envio, confirmação e POST hoje × nova, nos dois temas | `scripts/navegador/gestao-faixa-album.mjs` (528 OK, 0 falha), na esteira |
| texto e alvo de toque das 5 cenas | `tv-beta-auditoria.mjs`: 101/101 no escuro e 101/101 no claro |
| borda e ícone das 5 cenas | `contraste-nao-texto.mjs`: 0 controle e 0 ícone nos dois temas (22 bordas de contêiner, isentas), nenhuma cena sem medir; 39/39 provas da sonda |
| itens do Criar | `casca-beta.mjs SO=criar`: 239/239 |
| versão anterior idêntica | `anterior-igual` em `/empire-play/gestao` e `?acao=faixa-album`, 390 e 1300 px, jogador e admin: 0 diferenças em 8, contra o main `3b092616` |
| catracas | todas passam menos a `original-intocado`, com 12 falhas herdadas do main (abaixo); `cor-sem-token` 428 |

As 5 cenas são `gestao-faixa-album`, `gestao-faixa-album-escolhida`,
`gestao-faixa-album-tipo`, `gestao-faixa-album-confirmar` e
`gestao-faixa-album-fim`. `TELAS=` compara o nome exato: só `gestao-faixa-album`
mede apenas a lista.

`gestao-faixa-album-fim` (acrescentada depois da revisão final) mede o fim do
passo 2: o rótulo "Letra" e o campo preenchido, os "Botões do tópico" e o botão
"Lançar faixa", com o editor de extras **recolhido** (a cena desliga Shop e
Info). Deitado (844×390 e 667×375) o conjunto não cabe: mede de "Info" até o
botão, **sem a letra**. O editor aberto (Shop, Info e Visual por dentro) continua
sem cena. Posta a rolagem no topo, a cena falha nas 5 vistas ("o fim do passo 2
… não está na janela"). O `contraste-nao-texto.mjs` só imprime "CENA NÃO MEDIDA"
e não reprova: conferir o `semMedir` do resumo.

`Gestao.tsx`, `LancarFaixaAlbumModal.tsx` e `FolhaPublicarFaixa.tsx` não foram
tocados pelo ramo (`git diff origin/main...HEAD` vazio nos três).

### Divergências de hoje, aprovadas no desenho

| # | A tela nova faz diferente |
|---|---|
| D1 | folha de confirmação antes de publicar, dizendo também que capa e que áudio vão |
| D2 | falha de leitura vira erro visível com "tentar de novo", nunca "nenhuma faixa" |
| D3 | alvos de 44 px no ✕, no tirar participante e nos botões |
| D4 | recarregar reabre a tela (a URL mantém o `?acao=faixa-album`) |
| D5 | do passo 2, o voltar leva à lista |
| D6 | avisa quando os botões do tópico não salvam (só nesta tela) |

### Acessibilidade (unslop)

O modal antigo tem 3 campos sem rótulo e 1 botão só-ícone sem nome. Os arquivos
novos entram com **0 e 0**, e o total do app não muda (108 e 51), porque o modal
fica para a versão anterior. Os 3 + 1 **saem do caminho Criar › Faixa de álbum,
mas não saem do alcance do Beta**: fechando o editor (`?acao=editar`) ou o
Performance Award (`?acao=performance`), o Beta mostra a Gestão antiga, com o
botão "Lançar Faixa de Álbum" que abre o modal (conferido no navegador, 390 px).

A regra 6 do detector (só relatório) aponta `TelaFaixaAlbum.tsx:206`,
`` `${e.artista} ${e.faixa?.titulo || ""}`.trim() ``; o título já tem o `|| ""`.

### Decisões do dono

1. **A barra lateral e o tutorial ainda abrem a lista antiga.**
   `src/components/Beta/NavBeta.tsx:420` e `src/lib/tutorial/atalhos.ts:24`
   apontam para `?acao=editar`; o "Sincronizar letra" do Criar abre
   `/meus-lancamentos`. O desenho só falava do item do Criar.
2. **O modal da versão anterior aberto por `?acao=faixa-album` fica carregando
   para sempre** (fixa o artista antes de o perfil chegar). Pelo botão da Gestão
   funciona. Vem do main.
3. **Voltar à lista durante o envio limpa a faixa escolhida**: se o envio falhar,
   arquivos e letra precisam ser refeitos. O passo 2 fica travado durante o
   envio, mas o voltar do celular ainda mostra a lista.
4. **`backend/src/controllers/userController.ts`** responde `success: true` com
   "Artista Independente" quando a leitura da planilha falha: falha silenciosa do
   perfil, que a tela não tem como distinguir.

### Falhas herdadas (nenhuma em código novo da 4a)

- Sugestões do `ArtistaParticipanteInput`: 40–41 px de altura, nos dois temas.
- Ajuda do `FocoSelect` ("País onde você quer focar este…"): 3,77:1 no escuro.
- `ExtraMaterialEditor`: bolinha branca crua sobre trilho verde, ≈2,5:1 nos dois
  temas (calculado, não medido: as sondas não medem `span` sem texto); 4 setas sem
  `aria-label`, uma acusada com caixa efetiva 43×44.
- Rótulo "Bloco N · Texto" (10 px): 3,84:1 no escuro.
- Borda do `ImageUploadSlot`: 1,3:1 claro / 1,32:1 escuro.
- Chave desligada do `ExtraMaterialEditor` (Shop, Info, Visual): a bolinha fica à
  **direita**, com cara de ligada (a 390 px, trilho de x=45 a 85 e bolinha de 67 a
  87). Nenhuma sonda acusa. Arquivo da versão anterior.
- `casca-1c SO=pendencias` já falhava antes da entrega: 9 FAIL pelo item "editar"
  com destino velho, e o roteiro morre por exceção no "Meus lançamentos" da barra
  (numa rodada completa nada depois roda). Numa cópia que contorna a morte
  aparecem mais: "Retroativo" procura texto do formulário antigo, falta o simulado
  do chart, e há outra exceção no "Post no Social estando em News".
- `bun test`, depois da junção: 2400 pass / 435 fail / 13 errors. No main sozinho
  (`3b092616`) são 2367 / 436 / 13, e **nenhuma falha é só do ramo** (lista
  comparada nome a nome; a única a mais no main é a do `criar.ts`). São falhas
  de ambiente.
- `catracas.sh` sai 1 só pela `original-intocado`: **12 falhas herdadas do main**
  (236 passam), em `CommentModal`, `EditModal`, `LancarFaixaAlbumModal`,
  `SyncStudioModal`, `MeuImperio`, `MidiaSocial`, `editorLancamento` (e o teste),
  `meusLancamentos` (e o teste), `lib/social/perfil` e
  `registro-album-pendente`. Nos 12, `git diff origin/main...HEAD` é vazio. São
  mudanças que entraram no main sem exceção escrita na catraca; o main sozinho
  tem essas 12 e mais a do `criar.ts`, que a exceção escrita neste ramo resolve.

### Dívida deixada de propósito

- `TelaNovaMusica.tsx` não foi migrado para `ListaOpcoes` nem para
  `CamposParticipantes.tsx` (só a tela nova usa o bloco extraído).
- `useNovaMusica.ts` (~linha 290) tem a mesma falha de "carregando" corrigida em
  `useFaixaAlbum.ts` (fica `false` enquanto o perfil carrega).
- A regra do `?acao=` vive em dois lugares (`src/lib/casca/telaGestao.ts` e a
  guarda da rota).
- A rota não espera `versaoConhecida`.
- Não há cena para a folha do foco nem para a de tipo de música.
- Nome de arquivo de áudio longo apareceria com "…" (a cena usa nome curto).
- Sonda `contraste-nao-texto.mjs`: elemento com `pointer-events:none` por cima do
  véu sai da conta sem aviso (o único caso visto no `src` é o véu de carregamento
  de `src/routes/__root.tsx`, que só tem a logo).
- `casca-1c`: o bloco novo da faixa de álbum abre a tela a partir de `/`; o antigo
  abria de dentro da Gestão.
- `casca-beta`: o item "editar" do Criar ainda confere a tela pelo texto "MEUS
  LANÇAMENTOS", que no computador também está na barra lateral (só a URL o
  protege). O "Sincronizar letra" já usa a marca da tela.
