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
| 3.444 | `/empire-play/gestao` — nova música, vídeo e álbum | `components/EmpirePlay/Gestao.tsx` |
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
