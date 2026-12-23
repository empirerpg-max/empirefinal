# Fase 8, entrega 4a — "Lançar Faixa de Álbum" no Beta

Data: 22/12/2026 · Estado: **aprovado pelo dono em 22/12** ("Aprovo o desenho":
as seis divergências D1–D6, a troca de destino do "Sincronizar letra" e o mecanismo (1)
do endereço)
Projeto: `docs/superpowers/projetos/telas-antigas-no-beta.md`
Abertura: `docs/superpowers/abertura-fase-8-entrega-4.md`
Molde: `docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md`

---

## 1. Por que

No Beta, o item **"Faixa de álbum"** (um dos 6 principais do menu Criar) leva a
`/empire-play/gestao?acao=faixa-album` e abre a tela de sempre:
`src/components/EmpirePlay/LancarFaixaAlbumModal.tsx` (541 linhas), um
`fixed inset-0` dentro da `Gestao.tsx`, com 7 `<select>`/`<input>` nativos, rótulos em
`text-texto-secundario-4`, alvos de 32 e 36 px e o ✕ de 36 px. É a mesma situação que
abriu a fase 8: casca nova por fora, tela antiga por dentro.

As entregas 1 a 3 já fizeram as três abas da Gestão (`?tab=musica`, `?tab=video`,
`?tab=album` nos dois modos) e o painel de entrada. Esta é a primeira das portas do
Criar que não é uma aba: é um `?acao=`, e por isso tem uma decisão de mecanismo
própria (seção 6).

## 2. O que esta entrega faz

**Uma tela nova do Beta para `/empire-play/gestao?acao=faixa-album`**, com os mesmos
campos, a mesma ordem, as mesmas opções e as mesmas regras da de hoje, vestida com as
peças do Beta e funcionando nos dois temas. A versão anterior continua vendo o modal de
hoje, intacto.

Vai junto uma mudança de destino de **uma linha**, decidida na abertura: o item
**"Sincronizar letra"** passa a levar a `/meus-lancamentos` (ver seção 7, decisão 2).

### Objetivos

1. O jogador do Beta publica uma faixa de álbum pendente — escolhendo a faixa entre
   todos os álbuns do artista e ajustando tipo de single, tipo de música,
   participantes, capa, áudio, letra, foco e botões do tópico — sem encontrar campo
   ilegível nem alvo menor que 44 px, nos dois temas.
2. **Nenhuma regra do jogo muda:** os mesmos campos, as mesmas 12 opções de tipo de
   single **na mesma ordem**, as mesmas 4 de tipo de música, a mesma validação de foco,
   o mesmo corpo do `POST /api/gestao/faixa/publicar` campo a campo, as mesmas chamadas
   de material extra e de foco depois de publicar.
3. A tela entra nas auditorias no mesmo commit (uma cena por folha, aprendizado 50) e
   ganha roteiro próprio com etapa na esteira.
4. Dois toques em "Lançar faixa" mandam **um** POST só (`useRef`, não estado — é o
   defeito que ficou no ar na Nova música de 16 a 22/12).

### Não-objetivos (ficam para a 4b e a 5)

- **Performance Award** (`?acao=performance`) e **Material antigo**
  (`/empire-play/gestao/album-antigo`): entrega 4b.
- **Banners, Grade da TV e Painel do catálogo** (só admin): entrega 5.
- `GestaoPreSave`, `PlaylistEditor`, `/acoes/tour`, "Novo artista" e as áreas de
  Premiações, Ponto, Turnês e Market.
- A folha "Publicar faixa" de `/meus-lancamentos` **não muda** nesta entrega: ela é o
  caminho curto (tipo de single + foco, com o deslize) e continua como está.

### Anti-objetivos (o que faria desta entrega um fracasso mesmo "funcionando")

- Mexer em `Gestao.tsx` ou em `LancarFaixaAlbumModal.tsx`. São do app original e a
  versão anterior os mostra hoje.
- Mudar o que o jogo aceita: tirar um campo, trocar a ordem das opções, afrouxar a
  validação do foco, mudar o payload.
- A versão anterior sair diferente em um pixel que seja.
- Publicar duas vezes com dois toques, ou publicar sem o material extra que a pessoa
  preencheu (foi o defeito que a revisão da 3a achou no álbum).

## 3. Limites que o desenho tem de respeitar

| Limite | Consequência |
|---|---|
| `Gestao.tsx` e `LancarFaixaAlbumModal.tsx` são do app original; a catraca `original-intocado` só deixa trocar cor por token | A tela nova é arquivo novo. As regras de jogo são **copiadas** para `src/lib/gestao/faixaAlbum.ts`, com teste que confere que não divergiram do original. |
| A rota `empire-play.gestao.index.tsx` é do app original | Já tem exceção escrita em `EXCECOES` de `scripts/original-intocado.test.ts` (entregas 1 a 3). Esta entrega acrescenta linhas no mesmo arquivo, dentro da mesma exceção — **não** pede exceção nova. |
| `anterior-igual` compara `/empire-play/*` byte a byte e por pixel | A versão anterior nunca chega no `if`: continua renderizando `<Gestao initialAcao="faixa-album">`. Rodar `anterior-igual` para provar. |
| **EDIÇÃO CHARTS: o app só grava de A até Q** | Nada a fazer aqui: o endpoint não muda, e o que ele escreve já respeita a regra (A, C:D, F — ver seção 5.4). A tela nova não escreve em planilha; quem escreve é o controlador de hoje, que não é tocado. |
| `?acao=` sai da URL depois de aplicado (`replaceState` na rota) | Decisão de mecanismo na seção 6 — é o aprendizado 58, que já mordeu nesta mesma rota. |
| Regra dos dois temas | Zero cor crua na tela nova; cena nas auditorias no mesmo commit. |
| Regra dos botões com texto | `min-w-0` + padding real + ícone `shrink-0`; fileira de abas, se houver, rolável. |
| `useHistoryOverlay` em toda camada | Cada folha da tela nova (escolher faixa, tipo, foco, confirmação) empurra a própria entrada: 1 voltar fecha 1 camada. |

## 4. Caminhos considerados

**(A) Tela nova do Beta com paridade, no endereço de hoje. ESCOLHIDO pelo dono em
22/12 ("caminho 1").** Arquivo novo renderizado só no Beta; o modal de hoje continua
atendendo a versão anterior. Mantém o passo único (escolher a faixa e ajustar tudo
antes de publicar, numa tela só) e o endereço que o menu Criar, o `casca-beta` e o
`casca-1c` já usam.

**(B) Uma porta só: o item do Criar passaria a levar a `/meus-lancamentos`**, onde o
Beta já publica faixa pendente (`FolhaPublicarFaixa`, mesmo endpoint), fechando as duas
diferenças reais (a busca por nome de álbum e o caminho visível para ajustar
capa/letra/participantes). Custava ~1 linha e tirava 541 linhas antigas do alcance do
Beta, mas trocava o passo único por dois passos (Editar → Salvar → Publicar), com duas
gravações na planilha em vez de uma, e mexia numa tela do Beta que já está no main.
*Descartado pelo dono em 22/12.*

**(C) Virar um terceiro modo da tela do álbum, ou um modo da Nova música.**
*Descartado:* não é operação de álbum (publica uma MÚSICA, com os campos de música), e
o aprendizado 65 já mostrou o preço de empilhar modos num hospedeiro só — o hook do modo
desligado roda junto. As **peças** da Nova música são reaproveitadas; a tela, não.

**Consequência aceita do (A):** ficam duas portas para a mesma publicação — a folha
curta de `/meus-lancamentos` (tipo + foco, com deslize) e esta tela (tudo num passo). As
duas batem no mesmo endpoint com corpos de tamanho diferente. A trava contra o risco
disso ("um lado ganha campo e o outro não") está na seção 9, prova 4.

## 5. Como a tela fica

Mesmo endereço, mesmo conteúdo, roupa do Beta. O princípio é o da entrega 1: **escolha
vira folha** (é onde o `<select>` nativo é pior no celular), **texto livre continua
campo**.

### 5.1 Passo 1 — escolher a faixa

```
┌─────────────────────────────────────┐
│ ←   Lançar faixa de álbum           │  cabeçalho do Beta
├─────────────────────────────────────┤
│  Artista responsável   Taylor Swift ›│  folha; só quando há mais de um
│  🔎 [ Buscar faixa ou álbum…       ]│  campo, igual hoje (título OU álbum)
│ ┌─────────────────────────────────┐ │
│ │ Anti-Hero              PENDENTE │ │  cada faixa: título, álbum, selo
│ │ Midnights                       │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ Snow On The Beach      PENDENTE │ │
│ │ Midnights                       │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

Vazio e erro, que hoje são a mesma coisa (ver divergência D2):

- lista vazia de verdade → "Nenhuma faixa de álbum pendente pra esse artista."
- busca sem resultado → "Nada encontrado com esse termo."
- **falha ao ler** → recado de erro com "tentar de novo" (hoje vira "nenhuma faixa").

### 5.2 Passo 2 — a faixa escolhida

```
┌─────────────────────────────────────┐
│ ←   Lançar faixa de álbum           │
├─────────────────────────────────────┤
│  ← Escolher outra faixa             │
│ ┌─────────────────────────────────┐ │
│ │ FAIXA SELECIONADA               │ │
│ │ Anti-Hero · Midnights           │ │
│ └─────────────────────────────────┘ │
│ O LANÇAMENTO                        │
│  Tipo de single     TRACKLIST ALBUM›│  folha, 12 opções, ordem de hoje
│  Tipo de música              SOLO  ›│  folha, 4 opções
│  Foco do lançamento        Global  ›│  só se tipo de single ≠ TRACKLIST
│                                     │  ALBUM; travado vira texto
├─────────────────────────────────────┤
│ QUEM PARTICIPA                      │  só se tipo de música ≠ SOLO
│  [ Nome do artista              ]🗑 │  até 5, igual hoje
│  + Adicionar participante           │
├─────────────────────────────────────┤
│ ARQUIVOS                            │
│  [capa]  Trocar capa                │  prévia da capa que a faixa já tem
│  ▓▓▓▓▓▓░░░░ 62%                     │  FaixaEnvio, porcentagem real
│  Áudio                              │
│  [ Link do Drive ou YouTube     ]   │
│  ou  Enviar arquivo                 │
├─────────────────────────────────────┤
│ EXTRAS                              │
│  Letra (opcional)   [            ]  │  textarea, 6 linhas
│  Botões do tópico   Shop/Info/Visual│  ExtraMaterialEditor, como hoje
├─────────────────────────────────────┤
│        [ Lançar faixa ]             │
└─────────────────────────────────────┘
```

Ao tocar em "Lançar faixa" abre a **folha de confirmação** (divergência D1), com o
resumo — faixa, álbum, artista, tipo de single, tipo de música, foco, participantes, o
que vai ser enviado (capa nova? áudio novo?) — e os dois botões, exatamente como música,
vídeo e álbum já fazem.

### 5.3 O que a tela lê

| Quando | Chamada | Para quê |
|---|---|---|
| ao abrir / ao trocar de artista | `GET /api/gestao/faixas-pendentes?artista=` | a lista de faixas pendentes (aba `Musicas`: H título, K álbum, I/J tipos, C áudio, D capa, E letra, O–S participantes, Z código único) |
| ao escolher a faixa, se ela já tem código único | `lerFoco(codigoUnico)` | foco já travado (vira texto, não campo) |
| idem | `fetchExtraMaterial(codigoUnico, "musica")` | preenche os botões do tópico que já existem |
| ao escolher a capa / o áudio | `uploadToDrive(file, "musica" \| "musicaAudio", nome)` | nomes de hoje: `CAPA_<artista>_<titulo>_<ts>.jpg` e `AUDIO_<artista>_<titulo>_<ts>` |

### 5.4 O que a publicação escreve (não muda: é o controlador de hoje)

`POST /api/gestao/faixa/publicar` →
**Musicas**: B e F (id do tópico), X ("Não"), H (conserta o prefixo "Artista - "),
I (tipo de single), J (tipo de música), C (áudio), D (capa), E (letra),
O:S (artistas 2–6), Z (código único).
**EDIÇÃO CHARTS**: A (data), C:D (tipo de single, tipo de música), F (WEEKS = 1) —
**tudo dentro de A:Q**; BD (Código único) nunca é escrito, só lido.
Depois: INFOS MÚSICAS (capa), espelho no D1 `musicas`, e então, da tela,
`saveExtraMaterial(codigoUnico, "musica", …)` e `salvarFoco(codigoUnico, foco)`.

O corpo é montado por `montarPayload` em `src/lib/gestao/faixaAlbum.ts` e tem de sair
**campo a campo igual** ao de hoje: `musicaRowIndex`, `nomeJogador`, `jogadorId`,
`tipoSingle`, `tipoMusica`, `participantes` (só quando o tipo de música ≠ SOLO, vazios
filtrados, no máximo 5), `letra`, e `capaUrl`/`audioUrl` **só quando existem** (hoje são
espalhados com `...(capaUrl ? {} : {})`, e o controlador trata ausência como "mantém o
que estava" — mandar `""` apagaria).

### 5.5 Peças que a tela usa (todas já existem e já são auditadas)

| Peça | Onde | Para quê |
|---|---|---|
| `Grupo`, `LinhaCampo`, `Secao`, `CAMPO_EDITOR`, `AREA_EDITOR`, `BOTAO_PRI`, `BOTAO_SEC`, `Mensagem` | `components/Lancamento/beta/PecasEditor.tsx` | seções, linhas "rótulo · valor · ›", campos |
| `Folha` (`movimento="beta"`) | `components/Beta/Folha.tsx` | cada escolha e a confirmação |
| `FaixaEnvio` + `enviarParaDrive`/`fatia` | `components/Beta/FaixaEnvio.tsx`, `lib/envioComProgresso.ts` | capa e áudio com porcentagem real |
| `FocoSelect`, `ArtistaParticipanteInput`, `ExtraMaterialEditor` | app original, importados sem alteração | foco, participantes, botões do tópico |
| `useHistoryOverlay` (dentro da `Folha`) | `hooks/useHistoryOverlay.ts` | voltar fecha só a folha de cima |
| `useJogador` | `hooks/useJogador.ts` | `nomeJogador` e `jogadorId` do corpo do POST |

**Aviso ao construtor (aprendizado 55 + pendência da entrega 2):** o
`ArtistaParticipanteInput` abre a lista de sugestões **por cima** do "Adicionar
participante". É pendência conhecida, do main, **não é para consertar aqui**: o roteiro
fecha a lista com `Escape` antes de clicar, como o da Nova música faz.

### 5.6 Os dois passos e o voltar

O passo 2 **empurra a própria entrada no histórico** (`useHistoryOverlay` ou o mesmo
padrão), então o voltar do celular leva do passo 2 **de volta à lista**, e só o voltar
seguinte sai da tela. É o que a regra permanente do CLAUDE.md manda ("voltar = tela
anterior, nunca pula várias"). *Isto difere de hoje:* no modal, o voltar fecha o modal
inteiro de uma vez (`voltouAntes` em `criar.ts`) — ver divergência D5.

Voltar à lista **não** apaga o que foi preenchido por si só; mas escolher uma faixa de
novo recarrega os campos daquela faixa, como hoje (`selecionar()` reescreve tipo,
participantes, letra, capa, áudio e foco).

### 5.7 Depois de publicar (precedente das entregas 1 a 3)

A tela **fica onde está**: volta ao passo 1, relê as faixas pendentes (a publicada sai da
lista) e mostra "Faixa lançada com sucesso!" na própria tela, com o formulário limpo —
exatamente o que `useNovaMusica` faz (`setSucesso(...)` + limpeza dos campos, sem
navegar). Não navega para lugar nenhum: o modal de hoje fecha e revela a Gestão porque é
um modal; uma tela não tem nada por baixo.

Os recados que o controlador pode devolver aparecem **na própria tela**, no mesmo lugar do
erro (nunca só num toast que some): "Música registrada, mas o foco não foi salvo. Defina
na edição." e o `aviso` de ressalva do servidor ("Tópico publicado, mas não achei a linha
dessa faixa em EDIÇÃO CHARTS…"). O roteiro mede os dois.

## 6. Como o desvio funciona

Na rota `src/routes/empire-play.gestao.index.tsx` e em `src/lib/casca/telaGestao.ts`:

- **Beta, `?acao=faixa-album`, sem `?tab=`** → tela nova.
- **Qualquer outro caso** → exatamente como hoje (versão anterior; `?tab=`
  musica/video/album; painel; todo outro `?acao=`).

O ponto delicado é o `?acao=` **sair da URL** depois de aplicado (aprendizado 58: foi
assim que a tela nova do álbum tomou o lugar da Gestão aos 750 ms). Duas saídas:

1. **Parar de apagar o `?acao=` quando ele endereça uma tela nova** — uma lista
   `ACOES_TELA_PROPRIA = ["faixa-album"]` em `telaGestao.ts`, lida pela decisão **e**
   pela guarda do efeito que apaga. A decisão passa a ser estável porque a URL não muda
   mais. *Consequência visível:* recarregar reabre a tela, como `?tab=musica` já faz
   hoje — e **diferente do modal de hoje, que não reabre** (divergência D4).
2. **Continuar apagando e guardar a decisão numa memória** (um `useRef` irmão do
   `travaAtalho`, liberado quando a Gestão remonta ou o `?tab=` muda). Mantém
   "recarregar não reabre", ao preço de uma segunda memória no mecanismo que já mordeu
   duas vezes.

**Recomendação: (1)**, porque uma tela não é um modal — o apagamento existe para que
recarregar não reabra um modal dentro da Gestão, e aqui não há modal. É decisão do dono
(seção 7, decisão 3).

O `?tab=` continua vencendo o `?acao=` (`?tab=musica&acao=faixa-album` → tela de música,
como hoje), e nenhum item do Criar manda os dois juntos.

## 7. Decisões que precisam do dono

**Decisão 1 — as seis divergências propostas.** Tudo o mais é cópia fiel.

| # | Divergência | Por quê | Onde |
|---|---|---|---|
| D1 | **Folha de confirmação antes de publicar** (hoje publica direto) | música, vídeo e álbum já têm; no álbum foi pedido por você em 17/12. Mesma peça, mesmo resumo | tela nova |
| D2 | **Falha de leitura vira erro visível com "tentar de novo"** (hoje o `.catch` enche a lista de vazio e mostra "Nenhuma faixa de álbum pendente pra esse artista") | é erro disfarçado de "não tem nada" — aprendizado 64 e a regra do unslop; as entregas 1 a 3 já fizeram igual | tela nova |
| D3 | **Alvos de 44 px** no ✕, no "tirar participante" (hoje 32 px) e nos botões (hoje 36 px) | regra permanente do projeto; as peças do Beta já nascem assim | tela nova |
| D4 | **Recarregar reabre a tela** (hoje recarregar não reabre o modal) | consequência de virar tela, ver seção 6; igual a `?tab=musica` | rota |
| D5 | **Do passo 2, o voltar leva à lista** (hoje o voltar fecha o modal inteiro) | regra permanente do CLAUDE.md: voltar = tela anterior, uma de cada vez. Sem isso, um gesto de voltar joga fora letra, capa e áudio já preenchidos | tela nova |
| D6 | **Avisar quando os botões do tópico não salvam** (hoje o erro é engolido com `.catch(() => {})` e a tela diz só "Faixa lançada!") | é o mesmo buraco que a revisão da 3a achou no álbum, e o anti-objetivo desta entrega diz que publicar sem o material extra preenchido é fracasso. O aviso do foco já existe e serve de molde | tela nova |

D6 vale **só para a tela nova**: a Nova música do Beta tem o mesmo `.catch(() => {})` e já está no main — consertá-la lá é fora desta entrega e fica como pendência escrita.

**Decisão 2 — "Sincronizar letra" vai para `/meus-lancamentos` nesta entrega.**
Exatamente isto: **1 linha** em `src/lib/casca/criar.ts` (item `letra`:
`rota(GESTAO, { acao: "editar" })` → `rota("/meus-lancamentos")`), mais a expectativa em
**2 provas** (`casca-beta.mjs`, item `letra`: URL, texto e `voltas: 2` → `1`, porque
deixa de abrir camada; e o bloco do Criar do `casca-1c.mjs`). Nenhum arquivo do app
original; a versão anterior não vê o menu Criar. O que o jogador ganha: o item passa a
abrir a tela nova de lançamentos, onde o editor tem "Letra · Sincronizar" com o
SyncStudio, em vez do `EditModal` de hoje. O que ele perde: nada — hoje `?acao=editar`
abre **a mesma lista** que o `/meus-lancamentos` substituiu.

**Decisão 3 — o mecanismo do endereço:** caminho (1) da seção 6 (parar de apagar o
`?acao=faixa-album`), que é o que eu recomendo, ou caminho (2) (memória, mantendo
"recarregar não reabre").

## 8. O que fica a cargo de quem constrói

- Arquivos: `src/components/Gestao/beta/TelaFaixaAlbum.tsx` (tela),
  `useFaixaAlbum.ts` (estado, no molde de `useNovaMusica.ts`) e
  `src/lib/gestao/faixaAlbum.ts` (regras puras + `montarPayload` + `montarResumo`), com
  `faixaAlbum.test.ts` ao lado.
- Quais escolhas viram folha e quais ficam no corpo, dentro do princípio da seção 5.
- A ordem interna de cada seção, desde que a ordem das seções seja a de hoje e que a
  **ordem das 12 opções de tipo de single** seja a do modal de hoje (com
  `TRACKLIST ALBUM` em primeiro, que é diferente da lista da Nova música) — numa
  constante única, com o motivo escrito.
- Os textos de ajuda, de vazio e de erro são os de hoje, palavra por palavra, salvo onde
  a seção 5 mostra outro.
- A trava do duplo toque é `useRef`, nunca estado (é o defeito que ficou no ar na Nova
  música; o modal de hoje usa `disabled={publicando}`, o mesmo padrão falho).

## 9. Como se prova que ficou certo

Tudo no mesmo commit da tela. **Toda asserção nova vem com mutação** — quebrar de
propósito e ver FALHA limpa — e, quando a prova for "a tela mudou", medir **a parte que
muda**, nunca o começo do texto (a lição de 21–22/12).

1. **Roteiro novo `scripts/navegador/gestao-faixa-album.mjs`**, nos dois temas, com
   etapa na esteira (`scripts/conferir-tv.sh`):
   - só aparece no Beta, só em `?acao=faixa-album` sem `?tab=`; a versão anterior
     continua no modal de hoje;
   - a decisão **não troca de tela aos 750 ms** (aprendizado 58): medir aos 0 ms e
     depois do `replaceState`;
   - o **corpo do POST é igual ao da tela de hoje**, campo a campo, com serialização que
     ordena as chaves em qualquer profundidade (aprendizado 61);
   - **dois toques no mesmo instante mandam 1 POST** (dois toques dentro do botão, não
     dois `click()` em sequência — a prova que não conseguia falhar);
   - upload que falha **não publica** (zero POST);
   - a lista que falha ao carregar mostra erro, e o "tentar de novo" relê;
   - capa e áudio: a barra de envio aparece com rótulo e número e some no fim;
   - `conferirLayoutLargo` em 768, 1300 e 1893.
2. **Cenas em `scripts/navegador/cenas-beta.mjs`** — uma por folha (aprendizado 50):
   `gestao-faixa-album` (lista), `-escolhida` (faixa escolhida, com participantes e
   arquivos à mostra), `-tipo` (folha de escolha) e `-confirmar` (folha de confirmação).
   Entram em `tv-beta-auditoria` (contraste nos dois temas), `contraste-nao-texto` e
   `tema.mjs`. Os dados simulados precisam encher a lista e a folha — folha vazia
   "passa" sem medir nada (aprendizado 55).
3. **`bun test src/lib/gestao/faixaAlbum.test.ts`**: regras puras (quando exige foco,
   validação, payload, resumo, ordem das opções) + a trava que compara com o original.
4. **Trava de paridade com o modal de hoje** (o risco das duas portas, seção 4): um teste
   que lê `LancarFaixaAlbumModal.tsx` e confere que todo campo que ele manda no corpo
   está em `montarPayload` — se alguém acrescentar um campo lá, esta entrega reprova em
   vez de divergir em silêncio.
5. **`anterior-igual`**: `/empire-play/gestao` e `?acao=faixa-album`, nas duas versões,
   nas duas larguras, nos dois perfis — **0 diferenças**.
6. **`casca-beta.mjs`**: itens `faixa-album` (marca `data-tela="faixa-album"`, no lugar
   do `<h2>` antigo) e `letra` (destino novo) atualizados, com mutação; a lista
   `PENDENCIAS` continua vazia e o roteiro continua saindo 0.
7. **`casca-1c.mjs`**: o bloco do Criar tem expectativa do modal ("modal aberto e URL sem
   ?acao", "recarregar não reabre") — atualizar para a tela nova. **Medir antes** o que
   esse bloco dá hoje: ele parece ter expectativa velha também no item "editar" (espera
   camada em `/empire-play/gestao`, mas o destino já é `/meus-lancamentos`), o que seria
   herdado do main e **não** desta entrega.
8. **`cor-sem-token --conferir`**: 0 cor crua nos arquivos novos; o número total não sobe
   (continua 428, com a catraca gravada em 430).
9. **`unslop-detector`**: a tela nova nasce com 0 campo sem rótulo e 0 botão só-ícone sem
   nome. Hoje o modal tem 7 campos sem `<label>` associado e o ✕ sem nome — o número
   antes e depois entra no relatório da entrega.
10. **`bash scripts/catracas.sh`** inteiro (`original-intocado` incluída, com
    `git fetch --unshallow` antes — aprendizado 69) e `Gestao.tsx`/`LancarFaixaAlbumModal.tsx`
    com **0 linha de diff** contra o main.

### Linha de base, antes de escrever código

Medida no repositório e num worktree em `origin/main`, para separar o que é herdado:
`bun test` (o main de 22/12 dava 395 fail / 12 errors), `casca-beta` (921/921, 0 falha,
0 pendência), `catracas.sh` (saída 0), `anterior-igual` (0 diferenças em 20
combinações), `cor-sem-token` (428 contra catraca 430) e a contagem do
`unslop-detector` nos dois arquivos que esta entrega aposenta no Beta.
