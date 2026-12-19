# Fase 8, entrega 2 — vídeo, álbum e o painel de entrada da Gestão no Beta

Data: 17/12/2026 · Estado: desenho, aguardando o OK do dono
Projeto: `docs/superpowers/projetos/telas-antigas-no-beta.md`
Entrega anterior: `docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md`

---

## 1. Por que

A entrega 1 pôs `/empire-play/gestao?tab=musica` no Beta com tela nova. Os
**não-objetivos** dela (seção 2) são o escopo desta: as abas **vídeo** e **álbum** e o
**painel de entrada** (`/empire-play/gestao` sem `?tab=`). Os três continuam mostrando a
`Gestao.tsx` de hoje, que no modo claro fica ilegível (62 cores cruas; título branco em
fundo branco, `<select>` cinza com texto branco dentro).

E a entrega 1 deixou um buraco que só o painel fecha:

> **Os quadrados do painel não navegam.** "Nova Música", "Novo Vídeo" e "Novo Álbum" fazem
> `setActiveTab(...)` + `setShowLanding(false)` (`Gestao.tsx:1710-1718`) — sem tocar na URL.
> O desvio da rota só olha `?tab=`. Então, hoje, no Beta:
>
> - Criar › "Nova música" → `?tab=musica` → **tela nova**
> - Meu Império › "Meus Spotlight Banners" → painel → quadrado "Nova Música" → **tela antiga**
>
> Mesma porta, duas telas. O painel não é "mais um passo": é o que termina a entrega 1.

## 2. O que esta entrega faz

**Quatro telas novas do Beta**, com os mesmos campos, a mesma ordem e as mesmas regras de
jogo das de hoje, vestidas com as peças do Beta e funcionando nos dois temas:

| Tela nova | Abre em | Hoje é |
|---|---|---|
| **Novo vídeo** | `?tab=video` | aba "Vídeos" da `Gestao.tsx` |
| **Novo álbum** | `?tab=album` e `?tab=album&acao=retroativo` | aba "Álbuns", objetivo "Registrar" |
| **Substituir nos Charts** | `?tab=album&acao=substituir` | aba "Álbuns", objetivo "Substituir" |
| **Início da Gestão** (painel) | `/empire-play/gestao`, sem `tab` e sem `acao` | o painel de `showLanding` |

A versão anterior continua vendo exatamente a tela de hoje, nas quatro.

### Objetivos

1. O jogador do Beta cadastra vídeo e álbum, e completa um álbum já lançado, sem encontrar
   texto invisível nem campo ilegível, nos dois temas.
2. **Nenhuma regra do jogo muda**: os mesmos campos, as mesmas validações, o mesmo payload
   para os mesmos endpoints, o mesmo duplo aviso do vídeo.
3. **Nenhuma porta fica dupla e nenhum item fica sem destino**: os três botões do submenu
   "Novo álbum" do Criar passam a abrir tela nova; o item "Meus Spotlight Banners" do Meu
   Império continua caindo no painel, agora redesenhado; os quadrados do painel param de
   abrir a tela velha.
4. As quatro telas entram nas auditorias no mesmo commit, com uma cena por folha
   (aprendizado 50).
5. O que o jogador do Beta encontra de **campo sem nome e botão só-ícone sem nome** passa a
   ser medido no navegador, com número antes e depois (seção 8).

### Não-objetivos (ficam para passos seguintes da fase 8)

- `GestaoPreSave` (2.043 linhas), `/empire-play/gestao/album-antigo` (517), `PlaylistEditor`
  (417), `/album/$id/editar` (400) e os três `/acoes/*`.
- As áreas de Premiações, Ponto, Turnês e Market.
- Os `?acao=` que **não** têm aba: `editar`, `faixa-album`, `performance`, `banners`,
  `empiretv`. São modais que moram dentro da `Gestao.tsx` e continuam nela.

### Anti-objetivos (o que faria desta entrega um fracasso mesmo "funcionando")

- Mexer em `Gestao.tsx`. É compartilhada com a versão anterior, que continua no ar.
- Mudar o que o jogo aceita: tirar um campo, trocar a ordem das opções, afrouxar uma
  validação, mudar o payload, escrever numa coluna nova de planilha.
- A versão anterior sair diferente em um pixel que seja.
- Consertar as falhas de contraste do app ESCURO (decisão do dono em 13/12) ou encostar em
  qualquer coisa do projeto "aposentar a versão anterior".

## 3. Limites que o desenho tem de respeitar

| Limite | Consequência |
|---|---|
| `Gestao.tsx` é do app original e a catraca `original-intocado` só deixa trocar cor por token ali | As telas novas são arquivos novos. Nada de extrair lógica de dentro do arquivo antigo: o que for compartilhado é copiado para `src/lib/gestao/` ou já existe em `src/lib/`. |
| A rota `empire-play.gestao.index.tsx` também é do app original | Ela **já tem** exceção escrita em `EXCECOES`, da entrega 1. O texto diz "só vale no Beta com `?tab=musica` e sem `?acao=`" e precisa ser **reescrito** para o desvio novo. Ver seção 6. |
| `anterior-igual` compara `/empire-play/*` byte a byte e por pixel | A versão anterior tem de sair idêntica. O desvio é um `if` só; o ramo anterior renderiza `<Gestao>` com as mesmas props. |
| Em `EDIÇÃO CHARTS` o app só grava de A até Q, e o Código único em BD nunca | **Quem grava é o backend, e esta entrega não o toca.** As telas novas só fazem `POST` nos mesmos endpoints, com o mesmo corpo. A seção 7 é a prova do que cada endpoint escreve hoje. |
| Regra permanente dos dois temas | Nenhuma cor crua nas telas novas; só tokens. Cenas novas nas auditorias no mesmo commit. |
| Regra permanente das barras de abas | Nada de `grid-cols-N` com texto cortado; fileira rolável onde precisar (o painel usa `ScrollRow`). |
| Regra permanente do voltar | Toda folha usa `useHistoryOverlay` (vem dentro da `Folha` do Beta). |

## 4. Caminhos considerados

Para **vídeo** e para o **painel** não há escolha arquitetural de verdade: vídeo repete o
molde da entrega 1, e o painel é uma tela só. Onde havia escolha era o **álbum**, porque o
submenu "Novo álbum" do Criar tem três botões e dois carregam `?acao=`.

**(A) Uma tela de álbum, com os dois objetivos dentro** (Registrar / Substituir), como hoje.
*Descartado pelo dono:* é a forma que fez a `Gestao.tsx` chegar a 3.444 linhas; um arquivo
grande com dois formulários, dois endpoints e uma cena só.

**(B) Duas telas, uma por trabalho.** "Novo álbum" (registrar, com o retroativo como campo) e
"Substituir nos Charts" (completar um álbum já lançado) são telas separadas, cada uma com o
seu roteiro e as suas cenas. **Escolhido pelo dono em 17/12.** Mesmo total de código que (A),
partido em dois arquivos menores e testáveis; os três botões do Criar ficam cobertos.

**(C) Regra da entrega 1 ao pé da letra:** só `?tab=album` sem `acao` ganha tela nova.
*Descartado:* deixaria 2 dos 3 botões do Criar caindo na tela ilegível no claro, e o
retroativo é um campo de data — não merece ficar para trás.

Para o **painel**, os caminhos oferecidos e a escolha:

**(P1) Painel enxuto** — os dois blocos que o dono mandou preservar, mais uma fileira rolável
com os 3 destinos que navegam de verdade. **Escolhido pelo dono em 17/12.**
**(P2)** Só os dois blocos, sem atalho: *descartado*, deixa sem saída quem chega pela página
do artista (`/empire-play/gestao?nome=X`, `artistas.$nome.index.tsx:679`).
**(P3)** Manter os 9 quadrados, agora navegando: *descartado*, é a porta dupla que o dono não
quer (8 dos 9 repetem o Criar).

## 5. Como as telas ficam

Mesmo endereço, mesmo conteúdo, roupa do Beta. Campo de texto continua campo de texto; o que
vira folha é **escolha** — é onde o `<select>` nativo é pior no celular.

### 5.1 Novo vídeo (`?tab=video`)

```
┌─────────────────────────────────────┐
│ ←   Novo vídeo                      │
├─────────────────────────────────────┤
│ O VÍDEO                             │
│  Artista responsável   Taylor Swift ›│  folha quando há mais de um
│  Título                             │
│  [ Ex: Entrevista Exclusiva        ]│
│  Só o título — o artista já vem do  │  a mesma ajuda "certo/errado"
│  campo acima.                       │
│  Categoria             Music Video ›│  folha (13 opções)
│  Data real de lançamento    definir ›│ opcional (era "Material Antigo")
├─────────────────────────────────────┤
│ NA EMPIRE TV                        │  só em Music Video, Comercial
│  [ ] Lançar num programa da semana  │  e Performance
│  Data do programa          definir ›│  só com a caixa marcada
├─────────────────────────────────────┤
│ MÚSICA VINCULADA  (1 obrigatória)   │  rótulo muda com a categoria
│  • Taylor Swift - Anti-Hero      🗑 │  e com a caixa acima
│  + Escolher música                 ›│  folha com busca no catálogo
├─────────────────────────────────────┤
│ QUEM PARTICIPA                      │
│  [ Artista participante #2       ]🗑│  igual hoje
│  + Adicionar participante           │
├─────────────────────────────────────┤
│ ARQUIVOS                            │
│  [capa]  Escolher capa              │
│  Link do vídeo (YouTube / Drive)    │
│  [ Cole o link…                    ]│
│  ou  Enviar arquivo                 │
│  ▓▓▓▓▓▓░░░░ 62%                     │  FaixaEnvio, pct de uploadVideoDireto
├─────────────────────────────────────┤
│ EXTRAS                              │
│  Descrição (opcional)  [         ]  │
├─────────────────────────────────────┤
│        [ Publicar vídeo ]           │
└─────────────────────────────────────┘
```

Ao tocar em Publicar abre o **duplo aviso de hoje**, como `Folha`: o mesmo resumo (artista,
título, categoria, músicas vinculadas, participantes, programa da Empire TV quando houver) e
os mesmos dois avisos, palavra por palavra:

- com programa: *"Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o
  Admin da Empire TV liberar o tópico, mantendo sua autoria."*
- categoria que não é Music Video: *"Categoria "X" NÃO conta pontos no chart do YouTube — só
  a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e
  troque a categoria."*

**Validações, as mesmas de `handleSubmitVideo`:** artista obrigatório; título obrigatório; sem
o programa da Empire TV, pelo menos 1 música vinculada e no máximo 1 se a categoria for Music
Video (até 3 nas outras); com data real preenchida, ela é obrigatória; com o programa
marcado, a data do programa é obrigatória.

**Envio:** a capa vai pelo caminho de hoje (`/api/gestao/upload`, pasta `video`); o arquivo de
vídeo vai **direto do navegador para o Drive** (`uploadVideoDireto`), que já devolve a
porcentagem — é ela que alimenta a `FaixaEnvio`. Se o cadastro falhar depois do upload, o
arquivo é descartado, como hoje (`descartarVideoEnviado`).

### 5.2 Novo álbum (`?tab=album`, e `?acao=retroativo`)

```
┌─────────────────────────────────────┐
│ ←   Novo álbum                      │
├─────────────────────────────────────┤
│ O ÁLBUM                             │
│  Artista do álbum      Taylor Swift ›│
│  Título                             │
│  [ Ex: Midnights                   ]│
│  Tipo                       Álbum ›  │  folha (EP, Álbum, Deluxe, Ed. Especial)
│  Data real de lançamento   definir › │  o "Retroativo" de hoje, como campo
├─────────────────────────────────────┤
│ FAIXAS                     ( 12 )   │
│  [ − ]  12  [ + ]                   │  o mesmo stepper (1 a 30)
│  Álbum com mais de um disco: marque │  só em Deluxe / Edição Especial
│  o disco de cada faixa.             │
│  ┌─ Faixa #1 ──────────────── ⌄ ─┐  │  cada faixa abre e fecha
│  │ ( ) Inédita   ( ) Já lançada  │  │
│  │ Título      [ Lavender Haze ] │  │
│  │ Tipo de single  LEAD SINGLE ›  │  │
│  │ Tipo de música         SOLO ›  │  │
│  │ Áudio   [ link ]  ou  arquivo │  │
│  │ Participantes            + 1  │  │
│  │ Letra (opcional)   [        ] │  │
│  │ [x] Abrir tópico agora        │  │
│  │ Foco do lançamento   Global › │  │  só quando a faixa sai como single
│  │ Disco                     1 › │  │  só em multidisco
│  └───────────────────────────────┘  │
├─────────────────────────────────────┤
│ ARQUIVOS                            │
│  [capa]  Escolher capa              │
│  ou cole o link da capa  [        ] │
│  Encartes             3 escolhidos  │
├─────────────────────────────────────┤
│ EXTRAS                              │
│  Botões do tópico   Shop/Info/Visual│  ExtraMaterialEditor, como hoje
├─────────────────────────────────────┤
│        [ Publicar álbum ]           │
│  Quer acrescentar faixas a um álbum │  a saída que o seletor de hoje dava
│  que já lançou? → Substituir nos    │
│  Charts                             │
└─────────────────────────────────────┘
```

**Álbum publica direto, sem duplo aviso — é como é hoje** (o duplo aviso existe só em música e
vídeo). Mantido por fidelidade; acrescentá-lo seria mudar o jogo.

**Validações, as mesmas de `handleSubmitAlbum`:** artista e título obrigatórios; com data real
preenchida, ela é obrigatória; por faixa — título (ou música existente escolhida), e, sendo
inédita, link de áudio **ou** arquivo; faixa que sai como single agora precisa de foco
(`faixaExigeFoco`, que o retroativo desliga).

**Depois de publicar, o que hoje acontece e continua acontecendo:** o foco de cada faixa que
saiu como single é gravado num segundo passo, com o Código único que o backend devolve
(`salvarFocosFaixas`), e o aviso de faixas que faltaram (`faixasIneditasEsperadas` menos
`faixasIneditasGravadas`) aparece junto do sucesso.

### 5.3 Substituir nos Charts (`?tab=album&acao=substituir`)

```
┌─────────────────────────────────────┐
│ ←   Substituir nos Charts           │
├─────────────────────────────────────┤
│ QUAL ÁLBUM                          │
│  [ Busque o álbum já lançado…      ]│
│  • Taylor Swift - Midnights      ✓  │
│  12 faixas hoje                     │
├─────────────────────────────────────┤
│ FAIXAS NOVAS                ( 2 )   │
│  [ − ]  2  [ + ]                    │
│  ┌─ Nova faixa #13 ───────────────┐ │  mesmo editor de faixa da 5.2
│  └────────────────────────────────┘ │
├─────────────────────────────────────┤
│ TROCAR ARQUIVOS (opcional)          │
│  [capa]  Nova capa                  │
│  ou cole o link da nova capa        │
│  Encarte atual: 2 páginas           │
│  Novo encarte         + escolher    │
├─────────────────────────────────────┤
│      [ Substituir no álbum ]        │
└─────────────────────────────────────┘
```

**Validações, as mesmas de `handleSubstituirAlbum`:** álbum escolhido obrigatório; cada nova
faixa com as mesmas regras de título e áudio da 5.2.

### 5.4 Início da Gestão (`/empire-play/gestao`, sem `tab` e sem `acao`)

```
┌─────────────────────────────────────┐
│  Gestão          Editar meus lanç. ›│  → /meus-lancamentos (tela do Beta)
├─────────────────────────────────────┤
│  ⚠ 2 artistas seus estão sem        │  AvisoPerfilArtistas — PRESERVADO
│    nacionalidade ou estilo no perfil│
├─────────────────────────────────────┤
│  [Nova música][Novo vídeo][Novo álb…│  ScrollRow; rola de lado
├─────────────────────────────────────┤
│  MEUS SPOTLIGHT BANNERS             │  MeusSpotlightBanners — PRESERVADO
│  ┌──────┐ ┌──────┐                  │  (destino do item do Meu Império)
│  │banner│ │banner│                  │
│  └──────┘ └──────┘                  │
└─────────────────────────────────────┘
```

Os três atalhos **navegam** (`?tab=musica|video|album`) e carregam o `?nome=` adiante quando
ele veio na URL, para quem chega pela página do artista achar o artista já preenchido.

**Os 9 quadrados de hoje, e para onde cada um foi:**

| Quadrado de hoje | No Beta, agora |
|---|---|
| Nova Música · Novo Vídeo · Novo Álbum | os 3 atalhos da fileira (e o Criar, que já os tinha) |
| Material Antigo | virou o campo "Data real de lançamento" nas três telas novas |
| Sincronizar Letra | Criar › "Sincronizar letra" (`?acao=editar`) |
| Lançar Faixa de Álbum | Criar › "Faixa de álbum" (`?acao=faixa-album`) |
| Performance Award (quando há pendente) | Criar › "Performance Award", e o item de "Pra fazer" do Início |
| Banners (admin) | Criar › "Banners" (`?acao=banners`) |
| Empire TV (admin) | Criar › "Grade da TV" e "Painel do catálogo" (`?acao=empiretv`) |
| botão "Editar meus materiais" | "Editar meus lançamentos", que no Beta é `/meus-lancamentos` |

Nenhum destino se perde, e nenhuma porta fica dupla.

### 5.5 Peças que as telas usam (todas já existem e já são auditadas)

| Peça | Onde | Para quê |
|---|---|---|
| `Grupo`, `LinhaCampo`, `Secao`, `CAMPO_EDITOR`, `AREA_EDITOR`, `BOTAO_PRI`, `BOTAO_SEC`, `Mensagem` | `components/Lancamento/beta/PecasEditor.tsx` | seções, linhas "rótulo · valor · ›" e campos |
| `Folha` (`movimento="beta"`) | `components/Beta/Folha.tsx` | cada escolha e o duplo aviso do vídeo |
| `FaixaEnvio` | `components/Beta/FaixaEnvio.tsx` | capa, áudio e vídeo com porcentagem real |
| `ScrollRow` | fundações do Beta | a fileira de atalhos do painel |
| `TituloTela` | `components/Catalogo/beta/pecas` | o cabeçalho das quatro telas |
| `ArtistaParticipanteInput`, `ExtraMaterialEditor`, `FocoSelect` | app original, importados sem alteração | participantes, botões do tópico e foco |
| `AvisoPerfilArtistas`, `MeusSpotlightBanners` | app original, importados sem alteração | os dois blocos preservados do painel |
| `LoadErrorState` | `components/LoadErrorState` | falha de leitura do perfil / catálogo |

## 6. Como o desvio funciona

Na rota `src/routes/empire-play.gestao.index.tsx`, **uma linha**, depois de todos os hooks:

- Beta, `?tab=musica`, sem `?acao=` → `TelaNovaMusica` (entrega 1)
- Beta, `?tab=video`, sem `?acao=` → `TelaNovoVideo`
- Beta, `?tab=album`, sem `?acao=` ou com `?acao=retroativo` → `TelaNovoAlbum`
- Beta, `?tab=album&acao=substituir` → `TelaSubstituirAlbum`
- Beta, sem `tab` e sem `acao` → `TelaGestaoInicio`
- **Qualquer outro caso** (versão anterior; `?acao=editar|faixa-album|performance|banners|empiretv`)
  → `<Gestao …/>` exatamente como hoje, com as mesmas props

Continua sem `DesvioCatalogo` e sem navegação: a URL é a mesma, só o componente muda.

### O `?acao=` que some da URL — e por que ele passa a ficar

A rota tem um efeito que **tira o `?acao=` da URL depois de aplicado**, para que recarregar não
reabra nada. Ele existe por causa dos **modais que moram dentro da `Gestao.tsx`**: `?acao=editar`
abre o editor, e recarregar com o parâmetro ainda lá o reabriria em laço.

Com duas telas de álbum isso vira um defeito: a rota decide o componente a cada render, então
`?tab=album&acao=substituir` → o efeito tira o `acao` → a rota passa a devolver `TelaNovoAlbum`
e **a tela troca sozinha debaixo do jogador**. Guardar o modo numa `ref` resolveria, mas põe
mais lógica na rota, que é justamente o arquivo em exceção.

**A escolha é mais simples: o efeito só tira o `?acao=` quando quem está na tela é a
`Gestao.tsx`.** A rota passa a calcular, uma vez, qual tela nova o caso pede (ou nenhuma), e:

- há tela nova → o `?acao=` **fica** na URL. É estado de tela, não de modal: recarregar
  "Substituir nos Charts" tem de trazer "Substituir nos Charts" de volta, e recarregar o
  retroativo tem de trazer o retroativo. É o comportamento certo, não um efeito colateral.
- não há tela nova (`editar`, `faixa-album`, `performance`, `banners`, `empiretv`, ou a versão
  anterior) → o efeito roda exatamente como hoje, sem uma vírgula de diferença.

Isso cabe na mesma exceção da rota e entra no motivo escrito. O `?acao=` sem `?tab=album` (que
o Criar nunca manda) continua caindo na `Gestao.tsx`, e continua sendo tirado da URL.

**A exceção na catraca** `scripts/original-intocado.test.ts` já existe para esta rota, da
entrega 1. O texto atual diz que o desvio "só vale no Beta com `?tab=musica` e sem `?acao=`" e
passa a dizer o que está acima. É reescrita de motivo, não exceção nova — o mecanismo o dono já
aprovou na fase 7 e na entrega 1. **O texto novo vai ao dono antes de ser escrito.**

## 7. O que cada tela escreve (prova de que nada muda)

Nenhuma tela escreve em planilha: as quatro só fazem `POST`. Quem escreve é o backend, que
esta entrega **não toca**. A tabela é o levantamento de hoje, para que a catraca de fidelidade
dos testes possa comparar o corpo enviado campo a campo.

| Tela | Endpoint | Planilha · aba | Colunas |
|---|---|---|---|
| Novo vídeo | `POST /api/gestao/video` | principal · `Music Videos` | `A:T`, depois `U` com o Código único **lido** de `EDIÇÃO CHARTS` pela música vinculada |
| | | principal · `Pontos` | `N` e `O`, só quando a categoria é "Music Video" |
| | | `EDIÇÃO CHARTS` | **só leitura** |
| Novo vídeo, com programa | `POST /api/gestao/video-empire-tv-pendente` | fila de pendentes | o Admin publica depois, pelo mesmo `criarVideoNoCatalogo` |
| Novo álbum | `POST /api/gestao/album` | principal · `Albuns` | `A:K`, depois `L` (código) e `M` (tracklist JSON) |
| | | edicaoCharts · `EDIÇÃO CHARTS ÁLBUMS` | `A:R`, **inclusive R** — ali o Código único (`EMPALBM###`) é gerado pelo app, não por fórmula |
| | | por faixa inédita: principal · `Musicas` | `A:X`, depois `Z` (Código único) |
| | | por faixa inédita: edicaoCharts · `EDIÇÃO CHARTS` | **`A:Q`** — nunca além, nunca BD |
| Substituir nos Charts | `POST /api/gestao/album/substituir` | as mesmas de "Novo álbum" | as mesmas |
| Início da Gestão | nenhum (só lê perfil e banners) | — | — |

**A regra "só de A até Q, BD nunca" é da aba `EDIÇÃO CHARTS`** (músicas), e o backend a
respeita (`gestaoController.ts:266`, range `A{linha}:Q{linha}`). `EDIÇÃO CHARTS ÁLBUMS` é
**outra aba**, onde o app grava a coluna R de propósito (`gestaoController.ts:3425-3448`).

### Onde fica a "fonte da verdade" do corpo do POST

A catraca de fidelidade é a mesma que a entrega 1 usou, em dois lugares que se cobrem:

1. **Teste puro** (`bun test`): a função que monta o payload vive em `src/lib/gestao/`, e o
   teste a compara com um objeto esperado **escrito à mão a partir da leitura da tela de hoje**
   (`Gestao.tsx:1283-1296` para vídeo, `1434-1463` para álbum, `1600-1640` para substituir),
   com o número da linha no comentário. É assim que `novaMusica.test.ts` faz hoje
   ("o payload leva o título já limpo e o nome completo", "material antigo manda a data; sem
   data, o campo nem vai").
2. **Roteiro de navegador**: intercepta o `POST` de verdade, guarda o corpo e compara **campo a
   campo** com o esperado, acusando quais chaves diferem — é a cena 2 de
   `gestao-nova-musica.mjs:415-438`. "Igual" quer dizer: mesmas chaves presentes (campo
   ausente é diferente de campo vazio) e mesmo valor em cada uma; `nomeJogador` e `jogadorId`
   ficam de fora da comparação porque dependem do perfil carregado.

Extrair as funções de dentro da `Gestao.tsx` **não é opção** (catraca `original-intocado`): o
que se compara é a cópia nova contra a leitura escrita do original, e os dois lugares acima são
o que impede a cópia de divergir sem ninguém ver.

### Leituras: nenhuma nova

> **Emenda de 18/12 (pedido do dono; o texto abaixo fica como foi aprovado).** "Nenhuma leitura
> nova" deixou de valer em UM ponto: `meus-albuns` passou a devolver `faixas` (de `Albuns!M`, que já
> lia — custo zero no caso normal) e, sem tracklist em `M`, a tela "Substituir nos Charts" busca em
> `/api/gestao/album-faixas` (2 leituras, endpoint que já existia). Motivo, custo e limite conhecido:
> `docs/superpowers/projetos/telas-antigas-no-beta.md`, seção "Entrega 2", parágrafo "Backend".

As telas novas leem exatamente o que a `Gestao.tsx` lê hoje, pelos mesmos endpoints, e nada
mais — não há leitura nova entrando na conta do plano gratuito:

| Para quê | Endpoint |
|---|---|
| perfil e artistas do jogador | o mesmo que `useNovaMusica` já usa |
| buscar música para vincular ao vídeo, e a música de referência | `GET /api/gestao/musicas-em-chart` |
| buscar o álbum a substituir, e quantas faixas ele tem hoje | `GET /api/gestao/meus-albuns` |
| encarte atual do álbum escolhido | o mesmo campo que já vem em `meus-albuns` |
| banners do painel | o que `MeusSpotlightBanners` já busca sozinho |

## 8. Acessibilidade: a medida que nasce aqui

O detector (`scripts/unslop-detector.ts`) conta **por arquivo**, e `Gestao.tsx` (16 campos sem
rótulo, 3 botões só-ícone sem nome) continua no disco porque a versão anterior a mostra.
**O total do detector não vai cair nesta entrega** — hoje são 108 campos e 51 botões, e assim
ficam. Dizer o contrário seria mentir com um número.

O que cai é o que o **jogador do Beta** encontra, e é isso que passa a ser medido:

- **`scripts/navegador/nomes-acessiveis.mjs`** (novo): abre cada cena de `cenas-beta.mjs` e
  conta, no que está desenhado na tela, campo (`input`, `textarea`, `select`) sem nome
  acessível e botão só-ícone sem nome acessível. Nome acessível = `<label for>`, `aria-label`,
  `aria-labelledby`, `<label>` em volta ou texto visível dentro do botão.
- Roda como **etapa própria** em `scripts/conferir-tv.sh`, com número próprio. **Não entra em
  `tv-beta-auditoria`**, de propósito: a linha de base que o dono acompanha (1.848 vereditos)
  não pode mudar de tamanho de novo no meio da fase.
- As quatro telas novas entram nos seus roteiros com a mesma conferência como reprovação
  dura: **0 e 0**.

Assim o "antes e depois" sai de graça em toda tela nova do Beta, desta entrega em diante —
é o aprendizado 2 de "Economia e melhoria contínua": o que uma revisão achou à mão vira
checagem automática.

**Número de hoje (17/12, antes de qualquer tela nova):** 14 campos sem nome e 8 botões só-ícone
sem nome em 11 cenas (de 88), medido com `node scripts/navegador/nomes-acessiveis.mjs` (390 px, admin).

## 9. Regra 6 do detector e o "Álbum undefined"

Pedido do dono (projeto, seção 7). Entra nesta entrega:

1. **Regra 6** em `scripts/unslop-detector.ts`: interpolação que pode imprimir `undefined` ou
   `null` em texto visível. Com os testes dos **dois lados** (pega o padrão de verdade, não
   acusa quem trata certo), como manda o aprendizado 42 — é por isso que o detector tem 33
   testes.
2. Os 2 lugares conhecidos: `src/components/Lancamento/beta/MeusLancamentos.tsx:175`
   (``apoio={`${artista} • Álbum ${f.album}`}``) e
   `src/components/Lancamento/beta/FolhaPublicarFaixa.tsx:94` (`{faixa?.album}`). **Os dois são
   arquivos do Beta** (`/beta/` no caminho), então não precisam de exceção na catraca.
3. O que a regra 6 achar **além** desses dois vira lista para o dono decidir, não conserto
   automático — consertar fora do escopo é o que ele já recusou em 15/12.

## 10. O que fica a cargo de quem constrói

- Onde os arquivos moram: `src/components/Gestao/beta/` (a pasta da entrega 1), com as regras
  de jogo em `src/lib/gestao/`, no molde de `novaMusica.ts` + `novaMusica.test.ts`.
  Nomes propostos: `TelaNovoVideo.tsx` + `useNovoVideo.ts`, `TelaNovoAlbum.tsx` +
  `useNovoAlbum.ts`, `TelaSubstituirAlbum.tsx` + `useSubstituirAlbum.ts`,
  `TelaGestaoInicio.tsx`, e a peça de faixa `FaixaAlbumEditor.tsx` (compartilhada pelas duas
  telas de álbum); libs `novoVideo.ts` e `novoAlbum.ts`.
- Quais escolhas viram folha e quais ficam no corpo da tela, dentro do princípio da seção 5
  (escolha → folha; texto livre → campo).
- Como a faixa de álbum abre e fecha (sanfona, folha por faixa ou lista aberta), desde que
  todos os campos de hoje estejam lá e o alvo de toque seja ≥ 44 px.
- Os textos de ajuda e de erro são os de hoje, palavra por palavra, salvo onde a seção 5
  mostra outro.
- A ordem interna de cada seção, desde que a ordem das seções seja a de hoje.

**Decisões menores já tomadas** (para o construtor não ter de escolher):

- As telas novas recebem `artistaInicial` (do `?nome=`) e, no álbum, `acaoInicial` — lido **só
  ao montar**, como `TelaNovaMusica` faz. **Trocar o `?nome=` não zera um formulário já
  preenchido**: é o comportamento da entrega 1 e perder o que o jogador digitou seria pior.
- `?nome=` **sem** `?tab=` (quem chega pela página do artista) abre o **painel**, como hoje; os
  três atalhos dele levam o `?nome=` adiante.
- A medida "de hoje" da acessibilidade (seção 8) é tirada sobre as cenas de `cenas-beta.mjs`
  **como estão antes desta entrega**, para o "depois" ser comparável.

## 11. Como se prova que ficou certo

Tudo no mesmo commit da tela a que pertence:

1. **`anterior-igual`** em `/empire-play/gestao` e `?tab=musica|video|album`, com e sem
   `?acao=substituir|retroativo`, nas duas versões — **0 diferenças**, byte a byte e por pixel.
2. **Cenas novas em `scripts/navegador/cenas-beta.mjs`**, uma por folha (aprendizado 50): a
   tela, cada folha de escolha, o duplo aviso do vídeo, uma faixa de álbum aberta. Entram
   automaticamente em `tv-beta-auditoria`, `contraste-nao-texto` e `tema.mjs`.
3. **`cor-sem-token.ts --conferir`**: as telas novas entram com **0** cores cruas; o número de
   `Gestao.tsx` não muda (ninguém encostou nele).
4. **`nomes-acessiveis.mjs`**: 0 campo sem nome e 0 botão só-ícone sem nome nas telas novas, e
   o número do Beta inteiro antes e depois (seção 8).
5. **Testes puros** (`bun test`) em `novoVideo.ts` e `novoAlbum.ts`: as validações, os rótulos
   que mudam com a categoria, o `faixaExigeFoco`, a numeração por disco
   (`recalcularOrdemPorDisco`) e, sobretudo, **o corpo do POST igual ao da tela de hoje para a
   mesma entrada** — é a catraca de fidelidade.
6. **Roteiros novos** `gestao-novo-video.mjs`, `gestao-novo-album.mjs` e `gestao-painel.mjs`,
   cada um no molde dos 178 passos de `gestao-nova-musica.mjs`: o caminho do jogador nos dois
   temas, o desvio ligando só onde deve, dois toques em Publicar mandando 1 POST só, upload que
   falha não publicando, e `conferirLayoutLargo` em 768/1300/1893.
7. **`unslop-detector`**: 33 testes de antes + os da regra 6, todos passando; o total não sobe.
8. **`bash scripts/catracas.sh`** inteiro, e a esteira `conferir-tv.sh` com as 3 etapas novas.
9. **`Gestao.tsx` vs `main`: 0 linhas de diff.**

> **Ressalva herdada, que não é desta entrega:** `bun test scripts/original-intocado.test.ts`
> já dá 2 falhas no main puro (`src/cronJobs.ts` e `src/server.ts`, dos commits de integridade
> de álbum, sem motivo escrito). Quem fez a mudança redige o motivo; esta entrega não inventa.
