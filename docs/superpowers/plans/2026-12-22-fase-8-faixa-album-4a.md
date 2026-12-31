# Fase 8, entrega 4a — "Lançar Faixa de Álbum" no Beta · plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No Beta, `/empire-play/gestao?acao=faixa-album` abre uma tela nova que publica
faixa de álbum pendente com os mesmos campos, as mesmas opções e o mesmo POST da tela de
hoje — que continua intacta para a versão anterior.

**Architecture:** Tela nova do Beta + desvio por versão na rota, o mesmo padrão das
entregas 1 a 3. Regras de jogo copiadas para `src/lib/gestao/faixaAlbum.ts` (puras,
testáveis sem navegador), estado em `useFaixaAlbum.ts`, interface em `TelaFaixaAlbum.tsx`
com as peças do Beta. `Gestao.tsx` e `LancarFaixaAlbumModal.tsx` não são tocados.

**Tech Stack:** TanStack Start/Router, React 19, Tailwind 4 com tokens do projeto,
`bun test`, Playwright (`scripts/navegador/*.mjs`), Google Sheets pelo backend de hoje.

**Spec:** `docs/superpowers/specs/2026-12-22-fase-8-faixa-album-4a-design.md`
(aprovado pelo dono em 22/12: D1–D6, destino do "Sincronizar letra", mecanismo (1)).

## Global Constraints

- **Nunca editar** `src/components/EmpirePlay/Gestao.tsx`,
  `src/components/EmpirePlay/LancarFaixaAlbumModal.tsx` nem
  `src/components/Lancamento/beta/FolhaPublicarFaixa.tsx`. Ao fim, `git diff` contra o
  main nos três tem de ser **vazio**.
- **EDIÇÃO CHARTS: o app só grava de A até Q**; o Código único em BD nunca se escreve.
  Esta entrega não muda o backend — quem grava é `publicarFaixaPendenteController`, que
  escreve A, C:D e F. Nenhuma escrita nova em planilha.
- **Corpo do POST igual ao de hoje, campo a campo:** `musicaRowIndex`, `nomeJogador`,
  `jogadorId`, `tipoSingle`, `tipoMusica`, `participantes`, `letra`, e `capaUrl`/`audioUrl`
  **só quando existem** (mandar `""` apaga o que estava).
- **As 12 opções de tipo de single na ordem do modal de hoje**, com `TRACKLIST ALBUM` em
  primeiro (a lista da Nova música tem outra ordem): `TRACKLIST ALBUM`, `LEAD SINGLE`,
  `PRÉ-ALBUM`, `AVULSO`, `PÓS-ALBUM`, `PÓS-ALBUM REMIX`, `SOUNDTRACK`, `PROMOCIONAL`,
  `REMIX`, `PRÉ-ALBUM REMIX`, `LEAD SINGLE REMIX`, `INTERLUDE`. Tipo de música:
  `SOLO`, `PARCERIA`, `DUETO`, `CONJUNTO`.
- **Zero cor crua** nos arquivos novos (só tokens); a tela nasce nos **dois temas** e as
  cenas entram nas auditorias no mesmo commit.
- **Alvo de toque ≥ 44 px** em tudo que se toca; botão com texto leva `min-w-0`, padding
  real e ícone `shrink-0`.
- **Toda camada usa `useHistoryOverlay`**: um voltar fecha uma camada só.
- **A trava do duplo toque é `useRef`, nunca estado.**
- **Commit pequeno a cada passo verificado** (o limite de uso derruba o trabalho no meio).
- **Toda asserção nova vem com mutação**: quebrar de propósito e ver FALHA limpa. Quando
  a prova for "a tela mudou", medir a parte que muda, nunca o começo do texto.
- Antes de rodar roteiro: parar o laço, `bun run build`, subir o laço, esperar responder.
  Nunca dois roteiros ao mesmo tempo. `pgrep -af` (com `-f`) para conferir.

## Review Focus

Cinco casos que o desenho implica e que nenhum teste pegaria sozinho — cada um ganhou o
seu teste na tarefa dona:

1. **Faixa pendente sem Código único** (nunca comentada): `lerFoco` e `fetchExtraMaterial`
   não são chamados, e o código só chega na resposta da publicação. Se não vier, foco e
   botões do tópico se perdem — tem de avisar, não ficar calado. → Tarefa 7.
2. **`/api/user/me` ou a lista falham**: não pode virar "Nenhuma faixa de álbum pendente
   pra esse artista" (erro disfarçado de vazio, aprendizado 64 e a pendência da 3b). →
   Tarefa 3.
3. **Trocar de artista com uma faixa já escolhida**: a escolha tem de cair junto, senão
   publica a faixa de um artista com o nome do outro no POST. → Tarefa 3.
4. **Dois álbuns do mesmo artista com faixas de mesmo título** ("Track 1"): a lista e o
   POST andam por `musicaRowIndex`, nunca por título (aprendizado 68). → Tarefa 3.
5. **Tipo de música volta para SOLO depois de preencher participantes**: o POST tem de
   mandar `[]`, como hoje. → Tarefa 1.

---

### Task 1: Linha de base e as regras puras

**Files:**
- Create: `src/lib/gestao/faixaAlbum.ts`, `src/lib/gestao/faixaAlbum.test.ts`
- Modify: este plano (seção "Linha de base medida", no fim)

**Interfaces:**
- Consumes: de `src/lib/gestao/novaMusica.ts`: `TIPOS_MUSICA`, `ERRO_ENVIO_PADRAO`,
  `stripArtistPrefix`; de `src/lib/envioComProgresso.ts`: `fatia`, `type Enviador`.
- Produces:
  - `TIPOS_SINGLE_FAIXA: readonly string[]` (as 12, na ordem do Global Constraints)
  - `type FaixaPendente = { musicaRowIndex: number; titulo: string; album: string; tipoSingleAtual: string; tipoMusicaAtual: string; audioUrl: string; capaUrl: string; letra: string; participantes: string[]; codigoUnico: string }`
  - `type FormularioFaixa = { artista: string; faixa: FaixaPendente | null; tipoSingle: string; tipoMusica: string; participantes: string[]; letra: string; foco: string; focoTravado: string | null; capa: File | null; audio: File | null; linkAudio: string }`
  - `filtrarFaixas(faixas: readonly FaixaPendente[], busca: string): FaixaPendente[]`
  - `exigeFoco(tipoSingle: string, focoTravado: string | null): boolean`
  - `validarFaixaAlbum(f: FormularioFaixa): string | null`
  - `montarPayload(f: FormularioFaixa, nomeJogador: string, jogadorId: string, urls: { capaUrl?: string; audioUrl?: string }): Record<string, unknown>`
  - `montarResumo(f: FormularioFaixa): { label: string; valor: string }[]`
  - `subirArquivosFaixa(f: FormularioFaixa, enviar: Enviador, aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void): Promise<{ capaUrl?: string; audioUrl?: string } | { erro: string }>`

- [ ] **Passo 1: medir a linha de base, antes de qualquer código**

Num worktree em `origin/main` com `node_modules` por symlink, e neste repositório:
`bun test` (contagem), `bash scripts/catracas.sh` (código de saída),
`bun scripts/cor-sem-token.ts --conferir`, e
`bun scripts/unslop-detector.ts` nos dois arquivos que esta entrega aposenta no Beta.
Escrever os números na seção "Linha de base medida" deste plano, dizendo o que é herdado.
Antes do `original-intocado`: `git fetch --unshallow` (aprendizado 69).

- [ ] **Passo 2: escrever os testes que falham** (`src/lib/gestao/faixaAlbum.test.ts`)

```ts
test("as 12 opções de tipo de single, na ordem do modal de hoje, TRACKLIST ALBUM primeiro")
test("filtrarFaixas casa por título OU por álbum, sem acento e sem maiúscula")
test("filtrarFaixas com busca vazia devolve tudo")
test("exigeFoco: tipo ≠ TRACKLIST ALBUM e sem foco travado")
test("validarFaixaAlbum: sem faixa escolhida, 'Escolha a faixa.'")
test("validarFaixaAlbum: exige foco → 'Escolha o foco do lançamento.'")
test("montarPayload manda participantes [] quando o tipo de música é SOLO")   // Review Focus 5
test("montarPayload filtra vazios e corta em 5 participantes")
test("montarPayload NÃO manda capaUrl nem audioUrl quando não há arquivo novo")
test("montarPayload manda audioUrl do link só quando ele difere do áudio que a faixa já tem")
test("montarPayload anda por musicaRowIndex, nunca por título")               // Review Focus 4
test("montarResumo lista faixa, álbum, artista, tipos, foco e participantes")
test("subirArquivosFaixa devolve { erro } e não inventa URL quando o envio falha")
```

Valores exatos vindos de `LancarFaixaAlbumModal.tsx`: a mensagem do foco é
`"Escolha o foco do lançamento."`; o nome dos arquivos é
`CAPA_<artista>_<titulo>_<Date.now()>.jpg` e `AUDIO_<artista>_<titulo>_<Date.now()>`, nas
pastas `"musica"` e `"musicaAudio"`.

- [ ] **Passo 3: rodar e ver falhar**

Run: `bun test src/lib/gestao/faixaAlbum.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Passo 4: implementar `src/lib/gestao/faixaAlbum.ts`** com as assinaturas do bloco
Interfaces. `TIPOS_MUSICA_FAIXA` **não** é uma cópia: re-exportar `TIPOS_MUSICA` de
`novaMusica.ts` (mesmos 4 valores, mesma ordem), com o motivo em comentário. A ordem das
12 fica numa constante única, com o comentário dizendo por que difere da Nova música.

- [ ] **Passo 5: rodar e ver passar**

Run: `bun test src/lib/gestao/faixaAlbum.test.ts`
Expected: PASS

- [ ] **Passo 6: a trava de paridade com o modal de hoje**

```ts
test("todo campo que o modal de hoje manda no POST sai de montarPayload", () => {
  // lê src/components/EmpirePlay/LancarFaixaAlbumModal.tsx, extrai as chaves do
  // body: JSON.stringify({...}) do fetch de /api/gestao/faixa/publicar
  expect(chavesDoModal).toEqual(new Set(chavesPossiveisDeMontarPayload));
});
```

Mutação: acrescentar uma chave qualquer no `body` do modal (local, não commitar) → o
teste reprova.

- [ ] **Passo 7: commit**

```bash
git add src/lib/gestao/faixaAlbum.ts src/lib/gestao/faixaAlbum.test.ts docs/superpowers/plans/2026-12-22-fase-8-faixa-album-4a.md
git commit -m "fase 8 4a: regras puras da faixa de álbum e a trava de paridade com a tela de hoje"
```

---

### Task 2: O desvio e o esqueleto da tela

**Files:**
- Create: `src/components/Gestao/beta/TelaFaixaAlbum.tsx`,
  `src/components/Gestao/beta/useFaixaAlbum.ts`,
  `scripts/navegador/gestao-faixa-album.mjs`
- Modify: `src/lib/casca/telaGestao.ts`, `src/lib/casca/telaGestao.test.ts`,
  `src/routes/empire-play.gestao.index.tsx`

**Interfaces:**
- Consumes: `telaNovaDoCaso`, `travaAtalho` (`telaGestao.ts`).
- Produces:
  - `ACOES_TELA_PROPRIA = ["faixa-album"] as const` e
    `acaoTemTelaPropria(acao?: string): boolean` em `telaGestao.ts`
  - `TelaNova` ganha `"faixa-album"`
  - `TelaFaixaAlbum({ artistaInicial }: { artistaInicial?: string })`, com
    `data-tela="faixa-album"` e `data-conteudo-beta=""` na raiz
  - `useFaixaAlbum(artistaInicial?: string)` (nesta tarefa: só artista e as faixas)

- [ ] **Passo 1: testes que falham em `src/lib/casca/telaGestao.test.ts`**

```ts
test("?acao=faixa-album sem tab abre a tela nova no Beta", () =>
  expect(telaNovaDoCaso({ beta: true, acao: "faixa-album" })).toBe("faixa-album"));
test("?tab=musica&acao=faixa-album continua na tela de música (o tab vence)", …);
test("na versão anterior nunca é tela nova", () =>
  expect(telaNovaDoCaso({ beta: false, acao: "faixa-album" })).toBeNull());
test("a trava de atalho NÃO liga para uma ação que tem tela própria", …);
test("acaoTemTelaPropria só vale para faixa-album", …);
```

O laço que hoje afirma "toda ação cai na Gestão de hoje" passa a excluir `faixa-album`,
com o motivo escrito ao lado.

- [ ] **Passo 2: rodar e ver falhar** — `bun test src/lib/casca/telaGestao.test.ts`

- [ ] **Passo 3: implementar o desvio**

Em `telaGestao.ts`: `ACOES_TELA_PROPRIA`, `acaoTemTelaPropria`, o caso
`if (!a.tab && a.acao === "faixa-album") return "faixa-album";` **antes** dos casos de
`tab`. Na rota: `if (telaNova === "faixa-album") return <TelaFaixaAlbum artistaInicial={nome} />;`
e, no efeito que apaga o `?acao=`, a guarda
`if (!beta || !acao || acaoTemTelaPropria(acao)) return;` — com o comentário dizendo que
o apagamento existe para modal, e esta ação não é modal (mecanismo (1) do desenho).

- [ ] **Passo 4: o esqueleto da tela** — cabeçalho "Lançar faixa de álbum", a marca
`data-tela="faixa-album"`, e o hook lendo `/api/user/me` (artistas) e
`GET /api/gestao/faixas-pendentes?artista=`.

- [ ] **Passo 5: rodar e ver passar** — `bun test src/lib/casca/telaGestao.test.ts` e
`bunx tsc --noEmit -p .`

- [ ] **Passo 6: o roteiro nasce** (`scripts/navegador/gestao-faixa-album.mjs`), no molde
de `gestao-nova-musica.mjs`, nos **dois temas**, 390 px, com:

- Beta + `?acao=faixa-album` → a marca existe;
- versão anterior, mesma URL → o modal de hoje (`<h2>Lançar Faixa de Álbum`) e **nenhuma**
  marca nova;
- Beta + `?tab=musica&acao=faixa-album` → tela de música;
- Beta + `?acao=editar`, `?acao=performance`, sem `acao` → como antes (painel/Gestão);
- **a decisão não troca de tela**: medir a marca aos 0 ms e de novo aos 1500 ms, e que a
  URL **continua** com `?acao=faixa-album` (é o aprendizado 58, e é o que o mecanismo (1)
  garante);
- recarregar reabre a tela (D4).

Run: `node scripts/navegador/gestao-faixa-album.mjs`
Expected: todas as verificações OK nos dois temas.
Mutação: trocar a marca na tela → FALHA limpa, saída 1.

- [ ] **Passo 7: commit**

---

### Task 3: Passo 1 — escolher a faixa

**Files:** Modify: `TelaFaixaAlbum.tsx`, `useFaixaAlbum.ts`, `gestao-faixa-album.mjs`

**Interfaces:**
- Produces, em `useFaixaAlbum`: `artista`, `setArtista`, `artistasDoJogador`, `busca`,
  `setBusca`, `faixas: FaixaPendente[]`, `carregandoFaixas: boolean`,
  `erroFaixas: boolean`, `recarregarFaixas: () => void`, `faixa: FaixaPendente | null`,
  `escolherFaixa(f: FaixaPendente | null): void`.

- [ ] **Passo 1: as verificações que faltam no roteiro** (escrever antes da interface)

- a lista mostra uma linha por faixa pendente, com título, álbum e o selo "Pendente";
- busca por nome de **álbum** acha (é o que a de hoje faz) e busca por título também;
- **a leitura falha → recado de erro e "tentar de novo"**, nunca "Nenhuma faixa de álbum
  pendente pra esse artista" (Review Focus 2; mock que falha ligado/desligado de fora,
  nunca "falha só na primeira chamada" — aprendizado 64);
- lista vazia de verdade → "Nenhuma faixa de álbum pendente pra esse artista.";
- busca sem resultado → "Nada encontrado com esse termo.";
- **trocar de artista derruba a faixa escolhida** (Review Focus 3);
- **duas faixas de mesmo título em álbuns diferentes** aparecem as duas e escolher a
  segunda guarda o `musicaRowIndex` dela (Review Focus 4);
- do passo 2, **um voltar volta à lista** e a URL continua a mesma (D5); outro voltar sai
  da tela. Medir **a parte que muda** (a presença do bloco "Faixa selecionada"), nunca o
  começo do texto.

- [ ] **Passo 2: rodar e ver falhar**

- [ ] **Passo 3: implementar** o passo 1 com `Secao`/`Grupo`/`LinhaCampo`, o seletor de
artista em `Folha` (só quando há mais de um), o campo de busca com `CAMPO_EDITOR`, a
lista de botões (cada um ≥ 44 px) e os três estados (carregando, vazio, erro com
`Mensagem tipo="erro"` + botão "Tentar de novo"). O passo 2 entra como camada de
histórico própria (`useHistoryOverlay`), para o voltar levar à lista.

- [ ] **Passo 4: rodar e ver passar** — `node scripts/navegador/gestao-faixa-album.mjs`

- [ ] **Passo 5: commit**

---

### Task 4: Passo 2 — tipos, foco e participantes

**Files:** Modify: `TelaFaixaAlbum.tsx`, `useFaixaAlbum.ts`, `gestao-faixa-album.mjs`

**Interfaces:**
- Produces: `tipoSingle`, `setTipoSingle`, `tipoMusica`, `setTipoMusica`, `foco`,
  `setFoco`, `focoTravado: string | null`, `participantes: string[]`,
  `trocarParticipante(i, v)`, `adicionarParticipante()`, `tirarParticipante(i)`.
- Consumes: `FocoSelect`, `ArtistaParticipanteInput`, `rotuloFoco`, `lerFoco`.

- [ ] **Passo 1: verificações no roteiro**

- escolher a faixa preenche tipo de single, tipo de música, participantes e letra com o
  que ela já tem (e `LEAD SINGLE` quando ela não tem tipo);
- as duas folhas de escolha listam as 12 e as 4 opções, **na ordem** (ler com
  `textContent`, não `innerText` — aprendizado 59);
- `TRACKLIST ALBUM` esconde o foco; qualquer outro tipo mostra;
- faixa com foco já travado mostra texto ("Para alterar, fale com a administração."), não
  campo;
- tipo de música ≠ SOLO mostra os participantes, até 5, com "tirar" de 44 px; voltar para
  SOLO esconde;
- fechar a lista de sugestões com `Escape` antes de clicar em "Adicionar participante"
  (pendência conhecida do `ArtistaParticipanteInput`, aprendizado 55).

- [ ] **Passo 2: rodar e ver falhar**
- [ ] **Passo 3: implementar**, com as escolhas em `Folha` e `LinhaCampo` (rótulo · valor · ›)
- [ ] **Passo 4: rodar e ver passar**
- [ ] **Passo 5: commit**

---

### Task 5: Arquivos — capa e áudio

**Files:** Modify: `TelaFaixaAlbum.tsx`, `useFaixaAlbum.ts`, `gestao-faixa-album.mjs`

**Interfaces:**
- Produces: `capa: File | null`, `escolherCapa(f: File | null)`, `previaCapa: string | null`,
  `audio: File | null`, `escolherAudio(f: File | null)`, `linkAudio`, `setLinkAudio`,
  `envio: { rotulo: string; pct: number; gravando: boolean } | null`.
- Consumes: `FaixaEnvio`, `enviarParaDrive`, `subirArquivosFaixa` (Tarefa 1).

- [ ] **Passo 1: verificações no roteiro** — a prévia mostra a capa que a faixa já tem; a
troca mostra a nova; o campo de link aceita Drive/YouTube; escolher arquivo de áudio
mostra o nome; a barra de envio aparece com rótulo e número e some no fim. O número que
**anda** continua provado por `bun test src/lib/envioComProgresso.test.ts` — com a
resposta segurada por `page.route` o navegador não emite `upload.onprogress`
(aprendizado 53), então o roteiro não promete isso.
- [ ] **Passo 2: rodar e ver falhar**
- [ ] **Passo 3: implementar**
- [ ] **Passo 4: rodar e ver passar**
- [ ] **Passo 5: commit**

---

### Task 6: Extras — letra e botões do tópico

**Files:** Modify: `TelaFaixaAlbum.tsx`, `useFaixaAlbum.ts`, `gestao-faixa-album.mjs`

**Interfaces:**
- Produces: `letra`, `setLetra`, `extra: ExtraMaterialEditorValue`, `setExtra`.
- Consumes: `ExtraMaterialEditor`, `emptyExtraMaterialEditorValue`, `fetchExtraMaterial`
  (`folderType="materiaisMusica"`, `contexto` = `<artista> <titulo>`).

- [ ] **Passo 1: verificações no roteiro** — a letra que a faixa já tem aparece no campo e
é editável; faixa **com** Código único carrega os botões do tópico já salvos; faixa **sem**
Código único começa com eles vazios e a tela não quebra (Review Focus 1, primeira metade).
- [ ] **Passo 2: rodar e ver falhar**
- [ ] **Passo 3: implementar** (`AREA_EDITOR`, 6 linhas, mesmo placeholder de hoje)
- [ ] **Passo 4: rodar e ver passar**
- [ ] **Passo 5: commit**

---

### Task 7: Publicar — confirmação, trava, POST e o depois

**Files:** Modify: `TelaFaixaAlbum.tsx`, `useFaixaAlbum.ts`, `faixaAlbum.ts`,
`faixaAlbum.test.ts`, `gestao-faixa-album.mjs`

**Interfaces:**
- Produces: `pedirConfirmacao()`, `fecharResumo()`, `resumo: { label: string; valor: string }[]`,
  `publicar(): Promise<void>`, `enviando: boolean`, `erro: string | null`,
  `sucesso: string | null`, e `travado = useRef(false)` por dentro.
  Em `faixaAlbum.ts`: `mensagemPosPublicacao(r: { codigoUnico: string; aviso?: string; focoSalvo: boolean | null; extraSalvo: boolean | null }): { sucesso: string; aviso: string | null }`
  — `focoSalvo`/`extraSalvo` em `null` quando aquela gravação nem foi tentada.

- [ ] **Passo 1: testes puros** (`faixaAlbum.test.ts`)

```ts
test("mensagemPosPublicacao: sem Código único na resposta, avisa que o foco não foi salvo")
test("mensagemPosPublicacao: material extra que falha vira aviso, não silêncio")   // D6
test("mensagemPosPublicacao: o aviso de ressalva do servidor é repassado inteiro")
```

- [ ] **Passo 2: rodar e ver falhar**

- [ ] **Passo 3: implementar o publicar** — folha "Confirmar publicação" com `montarResumo`
(D1); `travado.current` como trava do duplo toque; `subirArquivosFaixa` antes do POST;
`POST /api/gestao/faixa/publicar` com `montarPayload`; depois,
`saveExtraMaterial(codigo, "musica", …)` e `salvarFoco(codigo, foco)`, **com o resultado
dos dois virando aviso visível** (D6 e o aviso do foco); ao fim, volta ao passo 1, relê as
pendentes e mostra "Faixa lançada com sucesso!" na própria tela, com o formulário limpo
(seção 5.7 do desenho).

- [ ] **Passo 4: verificações no roteiro, com mutação em cada uma**

- o **corpo do POST é igual ao da tela de hoje**, campo a campo, comparando com
  serialização que ordena as chaves em qualquer profundidade (aprendizado 61);
- **dois toques no mesmo instante → 1 POST** (dois toques dentro do próprio botão, não
  dois `click()` em sequência; a mutação — trocar o `useRef` por estado — tem de dar
  "veio 2");
- upload que falha → **zero POST** e erro visível;
- material extra que falha → a tela avisa (D6);
- resposta com `aviso` → o texto aparece na tela;
- depois de publicar: a lista é relida e a faixa publicada sai;
- `conferirLayoutLargo(page, { tela: '[data-tela="faixa-album"]' })` de
  `scripts/navegador/layout-largo.mjs` em 768, 1300 e 1893 (regra 8 do
  `beta-fundacoes`: lateral não coberta, conteúdo ≤ 1104 px centralizado, texto a ≥ 12 px
  da borda) — nos dois passos da tela.

- [ ] **Passo 5: rodar e ver passar** — `bun test src/lib/gestao/faixaAlbum.test.ts` e
`node scripts/navegador/gestao-faixa-album.mjs`

- [ ] **Passo 6: commit**

---

### Task 8: As cenas nas auditorias

**Files:** Modify: `scripts/navegador/cenas-beta.mjs`,
`scripts/navegador/dados-editor-2-3.mjs`

- [ ] **Passo 1: dados com faixas pendentes** — `dadosDaTela` ganha a opção
`{ pendentes = [] }` (padrão mantém o `[]` de hoje, então nenhum roteiro existente muda o
que vê) e `dadosDaCena` ganha o ramo `dados: 'faixa-album'`, com 2 faixas pendentes de
álbuns diferentes, uma com Código único e outra sem. Cena com folha vazia "passa" sem
medir nada (aprendizado 55).

- [ ] **Passo 2: quatro cenas** (uma por folha, aprendizado 50): `gestao-faixa-album`
(a lista), `gestao-faixa-album-escolhida` (passo 2, com participantes e arquivos à
mostra), `gestao-faixa-album-tipo` (folha de escolha do tipo) e
`gestao-faixa-album-confirmar` (folha de confirmação). Cada uma espera a marca da tela e
a entrada da folha terminar (`esperarEntrada`) antes de medir.

- [ ] **Passo 3: rodar as auditorias e guardar a saída INTEIRA em arquivo**
(nunca `| tail`, aprendizado 51)

```bash
TELAS=gestao-faixa-album node scripts/navegador/tv-beta-auditoria.mjs > /tmp/aud-escuro.log 2>&1
TELAS=gestao-faixa-album TEMA=claro node scripts/navegador/tv-beta-auditoria.mjs > /tmp/aud-claro.log 2>&1
TELAS=gestao-faixa-album node scripts/navegador/contraste-nao-texto.mjs > /tmp/nao-texto.log 2>&1
node scripts/navegador/tema.mjs > /tmp/tema.log 2>&1
```

Expected: 0 falha de contraste e de alvo nas cenas novas, nos dois temas; 0 controle e 0
ícone no não-texto; `tema.mjs` TUDO OK. Falha herdada de peça antiga (ex.: o texto de
ajuda do `FocoSelect`, 3,9:1 no escuro) **não se conserta aqui**: entra no relatório como
herdada, com o número.

- [ ] **Passo 4: commit**

---

### Task 9: O menu Criar — destino do "Sincronizar letra" e as expectativas dos roteiros

**Files:** Modify: `src/lib/casca/criar.ts`, `scripts/casca-criar.test.ts`,
`scripts/navegador/casca-beta.mjs`, `scripts/navegador/casca-1c.mjs`

- [ ] **Passo 1: teste que falha** (`scripts/casca-criar.test.ts`)

```ts
test("Sincronizar letra abre a tela nova de lançamentos", () =>
  expect(CRIAR_MAIS.find((i) => i.id === "letra")?.destino)
    .toEqual({ tipo: "rota", to: "/meus-lancamentos" }));
```

- [ ] **Passo 2: rodar e ver falhar** — `bun test scripts/casca-criar.test.ts`

- [ ] **Passo 3: a linha** — item `letra` em `criar.ts`:
`rota(GESTAO, { acao: "editar" })` → `rota("/meus-lancamentos")`, com o motivo em
comentário (hoje `?acao=editar` abre a mesma lista que o `/meus-lancamentos` substituiu).

- [ ] **Passo 4: atualizar as expectativas dos dois roteiros**

- `casca-beta.mjs`: item `letra` passa a `url: '/meus-lancamentos'`, texto de
  "MEUS LANÇAMENTOS" e `voltas: 1` (deixa de abrir camada, então sai também do passo que
  mede o "passo do meio"); item `faixa-album` passa a `ok: telaBeta('faixa-album')`.
- `casca-1c.mjs`: o bloco do Criar deixa de esperar "modal aberto e URL sem ?acao" e
  "recarregar não reabre o modal" para o faixa-album, e passa a esperar a tela nova com a
  URL mantendo `?acao=faixa-album` (D4).
- **Medir antes de mexer** o que o bloco do Criar do `casca-1c` dá hoje: o item "editar"
  parece ter expectativa velha (espera camada em `/empire-play/gestao`, mas o destino já é
  `/meus-lancamentos`). Se for isso, **relatar como herdado do main e não consertar** sem
  o OK do dono.

- [ ] **Passo 5: rodar**

```bash
LONGOS=1 SO=criar node scripts/navegador/casca-beta.mjs > /tmp/casca-beta-criar.log 2>&1
```

Expected: `[Criar]` sem falha e `PENDENCIAS` ainda vazia.
Mutação: devolver o destino antigo do `letra` → FALHA limpa.

- [ ] **Passo 6: commit**

---

### Task 10: Fechamento — esteira, catracas e os números

**Files:** Modify: `scripts/conferir-tv.sh`,
`docs/superpowers/projetos/telas-antigas-no-beta.md`,
`docs/superpowers/proximos-passos.md`, `docs/beta-fundacoes.md`

- [ ] **Passo 1: etapa na esteira** — junto das outras da fase 8 (linha ~390 de
`conferir-tv.sh`): `etapa "faixa de álbum no Beta (fase 8)" node scripts/navegador/gestao-faixa-album.mjs`,
conferida com `bash -n`.

- [ ] **Passo 2: as catracas, com a saída inteira em arquivo**

```bash
git fetch --unshallow
bash scripts/catracas.sh > /tmp/catracas.log 2>&1
bun scripts/cor-sem-token.ts --conferir
bun test src/lib/gestao/ src/lib/casca/ scripts/casca-criar.test.ts
git diff origin/main --stat -- src/components/EmpirePlay/Gestao.tsx src/components/EmpirePlay/LancarFaixaAlbumModal.tsx src/components/Lancamento/beta/FolhaPublicarFaixa.tsx
```

Expected: catracas saída 0; `cor-sem-token` não sobe (428, catraca 430); o `git diff` dos
três arquivos **vazio**.

- [ ] **Passo 3: `anterior-igual`** em `/empire-play/gestao` e `?acao=faixa-album`, nas
duas versões, nas duas larguras, nos dois perfis — **0 diferenças**. O servidor da base é
o worktree em `origin/main` na porta 8796; este repositório na 8799.

- [ ] **Passo 4: o número do unslop, antes e depois** — `bun scripts/unslop-detector.ts`:
quantos campos sem rótulo e botões só-ícone sem nome saem do alcance do Beta com esta
entrega, e que os arquivos novos entram com **0 e 0**.

- [ ] **Passo 5: escrever o fechamento** — seção "Entrega 4a" em
`telas-antigas-no-beta.md` (o que ela prova e onde, as divergências D1–D6 registradas, as
pendências que ela revelar e **não** consertar), a linha da fase 8 em
`proximos-passos.md`, os aprendizados novos, e a tabela "Criar: destinos" de
`beta-fundacoes.md` (faixa de álbum e Sincronizar letra).

- [ ] **Passo 6: commit e perguntar ao dono antes de juntar ao main**

---

## Linha de base medida

Medida em 22/12, antes de qualquer código, depois de `git fetch --unshallow` (aprendizado
69). "Neste repositório" é a branch em `9c439dc` (só documentos a mais que o main);
`origin/main` é `637ba75`, num worktree. O contêiner veio sem `node_modules`: instalado com
`bun install --frozen-lockfile` aqui e ligado por symlink no worktree.

| Medida | Neste repositório | `origin/main` intocado | Herdado? |
|---|---|---|---|
| `bun test` | 2231 pass, 397 fail, 12 errors (2628 testes, 244 arquivos) | 2230 pass, 398 fail, 12 errors | **sim** — a lista de falhas daqui está toda contida na do main; o main teve uma a mais, de tempo de CPU ("países: 81 × 100 músicas × 2 semanas"), que oscila |
| `casca-beta` | não medido | não medido | roteiro de navegador, fora desta tarefa (o desenho registra 921/921 no main) |
| `catracas.sh` | **saída 1** | **saída 1** | **sim** — só `original-intocado` reprova, em `src/lib/casca/criar.ts`, igual nos dois; as outras catracas passam. O desenho dizia saída 0 |
| `cor-sem-token --conferir` | saída 0, 428 (2 abaixo da catraca) | saída 0, 428 | igual |
| `unslop-detector` (modal + rota) | modal: 3 campos sem rótulo, 1 botão sem nome; rota (`empire-play.gestao.index.tsx`): 0 e 0; total do app: 108 e 51, saída 0 | idem | igual (o detector só conta `<input>` com placeholder; o desenho conta à mão 7 campos sem `<label>`) |
