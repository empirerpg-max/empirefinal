# Wrapped Empire 2026 — desenho

Data: 23/12/2026 · Estado: aguardando aprovação do dono

## Objetivo

Celebrar os destaques de 2026 nos charts do Empire num produto de fim de ano
chamado **Wrapped Empire 2026**: uma aba nova dentro do Catálogo, com um
"universo" de telas em formato de story, playlists geradas a partir do
resultado, e material para a cerimônia em blocos de vídeo que o dono vai
apresentar.

O projeto tem quatro etapas. Etapas 1 e 2 (o que é, e quais são as categorias
e os critérios) estão **fechadas e apuradas**. Este desenho cobre a **etapa 3**
(aba, universo, playlists, botão liberar) e deixa a **etapa 4** (cerimônia)
preparada.

## Decisões do dono

Fechadas ao longo das etapas 1 e 2:

- Recorte: **2026 inteiro**, 49 semanas, de 07/01 a 23/12/2026.
- Fonte: os 5 charts de música saem do D1; o **Billboard 200** vem da planilha
  (`chartsAlbums`), porque não existe no D1.
- Sexo: **HOMEM / MULHER / GRUPO-DUO**. GRUPO/DUO vale tudo que está assim no
  cadastro, inclusive apelidos de parceria.
- Gênero musical: **misto** — vale o da música; faltando, puxa o estilo do
  artista.
- "Mais ouvido / mais vendeu": **soma das unidades** das semanas de 2026.
- "Do Ano": **Hot 100 por posição**, nunca por pontos (os pontos mudaram de
  cálculo durante o ano e não são comparáveis entre semanas).
- **Jessica Johnson está banida** e sai de tudo.
- Os nomes das categorias podem ser comerciais; subcategorias extras ficam
  fora da cerimônia oficial.

## O critério, item por item

Este é o critério aprovado. Ele fica **congelado** junto com o resultado (ver
"Onde o resultado mora"), para que o Wrapped 2026 nunca mude de número.

### 1. Quem é o artista de cada linha

O nome do artista mora no título — a regra permanente do app. A coluna ARTISTA
do chart **não serve como fonte única**: a semana corrigida de 23/12 veio com
ela inteiramente vazia.

1. Corta o título no primeiro `" - "` (aceitando `–` e `—`). O que vem antes é
   o **crédito principal**.
2. Separa o crédito principal por `x`, `&` e vírgula — todos são artistas
   principais. (*TED x BREMM*, *Rayna & Paul Carter*, *Skorpion, SOLAR & Destiny*)
3. Antes de separar, se o crédito inteiro bate com um artista cadastrado, ele
   fica inteiro (*Sa5m & Moon Girls*, *tainted / ratchet*, *|808|*).
4. O que vier depois de **feat.**, **ft.** ou **with**, dentro ou fora de
   parênteses, é **participação e não conta** para nenhuma categoria oficial.
5. Grafias unificadas: `Skale A Ton`→`Skale-A-Ton`, `Abigal`→`Abigail`,
   `808`→`|808|`, `Toonya`→`Toonya Parker`, `ACT PRINCIPAL`→`Amanda Brokne`.
6. Títulos com caixa diferente são a mesma obra (`FOLLIA` = `Follia`,
   `SOLIVAGANT` = `Solivagant`, `Ningún` = `Ningun`). Sem isso o Follia perderia
   o prêmio de álbum por estar partido em dois.
7. `Various Artists` conta como obra, mas não dá ponto a artista nenhum.

### 2. O que é excluído

- Semanas repetidas: a mesma `(chart, data, posição)` só conta uma vez, a
  primeira. O 18/03 do Hot 100 usa a versão que foi ao ar (sem *Matthew —
  Phantom* na #7).
- **Linhas de teste**: `empire - teste` (30 linhas, chegou a ocupar 7º e 8º no
  Hot 100 em junho) e `TESTE-CLAUDE-RETESTE - Álbum Verificação` (3 linhas).
- Artistas banidos (hoje: Jessica Johnson).

### 3. Categorias de volume — Spotify, Apple Music, YouTube, Digital Sales, Álbuns

Soma das unidades de todas as semanas de 2026 em que a obra apareceu **naquele
chart**. Cada categoria lê **um chart só**; nada é somado entre charts.

Para o ranking de artista, **não há teto**: quem foi mais ouvido inclui o
catálogo inteiro, como no Spotify de verdade. Uma colaboração soma inteira para
cada artista principal.

### 4. Categorias "do Ano" — Hot 100, por posição

Curva A, por faixa de posição:

| Posição | Pontos |
|---|---|
| 1 | 100 |
| 2 a 3 | 80 |
| 4 a 10 | 60 |
| 11 a 20 | 40 |
| 21 a 50 | 20 |
| 51 a 100 | 10 |

Com duas correções, ambas vindas de regras do jogo:

**Janela de impulso (6 semanas).** Toda música tem 6 semanas de impulso; depois
ela só cai. Nas 6 primeiras semanas da corrida dela no chart, a música pontua a
faixa da posição. **Da sétima em diante ela nunca sobe de faixa**: a faixa é a
pior que ela já atingiu.

Isso existe porque o chart esvaziou em junho e julho (uma semana de março somava
15 a 19 mil pontos; uma de junho somava 1.100). Numa parada deserta, uma música
em queda com 41 pontos liderava. Sem essa regra, *Rose Thompson — Marilyn
Monroe* apareceria com 9 lideranças, sendo que a corrida real dela foi de 18/03
a 21/04: cinco semanas em 1º e uma em 4º. Ela saiu em 09/03. Com a regra, as
quatro lideranças fantasmas valem 10 pontos cada, como qualquer música em queda.

**Teto de 5 músicas por artista.** No ranking de Artista do Ano contam só as
5 melhores músicas de cada um. Sem o teto, o prêmio vira "quem tem o catálogo
maior": Rayna colocou 70 músicas diferentes no Hot 100 em 2026 e a TED 51, com
o rodapé do chart (posições 63 a 100) quase todo de catálogo antigo valendo 6 a
18 pontos. Com o teto, TED 4.090 contra Paul Carter 3.400 — disputa, não
atropelo. (O app já usa essa ideia: a parada do Reino Unido tem "máx. 3 por
artista".)

O teto vale **só** nas categorias "do Ano". Nas de volume não há teto.

### 5. Recortes

Cada família sai em **Geral, Masculino, Feminino e Banda**, e as famílias de
obra saem também **por gênero musical** (POP, LATIN, R&B, DANCE/ELECTRONIC,
ALTERNATIVE/ROCK, RAP/HIP-HOP).

Sexo e gênero de uma obra vêm do **primeiro crédito principal** dela.

Profundidade: **top 100** em música, vídeo e álbum; **top 50** em artista.

## Elegibilidade: o que conta como "música de 2026"

Decidido depois de três tentativas que falharam. Fica registrado o que não
funciona, para ninguém tentar de novo:

1. **Arquivo de datas de lançamento** (o CSV do dono, 1.087 títulos): não dá
   para usar sozinho, porque parte das músicas está com a data antiga do álbum
   mesmo depois de virar single — caso da *EVA - Hot Lens 70mm* (arquivo diz
   27/10/2025; o single oficial saiu 03/02/2026). Esse caso é **indetectável**
   pelo arquivo. Além disso 23 músicas dos charts não estão nele. (As treze com
   data posterior à entrada no chart **não são erro**: são faixas de álbum que
   viraram single, e a data do single é a certa.)
2. **"Entrou no chart depois da 1ª semana do ano"**: devolve 326 suspeitas de
   713 — não separa nada.
3. **Janela de 42 dias** para "primeiras seis semanas": dá 4, 5 ou 6 semanas
   conforme o alinhamento do calendário (43 / 57 / 30 músicas). Se a janela de
   seis semanas for usada em alguma categoria, conta-se **as seis primeiras
   aparições no chart**, nunca 42 dias.

### O que funciona: a coluna VENDAS GERAIS

A coluna de acumulado (índice 5 do CSV) é o total de vida da música até aquela
semana, **incluindo a semana corrente**. Logo, na primeira aparição dela em
2026:

```
vida_antes = acumulado_na_1a_aparicao_de_2026 − pontos_dessa_mesma_semana
```

Isso é exatamente o acumulado de fechamento do ano anterior, e não depende de
arquivo nenhum. Duas regras de uso:

- **Por chart, pegando o MAIOR valor entre os quatro** (Spotify, Apple Music,
  YouTube, Digital Sales). Cada chart tem acumulado próprio: uma música pode ser
  veterana no Spotify e estreante no YouTube porque o clipe saiu depois. Pegar o
  menor faz veterana passar por estreia.
- O Hot 100 não tem acumulado (só pontos), então não entra nessa conta.

Estreia pura dá `vida_antes` de 0 a ~10.200 (há um piso técnico pequeno e
constante por chart, provavelmente pré-save/pré-venda).

### Validação (charts de dezembro de 2025, trazidos pelo dono em 23/12)

O dono trouxe as cinco últimas semanas de 2025 (02/12 a 31/12/2025), que ficam
imediatamente antes da série de 2026 (07/01 a 23/12/2026), sem buraco. O
acumulado gravado em 31/12/2025 bate com a conta acima:

| Música (Spotify) | calculado pela 1ª aparição | gravado em 31/12/2025 |
|---|---|---|
| Angela - Hot Girls Can Cry | 1.842.981.144 | 1.842.981.144 |
| Luke - tous les garçons | 689.443.990 | 689.443.990 |
| TED - The Protagonist | 1.564.972.370 | 1.564.972.370 |
| TED - Prize of the Year | 230.239.528 | 230.239.529 |

*Marilyn Monroe* dá 637.409.811 contra 617.870.796 em 31/12/2025: a diferença
são as semanas de janeiro a março de 2026 em que ficou fora do top 100 (só
reentrou em 18/03/2026). A conta mede "vida antes de entrar no chart", não
"vida antes de 2026" — para quem estreia no meio do ano as duas coisas diferem.

### O retrato de 2026

Das 653 músicas que passaram pelo Hot 100 em 2026:

| vida antes da 1ª aparição | músicas |
|---|---|
| estreia pura (até ~10 mil) | 135 |
| menos de 50 milhões | 282 |
| 50 a 200 milhões | 47 |
| 200 a 700 milhões | 59 |
| mais de 700 milhões | 130 |

As três primeiras do Spotify em 2026 já tinham vida no chart antes de 2026:
*Hot Lens 70mm* (430 mi), *Marilyn Monroe* (637 mi) e *Prize of the Year*
(230 mi) — as três aparecem no Hot 100 de 02/12/2025, a *Hot Lens* em 10º.

**Isso não quer dizer que não sejam músicas de 2026.** No Empire, faixa de
álbum já pontua nos charts desde o álbum; quando ela é lançada como single
oficial, o lançamento é novo, e é esse que vale. As três são exatamente esse
caso (singles de 12/01, 03/02 e 09/03/2026). Por isso **vida anterior no chart
nunca é prova de que a música não é do ano** — ela mede só o que a faixa fez
antes, e serve para separar estreia de catálogo, não para desclassificar
ninguém.

### A regra adotada

**As categorias principais medem o ano, não o lançamento.** Quem performou em
2026 concorre, tenha saído quando tiver saído — é como o Billboard Year-End e o
Spotify Wrapped funcionam. E, no Empire, é a única regra que se sustenta: como
a faixa de álbum vira single depois, não existe fonte única e confiável da data
do single, então qualquer filtro por lançamento erraria caso a caso.

A estreia tem categorias próprias, que já existem acima (Maior Estreia, Estreia
Mais Dominante, Estreou Direto em Nº 1), e ganha mais uma subcategoria:
**Revelação do Ano**, disputada só pelas 135 músicas de estreia pura — música
que nasceu no chart em 2026, sem faixa de álbum antes.

## As 12 famílias

| Família | Chart | Nome comercial |
|---|---|---|
| Artista mais ouvido do Spotify | SPOTIFY | Artista Spotify do Ano |
| Artista mais ouvido da Apple Music | APPLE MUSIC | Artista Apple Music do Ano |
| Artista mais visto no YouTube | YOUTUBE | Artista YouTube do Ano |
| Artista que mais vendeu em Digital Sales | DIGITAL SALES | Artista Digital Sales do Ano |
| Artista que mais vendeu álbuns | BILLBOARD 200 | Artista de Álbuns do Ano |
| Artista do ano | BILLBOARD HOT 100 | **Artista do Ano** |
| Música mais ouvida do Spotify | SPOTIFY | Música Spotify do Ano |
| Música mais ouvida da Apple Music | APPLE MUSIC | Música Apple Music do Ano |
| Vídeo mais visto do YouTube | YOUTUBE | Vídeo do Ano |
| Música mais vendida no Digital Sales | DIGITAL SALES | Música Digital Sales do Ano |
| Álbum com mais venda | BILLBOARD 200 | **Álbum do Ano** |
| Música do Ano | BILLBOARD HOT 100 | **Música do Ano** |

## As categorias de estreia

Pedido do dono em 23/12. São **extras, fora da cerimônia oficial**, e nascem de
duas medidas diferentes da mesma primeira semana — de propósito, para que o
tamanho e a dominância não disputem o mesmo troféu.

### Maior Estreia — por valor cru

O maior valor que a obra fez na primeira semana dela naquele chart. No Hot 100
é a maior pontuação, como o dono pediu. Uma família por chart (6 categorias).

Campeões de 2026: *Rose Thompson — Marilyn Monroe* em Hot 100 (2.070 pts, o
dobro da segunda), Spotify, YouTube e Digital Sales; *Brida — Al-la-al-larme*
no Apple Music; *TED — end of route* em Álbuns.

### Estreia Mais Dominante — por fatia da semana

Valor da estreia dividido pelo total daquele chart naquela semana. Uma família
por chart (6 categorias).

Campeã de 2026 em 4 dos 6 charts: *Alexxa Hills — deal with it*, com **15,1% da
semana em média** contra 10,0% da Marilyn Monroe.

**Por que as duas medidas existem, e por que esta NÃO pode se chamar "maior
estreia".** A fatia da semana premia quem estreou num chart vazio — é o mesmo
vício que a janela de impulso corrige na Música do Ano. Testada como substituta
do valor cru, ela trocou o campeão em 6 de 6 charts, sempre a favor de quem
estreou em 14/07, a semana mais morta do ano, e no Billboard 200 deu um
campeão com 84,2% da semana. Como categoria própria, com o nome dizendo o que
mede, ela é legítima: é o troféu de dominar a própria semana. Com o nome
errado, seria mentira.

### Rainha do Billboard 200 e Maior Permanência em Álbuns

Entram na **cerimônia oficial**, não nas extras.

- **Rainha do Billboard 200** (`albuns-lancados`): mais álbuns **lançados no ano**
  no chart. Em 2026, **Rayna com 3**. Desde 25/12: até ali contava o catálogo
  inteiro, e 7 dos 11 álbuns da SA5M eram antigos. A lista de lançamentos mora em
  `backend/src/services/wrapped/lancamentos.ts`; edição nova precisa da dela.
- **Maior Catálogo do Billboard 200** (`albuns-distintos`): mais álbuns distintos
  no chart no ano, novos e antigos. Em 2026, **SA5M com 11**, contra 6 de Rayna e Alexxa Hills — quase o dobro do segundo.
- **Maior Permanência em Álbuns**: soma das semanas de todos os álbuns do
  artista no Billboard 200. Em 2026, **SA5M com 294**, contra 233 de Paul
  Carter. Quatro álbuns dela ficaram as 49 semanas do ano.

Vieram de uma pergunta do dono: a SA5M não aparecia em destaque nenhum e ele
estranhou. A apuração confirmou a estranheza e explicou — ela é **10ª em
presença e 23ª em pontos**, porque esteve em todo lugar com 30 obras que
pontuavam pouco cada uma. O teto de 5 não é a causa: sem teto nenhum ela
continua fora do top 12.

Mas uma varredura de nove medidas achou duas em que ela é primeira com folga, e
são estas. **Nenhum primeiro lugar foi atribuído sem a medida sustentar**: o
caminho usado foi procurar onde o artista ganha de verdade, nunca ajustar o
ranking. Um primeiro lugar de enfeite é o único que o premiado consegue
derrubar, e contamina a confiança em todos os outros números da cerimônia.

### Duplas cadastradas são abertas nos membros

Nas categorias **individuais**, artista cadastrado cujo nome é literalmente a
junção de dois outros artistas cadastrados é aberto nos membros. Hoje são só
dois: `SA5M & A-Young` e `Sa5m & Moon Girls`.

Sem isso o crédito fica arbitrário: *SA5M & Sabine*, que ninguém cadastrou como
dupla, divide normalmente e a SA5M recebe; *SA5M & Moon Girls*, que está
cadastrada, levava tudo e a SA5M não recebia nada. Ganhar crédito pela própria
música passava a depender de alguém ter cadastrado o par.

Na categoria **Banda** a dupla continua valendo como entidade própria, que é a
Decisão 4 do dono ("vale tudo que está como GRUPO/DUO").

### Reinado Mais Longo

Mais semanas **seguidas** em nº 1 no Hot 100. Em 2026: *Marilyn Monroe* com 5,
a única a passar de 4; depois *Hot Lens 70mm*, *deal with it* e *Home* com 4.

### Estreou Direto em Nº 1

Selo, não ranking: a obra cuja primeira semana no Hot 100 já foi em nº 1. Em
2026 aconteceu **duas vezes em 655 músicas** — *Marilyn Monroe* (18/03) e
*deal with it* (14/07).

### Observação sobre a escala dos charts

Chegou-se a suspeitar de deriva de escala no Apple Music (o pódio de estreia
é todo de novembro e dezembro). **Não existe deriva**: o total semanal do Apple
variou 1,1× entre o começo e o fim do ano, e o nº 1 de 07/01 fez 23,3 milhões
contra 34,4 milhões da maior estreia do ano — grandezas da mesma família.
Aquelas estreias foram maiores mesmo. O que todos os charts mostram é a
recessão do meio do ano, já tratada pela janela de impulso.

Outras subcategorias extras: Participação do Ano, Gravadora do Ano
(normalizando `King&Queen` e `King & Queen`), Maior Salto, Primeiro nº 1 do ano,
Semana Mais Disputada.

## Onde o resultado mora

**Decisão: tabela nova no D1, calculada uma vez e congelada.** O cálculo lê
27.558 linhas; não pode rodar a cada abertura de tela. E congelar garante que
reabrir o Wrapped 2026 em 2028 mostre o mesmo número, mesmo que um chart seja
corrigido depois.

```sql
CREATE TABLE IF NOT EXISTS wrapped_edicao (
  ano         INTEGER PRIMARY KEY,
  estado      TEXT NOT NULL DEFAULT 'rascunho',  -- rascunho | pronto | liberado
  criterio    TEXT NOT NULL,                     -- json: faixas, impulso, teto, exclusões, banidos
  apurado_em  TEXT,
  liberado_em TEXT,
  liberado_por TEXT
);

CREATE TABLE IF NOT EXISTS wrapped_resultado (
  ano       INTEGER NOT NULL,
  categoria TEXT NOT NULL,   -- 'musica-do-ano', 'spotify-artista', ...
  recorte   TEXT NOT NULL,   -- 'geral' | 'masculino' | 'feminino' | 'banda' | 'genero:POP'
  pos       INTEGER NOT NULL,
  tipo      TEXT NOT NULL,   -- 'musica' | 'album' | 'artista'
  chave     TEXT NOT NULL,   -- título normalizado ou nome do artista
  rotulo    TEXT NOT NULL,   -- como aparece na tela
  valor     REAL NOT NULL,
  detalhe   TEXT,            -- json: semanas, nº1 válidos, codigoUnico, capa
  PRIMARY KEY (ano, categoria, recorte, pos)
) WITHOUT ROWID;
```

Segue o padrão de `chart_semana` (`WITHOUT ROWID`, chave composta) e entra em
`CHARTS_D1_SCHEMA` (`backend/src/services/chartsD1/repo.ts`).

O `criterio` guardado em JSON é o que torna a apuração auditável: quem abrir a
edição daqui a um ano vê exatamente com que faixas, que janela e que exclusões
aquele número foi feito.

## Rotas

| Rota | Quem | O que faz |
|---|---|---|
| `POST /api/admin/wrapped/apurar?ano=2026` | admin | Roda a apuração e grava `wrapped_resultado`. Deixa `estado='pronto'`. **Recusa se `estado='liberado'`** — edição liberada não se reapura. |
| `POST /api/admin/wrapped/liberar?ano=2026` | admin | `estado='liberado'`, grava quem e quando. |
| `POST /api/admin/wrapped/travar?ano=2026` | admin | Volta para `pronto` (desfaz um liberar acidental). |
| `GET /api/wrapped/:ano` | todos | Lê a edição. Se não estiver liberada, só admin recebe. |
| `GET /api/wrapped/:ano/playlists` | todos | As playlists do Wrapped, mesma regra de liberação. |

A apuração lê os 5 charts de `chart_semana` no D1 e o Billboard 200 da planilha
`chartsAlbums` — uma vez só, no momento da apuração, e congela. Nada de ler a
planilha no caminho da tela.

**A correção dos dados é rota, nunca edição na planilha à mão** (regra do
CLAUDE.md para abas D1-primeiro).

## Telas

### Aba e subaba

Entra **Wrapped** na barra do Catálogo (`/empire-play`), e dentro dela a subaba
**2026**. A barra usa `FileiraOpcoes`
(`src/components/Catalogo/beta/pecas.tsx`), que já é fileira rolável — nenhum
`grid-cols-N`, nenhum texto cortado com "…", cada aba com `shrink-0` e padding
real, conforme a regra permanente.

Enquanto a edição não estiver liberada, **a aba Wrapped só aparece para admin**
(`useIsAdmin`, `src/hooks/useJogador.ts`).

### O universo

Dentro de 2026, uma capa de entrada e a lista das categorias. Tocar numa
categoria abre o **player de stories em tela cheia**:

- Tela 1080×1920 (9:16), uma cena por vez.
- Toque no lado direito avança, no esquerdo volta, segurar pausa.
- Arrastar para baixo fecha.
- Barra de progresso segmentada no topo, uma marca por cena.
- Usa **`useHistoryOverlay`** (`src/hooks/useHistoryOverlay.ts`): o voltar do
  celular fecha só o story e devolve a lista; voltar de novo sai do Wrapped.
  Nunca pula duas telas.

Arquivo novo: `src/components/Catalogo/beta/Wrapped/` (player, cenas e dados).

### As 33 cenas

O projeto do Figma (`ZKuIhnZAyOEO7YBzME2GKu`, página *Stories*) tem 33 telas de
1080×1920. A linguagem visual: fundo quase preto, mancha iridescente tipo mancha
de óleo no topo (diferente por cena), uma cor de destaque por cena puxada da
mancha, tipografia pesada com rótulo fino em cima e valor em extra-bold embaixo,
capas como quadrados de borda dura às vezes colados, e rodapé com assinatura.

O Wrapped do Spotify é pessoal ("My Top Songs"); o nosso é do ano inteiro do
Empire. O mapa é por **tipo de cena**:

| Cenas do Figma | Vira, no Empire |
|---|---|
| `listening-age`, `minutes`, `sound-status`, `listening-place`, `audio-twin`, `connected` | Abertura e "o ano em números": 49 semanas, 655 músicas, 63 artistas pontuando |
| `first-song` | O primeiro nº 1 de 2026 (*Marco — Brand*, 07/01) |
| `top-genres` | Gênero do Ano |
| `top-songs` (lista) + `top-song` (herói) | Música do Ano: top 5 e a campeã |
| `top-albums` + `top-album` | Álbum do Ano |
| `top-artists` + `artist-1` a `artist-5` | Artista do Ano: o pódio e uma tela por artista |
| `top-playlists` + `playlist-1` a `playlist-5` | As playlists do Wrapped |
| `my-2025` a `my-2020` (6 cenas) | O ano em cada plataforma: Spotify, Apple, YouTube, Digital Sales, Álbuns, Hot 100 |
| `summary-overview`, `summary-identity`, `summary-tops` | Fechamento: o quadro final |

As cenas são **dados, não imagens**: cada uma é um componente que recebe o
resultado do D1. Trocar o ano troca o conteúdo, não o código.

## Playlists

Seguem o molde que já existe (`backend/src/services/playlistsEmpirePlay.ts`),
com ids estáveis no mesmo formato dos atuais (`semana:global100`,
`pais:spotify:BRASIL`):

- `wrapped:2026:musica-do-ano` — top 100 do Hot 100
- `wrapped:2026:spotify`, `:apple`, `:youtube`, `:sales` — top 100 de cada
- `wrapped:2026:album-do-ano` — top 100 de álbuns
- `wrapped:2026:genero:POP` (e os outros 5 gêneros)

Entram como uma variante nova de `IdPlaylist`, com `parseIdPlaylist` e
`formatarIdPlaylist`, e tocam no player normal — nada de player próprio.

**Nascem travadas.** Enquanto `estado != 'liberado'`, só admin vê e toca. O
botão **Liberar Wrapped 2026** entra no painel da gestão
(`src/components/EmpirePlay/Gestao.tsx`, ao lado do `PainelCatalogoD1`), com
confirmação, mostrando quando foi apurado e quantas categorias tem.

## Tema claro e escuro

Pela regra permanente, tela nova nasce nos dois temas. Aqui o caso é o **item 3**
da regra: as cenas do story são fundo próprio, como texto sobre foto, e a mancha
iridescente não muda de cor quando o tema muda.

- **As 33 cenas ficam idênticas nos dois temas**, com os tokens de sobre-mídia
  (`text-texto-sobre-midia` e companhia).
- **A aba, a lista de categorias, os botões e o painel de admin seguem os dois
  temas normalmente**, com os tokens de interface.
- As cores novas (coral, violeta, as manchas) viram **tokens novos em
  `src/styles.css`**, com valor no bloco escuro E no `.tema-claro` (iguais, por
  serem sobre-mídia) e registro em `@theme inline`. Nenhuma cor crua.
- As cenas entram nas auditorias de contraste junto com a tela, no mesmo commit.

## Testes e catracas

| Teste | Trava o quê |
|---|---|
| `scripts/wrapped-criterio.test.ts` | Janela de impulso, teto de 5, participação não contando, banidos e linhas de teste fora, títulos de caixa diferente juntando |
| `scripts/wrapped-congelado.test.ts` | Reapurar uma edição liberada é recusado; o resultado não muda |
| `scripts/wrapped-playlists.test.ts` | Playlist travada não sai para quem não é admin |
| `bun scripts/cor-sem-token.ts --conferir` | Nenhuma cor crua nova |
| `node scripts/navegador/tema.mjs` | Pintura e troca de tema |
| `node scripts/navegador/contraste-nao-texto.mjs` | Borda e ícone no claro |

## Plano de implementação

1. **Apuração no backend**: tabelas, `criterio` em JSON, rota `apurar`, testes.
   Sem tela nenhuma. Conferir o resultado contra a apuração já feita.
2. **Leitura**: `GET /api/wrapped/:ano`, regra de liberação, playlists.
3. **Aba e lista**: Wrapped + 2026 no Catálogo, lista de categorias, nos dois temas.
4. **Player de stories**: as 33 cenas, `useHistoryOverlay`, auditorias de tema.
5. **Botão liberar** na gestão admin.
6. **Etapa 4**, a cerimônia em blocos de vídeo, em desenho próprio.

Commit pequeno a cada passo verificado.

## Pendências herdadas

- **Sexo e estilo** dos artistas preenchidos nesta rodada precisam ir para a
  planilha ARTISTAS e para o espelho no D1 **por uma rota de admin**, não à mão.
- Estilo da OVERDRIVE: **ALTERNATIVE/ROCK** (dono, 23/12) — falta gravar na
  planilha ARTISTAS e no espelho D1, pela rota de admin. O YAN segue sem
  estilo, por decisão do dono, e fica fora do recorte por gênero musical.
- **Três datas erradas** na planilha de álbuns: `23/0/2026` (60 linhas, é
  23/06), `30/07/2026` (é 30/06) e `12/08/2026` (é 11/08).
- **Duas linhas de teste** gravadas nos charts de verdade: `empire - teste` e
  `TESTE-CLAUDE-RETESTE`. A apuração as ignora, mas elas continuam na fonte.
- `Sophie Williams` e `Ojani` aparecem em títulos e não existem no cadastro.
- O dono traz as referências de vídeo do Pinterest bloco a bloco na etapa 4;
  isso vai precisar dos hosts `br.pinterest.com`, `www.pinterest.com`,
  `pinterest.com`, `i.pinimg.com` e `v1.pinimg.com` liberados no ambiente.
