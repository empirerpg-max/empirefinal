# Performance em fotos + registro de lançamento de vídeo — plano de execução

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma caixinha "Performance em fotos" na tela "Novo vídeo" do Beta publica um tópico no Fórum › Vídeos com 3 a 10 fotos e um texto de 5 parágrafos, e todo lançamento de vídeo passa a gravar seu ponto em REGISTRO.

**Architecture:** O lançamento é uma linha comum da aba "Music Videos" (D1-primeiro), com `Tipo de vídeo = Performance em fotos`, o texto na coluna I (Descrição) e as URLs das fotos numa coluna nova V, em JSON. As regras de jogo ficam em módulos puros (`src/lib/gestao/novoVideo.ts` no front, `backend/src/services/registroDeLancamento.ts` no servidor) e as telas não decidem nada. O registro usa o mesmo `registrarAuditLog` do comentário, uma linha por música vinculada.

**Tech Stack:** TypeScript, React 19 + TanStack Start/Router, TanStack Query, Tailwind v4 com tokens próprios, Cloudflare Workers + D1, Google Sheets como backup, `bun test`, roteiros Playwright em `scripts/navegador/`.

**Spec:** `docs/superpowers/specs/2026-12-23-performance-em-fotos-design.md`

## Global Constraints

- **Só no Beta.** Nenhum arquivo da versão anterior muda: `src/components/EmpirePlay/Forum.tsx`, `Gestao.tsx` e demais telas antigas ficam byte a byte iguais (catraca `original-intocado`; rodar `git fetch --unshallow` antes de `scripts/catracas.sh`).
- **"Music Videos" é D1-primeiro.** Toda escrita passa por `googleSheetsService.principal.updateValues`; nunca editar a planilha à mão.
- **Coluna nova só DEPOIS da U.** `VIDEOS_COLUNAS` (A..U) não pode ser reordenada; o que vier depois cai em `colunas_extra_json`.
- **Título sempre com o prefixo `Artista - `** em "Music Videos"!B.
- **Toda rota que recebe número de linha confere com `erroDeLinha`** (`backend/src/services/linhaCerta.ts`), falha fechada (409).
- **Nada de cor crua**: só tokens (`text-foreground`, `bg-superficie-1`, `border-linha`, `text-texto-secundario`, `text-destaque`, `text-texto-perigo`, `bg-veu-60`, `text-texto-sobre-midia`). `bun scripts/cor-sem-token.ts --conferir` não pode subir.
- **Toda camada por cima usa `useHistoryOverlay`**; botão com texto leva `min-w-0`, padding real, ícone `shrink-0`.
- Valores fixos do desenho: **mínimo 3 fotos, máximo 10**, **mínimo 5 parágrafos**, tipo de vídeo `Performance em fotos`, tipo de registro `PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)`, **uma linha de REGISTRO por música vinculada**, material antigo registra igual, categoria fora do mapa não gera linha.

## Review Focus

1. **Coluna V com conteúdo que não é JSON** (célula legada, texto colado à mão): a galeria tem de ficar vazia e o tópico abrir, nunca quebrar a tela. → teste na Task 5.
2. **Vídeo normal depois da mudança**: tópico sem fotos continua abrindo no player de vídeo; a galeria não pode sequestrar o cabeçalho. → teste na Task 7.
3. **Música vinculada que não está em EDIÇÃO CHARTS**: o registro grava as que dá, avisa as que faltaram, e nunca grava uma linha com o título errado. → teste na Task 4.
4. **Texto com 5 quebras de linha mas sem conteúdo** (espaços, linhas vazias): não pode passar na trava de 5 parágrafos. → teste na Task 1.
5. **Fotos que sobem e publicação que falha depois**: as fotos enviadas naquela tentativa são descartadas, como o vídeo órfão de hoje. → teste na Task 2.

---

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/gestao/novoVideo.ts` (modificar) | regras puras da tela de criar: constantes, validação, resumo, payload, envio das fotos |
| `backend/src/services/registroDeLancamento.ts` (criar) | mapa categoria → tipo de registro e a gravação de uma linha por música |
| `backend/src/services/reconciliacaoLancamento.ts` (criar) | contagem e completação das linhas de REGISTRO de lançamento, com data de corte |
| `backend/src/controllers/gestaoController.ts` (modificar) | `CreateVideoPayload` ganha `fotos`; `criarVideoNoCatalogo` grava I e V e chama o registro |
| `backend/src/controllers/empirePlayController.ts` (modificar) | `buildCleanItem` devolve `fotos`; a lista de vídeos filtra por `incluirFotos` |
| `backend/src/controllers/videoEditarController.ts` (modificar) | editar fotos e texto, com `erroDeLinha` |
| `src/components/Beta/GaleriaFotos.tsx` (criar) | peça: fileira de fotos com setas, contador e foto inteira |
| `src/components/Lancamento/beta/CabecalhoLancamento.tsx` (modificar) | galeria no lugar do player quando há fotos |
| `src/components/Lancamento/beta/ConteudoPerformanceFotos.tsx` (criar) | o texto em parágrafos no corpo do tópico |
| `src/components/Gestao/beta/TelaNovoVideo.tsx` + `useNovoVideo.ts` (modificar) | a caixinha e os campos de foto/texto |
| `src/components/Forum/beta/useListasForum.ts` (modificar) | pedir a lista com `incluirFotos=1` |

---

### Task 1: Regras puras da performance em fotos

**Files:**
- Modify: `src/lib/gestao/novoVideo.ts`
- Test: `src/lib/gestao/novoVideo.test.ts`

**Interfaces:**
- Consumes: `FormularioVideo`, `validarNovoVideo`, `montarResumo`, `montarPayload`, `aoTrocarCategoria` (já existem no arquivo).
- Produces: `CATEGORIA_PERFORMANCE_FOTOS = "Performance em fotos"`, `MIN_FOTOS = 3`, `MAX_FOTOS = 10`, `MIN_PARAGRAFOS = 5`, `contarParagrafos(texto: string): number`, `FormularioVideo` com os campos novos `performanceEmFotos: boolean` e `fotos: string[]`.

- [ ] **Step 1: Write the failing tests** em `src/lib/gestao/novoVideo.test.ts`

```ts
test("contarParagrafos ignora linha vazia e linha só de espaço", () => {
  expect(contarParagrafos("a\n\nb\n   \nc")).toBe(3);
  expect(contarParagrafos("\n\n\n\n\n")).toBe(0);
});
test("performance em fotos exige 3 fotos", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: ["a", "b"], descricao: "1\n2\n3\n4\n5" });
  expect(validarNovoVideo(f)).toBe("Envie pelo menos 3 fotos da performance.");
});
test("performance em fotos não aceita mais de 10 fotos", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: Array(11).fill("a"), descricao: "1\n2\n3\n4\n5" });
  expect(validarNovoVideo(f)).toBe("No máximo 10 fotos por performance.");
});
test("performance em fotos exige 5 parágrafos — 5 linhas vazias não valem", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: ["a", "b", "c"], descricao: "um\n\n \n\n" });
  expect(validarNovoVideo(f)).toBe("O texto da performance precisa de pelo menos 5 parágrafos.");
});
test("performance em fotos não exige arquivo de vídeo", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: ["a", "b", "c"], descricao: "1\n2\n3\n4\n5", mediaUrl: "" });
  expect(validarNovoVideo(f)).toBeNull();
});
test("vídeo comum não ganhou trava nenhuma", () => {
  expect(validarNovoVideo(form())).toBeNull();
});
test("montarPayload leva as fotos e a descrição", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: ["u1", "u2", "u3"], descricao: "1\n2\n3\n4\n5" });
  const p = montarPayload(f, { playerName: "Ana" });
  expect(p.fotos).toEqual(["u1", "u2", "u3"]);
  expect(p.descricao).toBe("1\n2\n3\n4\n5");
  expect(p.categoriaVideo).toBe("Performance em fotos");
});
test("resumo mostra quantas fotos e quantos parágrafos", () => {
  const f = form({ performanceEmFotos: true, categoria: CATEGORIA_PERFORMANCE_FOTOS, fotos: ["a", "b", "c"], descricao: "1\n2\n3\n4\n5" });
  const r = montarResumo(f);
  expect(r.itens).toContainEqual({ label: "Fotos", valor: "3" });
  expect(r.itens).toContainEqual({ label: "Texto", valor: "5 parágrafos" });
});
test("marcar performance em fotos desliga o programa da Empire TV", () => {
  expect(aoTrocarCategoria(CATEGORIA_PERFORMANCE_FOTOS, { musicas: [musica(1)], programa: true, dataPrograma: "2026-12-31" }))
    .toEqual({ musicas: [musica(1)], programa: false, dataPrograma: "" });
});
```

`form()` ganha `performanceEmFotos: false` e `fotos: []` nos valores padrão.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/gestao/novoVideo.test.ts`
Esperado: FALHA em `contarParagrafos is not a function` e nos novos campos.

- [ ] **Step 3: Implement em `src/lib/gestao/novoVideo.ts`**

Acrescenta as quatro constantes, `contarParagrafos(texto: string): number` (linhas com conteúdo depois de `trim`), os dois campos em `FormularioVideo`, o ramo de `validarNovoVideo` (ordem: artista → título → fotos → texto → músicas, com as travas de vídeo puladas quando `performanceEmFotos`), as duas linhas de `montarResumo` e `fotos`/`descricao` em `montarPayload`. `CATEGORIA_PERFORMANCE_FOTOS` **não** entra em `CATEGORIAS_VIDEO` (a caixinha é que define a categoria) nem em `CATEGORIAS_COM_PROGRAMA_EMPIRE_TV`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/gestao/novoVideo.test.ts`
Esperado: PASSA, inclusive a catraca de fidelidade que já existe no arquivo.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gestao/novoVideo.ts src/lib/gestao/novoVideo.test.ts
git commit -m "Regras da performance em fotos (3 a 10 fotos, 5 parágrafos)"
```

---

### Task 2: Envio das fotos, com descarte em caso de falha

**Files:**
- Modify: `src/lib/gestao/novoVideo.ts`
- Test: `src/lib/gestao/novoVideo.test.ts`

**Interfaces:**
- Consumes: `Enviador` e `ERRO_ENVIO_PADRAO` de `./novaMusica`, `fatia` de `@/lib/envioComProgresso`, o padrão de `subirArquivosVideo` (mesmo arquivo).
- Produces: `subirFotosPerformance(a: { fotos: File[]; capa: File | null; artista: string; titulo: string }, enviar: Enviador, aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void): Promise<{ capaUrl: string; fotosUrls: string[] } | { erro: string; enviadasAgora: string[] }>`

- [ ] **Step 1: Write the failing tests**

```ts
test("sobe capa e fotos na ordem, com uma barra só", async () => { /* enviador falso conta as chamadas e devolve url por nome; espera fotosUrls na ordem e pct crescente */ });
test("foto que falha no meio aborta e devolve as que já subiram", async () => {
  const r = await subirFotosPerformance({ fotos: [f1, f2, f3], capa: null, artista: "Ana", titulo: "X" }, enviadorQueFalhaNaSegunda);
  expect("erro" in r && r.enviadasAgora).toEqual(["url-de-f1"]);
});
test("capa que falha não envia foto nenhuma", async () => { /* enviador falso: nenhuma chamada depois da capa */ });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/gestao/novoVideo.test.ts`
Esperado: FALHA com `subirFotosPerformance is not a function`.

- [ ] **Step 3: Implement `subirFotosPerformance` em `src/lib/gestao/novoVideo.ts`**

Capa primeiro (pasta `video`, nome `CAPA_VIDEO_<artista>_<titulo>_<ts>.jpg`, como hoje), depois cada foto na pasta `video` com nome `FOTO_PERF_<artista>_<titulo>_<i>_<ts>.jpg`. Barra única por `fatia(i, total, ...)`, só pra frente (`Math.max`), como `subirArquivosVideo`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/gestao/novoVideo.test.ts` → PASSA.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gestao/novoVideo.ts src/lib/gestao/novoVideo.test.ts
git commit -m "Envio das fotos da performance com descarte em caso de falha"
```

---

### Task 3: Servidor grava a galeria em "Music Videos"

**Files:**
- Modify: `backend/src/controllers/gestaoController.ts`
- Test: `scripts/performance-fotos-servidor.test.ts`

**Interfaces:**
- Consumes: `criarVideoNoCatalogo(body: CreateVideoPayload)` e o `rowValues` A..T que ela já monta.
- Produces: `CreateVideoPayload` com `fotos?: string[]`; a linha gravada passa a ir de `A` a `V`.

- [ ] **Step 1: Write the failing test** em `scripts/performance-fotos-servidor.test.ts`, no molde de `scripts/video-clipe-editar.test.ts` (controlador de verdade, planilhas falsas que guardam o que foi escrito)

```ts
test("grava tipo, texto, capa e fotos nas colunas certas", async () => {
  await criarVideoNoCatalogo({ tituloVideo: "Noite no Teatro", artistaResponsavel: "Ana", categoriaVideo: "Performance em fotos",
    musicasVinculadas: ["Ana - Hino"], descricao: "1\n2\n3\n4\n5", fotos: ["u1", "u2", "u3"], capaUrl: "", nomeJogador: "Jogadora" });
  const l = linhaGravada("Music Videos");
  expect(l[col("B")]).toBe("Ana - Noite no Teatro");
  expect(l[col("H")]).toBe("Performance em fotos");
  expect(l[col("I")]).toBe("1\n2\n3\n4\n5");
  expect(l[col("M")]).toBe("");
  expect(l[col("T")]).toBe("u1");                       // sem capa, a 1ª foto
  expect(JSON.parse(l[col("V")])).toEqual(["u1", "u2", "u3"]);
  expect(escritas[0].intervalo).toMatch(/^A\d+:V\d+$/);
});
test("sem link de vídeo nenhum, publica mesmo assim", async () => { /* success: true */ });
test("menos de 3 fotos é recusado no servidor", async () => {
  const r = await criarVideoNoCatalogo({ ...base, fotos: ["u1"] });
  expect(r).toEqual({ success: false, error: "Envie pelo menos 3 fotos da performance." });
});
test("texto com menos de 5 parágrafos é recusado no servidor", async () => { /* idem */ });
test("vídeo comum continua exigindo formato válido e gravando A:T", async () => { /* regressão */ });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/performance-fotos-servidor.test.ts`
Esperado: FALHA (hoje a coluna I sai vazia, não existe V e o formato de vídeo é exigido).

- [ ] **Step 3: Implement em `criarVideoNoCatalogo`**

`fotos` entra em `CreateVideoPayload`. Com `tipo === "Performance em fotos"`: pula `erroVideoDoDrive`/`erroSeLinkDePastaDrive` do vídeo, confere 3 a 10 fotos e 5 parágrafos (mesmas mensagens do front; o front é conveniência, o servidor é a trava), grava `descricao` em I, `JSON.stringify(fotos)` em V, e usa `capaUrl || fotos[0]` em T. O intervalo vira `A${linha}:V${linha}` e `rowValues` ganha a 22ª posição. Vídeo comum grava `""` em V.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test scripts/performance-fotos-servidor.test.ts` → PASSA.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/gestaoController.ts scripts/performance-fotos-servidor.test.ts
git commit -m "Grava a performance em fotos em Music Videos (texto em I, fotos em V)"
```

---

### Task 4: Registro de lançamento (serviço e ligação)

**Files:**
- Create: `backend/src/services/registroDeLancamento.ts`
- Modify: `backend/src/controllers/gestaoController.ts`
- Test: `scripts/registro-lancamento.test.ts`

**Interfaces:**
- Consumes: `registrarAuditLog({ nomeJogador, titulo, tipo, codigoUnico })` de `../controllers/registroLogController`; `registrarLogSistema` de `./logSistemaService`; `CATEGORIAS_VIDEO` e `CATEGORIA_PERFORMANCE_FOTOS` de `../../src/lib/gestao/novoVideo` (só pro teste de cobertura do mapa).
- Produces:
  - `TIPO_POR_CATEGORIA: Record<string, string>`
  - `tipoDoRegistro(categoria: string): string | null`
  - `registrarLancamentoNoRegistro(p: { nomeJogador: string; categoria: string; musicas: string[] }): Promise<{ tipo: string | null; gravadas: number; faltaram: string[] }>`

- [ ] **Step 1: Write the failing test** em `scripts/registro-lancamento.test.ts`

```ts
test("toda categoria do formulário tem tipo de registro", () => {
  for (const c of [...CATEGORIAS_VIDEO, CATEGORIA_PERFORMANCE_FOTOS]) expect(tipoDoRegistro(c)).toBeTruthy();
});
test("os tipos são os aprovados pelo dono", () => {
  expect(tipoDoRegistro("Music Video")).toBe("VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)");
  expect(tipoDoRegistro("Visualizer")).toBe("VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)");
  expect(tipoDoRegistro("Performance")).toBe("PERFORMANCE (EVENTOS & DIVULGAÇÃO)");
  expect(tipoDoRegistro("Live")).toBe("TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM)");
  expect(tipoDoRegistro("Comercial")).toBe("COMERCIAIS (VÍDEOS, BANNERS)");
  expect(tipoDoRegistro("Behind the Scenes")).toBe("VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)");
  expect(tipoDoRegistro("Performance em fotos")).toBe("PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)");
});
test("uma linha por música vinculada", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Behind the Scenes", musicas: ["Ana - Um", "Ana - Dois", "Ana - Três"] });
  expect(r.gravadas).toBe(3);
  expect(linhasDeRegistro()).toHaveLength(3);
});
test("música que não resolve em EDIÇÃO CHARTS entra em faltaram e não grava linha errada", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance", musicas: ["Ana - Existe", "Ana - Não existe"] });
  expect(r.gravadas).toBe(1);
  expect(r.faltaram).toEqual(["Ana - Não existe"]);
});
test("categoria fora do mapa: nenhuma linha e um aviso em LOGS", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Coisa Nova", musicas: ["Ana - Um"] });
  expect(r).toEqual({ tipo: null, gravadas: 0, faltaram: ["Ana - Um"] });
  expect(logs[0].categoria).toBe("Falha de escrita");
});
test("publicar vídeo chama o registro e devolve warning quando falta música", async () => { /* criarVideoNoCatalogo com planilha falsa */ });
test("material antigo registra igual", async () => { /* dataLancamento no passado → gravadas: 1 */ });
test("tipo que não está em DADOS!U avisa em LOGS e grava assim mesmo", async () => {
  dados.U = [["PERFORMANCE (EVENTOS & DIVULGAÇÃO)"]];            // a linha nova ainda não existe
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance em fotos", musicas: ["Ana - Hino"] });
  expect(r.gravadas).toBe(1);
  expect(logs[0].oQueAconteceu).toContain("não está na tabela de valores");
});
test("três músicas custam uma leitura só de EDIÇÃO CHARTS", async () => {
  await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance", musicas: ["Ana - Um", "Ana - Dois", "Ana - Três"] });
  expect(leituras.filter((l) => l.aba === "EDIÇÃO CHARTS")).toHaveLength(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/registro-lancamento.test.ts`
Esperado: FALHA — o módulo não existe.

- [ ] **Step 3: Implement `backend/src/services/registroDeLancamento.ts`**

O mapa exatamente como a tabela do desenho. `registrarLancamentoNoRegistro` resolve o tipo (sem tipo: `registrarLogSistema` e devolve `gravadas: 0`), confere uma vez que o tipo está em `DADOS!U:U` (não bloqueia: só `registrarLogSistema` quando falta, porque sem a linha o `VLOOKUP` de `REGISTRO!E` deixa o ponto sem valor), e chama `registrarAuditLog` uma vez por música, somando `gravadas` e juntando em `faltaram` o que voltou `false`.

As até 3 músicas custam **uma** leitura de EDIÇÃO CHARTS, não três: resolver os títulos canônicos de uma vez (`buscarNomeCanonico` lê a aba por chamada, e o caminho do comentário já estourou o tempo do Worker fazendo isso uma vez só — ver `forumController.ts:812-819`). Resolva os nomes no serviço e passe cada um pronto para `registrarAuditLog`, ou acrescente a essa função um parâmetro de nome já resolvido; o que não pode é N leituras da mesma aba.

- [ ] **Step 4: Ligar em `criarVideoNoCatalogo`**

Depois de gravar a linha e de copiar o Código único, chama o serviço com `nomeJogador`, `tipo` e `musicasVinculadas`; o que faltou vira `warning` ("o ponto de X não entrou — avise o Admin"). Não desfaz a publicação. A fila da Empire TV herda de graça (`gestaoEmpireTvController` delega).

- [ ] **Step 5: Run tests to verify they pass**

Run: `bun test scripts/registro-lancamento.test.ts scripts/performance-fotos-servidor.test.ts` → PASSA.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/registroDeLancamento.ts backend/src/controllers/gestaoController.ts scripts/registro-lancamento.test.ts
git commit -m "Lançamento de vídeo grava uma linha em REGISTRO por música vinculada"
```

---

### Task 5: Leitura — campo `fotos` no item e filtro `incluirFotos`

**Files:**
- Modify: `backend/src/controllers/empirePlayController.ts`
- Test: `scripts/performance-fotos-leitura.test.ts`

**Interfaces:**
- Consumes: `buildCleanItem(record, sheetName, index)` (já exportada).
- Produces: `EmpirePlayCleanItem.fotos?: string[]`; `GET /api/empire-play/videos?incluirFotos=1`.

- [ ] **Step 1: Write the failing test**

```ts
test("coluna Fotos vira lista no item", () => {
  const i = buildCleanItem({ titulo_do_topico: "Ana - X", fotos: '["u1","u2"]', tipo_de_video: "Performance em fotos" }, "Music Videos", 0);
  expect(i.fotos).toEqual(["u1", "u2"]);
});
test("coluna Fotos com lixo não quebra: lista vazia", () => {
  expect(buildCleanItem({ titulo_do_topico: "Ana - X", fotos: "foto1, foto2" }, "Music Videos", 0).fotos).toBeUndefined();
});
test("vídeo sem coluna Fotos não ganha o campo", () => {
  expect(buildCleanItem({ titulo_do_topico: "Ana - X" }, "Music Videos", 0).fotos).toBeUndefined();
});
test("a lista esconde performance em fotos por padrão e mostra com incluirFotos=1", async () => {
  expect((await listar("")).map((v) => v.title)).toEqual(["Ana - Clipe"]);
  expect((await listar("?incluirFotos=1")).map((v) => v.title)).toEqual(["Ana - Clipe", "Ana - Noite no Teatro"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/performance-fotos-leitura.test.ts` → FALHA.

- [ ] **Step 3: Implement**

Em `buildCleanItem`, ler `getValue(record, ["fotos"])` e só pôr `item.fotos` quando o JSON é um array de strings não vazio (`try/catch`, nunca lança). No controlador da lista de vídeos, excluir `normalizeComparison(category) === "performance em fotos"` quando `url.searchParams.get("incluirFotos") !== "1"`.

- [ ] **Step 4: Run tests to verify they pass** → PASSA.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/empirePlayController.ts scripts/performance-fotos-leitura.test.ts
git commit -m "Lê as fotos do tópico e esconde a performance em fotos da lista antiga"
```

---

### Task 6: Peça `GaleriaFotos`

**Files:**
- Create: `src/components/Beta/GaleriaFotos.tsx`
- Modify: `scripts/navegador/beta-pecas.mjs` (cena nova) e `src/routes/beta-pecas.tsx` (vitrine)

**Interfaces:**
- Consumes: `VisualizadorFoto` de `@/components/Social/beta/VisualizadorFoto`; mecânica de `PostCarousel` (`src/components/Social/MidiaSocial.tsx`) — **copiar, não editar** (é compartilhada com a versão anterior).
- Produces: `GaleriaFotos({ fotos, rotulo }: { fotos: string[]; rotulo?: string })`.

- [ ] **Step 1: Acrescentar a peça à vitrine `/beta-pecas` com 1, 3 e 10 fotos**

- [ ] **Step 2: Escrever a cena no roteiro e rodar pra ver falhar**

Run: `node scripts/navegador/beta-pecas.mjs`
Esperado: FALHA — não acha `[data-peca="galeria-fotos"]`.

- [ ] **Step 3: Implement `src/components/Beta/GaleriaFotos.tsx`**

Fileira com `snap-x snap-mandatory`, setas só quando há pra onde ir (alvo de 44 px), contador "3/7" em `bg-veu-60`/`text-texto-sobre-midia` (iguais nos dois temas, porque ficam sobre foto), toque abre `VisualizadorFoto`. Uma foto só não mostra seta nem contador.

- [ ] **Step 4: Rodar o roteiro e as auditorias**

Run: `node scripts/navegador/beta-pecas.mjs && node scripts/navegador/contraste-nao-texto.mjs`
Esperado: PASSA nos dois temas.

- [ ] **Step 5: Commit**

```bash
git add src/components/Beta/GaleriaFotos.tsx src/routes/beta-pecas.tsx scripts/navegador/beta-pecas.mjs
git commit -m "Peça GaleriaFotos (fileira de fotos com setas, contador e foto inteira)"
```

---

### Task 7: O tópico mostra a galeria e o texto

**Files:**
- Create: `src/components/Lancamento/beta/ConteudoPerformanceFotos.tsx`
- Modify: `src/components/Lancamento/beta/CabecalhoLancamento.tsx`, `src/components/Lancamento/beta/PaginaLancamento.tsx`
- Modify: `scripts/navegador/forum-2-3.mjs`, `scripts/navegador/cenas-beta.mjs`

**Interfaces:**
- Consumes: `GaleriaFotos` (Task 6); `item.fotos` e `item.description` (Task 5); `CabecalhoLancamento` com a prop `video`.
- Produces: `CabecalhoLancamento` ganha `galeria?: { fotos: string[] }`; `ConteudoPerformanceFotos({ texto }: { texto: string })`.

- [ ] **Step 1: Escrever as cenas no roteiro `forum-2-3.mjs`**: tópico com fotos mostra a galeria e os parágrafos **e o cartão de comentários** (o tópico tem de comentar como qualquer outro — é o motivo de ser tópico e não revista); tópico de vídeo comum continua com o player; o tópico aparece na lista com o filtro "Performance em fotos" no tipo de vídeo.

- [ ] **Step 2: Rodar pra ver falhar**

Run: `node scripts/navegador/forum-2-3.mjs > /tmp/claude-0/s/028330972247/scratchpad/forum-2-3.txt 2>&1`
Esperado: FALHA — a galeria não existe na página do lançamento. (Saída inteira pro arquivo, nunca `| tail`.)

- [ ] **Step 3: Implement**

`PaginaLancamento` monta `galeria` quando `tipo === "video"` e `dados.fotos?.length`, e nesse caso **não** monta `playerDoVideo`; `CabecalhoLancamento` desenha `GaleriaFotos` no mesmo lugar do `VideoMediaBox`. `ConteudoPerformanceFotos` quebra o texto em parágrafos (`texto.split(/\n+/)`), cada um num `<p>` com `text-left`, `break-words` e espaço entre eles, em `text-foreground`.

- [ ] **Step 4: Rodar roteiro e auditorias de tema**

Run: `node scripts/navegador/forum-2-3.mjs && node scripts/navegador/tema.mjs && node scripts/navegador/tv-beta-auditoria.mjs`
Esperado: PASSA, inclusive a cena de vídeo comum (Review Focus 2).

- [ ] **Step 5: Commit**

```bash
git add src/components/Lancamento/beta src/components/Forum scripts/navegador
git commit -m "Tópico de performance em fotos: galeria no cabeçalho e texto em parágrafos"
```

---

### Task 8: A caixinha na tela "Novo vídeo"

**Files:**
- Modify: `src/components/Gestao/beta/TelaNovoVideo.tsx`, `src/components/Gestao/beta/useNovoVideo.ts`
- Modify: `scripts/navegador/gestao-novo-video.mjs`, `scripts/navegador/cenas-beta.mjs`

**Interfaces:**
- Consumes: Task 1 (regras) e Task 2 (`subirFotosPerformance`).
- Produces: `EstadoNovoVideo` ganha `performanceEmFotos`, `setPerformanceEmFotos`, `fotos: File[]`, `porFotos(files: FileList | File[]): void`, `tirarFoto(i: number)`, `moverFoto(de: number, para: number)`, `previasFotos: string[]`.

- [ ] **Step 1: Escrever as cenas no roteiro**: caixinha marcada esconde categoria e programa, mostra o campo de fotos, publica só com 3 fotos e 5 parágrafos; desmarcada, a tela volta a ser a de hoje. Cena em 320 px.

- [ ] **Step 2: Rodar pra ver falhar**

Run: `node scripts/navegador/gestao-novo-video.mjs > /tmp/claude-0/s/028330972247/scratchpad/novo-video.txt 2>&1`
Esperado: FALHA — não acha `[data-chave="performance-fotos"]`.

- [ ] **Step 3: Implement**

Interruptor abaixo de "Material antigo", no mesmo molde do de hoje. Marcado: `trocarCategoria(CATEGORIA_PERFORMANCE_FOTOS)`, esconde a linha de categoria e o bloco do programa, troca o campo de vídeo pelo de fotos (escolher vários, prévia em fileira, mover, tirar, contador "4 de 10") e rotula a Descrição como obrigatória com o contador de parágrafos. `publicar()` usa `subirFotosPerformance` no lugar de `subirArquivosVideo` e descarta as fotos enviadas se o POST falhar.

- [ ] **Step 4: Rodar roteiro, auditorias e a catraca de cor**

Run: `node scripts/navegador/gestao-novo-video.mjs && node scripts/navegador/contraste-nao-texto.mjs && bun scripts/cor-sem-token.ts --conferir`
Esperado: PASSA; o número da catraca de cor não sobe.

- [ ] **Step 5: Commit**

```bash
git add src/components/Gestao/beta scripts/navegador
git commit -m "Caixinha Performance em fotos na tela Novo vídeo do Beta"
```

---

### Task 9: Só o Fórum e "Meus Lançamentos" pedem os tópicos de foto

**Files:**
- Modify: `src/components/Forum/beta/useListasForum.ts`, `src/components/Lancamento/beta/MeusLancamentos.tsx`
- Test: `scripts/forum-lista-fotos.test.ts`

**Interfaces:**
- Consumes: o filtro da Task 5.
- Produces: `lerLista(aba, incluirFotos?)` e a chave de cache `["forum", "lista", "videos", { fotos: true }]`.

- [ ] **Step 1: Write the failing test**: `lerLista("videos", true)` chama `/api/empire-play/videos?incluirFotos=1`; `lerLista("musicas", true)` não muda a URL; a chave de cache do Fórum difere da do Catálogo.

- [ ] **Step 2: Run test to verify it fails** → `bun test scripts/forum-lista-fotos.test.ts`

- [ ] **Step 3: Implement**: o parâmetro na URL e na `queryKey` das três chamadas de vídeo do Fórum e de "Meus Lançamentos". `src/lib/catalogo/leituras.ts` **não muda**.

- [ ] **Step 4: Run tests and the catalog roteiro**

Run: `bun test scripts/forum-lista-fotos.test.ts && node scripts/navegador/catalogo-2-3.mjs`
Esperado: PASSA — o Catálogo continua sem os tópicos de foto.

- [ ] **Step 5: Commit**

```bash
git add src/components/Forum/beta/useListasForum.ts src/components/Lancamento/beta/MeusLancamentos.tsx scripts/forum-lista-fotos.test.ts
git commit -m "Fórum e Meus Lançamentos pedem os tópicos de foto; Catálogo não"
```

---

### Task 10: Editar fotos e texto depois de publicado

**Files:**
- Modify: `backend/src/controllers/videoEditarController.ts`, `src/components/Lancamento/beta/EditorVideoMidia.tsx`, `src/components/Lancamento/beta/EditorLancamento.tsx`
- Test: `scripts/performance-fotos-editar.test.ts`

**Interfaces:**
- Consumes: `erroDeLinha` + `identidadeDoClipe` + `respostaLinhaErrada` (`backend/src/services/linhaCerta.ts`); `trocarMidiaDoVideoController`.
- Produces: `PUT /api/editar/video` aceita `fotos?: string[]` e `descricao?: string`.

- [ ] **Step 1: Write the failing test**

```ts
test("troca as fotos e o texto nas colunas V e I", async () => { /* grava, confere intervalo e conteúdo */ });
test("linha de outro lançamento: 409 e nada gravado", async () => {
  const r = await editar({ rowIndex: 5, topicId: "video_outro", titulo: "Ana - Noite no Teatro", fotos: ["u1","u2","u3"] });
  expect(r.status).toBe(409);
  expect(escritas).toHaveLength(0);
});
test("editar pra menos de 3 fotos é recusado", async () => { /* 400, nada gravado */ });
test("editar não grava nada em REGISTRO", async () => { expect(linhasDeRegistro()).toHaveLength(0); });
```

- [ ] **Step 2: Run test to verify it fails** → `bun test scripts/performance-fotos-editar.test.ts`

- [ ] **Step 3: Implement** no controlador (confere a linha antes de qualquer escrita; grava só as colunas pedidas) e no editor do Beta (folha "Fotos" com trocar/mover/tirar e campo "Texto da performance", mesmas travas).

- [ ] **Step 4: Run tests and the editor roteiro**

Run: `bun test scripts/performance-fotos-editar.test.ts && node scripts/navegador/editor-2-3.mjs` → PASSA.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/videoEditarController.ts src/components/Lancamento/beta scripts/performance-fotos-editar.test.ts
git commit -m "Editar as fotos e o texto da performance depois de publicada"
```

---

### Task 11: Reconciliação do ponto de lançamento e catraca diária

**Files:**
- Create: `backend/src/services/reconciliacaoLancamento.ts`
- Modify: `backend/src/routes/api.ts`, `src/server.ts`
- Test: `scripts/reconciliacao-lancamento.test.ts`

**Interfaces:**
- Consumes: `gravarLinhaRegistro` (`registroLogController`), `tipoDoRegistro` (Task 4), o molde de contagem de `reconciliacaoRegistroController.ts`.
- Produces: `DATA_DE_CORTE` (constante ISO, o dia do deploy), `conferirRegistroDeLancamentos(): Promise<{ faltando: { jogador: string; titulo: string; tipo: string }[] }>`, `reconciliarLancamentos(confirmar: boolean)`, rota `GET /api/registro/reconciliar-lancamento` (só admin, `?confirmar=1`).

- [ ] **Step 1: Write the failing test**

```ts
test("lançamento anterior à data de corte não entra", async () => { /* faltando: [] */ });
test("conta 1 linha por música vinculada e aponta só a diferença", async () => { /* 3 músicas, 1 linha em REGISTRO → faltando.length === 2 */ });
test("dry-run não grava nada", async () => { expect(escritas).toHaveLength(0); });
test("com confirmar grava só o que falta, nunca duplica", async () => { /* 2 linhas novas */ });
```

- [ ] **Step 2: Run test to verify it fails** → `bun test scripts/reconciliacao-lancamento.test.ts`

- [ ] **Step 3: Implement** o serviço (ler "Music Videos" com `data_envio_iso >= DATA_DE_CORTE`, contar em REGISTRO por jogador + conteúdo canônico + tipo, completar a diferença de forma aditiva), a rota com gate de admin, e a passada no ciclo diário de `src/server.ts` junto das conferências de álbum e de clipe (só grava em LOGS o que não conseguir completar).

- [ ] **Step 4: Run tests and the full check**

Run: `bun test scripts/reconciliacao-lancamento.test.ts && scripts/conferir-tv.sh` → PASSA.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/reconciliacaoLancamento.ts backend/src/routes/api.ts src/server.ts scripts/reconciliacao-lancamento.test.ts
git commit -m "Reconciliação do ponto de lançamento, com data de corte, e catraca diária"
```

---

### Task 12: Fechamento — catracas, capturas e documentação

**Files:**
- Modify: `docs/beta-fundacoes.md`, `docs/superpowers/proximos-passos.md`

- [ ] **Step 1: Rodar tudo**

Run: `git fetch --unshallow; scripts/catracas.sh && bun test && scripts/conferir-tv.sh`
Esperado: PASSA, `original-intocado` inclusive.

- [ ] **Step 2: Capturas protótipo | app com legenda** (`lado-a-lado.mjs` com `LEGENDAS=`) das duas telas novas, nos dois temas.

- [ ] **Step 3: Documentar** a peça `GaleriaFotos` em `docs/beta-fundacoes.md` e o estado da fase em `docs/superpowers/proximos-passos.md`, com o aprendizado de processo da rodada.

- [ ] **Step 4: Commit**

```bash
git add docs
git commit -m "Documenta a performance em fotos (peça nova e estado da fase)"
```

- [ ] **Step 5: Perguntar ao dono antes de juntar ao main**, com as capturas e o lembrete de que a linha `PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)` precisa existir em `DADOS!T:W` antes de a caixinha ir ao ar, e de que o Admin para de lançar o ponto de vídeo à mão no dia do deploy.
