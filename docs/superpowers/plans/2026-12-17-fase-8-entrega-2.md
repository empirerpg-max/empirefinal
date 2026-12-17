# Fase 8, entrega 2 — vídeo, álbum e o painel da Gestão no Beta

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No Beta, as abas vídeo e álbum e o painel de entrada de `/empire-play/gestao` passam a abrir telas novas, com os mesmos campos e as mesmas regras de hoje, funcionando nos dois temas — sem tocar na `Gestao.tsx`.

**Architecture:** Quatro telas novas em `src/components/Gestao/beta/`, com as regras de jogo copiadas para `src/lib/gestao/` e testadas contra a leitura escrita da tela de hoje. A rota `empire-play.gestao.index.tsx` escolhe entre elas e a `Gestao.tsx` num `if` só, depois de todos os hooks; a versão anterior nunca alcança o ramo novo. Mesmo molde da entrega 1 (`TelaNovaMusica.tsx` + `useNovaMusica.ts` + `novaMusica.ts`).

**Tech Stack:** React 19 + TanStack Router, Tailwind com tokens do projeto, `bun test` para lógica pura, Playwright (`scripts/navegador/*.mjs`) para os roteiros, Cloudflare Workers no backend (**não tocado nesta entrega**).

**Spec:** `docs/superpowers/specs/2026-12-17-fase-8-entrega-2-design.md`

## Global Constraints

- **`src/components/EmpirePlay/Gestao.tsx` não pode ser editada.** 0 linhas de diff contra o `main` ao fim da entrega. O que for compartilhado é **copiado** para `src/lib/gestao/`, nunca extraído de lá.
- **Nenhuma cor crua** nas telas novas: só tokens (`text-foreground`, `bg-superficie-1`, `border-linha`, `text-texto-secundario`, `bg-folha`, `text-destaque`…). Nada de `text-white`, `bg-white/5`, `border-white/10`, `neutral-*`, `zinc-*`, hex ou `rgba()`. Cor que nenhum token tem → token novo em `src/styles.css`, com valor no bloco escuro E no `.tema-claro` E registro em `@theme inline`.
- **Toda camada por cima usa `useHistoryOverlay`** (vem dentro de `Folha` do Beta): voltar fecha UMA tela.
- **Nenhuma fileira de abas com `grid-cols-N` e texto cortado:** fileira rolável (`ScrollRow`), item com `shrink-0` e padding real.
- **Todo botão/pill/tab com texto:** `min-w-0` no item flex, padding horizontal ≥ `px-1`, ícone `shrink-0`, texto `truncate`.
- **Alvo de toque ≥ 44 px** em tudo que se toca.
- **Backend intocado:** nenhum endpoint novo, nenhuma coluna nova. As telas só fazem `POST` nos endpoints de hoje, com o mesmo corpo.
- **Textos de ajuda e de erro são os de hoje, palavra por palavra**, salvo onde o desenho mostra outro.
- **Commit pequeno a cada passo verificado** (o limite de uso pode derrubar o trabalho no meio).
- Depois de mexer em `src/`: parar os laços, `bun run build`, subir o servidor, só então rodar roteiro (aprendizado 43).
- Saída de auditoria sempre para arquivo (`> arquivo.log 2>&1`), nunca `| tail -N` (aprendizado 51).

## Review Focus

Cinco casos que o desenho implica, que nenhum fluxo feliz exercita, e que o plano prende com teste na task dona:

1. **Diminuir o "Quantidade de Faixas" depois de preencher faixas** — as faixas que ficam têm de manter título, áudio, letra e participantes; só as do FIM somem. Já foi bug real nesta tela ("o jogador enchia o formulário, ajustava a quantidade, e perdia áudio/letra sem nenhum aviso", `Gestao.tsx:845-852`). Preso na Task 6.
2. **Trocar a categoria do vídeo para "Music Video" com 2 ou 3 músicas já vinculadas** — tem de sobrar só a primeira, senão o POST vai com mais de uma e o backend recusa depois do upload. Preso na Task 3.
3. **Marcar "lançar num programa dessa semana" e depois trocar para uma categoria que não aceita programa** — a caixa e a data têm de ser limpas, senão o POST vai para `/api/gestao/video-empire-tv-pendente` sem data e o vídeo fica preso na fila. Preso na Task 3.
4. **Trocar o tipo do álbum de "Deluxe" para "EP" com discos já marcados nas faixas** — a ordem por disco tem de voltar a ser a lista corrida (disco 1), senão a tracklist grava posições que o app não sabe ler. Preso na Task 6.
5. **Trocar o álbum escolhido no "Substituir nos Charts" depois de já ter preenchido faixas novas** — as faixas novas ficam (ninguém perde o que digitou), mas o número de faixas de hoje e o encarte atual acompanham o álbum novo. Preso na Task 9.

---

## Estrutura de arquivos

**Criar:**

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/gestao/novoVideo.ts` | regras de jogo do vídeo: validação, rótulo da música vinculada, resumo do duplo aviso, payload, envio dos arquivos |
| `src/lib/gestao/novoVideo.test.ts` | os testes dessas regras, com os valores da tela de hoje |
| `src/lib/gestao/novoAlbum.ts` | regras de jogo do álbum e do substituir: validação por faixa, foco obrigatório, ordem por disco, payload |
| `src/lib/gestao/novoAlbum.test.ts` | idem |
| `src/components/Gestao/beta/useNovoVideo.ts` | estado da tela de vídeo |
| `src/components/Gestao/beta/TelaNovoVideo.tsx` | a tela de vídeo |
| `src/components/Gestao/beta/FaixaAlbumEditor.tsx` | a peça de uma faixa de álbum, usada pelas duas telas de álbum |
| `src/components/Gestao/beta/useNovoAlbum.ts` | estado de "Novo álbum" |
| `src/components/Gestao/beta/TelaNovoAlbum.tsx` | a tela "Novo álbum" |
| `src/components/Gestao/beta/useSubstituirAlbum.ts` | estado de "Substituir nos Charts" |
| `src/components/Gestao/beta/TelaSubstituirAlbum.tsx` | a tela "Substituir nos Charts" |
| `src/components/Gestao/beta/TelaGestaoInicio.tsx` | o painel de entrada |
| `scripts/navegador/nomes-acessiveis.mjs` | mede campo sem nome e botão só-ícone sem nome nas cenas do Beta |
| `scripts/navegador/gestao-novo-video.mjs` | roteiro da tela de vídeo |
| `scripts/navegador/gestao-novo-album.mjs` | roteiro das duas telas de álbum |
| `scripts/navegador/gestao-painel.mjs` | roteiro do painel |

**Modificar:**

| Arquivo | O quê |
|---|---|
| `src/routes/empire-play.gestao.index.tsx` | o `if` do desvio e a guarda do efeito que tira o `?acao=` |
| `scripts/original-intocado.test.ts` | o motivo escrito da exceção da rota |
| `scripts/unslop-detector.ts` + `.test.ts` | a regra 6 |
| `src/components/Lancamento/beta/MeusLancamentos.tsx` | o "Álbum undefined" (linha 175) |
| `src/components/Lancamento/beta/FolhaPublicarFaixa.tsx` | o " · ." (linha 94) |
| `scripts/navegador/cenas-beta.mjs` | as cenas novas |
| `scripts/navegador/gestao-nova-musica.mjs` | as notas que dizem "não é desta entrega" |
| `scripts/conferir-tv.sh` | as etapas novas |
| `docs/beta-fundacoes.md`, `docs/superpowers/proximos-passos.md`, `docs/superpowers/projetos/telas-antigas-no-beta.md` | o fechamento |

---

# GRUPO A — a medida e o detector (um construtor)

## Task 1: Medir nomes acessíveis no navegador

**Files:**
- Create: `scripts/navegador/nomes-acessiveis.mjs`
- Modify: `scripts/conferir-tv.sh`

**Interfaces:**
- Consumes: `CENAS` de `scripts/navegador/cenas-beta.mjs`; `abrirPagina`, `carregarPlaywright`, `conferirServidorNoDist`, `BASE_PADRAO`, `DADOS_PADRAO` de `./comum.mjs`.
- Produces: `export async function conferirNomesAcessiveis(page, { tela })` → `{ campos: string[], botoes: string[] }`, onde cada item é uma descrição curta do elemento sem nome (ex.: `input[type=date] em "Data do programa"`). Os roteiros das Tasks 5, 10 e 11 a importam.

- [ ] **Step 1: Escrever o medidor e a sua própria prova**

No mesmo arquivo, uma função `medir(page, raiz)` avaliada no navegador. Conta sem nome acessível:
- `input` (menos `type=hidden`), `textarea`, `select`: sem `aria-label` não vazio, sem `aria-labelledby` que resolva, sem `<label for=id>`, sem `<label>` em volta, e sem `title`.
- `button` e `[role=button]` que **agem** (têm `onclick`/são `<button>`) e cujo `textContent.trim()` é vazio: sem `aria-label`, sem `aria-labelledby`, sem `title`, sem `.sr-only` dentro.

A prova (aprendizado 42: teste dos dois lados) roda contra um HTML fabricado com `page.setContent`: um bloco com 3 campos nomeados de cada jeito (for, aria-label, label em volta) e 2 botões nomeados (aria-label, sr-only) → **0 achados**; outro com 2 campos e 1 botão sem nome nenhum → **exatamente 3 achados**, com as descrições certas.

- [ ] **Step 2: Rodar a prova e ver passar**

Run: `node scripts/navegador/nomes-acessiveis.mjs --prova`
Expected: `PROVA OK` e nenhuma falha.

- [ ] **Step 3: Varrer as cenas do Beta e imprimir o número**

Sem `--prova`, abre cada cena de `cenas-beta.mjs` (usando o `abrirFolha` da cena quando houver, como `tv-beta-auditoria` faz), mede, e imprime:
- uma linha por cena com achados, com as descrições;
- ao fim, `N campo(s) sem nome e M botão(ões) só-ícone sem nome em K cena(s)`;
- saída 1 se, e só se, houver achado em cena **cujo nome começa com um prefixo passado em `SO=`** (ex.: `SO=gestao-` reprova só as telas desta entrega). Sem `SO=`, saída 0 sempre — é relatório, não catraca, porque as telas antigas do Beta ainda têm dívida.

- [ ] **Step 4: Medir o "antes" e guardar**

Run: `bun run build && (laço do servidor na 8799) && node scripts/navegador/nomes-acessiveis.mjs > /tmp/nomes-antes.log 2>&1`
Expected: termina com saída 0 e a linha do total. **Copiar esse número para a seção 8 do desenho** (`docs/superpowers/specs/2026-12-17-fase-8-entrega-2-design.md`), substituindo "medido no começo desta entrega e escrito aqui antes do primeiro commit de código".

- [ ] **Step 5: Etapa própria na esteira**

Em `scripts/conferir-tv.sh`, junto das outras etapas de auditoria:
```bash
etapa "nomes acessíveis (relatório do Beta inteiro)" node scripts/navegador/nomes-acessiveis.mjs
```
Não entra em `tv-beta-auditoria`: a linha de base de 1.848 vereditos não pode mudar de tamanho no meio da fase.

- [ ] **Step 6: Commit**

```bash
git add scripts/navegador/nomes-acessiveis.mjs scripts/conferir-tv.sh docs/superpowers/specs/2026-12-17-fase-8-entrega-2-design.md
git commit -m "mede campo sem nome e botão só-ícone sem nome nas cenas do Beta"
```

## Task 2: Regra 6 do detector e o "Álbum undefined"

**Files:**
- Modify: `scripts/unslop-detector.ts`, `scripts/unslop-detector.test.ts`, `src/components/Lancamento/beta/MeusLancamentos.tsx`, `src/components/Lancamento/beta/FolhaPublicarFaixa.tsx`

**Interfaces:**
- Consumes: `fimDaAbertura` do próprio detector (aprendizado 45: `<tag[^>]*>` não lê JSX).
- Produces: a regra 6 no relatório do detector, contada por arquivo como as outras.

- [ ] **Step 1: Escrever os testes dos dois lados**

Em `scripts/unslop-detector.test.ts`, no estilo dos 33 que já existem:

```ts
test("regra 6: interpolação que pode imprimir undefined em texto visível", () => {
  // acusa
  expect(regra6(`<p>{\`\${a} • Álbum \${f.album}\`}</p>`)).toHaveLength(1);
  expect(regra6(`<b>{faixa?.album}</b>`)).toHaveLength(1);
  // não acusa quem trata certo
  expect(regra6(`<p>{f.album ? \`Álbum \${f.album}\` : ""}</p>`)).toHaveLength(0);
  expect(regra6(`<p>{\`\${a} • Álbum \${f.album ?? "—"}\`}</p>`)).toHaveLength(0);
  expect(regra6(`<p>{f.album && \`Álbum \${f.album}\`}</p>`)).toHaveLength(0);
  // não acusa fora de texto visível
  expect(regra6(`<img src={\`\${base}/\${f.album}\`} />`)).toHaveLength(0);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/unslop-detector.test.ts -t "regra 6"`
Expected: FAIL — `regra6` não existe.

- [ ] **Step 3: Implementar `regra6(fonte: string): Achado[]` em `scripts/unslop-detector.ts`**

Olha só o que o JSX renderiza como texto (filho de elemento ou template literal dentro de filho), não atributo. Acusa `${x?.y}`, `${x.y}` e `{x?.y}` quando o mesmo trecho não está guardado por `?`, `??`, `&&` ou ternário. Entra no relatório como as outras, contada por arquivo.

- [ ] **Step 4: Rodar os testes e o detector**

Run: `bun test scripts/unslop-detector.test.ts && bun scripts/unslop-detector.ts > /tmp/unslop-regra6.log 2>&1; grep -A3 "Regra 6" /tmp/unslop-regra6.log`
Expected: todos os testes passam; a regra 6 aparece no relatório com a sua contagem.

- [ ] **Step 5: Consertar os 2 lugares conhecidos**

`MeusLancamentos.tsx:175`: o trecho do álbum só aparece quando há valor — `apoio={f.album ? \`${artista} • Álbum ${f.album}\` : artista}`.
`FolhaPublicarFaixa.tsx:94`: idem, sem deixar o separador sozinho.

- [ ] **Step 6: Conferir que os 2 saíram da conta, e listar o resto**

Run: `bun scripts/unslop-detector.ts > /tmp/unslop-depois.log 2>&1; grep -A20 "Regra 6" /tmp/unslop-depois.log`
Expected: os dois arquivos não aparecem mais. **O que sobrar vira lista para o dono decidir** — não consertar nada fora destes dois (decisão dele em 15/12).

- [ ] **Step 7: Commit**

```bash
git add scripts/unslop-detector.ts scripts/unslop-detector.test.ts src/components/Lancamento/beta/MeusLancamentos.tsx src/components/Lancamento/beta/FolhaPublicarFaixa.tsx
git commit -m "regra 6 do detector: interpolação que imprime undefined em texto visível"
```

---

> **Por que as tasks de tela (4, 7, 8, 9, 11) não abrem com um teste que falha:** o que elas
> entregam só é observável pelo navegador, e quem dispara o fluxo (Publicar, o desvio da rota)
> só existe na task seguinte. Inventar um botão descartável para um teste ver seria pior.
> As regras de jogo dessas telas são provadas por `bun test` nas Tasks 3, 6 e 9, e o
> comportamento na tela pelos roteiros das Tasks 5, 10 e 11 — é o aprendizado 52, aplicado de
> propósito. Um revisor não deve rejeitar essas tasks por falta de teste próprio; deve conferir
> que a prova correspondente existe na task indicada.

# GRUPO B — vídeo (um construtor)

## Task 3: As regras de jogo do vídeo

**Files:**
- Create: `src/lib/gestao/novoVideo.ts`, `src/lib/gestao/novoVideo.test.ts`

**Interfaces:**
- Consumes: `Enviador`, `ERRO_ENVIO_PADRAO`, `fatia` de `src/lib/gestao/novaMusica.ts` e `src/lib/envioComProgresso.ts`; `uploadVideoDireto`, `descartarVideoEnviado` de `src/lib/uploadVideoDireto.ts`.
- Produces:
  - `export const CATEGORIAS_VIDEO: string[]` (13, na ordem de `Gestao.tsx:218-241`)
  - `export const CATEGORIAS_COM_PROGRAMA_EMPIRE_TV: string[]` (`["Music Video", "Comercial", "Performance"]`)
  - `export type MusicaVinculada = { id: string; artist: string; title: string }`
  - `export type FormularioVideo` — artista, titulo, categoria, dataAntiga, noPrograma, dataPrograma, musicas, descricao, participantes, capaUrl, mediaUrl
  - `export function maxMusicas(categoria: string): number` — 1 em Music Video, 3 nas outras
  - `export function rotuloMusicasVinculadas(categoria: string, noPrograma: boolean): string`
  - `export function aoTrocarCategoria(f, nova): Partial<FormularioVideo>` — o que muda ao escolher outra categoria
  - `export function validarNovoVideo(f: FormularioVideo): string | null`
  - `export function montarResumoVideo(f): { label: string; valor: string }[]`
  - `export function avisoVideo(f): string | undefined`
  - `export function montarPayloadVideo(f, jogador): Record<string, unknown>`
  - `export function endpointVideo(f): string`
  - `export async function subirArquivosVideo(a, enviarCapa, enviarVideo, aoAndar)` → `{ capaUrl, mediaUrl, videoEnviadoAgora } | { erro }`

- [ ] **Step 1: Escrever os testes que falham**

Em `novoVideo.test.ts`, com os valores lidos de `Gestao.tsx` (número da linha no comentário de cada teste):

```ts
test("as 13 categorias são as mesmas da tela de hoje, na mesma ordem", ...)   // Gestao.tsx:218-241
test("valida na mesma ordem e com as mesmas frases da tela de hoje", ...)      // Gestao.tsx:1183-1214
  // sem artista → "Selecione ou informe o Artista Responsável."
  // sem título  → "Informe o Título do Vídeo."
  // sem música e sem programa → "Selecione pelo menos uma Música Vinculada."
  // Music Video com 2 músicas → "Music Video só pode ter uma única Música Vinculada."
  // data antiga marcada e vazia → "Informe a data real de lançamento do material antigo."
  // programa marcado e sem data → "Informe a data do programa da Empire TV."
test("com o programa marcado, música vinculada deixa de ser obrigatória", ...)  // Gestao.tsx:1196
test("trocar para Music Video com 3 músicas deixa só a primeira", ...)          // REVIEW FOCUS 2
test("trocar para uma categoria sem programa limpa a caixa e a data", ...)      // REVIEW FOCUS 3
test("o rótulo da música vinculada muda com categoria e programa", ...)         // Gestao.tsx:2518-2525
test("o resumo do duplo aviso traz os mesmos rótulos da tela de hoje", ...)     // Gestao.tsx:1222-1240
test("o aviso é o do programa quando há programa, senão o do chart do YouTube", ...) // Gestao.tsx:1241-1246
test("o payload leva as músicas como 'Artista - Título' e os participantes limpos", ...) // Gestao.tsx:1283-1296
test("sem data antiga, 'dataLancamento' não vai no corpo; sem programa, 'dataPrograma' não vai", ...)
test("o endpoint é o de pendente só com o programa marcado", ...)               // Gestao.tsx:1298
test("subirArquivosVideo: capa falha → erro e o vídeo NÃO é enviado", ...)
test("subirArquivosVideo: vídeo falha → erro, e nada fica para trás", ...)
test("subirArquivosVideo: só o link colado vira mediaUrl, sem enviar nada", ...)
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test src/lib/gestao/novoVideo.test.ts`
Expected: FAIL — o módulo não existe.

- [ ] **Step 3: Implementar `src/lib/gestao/novoVideo.ts`**

As assinaturas da seção Interfaces. Os textos de erro e de aviso são os de `Gestao.tsx`, palavra por palavra. `subirArquivosVideo` segue a ordem de `publicarVideo` (`Gestao.tsx:1248-1282`): capa primeiro pela pasta `video`, vídeo depois por `uploadVideoDireto` (que dá a porcentagem), devolvendo `videoEnviadoAgora` para quem chama descartar se o cadastro falhar. Com dois arquivos, a barra é uma só (`fatia`), como na entrega 1.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test src/lib/gestao/novoVideo.test.ts && bunx tsc --noEmit -p .`
Expected: todos passam; tsc limpo.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gestao/novoVideo.ts src/lib/gestao/novoVideo.test.ts
git commit -m "regras de jogo da tela Novo vídeo, copiadas da tela de hoje e travadas por teste"
```

## Task 4: A tela "Novo vídeo"

**Files:**
- Create: `src/components/Gestao/beta/useNovoVideo.ts`, `src/components/Gestao/beta/TelaNovoVideo.tsx`

**Interfaces:**
- Consumes: tudo que a Task 3 produz; `Folha`, `FaixaEnvio`, `PecasEditor` (`Grupo`, `LinhaCampo`, `Secao`, `CAMPO_EDITOR`, `AREA_EDITOR`, `BOTAO_PRI`, `BOTAO_SEC`, `Mensagem`), `TituloTela`, `ArtistaParticipanteInput`, `LoadErrorState`.
- Produces: `export function TelaNovoVideo({ artistaInicial }: { artistaInicial?: string })`, com `data-tela="novo-video"` na raiz. `useNovoVideo(artistaInicial)` devolve o estado, no molde de `useNovoMusica`.

- [ ] **Step 1: Escrever o hook e a tela**

`useNovoVideo.ts` guarda o que foi digitado e lê o perfil e o catálogo pelos **mesmos endpoints de hoje** (`/api/user/me`, `/api/gestao/musicas-em-chart`); nenhuma leitura nova. Chama `aoTrocarCategoria` ao mudar a categoria — é o único lugar onde o Review Focus 2 e 3 viram comportamento.

`TelaNovoVideo.tsx` desenha as seções do desenho (5.1), nesta ordem: **O vídeo** (artista, título + ajuda, categoria, data real) · **Na Empire TV** (só nas 3 categorias) · **Música vinculada** · **Quem participa** · **Arquivos** · **Extras** (descrição) · Publicar. Escolha vira `Folha`; texto livre fica no corpo. Todo campo com rótulo ligado (`<label htmlFor>` ou `aria-label`); todo botão só-ícone com `aria-label`.

Ao tocar em Publicar, abre a `Folha` do duplo aviso com `montarResumoVideo` e `avisoVideo`; confirmar chama `subirArquivosVideo` e depois o `POST` em `endpointVideo(f)`. Falha depois do vídeo enviado → `descartarVideoEnviado`. Botão travado enquanto envia (um toque, um POST).

- [ ] **Step 2: Conferir que compila e que não entrou cor crua**

Run: `bunx tsc --noEmit -p . && bun scripts/cor-sem-token.ts --conferir`
Expected: tsc limpo; o número do `cor-sem-token` **não sobe** e `Gestao/beta` continua com 0.

- [ ] **Step 3: Commit**

```bash
git add src/components/Gestao/beta/useNovoVideo.ts src/components/Gestao/beta/TelaNovoVideo.tsx
git commit -m "tela Novo vídeo do Beta, nos dois temas"
```

## Task 5: Ligar o vídeo na rota e provar no navegador

**Files:**
- Modify: `src/routes/empire-play.gestao.index.tsx`, `scripts/original-intocado.test.ts`, `scripts/navegador/cenas-beta.mjs`, `scripts/navegador/gestao-nova-musica.mjs`, `scripts/conferir-tv.sh`
- Create: `scripts/navegador/gestao-novo-video.mjs`

**Interfaces:**
- Consumes: `TelaNovoVideo` (Task 4), `conferirNomesAcessiveis` (Task 1), `conferirLayoutLargo` de `scripts/navegador/layout-largo.mjs`.
- Produces: no Beta, `?tab=video` sem `?acao=` abre a tela nova.

- [ ] **Step 1: Escrever o roteiro, que falha antes do desvio**

`scripts/navegador/gestao-novo-video.mjs`, no molde de `gestao-nova-musica.mjs` (543 linhas, 178 verificações), nos **dois temas**:
- **Desvio:** `?tab=video` no Beta → `[data-tela="novo-video"]`; na versão anterior → a tela de hoje; `?tab=video&acao=editar` → a de hoje.
- **Campos:** artista, título com a ajuda "Certo:", categoria abrindo folha com as 13 opções, data real opcional.
- **Empire TV:** a seção aparece em Music Video / Comercial / Performance e some nas outras; marcar e trocar de categoria limpa a caixa (Review Focus 3).
- **Música vinculada:** busca, escolher 2 numa categoria livre, trocar para Music Video e sobrar 1 (Review Focus 2); o rótulo acompanha.
- **Publicar:** o duplo aviso com o resumo; **o corpo do POST campo a campo** contra o esperado (cena no molde de `gestao-nova-musica.mjs:415-438`, descontando `nomeJogador` e `jogadorId`); dois toques → 1 POST só; upload que falha → zero POST e o arquivo descartado.
- **Acessibilidade:** `conferirNomesAcessiveis` → 0 e 0.
- **Layout largo:** `conferirLayoutLargo(page, { tela: 'novo-video' })` em 768/1300/1893.

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun run build && node scripts/navegador/gestao-novo-video.mjs > /tmp/video-antes.log 2>&1; grep -c FALHA /tmp/video-antes.log`
Expected: falha no bloco do desvio — `?tab=video` ainda abre a tela de hoje.

- [ ] **Step 3: Ligar o desvio na rota**

Em `src/routes/empire-play.gestao.index.tsx`, na linha do `if` (hoje `if (beta && tab === "musica" && !acao)`), acrescentar o caso do vídeo. Nada mais muda: o ramo da versão anterior continua renderizando o mesmo `<Gestao>` com as mesmas props.

- [ ] **Step 4: Reescrever o motivo na catraca**

Em `scripts/original-intocado.test.ts`, a entrada de `src/routes/empire-play.gestao.index.tsx` passa a dizer que o desvio vale para `?tab=musica` e `?tab=video` (sem `?acao=`), continua sendo um `if` depois de todos os hooks, e que a versão anterior nunca o alcança.

- [ ] **Step 5: Cadastrar as cenas (uma por folha, aprendizado 50)**

Em `scripts/navegador/cenas-beta.mjs`: `gestao-novo-video` (a tela), `gestao-novo-video-categoria` (a folha das 13 categorias) e `gestao-novo-video-confirmar` (o duplo aviso), com `dados: true` e `abrirFolha`, no molde das 3 cenas de `gestao-nova-musica`.

- [ ] **Step 6: Corrigir as notas do roteiro da entrega 1 e pôr a etapa na esteira**

Em `gestao-nova-musica.mjs:74`, a nota `'vídeo não é desta entrega'` passa a dizer que a tela de vídeo tem marca própria (a de música não aparece lá). Em `scripts/conferir-tv.sh`, ao lado da etapa de nova música:
```bash
etapa "novo vídeo no Beta (fase 8)" node scripts/navegador/gestao-novo-video.mjs
```

- [ ] **Step 7: Rodar tudo e ver passar**

Run (um de cada vez, conferindo o servidor com `pgrep -af`):
```bash
bun run build
node scripts/navegador/gestao-novo-video.mjs > /tmp/video-depois.log 2>&1
node scripts/navegador/gestao-nova-musica.mjs > /tmp/musica-depois.log 2>&1
bun test scripts/original-intocado.test.ts
node scripts/navegador/anterior-igual.mjs > /tmp/anterior-video.log 2>&1
```
Expected: os dois roteiros sem FALHA; a catraca com **só as 2 falhas herdadas do main** (`cronJobs.ts`, `server.ts`); `anterior-igual` com **0 diferenças**.

- [ ] **Step 8: Commit**

```bash
git add src/routes/empire-play.gestao.index.tsx scripts/original-intocado.test.ts scripts/navegador/cenas-beta.mjs scripts/navegador/gestao-novo-video.mjs scripts/navegador/gestao-nova-musica.mjs scripts/conferir-tv.sh
git commit -m "no Beta, ?tab=video abre a tela nova; roteiro e cenas"
```

---

# GRUPO C — álbum (um construtor)

## Task 6: As regras de jogo do álbum

**Files:**
- Create: `src/lib/gestao/novoAlbum.ts`, `src/lib/gestao/novoAlbum.test.ts`

**Interfaces:**
- Produces:
  - `export const TIPOS_ALBUM`, `TIPOS_ALBUM_MULTIDISCO` (cópias de `Gestao.tsx:147-150`)
  - `export type FaixaAlbum` — cópia de `TrackConfig` (`Gestao.tsx:69-93`): num, titulo, inedita, tipoSingle, tipoMusica, participantes, mediaUrl, mediaFile, letra, abrirTopico, buscaQuery, disco, foco
  - `export function faixaExigeFoco(f: FaixaAlbum, retroativo?: boolean): boolean` — cópia de `Gestao.tsx:98-110`
  - `export function recalcularOrdemPorDisco(faixas: FaixaAlbum[]): FaixaAlbum[]` — cópia de `Gestao.tsx:156-173`
  - `export function ajustarQuantidade(faixas: FaixaAlbum[], quantas: number): FaixaAlbum[]`
  - `export function validarNovoAlbum(f): string | null`, `export function validarSubstituir(f): string | null`
  - `export function montarPayloadAlbum(f, jogador)`, `export function montarPayloadSubstituir(f, jogador)`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test("TIPOS_ALBUM e os multidisco são os mesmos da tela de hoje", ...)        // Gestao.tsx:147-150
test("faixaExigeFoco: só faixa inédita, com tópico e tipo ≠ TRACKLIST ALBUM", ...) // Gestao.tsx:98-110
test("retroativo desliga o foco de todas as faixas", ...)
test("recalcularOrdemPorDisco reinicia a posição em 1 a cada disco", ...)    // Gestao.tsx:156-173
test("diminuir a quantidade mantém título, áudio, letra e participantes das faixas que ficam", ...) // REVIEW FOCUS 1
test("aumentar a quantidade acrescenta faixas vazias só no fim", ...)
test("sair de Deluxe para EP volta à lista corrida, disco 1", ...)            // REVIEW FOCUS 4
test("valida na mesma ordem e com as mesmas frases da tela de hoje", ...)     // Gestao.tsx:1344-1380
  // sem artista → "Selecione ou informe o Artista do Álbum."
  // sem título  → "Informe o Título do Álbum."
  // retroativo sem data → "Informe a data de lançamento do álbum retroativo."
  // faixa inédita sem título → "Informe o título da Faixa #N."
  // faixa existente sem escolha → "Selecione a música existente da Faixa #N."
  // faixa inédita sem áudio → "Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #N."
  // faixa que sai como single sem foco → "Escolha o foco do lançamento da Faixa #N."
test("validarSubstituir exige o álbum escolhido e usa 'nova faixa #N' nas frases", ...) // Gestao.tsx:1537-1560
test("o payload do álbum leva num por disco, faixas na ordem e a data só quando retroativo", ...) // Gestao.tsx:1434-1463
test("o payload do substituir leva o álbum escolhido e só as faixas novas", ...)        // Gestao.tsx:1600-1640
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test src/lib/gestao/novoAlbum.test.ts`
Expected: FAIL — o módulo não existe.

- [ ] **Step 3: Implementar `src/lib/gestao/novoAlbum.ts`**

As assinaturas acima; os textos de erro palavra por palavra. `ajustarQuantidade` espalha a faixa existente (`{ ...existing, num: i }`), como o efeito de hoje — é o que impede a perda do Review Focus 1.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test src/lib/gestao/novoAlbum.test.ts && bunx tsc --noEmit -p .`
Expected: todos passam; tsc limpo.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gestao/novoAlbum.ts src/lib/gestao/novoAlbum.test.ts
git commit -m "regras de jogo das telas de álbum, copiadas da tela de hoje e travadas por teste"
```

## Task 7: A peça de uma faixa de álbum

**Files:**
- Create: `src/components/Gestao/beta/FaixaAlbumEditor.tsx`

**Interfaces:**
- Consumes: `FaixaAlbum`, `faixaExigeFoco` (Task 6); `Folha`, `PecasEditor`, `ArtistaParticipanteInput`, `FocoSelect`.
- Produces: `export function FaixaAlbumEditor({ faixa, aoMudar, multidisco, pedeFoco, catalogo, rotulo })` — `aoMudar: (patch: Partial<FaixaAlbum>) => void`, `pedeFoco: boolean` (quem chama decide, com `faixaExigeFoco`), `rotulo` é "Faixa #N" ou "Nova faixa #N". Usada pelas Tasks 8 e 9.

- [ ] **Step 1: Escrever a peça**

Todos os campos de hoje (`Gestao.tsx:242-448`): inédita ou já lançada; título **ou** busca no catálogo; tipo de single e tipo de música (folhas); áudio por link **ou** arquivo; participantes; letra; "abrir tópico agora"; foco (só quando `pedeFoco`); disco (só com `multidisco`). Abre e fecha como sanfona, alvo ≥ 44 px, todo campo com rótulo ligado, todo botão só-ícone com `aria-label`.

- [ ] **Step 2: Conferir compilação e cor**

Run: `bunx tsc --noEmit -p . && bun scripts/cor-sem-token.ts --conferir`
Expected: tsc limpo; `cor-sem-token` não sobe.

- [ ] **Step 3: Commit**

```bash
git add src/components/Gestao/beta/FaixaAlbumEditor.tsx
git commit -m "peça da faixa de álbum do Beta, nos dois temas"
```

## Task 8: A tela "Novo álbum"

**Files:**
- Create: `src/components/Gestao/beta/useNovoAlbum.ts`, `src/components/Gestao/beta/TelaNovoAlbum.tsx`

**Interfaces:**
- Consumes: Tasks 6 e 7; `FaixaEnvio`, `ExtraMaterialEditor`, `LoadErrorState`, `salvarFoco`/`salvarFocosFaixas`. Lê o perfil e o catálogo pelos **mesmos endpoints de hoje** (`/api/user/me`, `/api/gestao/musicas-em-chart`); nenhuma leitura nova.
- Produces: `export function TelaNovoAlbum({ artistaInicial, retroativoInicial }: { artistaInicial?: string; retroativoInicial?: boolean })`, com `data-tela="novo-album"` na raiz.

- [ ] **Step 1: Escrever o hook e a tela**

Seções do desenho (5.2): **O álbum** (artista, título, tipo, data real) · **Faixas** (stepper 1-30, aviso de multidisco, N `FaixaAlbumEditor`) · **Arquivos** (capa por arquivo ou link, encartes) · **Extras** (`ExtraMaterialEditor`) · Publicar. **Sem duplo aviso** — publica direto, como hoje. Ao fim, a linha de saída "Quer acrescentar faixas a um álbum que já lançou? → Substituir nos Charts", que navega para `?tab=album&acao=substituir`.

`retroativoInicial` vem do `?acao=retroativo` e é lido **só ao montar**. Depois de publicar: grava o foco das faixas que saíram como single com o Código único devolvido, e mostra o aviso de faixas que faltaram (`faixasIneditasEsperadas` − `faixasIneditasGravadas`), como hoje.

- [ ] **Step 2: Conferir compilação e cor**

Run: `bunx tsc --noEmit -p . && bun scripts/cor-sem-token.ts --conferir`
Expected: tsc limpo; `cor-sem-token` não sobe.

- [ ] **Step 3: Commit**

```bash
git add src/components/Gestao/beta/useNovoAlbum.ts src/components/Gestao/beta/TelaNovoAlbum.tsx
git commit -m "tela Novo álbum do Beta, nos dois temas"
```

## Task 9: A tela "Substituir nos Charts"

**Files:**
- Create: `src/components/Gestao/beta/useSubstituirAlbum.ts`, `src/components/Gestao/beta/TelaSubstituirAlbum.tsx`

**Interfaces:**
- Consumes: Tasks 6 e 7; `/api/gestao/meus-albuns` (leitura de hoje, a mesma da tela atual — nenhuma leitura nova).
- Produces: `export function aoTrocarAlbum(f, album)` em `src/lib/gestao/novoAlbum.ts`; `export function TelaSubstituirAlbum({ artistaInicial }: { artistaInicial?: string })`, com `data-tela="substituir-album"` na raiz.

- [ ] **Step 1: Escrever o teste do caso que morde**

Em `novoAlbum.test.ts`:

```ts
test("trocar o álbum escolhido mantém as faixas novas já preenchidas", () => {
  const antes = { album: A, faixas: [{ num: 1, titulo: "Nova", inedita: true, mediaUrl: "x" }] };
  const depois = aoTrocarAlbum(antes, B);
  expect(depois.faixas).toEqual(antes.faixas);   // ninguém perde o que digitou
  expect(depois.album).toBe(B);                   // faixas de hoje e encarte acompanham
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test src/lib/gestao/novoAlbum.test.ts -t "trocar o álbum"`
Expected: FAIL — `aoTrocarAlbum` não existe.

- [ ] **Step 3: Implementar `aoTrocarAlbum` e a tela**

`export function aoTrocarAlbum(f, album)` em `novoAlbum.ts`. A tela desenha as seções do desenho (5.3): **Qual álbum** (busca, o escolhido e quantas faixas tem hoje) · **Faixas novas** (stepper + `FaixaAlbumEditor` com rótulo "Nova faixa #N") · **Trocar arquivos** (nova capa por arquivo ou link; encarte atual e novo) · Substituir.

- [ ] **Step 4: Rodar e conferir**

Run: `bun test src/lib/gestao/novoAlbum.test.ts && bunx tsc --noEmit -p . && bun scripts/cor-sem-token.ts --conferir`
Expected: todos passam; tsc limpo; `cor-sem-token` não sobe.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gestao/novoAlbum.ts src/lib/gestao/novoAlbum.test.ts src/components/Gestao/beta/useSubstituirAlbum.ts src/components/Gestao/beta/TelaSubstituirAlbum.tsx
git commit -m "tela Substituir nos Charts do Beta, nos dois temas"
```

## Task 10: Ligar o álbum na rota, com o `?acao=` que fica

**Files:**
- Modify: `src/routes/empire-play.gestao.index.tsx`, `scripts/original-intocado.test.ts`, `scripts/navegador/cenas-beta.mjs`, `scripts/conferir-tv.sh`
- Create: `scripts/navegador/gestao-novo-album.mjs`

**Interfaces:**
- Consumes: `TelaNovoAlbum` (Task 8), `TelaSubstituirAlbum` (Task 9), `conferirNomesAcessiveis` (Task 1).
- Produces: no Beta, `?tab=album` e `?tab=album&acao=retroativo` abrem "Novo álbum"; `?tab=album&acao=substituir` abre "Substituir nos Charts".

- [ ] **Step 1: Escrever o roteiro, que falha antes do desvio**

`scripts/navegador/gestao-novo-album.mjs`, nos dois temas:
- **Desvio:** `?tab=album` → `[data-tela="novo-album"]`; `&acao=retroativo` → a mesma tela, **com a data real já ligada**; `&acao=substituir` → `[data-tela="substituir-album"]`; versão anterior → a tela de hoje nas três.
- **O `?acao=` que fica:** depois de a tela abrir por `&acao=substituir`, esperar o tempo que o efeito da rota levaria para tirar o parâmetro e conferir que **a URL ainda tem `acao=substituir`** e que a tela continua sendo a de substituir. Recarregar a página traz a mesma tela.
- **Quantidade de faixas:** preencher a faixa #3, baixar o stepper para 2, subir para 3 e conferir que o que estava na #1 e #2 ficou (Review Focus 1).
- **Multidisco:** com "Deluxe", a coluna de disco aparece; trocando para "EP", some e a ordem volta corrida (Review Focus 4).
- **Substituir:** escolher um álbum, preencher uma faixa nova, trocar de álbum e conferir que a faixa ficou (Review Focus 5).
- **Publicar:** o corpo do POST campo a campo nas duas telas; dois toques → 1 POST só; upload que falha → zero POST.
- **Erro de leitura que CHEGA (aprendizado 44):** com `/api/gestao/meus-albuns` caindo, a tela de substituir diz que a leitura falhou e oferece "Tentar novamente" — nunca "você não tem álbum nenhum".
- **Acessibilidade e layout largo:** `conferirNomesAcessiveis` → 0 e 0; `conferirLayoutLargo` em 768/1300/1893.

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun run build && node scripts/navegador/gestao-novo-album.mjs > /tmp/album-antes.log 2>&1; grep -c FALHA /tmp/album-antes.log`
Expected: falha no bloco do desvio.

- [ ] **Step 3: Ligar o desvio e guardar o `?acao=`**

Na rota, calcular **uma vez** qual tela nova o caso pede (`musica` · `video` · `album` · `substituir-album` · `painel` · nenhuma) e usar isso em dois lugares:
1. o `if` que escolhe o componente;
2. a guarda do efeito que tira o `?acao=` da URL, que passa a sair cedo quando há tela nova — para as telas novas o parâmetro **fica** (é estado de tela, não de modal), e para a `Gestao.tsx` o efeito roda exatamente como hoje.

`?acao=retroativo` chega em `TelaNovoAlbum` como `retroativoInicial`, lido só ao montar.

- [ ] **Step 4: Reescrever o motivo na catraca**

A entrada da rota em `EXCECOES` passa a descrever o desvio inteiro **e** a guarda do efeito, com o porquê: sem ela, `?acao=substituir` sairia da URL e a tela trocaria sozinha debaixo do jogador.

- [ ] **Step 5: Cadastrar as cenas**

`gestao-novo-album` (a tela), `gestao-novo-album-faixa` (uma faixa aberta), `gestao-novo-album-tipo` (a folha dos tipos) e `gestao-substituir-album` (a tela de substituir).

- [ ] **Step 6: Etapa na esteira**

```bash
etapa "novo álbum e substituir no Beta (fase 8)" node scripts/navegador/gestao-novo-album.mjs
```

- [ ] **Step 7: Rodar tudo e ver passar**

Run: `bun run build`, depois, um de cada vez: `gestao-novo-album.mjs`, `gestao-novo-video.mjs`, `gestao-nova-musica.mjs`, `bun test scripts/original-intocado.test.ts`, `anterior-igual.mjs`.
Expected: os três roteiros sem FALHA; a catraca só com as 2 herdadas; `anterior-igual` com **0 diferenças**.

- [ ] **Step 8: Commit**

```bash
git add src/routes/empire-play.gestao.index.tsx scripts/original-intocado.test.ts scripts/navegador/cenas-beta.mjs scripts/navegador/gestao-novo-album.mjs scripts/conferir-tv.sh
git commit -m "no Beta, ?tab=album abre as telas novas; o ?acao= de tela fica na URL"
```

---

# GRUPO D — painel e fechamento (um construtor)

## Task 11: O painel de entrada

**Files:**
- Create: `src/components/Gestao/beta/TelaGestaoInicio.tsx`, `scripts/navegador/gestao-painel.mjs`
- Modify: `src/routes/empire-play.gestao.index.tsx`, `scripts/original-intocado.test.ts`, `scripts/navegador/cenas-beta.mjs`, `scripts/navegador/gestao-nova-musica.mjs`, `scripts/conferir-tv.sh`

**Interfaces:**
- Consumes: `AvisoPerfilArtistas` e `MeusSpotlightBanners` (app original, importados sem alteração); `ScrollRow`; `useJogador`.
- Produces: `export function TelaGestaoInicio({ nome }: { nome?: string })`, com `data-tela="gestao-inicio"` na raiz. No Beta, `/empire-play/gestao` sem `tab` e sem `acao` abre esta tela.

- [ ] **Step 1: Escrever o roteiro, que falha antes do desvio**

`scripts/navegador/gestao-painel.mjs`, nos dois temas:
- **Desvio:** `/empire-play/gestao` no Beta → `[data-tela="gestao-inicio"]`; na versão anterior → o painel de hoje; `?acao=editar` → a tela de hoje.
- **Os dois blocos preservados:** com um artista sem nacionalidade nos dados, o aviso aparece; a lista de Spotlight Banners aparece (é o destino do item do Meu Império).
- **Os 3 atalhos navegam de verdade:** tocar em "Novo vídeo" leva a `?tab=video` **e abre a tela nova** — é o buraco que esta entrega fecha.
- **O `?nome=` segue adiante:** entrando em `/empire-play/gestao?nome=Artista%20Teste`, o atalho leva o `nome` na URL e a tela nova abre com o artista preenchido.
- **"Editar meus lançamentos"** leva a `/meus-lancamentos`.
- **Acessibilidade e layout largo:** `conferirNomesAcessiveis` → 0 e 0; `conferirLayoutLargo` em 768/1300/1893.

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun run build && node scripts/navegador/gestao-painel.mjs > /tmp/painel-antes.log 2>&1; grep -c FALHA /tmp/painel-antes.log`
Expected: falha no bloco do desvio.

- [ ] **Step 3: Escrever a tela e ligar o desvio**

A tela do desenho (5.4): cabeçalho "Gestão" com "Editar meus lançamentos" → `/meus-lancamentos`; `AvisoPerfilArtistas`; `ScrollRow` com os 3 atalhos (que levam o `?nome=` adiante quando ele veio); `MeusSpotlightBanners`. Na rota, o caso `painel` da escolha única da Task 10.

- [ ] **Step 4: Fechar o motivo na catraca, as cenas e a esteira**

O motivo passa a descrever o desvio completo das **cinco** telas. Cena `gestao-inicio`. Nota de `gestao-nova-musica.mjs:78` (`'o painel de entrada fica como está'`) reescrita. Etapa `etapa "painel da Gestão no Beta (fase 8)" node scripts/navegador/gestao-painel.mjs`.

- [ ] **Step 5: Rodar tudo e ver passar**

Run: `bun run build`, depois os quatro roteiros da Gestão, um de cada vez, `bun test scripts/original-intocado.test.ts` e `anterior-igual.mjs`.
Expected: sem FALHA; catraca só com as 2 herdadas; `anterior-igual` **0 diferenças**.

- [ ] **Step 6: Commit**

```bash
git add src/components/Gestao/beta/TelaGestaoInicio.tsx src/routes/empire-play.gestao.index.tsx scripts/original-intocado.test.ts scripts/navegador/cenas-beta.mjs scripts/navegador/gestao-painel.mjs scripts/navegador/gestao-nova-musica.mjs scripts/conferir-tv.sh
git commit -m "painel de entrada da Gestão no Beta, com o aviso e os Spotlight Banners preservados"
```

## Task 12: Fechamento — os números e os documentos

**Files:**
- Modify: `docs/beta-fundacoes.md`, `docs/superpowers/proximos-passos.md`, `docs/superpowers/projetos/telas-antigas-no-beta.md`

- [ ] **Step 1: Medir o "depois"**

Run, um de cada vez, com o servidor conferido por `pgrep -af`:
```bash
bun run build
node scripts/navegador/nomes-acessiveis.mjs > /tmp/nomes-depois.log 2>&1
SO=gestao- node scripts/navegador/nomes-acessiveis.mjs > /tmp/nomes-gestao.log 2>&1
node scripts/navegador/tv-beta-auditoria.mjs > /tmp/auditoria-depois.log 2>&1
node scripts/navegador/contraste-nao-texto.mjs > /tmp/contraste-depois.log 2>&1
node scripts/navegador/tema.mjs > /tmp/tema-depois.log 2>&1
bun scripts/unslop-detector.ts > /tmp/unslop-depois.log 2>&1
bun scripts/cor-sem-token.ts --conferir
bash scripts/catracas.sh > /tmp/catracas.log 2>&1
```
Expected: `SO=gestao-` com saída 0 (0 e 0 nas telas desta entrega); `tema.mjs` TUDO OK; `cor-sem-token` não subiu e `Gestao/beta` com 0 cor crua.

- [ ] **Step 2: Conferir que `Gestao.tsx` não foi tocada**

Run: `git diff --numstat origin/main -- src/components/EmpirePlay/Gestao.tsx`
Expected: **vazio**.

- [ ] **Step 3: Rodar a esteira por partes**

A esteira inteira derruba o `workerd` local (conhecido desde a fase 2+3). Rodar em quatro blocos, um de cada vez, conferindo com `pgrep -af` (com `-f`!) que o servidor está vivo entre eles:

1. catracas e testes puros (`bash scripts/catracas.sh`, `bun test`)
2. os quatro roteiros da Gestão (`gestao-nova-musica`, `gestao-novo-video`, `gestao-novo-album`, `gestao-painel`)
3. as auditorias (`tv-beta-auditoria`, `contraste-nao-texto`, `tema`, `nomes-acessiveis`)
4. `anterior-igual` e o resto da esteira

Anotar, bloco a bloco, o que passou, o que reprovou e **o que não chegou a rodar** — sem anunciar como passado o que não rodou (aprendizado 53).

- [ ] **Step 4: Escrever os números**

Em `docs/superpowers/projetos/telas-antigas-no-beta.md`, uma seção "Entrega 2", no molde da "Entrega 1": o que existe e onde, a tabela de provas, os números antes/depois (auditoria, nomes acessíveis, detector) e as pendências que a entrega revelou. Em `docs/beta-fundacoes.md`, atualizar a tabela "Criar: destinos" e o parágrafo "Por que só 'Nova música' mudou de tela". Em `docs/superpowers/proximos-passos.md`, a linha da fase 8 em "Onde estamos" e os aprendizados novos.

- [ ] **Step 5: Commit**

```bash
git add docs/
git commit -m "fecha a entrega 2 da fase 8: números medidos e documentos atualizados"
```

- [ ] **Step 6: Capturas e revisão final**

Capturas lado a lado (versão anterior | Beta) das quatro telas, com legenda, e **uma revisão no modelo mais caro** sobre o ramo inteiro (modo econômico). Corrigir só Critical/Important; Minor vira pendência listada. **Só então perguntar ao dono sobre o main.**
