# Performance do Anníbal Páris — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Montar um MP4 de 230 s que case um registro de show com a música "bad friend", cortando na batida, mantendo continuidade de cor, nunca mostrando trompete em close fora dos trechos de sopro, e usando dois backdrops como telão do palco.

**Architecture:** A medição vira dado versionado (`scripts/performance/dados/annibal-*.json`); o catálogo classifica os 76 planos e produz pedaços utilizáveis; o agendador escolhe um pedaço por batida sob quatro regras duras; o render monta a lista de cortes num único comando ffmpeg. O `render.ts` existente é parametrizado para servir às duas peças; o agendamento por batida nasce ao lado do agendamento por frase da Clara Kant, sem tocar nele.

**Tech Stack:** TypeScript sob Bun (`bun test`), Python 3 com numpy para medição, ffmpeg/ffprobe para decodificação e encode.

**Spec:** `docs/superpowers/specs/2026-12-28-performance-annibal-design.md`

## Global Constraints

Valem para toda tarefa. Vêm da regra permanente do dono, repetida em 22/12 e 28/12.

- **O nome do artista é Anníbal Páris.** Nenhum outro nome de pessoa, banda, casa de show, marca de instrumento ou programa em arquivo, nome de arquivo, JSON gerado, comentário de código, mensagem de commit ou metadado.
- **Não escrever a lista de nomes proibidos em lugar nenhum**, nem para testá-la: escrevê-la é a própria coisa que a regra proíbe. O teste é invertido — a lista de cortes não pode conter texto livre, só números.
- **O MP4 sai com `-map_metadata -1`** e o áudio do vídeo de origem é descartado inteiro.
- **Quadros do material de origem não entram no repositório.** `saida/annibal-*` já está no `.gitignore`; qualquer saída visual nova nasce com esse prefixo.
- **Saída:** 1920×1080, 30 fps, `-color_range tv`, `-frames:v` fixado pela lista de cortes, áudio normalizado com `loudnorm=I=-15:TP=-1.5:LRA=11`.
- **Nenhuma transição decorativa.** Corte seco entre planos diferentes; fusão de 8 quadros só entre pedaços do mesmo plano.

## Review Focus

Modos de falha que o design implica e que nenhum teste de tarefa exerceria sozinho. Cada um tem o seu teste fixado na tarefa que detém o código.

1. **A 381ª batida cai em 229,90 s, a 0,14 s do fim da música** — um corte que nasça ali tem duração menor que o mínimo e o render pediria quadro além do fim. (Tarefa 3)
2. **Um pedaço de plano fundido pode cruzar quadro excluído** — 44+45+46+47 é um plano só, mas o detector o partiu em flashes, e o design manda a exclusão vencer a fusão. (Tarefa 2)
3. **O zoom pode expor a borda do quadro** — qualquer rampa que desça abaixo de 1,0, ou que combine com um pedaço já recortado, mostra preto na margem. (Tarefa 4)
4. **O backdrop tem 4,011 s e o trecho a preencher pode ser maior** — sem laço, o filtro congela no último quadro em vez de falhar. (Tarefa 4)
5. **A soma dos cortes pode não bater com a duração da música** — sobra abaixo do mínimo no fim produz uma lasca, ou o vídeo termina antes do áudio. (Tarefa 3)

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `scripts/performance/medir.py` (modificar) | + subcomandos `ritmo` e `cor`; os existentes (`planos`, `separar`, `frases`) não mudam |
| `scripts/performance/dados/annibal-planos.json` (criar) | 76 planos: `[inicio, duracao]` |
| `scripts/performance/dados/annibal-ritmo.json` (criar) | bpm, batidas, viradas de seção |
| `scripts/performance/dados/annibal-sopro.json` (criar) | janelas de sopro medidas |
| `scripts/performance/annibal/catalogo.ts` (criar) | classificação dos 76 planos, exclusões, fusões, pedaços |
| `scripts/performance/annibal/montar.ts` (criar) | agendamento por batida |
| `scripts/performance/annibal/telao.ts` (criar) | zoom, telão cheio, telão por trás, laço do backdrop |
| `scripts/performance/render.ts` (modificar) | `comandoFfmpeg` deixa de importar dados fixos e passa a recebê-los |
| `scripts/performance/annibal/render.ts` (criar) | junta catálogo + agendamento + telão num comando |
| `scripts/performance-annibal.test.ts` (criar) | testes das quatro tarefas de código |

---

### Task 1: Medições viram dado versionado

**Files:**
- Modify: `scripts/performance/medir.py`
- Create: `scripts/performance/dados/annibal-planos.json`, `scripts/performance/dados/annibal-ritmo.json`, `scripts/performance/dados/annibal-sopro.json`
- Test: `scripts/performance-annibal.test.ts`

**Interfaces:**
- Produces: `annibal-planos.json` é `[[inicio, duracao], ...]` com 76 entradas; `annibal-ritmo.json` é `{bpm: number, t0: number, batidas: number[], secoes: number[], dur: number}`; `annibal-sopro.json` é `[[inicio, fim], ...]`.
- `medir.py ritmo <wav>` escreve o ritmo; `medir.py cor <video> <planos.json>` escreve a cor dominante por plano.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import planos from "./performance/dados/annibal-planos.json";
import ritmo from "./performance/dados/annibal-ritmo.json";
import sopro from "./performance/dados/annibal-sopro.json";

test("os 76 planos medidos estao no git", () => {
  expect(planos.length).toBe(76);
  expect(planos[0]).toEqual([0, 41.4]);
  for (const [ini, dur] of planos) expect(dur).toBeGreaterThan(0);
  // os planos cobrem o video inteiro, sem buraco nem sobreposicao
  for (let i = 1; i < planos.length; i++)
    expect(planos[i][0]).toBeCloseTo(planos[i - 1][0] + planos[i - 1][1], 2);
});

test("o ritmo medido tem as 381 batidas e as 15 viradas", () => {
  expect(ritmo.bpm).toBeCloseTo(99.38, 2);
  expect(ritmo.batidas.length).toBe(381);
  expect(ritmo.secoes.length).toBe(15);
  expect(ritmo.dur).toBeCloseTo(230.04, 2);
  // a grade e regular: 60/99,38 = 0,604 s
  for (let i = 1; i < ritmo.batidas.length; i++)
    expect(ritmo.batidas[i] - ritmo.batidas[i - 1]).toBeCloseTo(0.604, 2);
});

test("as janelas de sopro sao as duas que sobreviveram a todos os limiares", () => {
  expect(sopro).toEqual([[97.7, 99.13], [101.25, 104.84]]);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: FAIL — "Cannot find module './performance/dados/annibal-planos.json'"

- [ ] **Step 3: Acrescentar `cmd_ritmo(wav)` e `cmd_cor(video, planos_json)` em `scripts/performance/medir.py`, e registrá-los no despacho do fim do arquivo**

`cmd_ritmo`: flux espectral com N=2048, H=512 (86,13 quadros/s); subtrai média móvel de 41 quadros; autocorrelação da curva para achar o BPM entre 60 e 180; varredura de fase em 100 posições para ancorar a grade; virada de seção onde a novidade espectral de uma janela de 4 s contra a anterior passa de 2,0 desvios. Escreve o JSON ao lado do WAV.

`cmd_cor`: amostra 3 quadros por plano a 96×54, converte RGB para matiz, e devolve a matiz circular ponderada pela saturação, mais a luma média. Escreve `[{matiz, sat, luma}, ...]`, uma entrada por plano.

- [ ] **Step 4: Gerar os três JSONs e gravá-los em `scripts/performance/dados/`**

As medições de origem estão no rascunho da sessão. Copiar `planos.json` → `annibal-planos.json` e `ritmo.json` → `annibal-ritmo.json`; escrever `annibal-sopro.json` com as duas janelas acima. Conferir que `medir.py ritmo` reproduz o `annibal-ritmo.json` gravado — se não reproduzir, o subcomando está errado, não o dado.

- [ ] **Step 5: Rodar e ver passar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: PASS, 3 testes

- [ ] **Step 6: Commit**

```bash
git add scripts/performance/medir.py scripts/performance/dados/annibal-*.json scripts/performance-annibal.test.ts
git commit -m "Medicoes do Annibal viram dado versionado"
```

---

### Task 2: Catálogo dos 76 planos

**Files:**
- Create: `scripts/performance/annibal/catalogo.ts`
- Test: `scripts/performance-annibal.test.ts` (acrescenta)

**Interfaces:**
- Consumes: `annibal-planos.json` da Tarefa 1.
- Produces:
  - `type Tipo = "voc" | "tpc" | "tpa" | "tpm" | "bat" | "pal" | "pla"`
  - `type Cor = "azul" | "ciano" | "verde" | "roxo" | "quente" | "escuro"`
  - `interface Plano { i: number; tipo: Tipo; cor: Cor; musico: "A" | "B" | null; janela?: [number, number] }`
  - `export const PLANOS: Plano[]` — só os planos que entram; os excluídos não aparecem
  - `export const FUNDIDOS: number[][]` — grupos de índices que são um plano só
  - `export const APARA = 0.2`, `export const ALVO = 2.6`
  - `interface Pedaco { i: number; t: number; dur: number; tipo: Tipo; cor: Cor; musico: "A" | "B" | null }`
  - `export function pedacos(): Pedaco[]`

A classificação completa (tipo, cor e músico por índice) está em `docs/superpowers/specs/2026-12-28-performance-annibal-design.md`, seção "O material, medido", e nas listas de exclusão da mesma seção. `musico` é `"A"` no plano 0 e `"B"` nos demais planos de trompete; `null` em todo plano que não é de trompete.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { PLANOS, FUNDIDOS, pedacos, APARA } from "./performance/annibal/catalogo";

test("nenhum plano excluido entra no catalogo", () => {
  const fora = [6, 17, 18, 24, 28, 33, 35, 40, 51, 52, 54, 62, 63, 68, 69];
  for (const i of fora) expect(PLANOS.find((p) => p.i === i)).toBeUndefined();
  expect(PLANOS.length).toBe(76 - fora.length);
});

test("os 16 closes de trompete estao marcados tpc", () => {
  const closes = [0, 7, 11, 13, 19, 31, 39, 41, 44, 45, 46, 47, 49, 58, 59, 66];
  for (const i of closes) expect(PLANOS.find((p) => p.i === i)?.tipo).toBe("tpc");
  expect(PLANOS.filter((p) => p.tipo === "tpc").length).toBe(closes.length);
});

test("so o plano de abertura e do primeiro trompetista", () => {
  expect(PLANOS.find((p) => p.i === 0)?.musico).toBe("A");
  for (const p of PLANOS.filter((q) => q.tipo.startsWith("tp") && q.i !== 0))
    expect(p.musico).toBe("B");
  for (const p of PLANOS.filter((q) => !q.tipo.startsWith("tp")))
    expect(p.musico).toBeNull();
});

test("os quatro pedacos que o detector partiu por flash sao um plano so", () => {
  expect(FUNDIDOS).toContainEqual([44, 45, 46, 47]);
});

// Review Focus 2
test("nenhum pedaco cruza quadro excluido, nem dentro de plano fundido", () => {
  const fora = [6, 17, 18, 24, 28, 33, 35, 40, 51, 52, 54, 62, 63, 68, 69];
  const proibido = fora.map((i) => [planos[i][0], planos[i][0] + planos[i][1]]);
  for (const p of pedacos())
    for (const [a, z] of proibido)
      expect(p.t >= z || p.t + p.dur <= a, `pedaco ${p.i} @ ${p.t}`).toBe(true);
});

test("todo pedaco cabe no seu plano com a apara nas duas pontas", () => {
  for (const p of pedacos()) {
    const [ini, dur] = planos[p.i];
    expect(p.t).toBeGreaterThanOrEqual(ini + APARA - 1e-9);
    expect(p.t + p.dur).toBeLessThanOrEqual(ini + dur - APARA + 1e-9);
  }
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: FAIL — "Cannot find module './performance/annibal/catalogo'"

- [ ] **Step 3: Implementar `scripts/performance/annibal/catalogo.ts`**

`pedacos()` percorre `PLANOS`, usa o intervalo do plano (ou do grupo em `FUNDIDOS`, somado), recorta `APARA` nas duas pontas, e fatia em pedaços de até `ALVO` segundos. Onde um grupo fundido contiver um plano excluído, o grupo se parte nesse ponto em vez de atravessá-lo — é o que o teste de Review Focus 2 cobra.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: PASS, 9 testes

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/annibal/catalogo.ts scripts/performance-annibal.test.ts
git commit -m "Catalogo dos 76 planos do Annibal"
```

---

### Task 3: Agendamento por batida

**Files:**
- Create: `scripts/performance/annibal/montar.ts`
- Test: `scripts/performance-annibal.test.ts` (acrescenta)

**Interfaces:**
- Consumes: `pedacos(): Pedaco[]` da Tarefa 2; `annibal-ritmo.json` e `annibal-sopro.json` da Tarefa 1.
- Produces:
  - `export const MIN_SEG = 0.8`, `export const MAX_SEG = 3.5`, `export const FUSAO = 8`
  - **`Corte` NÃO é um tipo novo**: importar `type Corte` de `scripts/performance/montar.ts`, que já é `{t, dur, plano, fonte, fusao}` — `t` é o instante na peça, `plano` o índice do plano, `fonte` o instante no vídeo base, `fusao` os quadros de fusão com o corte anterior (0 = corte seco). Inventar um segundo tipo com os mesmos campos sob outros nomes é o que impediria o render de servir às duas peças.
  - `export function montar(fps?: number): Corte[]` (padrão 30)
  - `export const RESERVA_FIM = 75`, `export const RESERVA_ALTO = 74`

As quatro regras duras: todo corte começa numa batida; cortes vizinhos têm a mesma cor, salvo quando `t` cai numa virada de seção; `tpc` só dentro de uma janela de sopro; nunca `musico: "A"` adjacente a `musico: "B"`. Mais duas de higiene, herdadas da Clara Kant: no máximo dois cortes seguidos do mesmo plano, e `fusao` vale `FUSAO` só quando os dois cortes vizinhos têm o mesmo `plano`.

Duas reservas, pela decisão 9 do design: o plano 75 é guardado para o último corte da peça, com a janela parando antes dos ~8 s de preto puro que o encerram, e o plano 74 (a plateia) só pode ser escolhido no último terço. Sem a reserva, ~25 s de material que lê como "o show acabou" entrariam em qualquer lugar.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { montar, MIN_SEG, MAX_SEG } from "./performance/annibal/montar";
const cortes = montar();

test("todo corte comeca numa batida medida", () => {
  for (const c of cortes)
    expect(ritmo.batidas.some((b) => Math.abs(b - c.t) < 1 / 60), `${c.t}`).toBe(true);
});

test("close de trompete so dentro de janela de sopro", () => {
  for (const c of cortes.filter((x) => PLANOS.find((p) => p.i === x.plano)!.tipo === "tpc"))
    expect(sopro.some(([a, z]) => c.t >= a - 0.05 && c.t + c.dur <= z + 0.05),
      `corte do plano ${c.plano} em ${c.t}`).toBe(true);
});

test("cortes vizinhos so mudam de cor numa virada de secao", () => {
  const cor = (i: number) => PLANOS.find((p) => p.i === i)!.cor;
  for (let k = 1; k < cortes.length; k++)
    if (cor(cortes[k].plano) !== cor(cortes[k - 1].plano))
      expect(ritmo.secoes.some((s) => Math.abs(s - cortes[k].t) < 0.7),
        `troca de cor em ${cortes[k].t}`).toBe(true);
});

test("nunca corta de um trompetista direto para o outro", () => {
  const m = (i: number) => PLANOS.find((p) => p.i === i)!.musico;
  for (let k = 1; k < cortes.length; k++) {
    const [a, b] = [m(cortes[k - 1].plano), m(cortes[k].plano)];
    expect(a === null || b === null || a === b, `${cortes[k].t}`).toBe(true);
  }
});

test("nao mais de dois cortes seguidos do mesmo plano", () => {
  let corrida = 1;
  for (let k = 1; k < cortes.length; k++) {
    corrida = cortes[k].plano === cortes[k - 1].plano ? corrida + 1 : 1;
    expect(corrida, `plano ${cortes[k].plano} em ${cortes[k].t}`).toBeLessThanOrEqual(2);
  }
});

test("fusao so entre pedacos do mesmo plano", () => {
  for (let k = 1; k < cortes.length; k++)
    if (cortes[k].fusao > 0) expect(cortes[k].plano).toBe(cortes[k - 1].plano);
});

// Review Focus 1 e 5
test("os cortes cobrem a musica inteira e nenhum fica abaixo do minimo", () => {
  expect(cortes[0].t).toBe(0);
  for (let k = 1; k < cortes.length; k++)
    expect(cortes[k].t).toBeCloseTo(cortes[k - 1].t + cortes[k - 1].dur, 6);
  const fim = cortes.at(-1)!.t + cortes.at(-1)!.dur;
  expect(fim).toBeGreaterThanOrEqual(ritmo.dur);
  for (const c of cortes) {
    expect(c.dur, `corte em ${c.t}`).toBeGreaterThanOrEqual(MIN_SEG - 1e-9);
    expect(c.dur, `corte em ${c.t}`).toBeLessThanOrEqual(MAX_SEG + 1e-9);
  }
});

test("a plateia abre o ponto alto e o plano final fecha a peca", () => {
  const ultimo = cortes.at(-1)!;
  expect(ultimo.plano).toBe(75);
  // o plano 75 termina em ~8 s de preto puro: nenhum corte dele pode entrar ali
  expect(ultimo.fonte + ultimo.dur).toBeLessThanOrEqual(224.0);
  // a plateia nao vaza para fora da sua reserva
  for (const c of cortes.filter((x) => x.plano === 74))
    expect(c.t, "plateia fora do ponto alto").toBeGreaterThan(ritmo.dur * 0.7);
});

// Global Constraint
test("a lista de cortes nao carrega texto livre", () => {
  for (const c of cortes)
    for (const [k, v] of Object.entries(c)) expect(typeof v, `campo ${k}`).toBe("number");
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: FAIL — "Cannot find module './performance/annibal/montar'"

- [ ] **Step 3: Implementar `montar(fps = 30): Corte[]`**

Percorre as batidas da grade. Em cada posição escolhe o pedaço de maior pontuação entre os que satisfazem as quatro regras duras, decaindo a pontuação de um plano já usado recentemente. A duração sai da próxima batida que deixe o corte entre `MIN_SEG` e `MAX_SEG`.

Dois cuidados que os testes cobram e que a escolha gulosa não dá de graça: a última batida cai a 0,14 s do fim da música, então o último corte é estendido até cobrir `ritmo.dur` em vez de nascer como lasca; e quando o resto a preencher ficaria abaixo de `MIN_SEG`, o corte anterior encolhe para abrir espaço, nunca o seguinte nasce curto.

Durações medidas em quadros (`Math.floor(s * fps + 1e-9)`) ao conferir contra o pedaço, para o corte nunca pedir quadro além da região liberada — a mesma disciplina do `montar.ts` da Clara Kant.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: PASS, 17 testes

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/annibal/montar.ts scripts/performance-annibal.test.ts
git commit -m "Agendamento por batida, cor e sopro"
```

---

### Task 4: Zoom e telão

**Files:**
- Create: `scripts/performance/annibal/telao.ts`
- Test: `scripts/performance-annibal.test.ts` (acrescenta)

**Interfaces:**
- Consumes: `Corte` da Tarefa 3; `annibal-ritmo.json`.
- Produces:
  - `export const ZOOM_MAX = 1.06`, `export const TETO_TELAO = 1 / 6`
  - `export function rampaZoom(c: Corte, fps: number): string` — devolve a expressão `zoompan` do corte
  - `export type Modo = "nenhum" | "cheio" | "atras"`
  - `export function modoTelao(cortes: Corte[]): Modo[]` — um modo por corte
  - `export function lacoBackdrop(dur: number, qual: 0 | 1): string` — cadeia de filtros que estende o backdrop até `dur`

O backdrop 0 é o abstrato: faz laço vai-e-volta. O backdrop 1 tem movimento de câmera próprio e não faz laço: entra inteiro, uma vez, e o seu uso nunca passa de 4,011 s.

Filtros fixados pelo design, já verificados em quadro:
```
TELAO = scale=384:216:flags=neighbor,scale=1920:1080:flags=neighbor,format=gbrp
TRAT  = format=yuv420p,eq=contrast=1.16:saturation=1.1,vignette=PI/4.5,noise=alls=6:allf=t
cheio = [1:v]format=gbrp[g];[0:v]TELAO[p];[p][g]blend=all_mode=multiply:all_opacity=0.5[l];[l]TRAT
atras = [v][bd]blend=all_mode=screen:all_opacity=0.42,format=yuv420p,noise=alls=5:allf=t
```
O `format=gbrp` nos dois fluxos antes do `blend` não é decorativo: `multiply` em espaço YUV multiplica a crominância e destrói a cor.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { rampaZoom, modoTelao, lacoBackdrop, ZOOM_MAX, TETO_TELAO } from "./performance/annibal/telao";

// Review Focus 3
test("a rampa de zoom nunca desce abaixo de 1,0 nem passa do teto", () => {
  for (const c of cortes) {
    const e = rampaZoom(c, 30);
    const vals = [...e.matchAll(/\d+\.\d+/g)].map(Number).filter((v) => v > 0.5 && v < 2);
    for (const v of vals) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(ZOOM_MAX);
    }
  }
});

test("o telao nao passa de um sexto da peca, somando os dois tratamentos", () => {
  const modos = modoTelao(cortes);
  const comTelao = cortes.filter((_, k) => modos[k] !== "nenhum")
    .reduce((s, c) => s + c.dur, 0);
  expect(comTelao / ritmo.dur).toBeLessThanOrEqual(TETO_TELAO + 1e-9);
});

test("o telao cheio so aparece em virada de secao", () => {
  const modos = modoTelao(cortes);
  cortes.forEach((c, k) => {
    if (modos[k] === "cheio")
      expect(ritmo.secoes.some((x) => Math.abs(x - c.t) < 0.7), `${c.t}`).toBe(true);
  });
});

// Review Focus 4
test("o backdrop abstrato faz laco ate cobrir qualquer duracao pedida", () => {
  for (const d of [1, 4.011, 8, 12.5]) expect(lacoBackdrop(d, 0)).toContain("loop");
});

test("o backdrop do rosto nunca faz laco e nunca passa dos seus 4,011 s", () => {
  expect(lacoBackdrop(3, 1)).not.toContain("loop");
  expect(() => lacoBackdrop(5, 1)).toThrow();
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: FAIL — "Cannot find module './performance/annibal/telao'"

- [ ] **Step 3: Implementar `scripts/performance/annibal/telao.ts`**

`rampaZoom` alterna entre subir e descer a cada corte, sempre entre 1,0 e `ZOOM_MAX`, com a rampa começando e terminando nas batidas que delimitam o corte.

`modoTelao` dá `"cheio"` a cortes que caem em virada de seção e `"atras"` a cortes de plano escuro no meio das seções, parando de atribuir assim que a soma chega a `TETO_TELAO` — o teto é um corte duro, não um alvo.

`lacoBackdrop` usa `loop` com `reverse` concatenado para o backdrop 0; para o backdrop 1 devolve o fluxo sem laço e levanta erro acima de 4,011 s, porque esticá-lo seria congelar o último quadro em silêncio.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: PASS, 22 testes

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/annibal/telao.ts scripts/performance-annibal.test.ts
git commit -m "Zoom na batida e os dois tratamentos de telao"
```

---

### Task 5: Render parametrizado

**Files:**
- Modify: `scripts/performance/render.ts`
- Create: `scripts/performance/annibal/render.ts`
- Test: `scripts/performance-annibal.test.ts` (acrescenta); `scripts/performance-catalogo.test.ts` e `scripts/performance-montagem.test.ts` precisam continuar verdes

**Interfaces:**
- Consumes: `montar()` da Tarefa 3; `rampaZoom`, `modoTelao`, `lacoBackdrop` da Tarefa 4.
- Produces em `scripts/performance/render.ts`: `comandoFfmpeg` **já recebe `C: Corte[]`** — não há assinatura a mudar aí. O que falta é o filtro por clipe: `clipe(i, fonte, dur)` é hoje uma função privada fixa, e passa a ser o 5º parâmetro opcional `clipe?: (i: number, fonte: number, dur: number) => string`, com o corpo atual como padrão. Omitido, a peça da Clara Kant se comporta exatamente como antes.
- `scripts/performance/render.ts` passa a exportar `clipePadrao` (o corpo atual de `clipe`) e `cortesClaraKant` (o atual `cortes`, renomeado para dizer de qual peça é), para que o teste de não-regressão possa comparar as duas chamadas.
- Produces em `scripts/performance/annibal/render.ts`: `export function comando(video: string, musica: string, bd0: string, bd1: string, saida: string): string[]`

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { comando } from "./performance/annibal/render";
const cmd = comando("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");

test("o comando descarta todo metadado e todo audio da origem", () => {
  expect(cmd).toContain("-map_metadata");
  expect(cmd[cmd.indexOf("-map_metadata") + 1]).toBe("-1");
  // o audio sai da musica, nunca do video
  expect(cmd.join(" ")).toMatch(/-map\s+\[?a/);
});

test("omitir o clipe e passar o padrao dao o mesmo comando", () => {
  const C = cortesClaraKant();
  expect(comandoFfmpeg(C, "v.mp4", "m.mp3", "s.mp4"))
    .toEqual(comandoFfmpeg(C, "v.mp4", "m.mp3", "s.mp4", clipePadrao));
});

test("o numero de quadros e fixado pela lista de cortes", () => {
  const n = Math.round(cortes.reduce((s, c) => s + c.dur, 0) * 30);
  expect(cmd[cmd.indexOf("-frames:v") + 1]).toBe(String(n));
});

test("a saida e 1920x1080 a 30 fps em faixa de TV", () => {
  const s = cmd.join(" ");
  expect(s).toContain("-color_range tv");
  expect(cmd[cmd.indexOf("-r") + 1]).toBe("30");
  expect(s).toContain("loudnorm=I=-15:TP=-1.5:LRA=11");
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-annibal.test.ts`
Expected: FAIL — "Cannot find module './performance/annibal/render'"

- [ ] **Step 3: Parametrizar `comandoFfmpeg` em `scripts/performance/render.ts` e implementar `comando` em `scripts/performance/annibal/render.ts`**

A mudança em `render.ts` é mínima: `clipe` deixa de ser fixa e vira parâmetro opcional, mantendo o corpo atual como padrão. A disciplina de grupos, fusão e contagem de quadros — que é o que mantém o vídeo do mesmo tamanho do áudio — fica como está e serve às duas peças.

`comando` chama `comandoFfmpeg` passando os cortes da Tarefa 3 e um `clipe` próprio, que encadeia `rampaZoom` e, nos cortes que `modoTelao` marcar, a cadeia do telão.

- [ ] **Step 4: Rodar e ver passar, e conferir que a peça da Clara Kant não regrediu**

Run: `bun test scripts/performance-annibal.test.ts scripts/performance-catalogo.test.ts scripts/performance-montagem.test.ts`
Expected: PASS, 25 + 12 + 21 testes

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/render.ts scripts/performance/annibal/render.ts scripts/performance-annibal.test.ts
git commit -m "Render parametrizado, servindo as duas pecas"
```

---

### Task 6: A peça

**Files:**
- Nenhum arquivo de código novo. A saída é `saida/annibal-performance.mp4`, ignorada pelo git.

**Interfaces:**
- Consumes: `comando()` da Tarefa 5.

- [ ] **Step 1: Rodar o comando e gerar o MP4**

O vídeo base e os backdrops estão no rascunho da sessão; a música está nos uploads. Renderizar para `saida/annibal-performance.mp4`.

- [ ] **Step 2: Conferir a saída com ffprobe**

Run: `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,nb_frames,color_range -show_entries format=duration -of default=nw=1 saida/annibal-performance.mp4`
Expected: `width=1920`, `height=1080`, `r_frame_rate=30/1`, `color_range=tv`, `nb_frames` igual ao `-frames:v` do comando, `duration` entre 230,0 e 230,2.

- [ ] **Step 3: Conferir o volume**

Run: `ffmpeg -i saida/annibal-performance.mp4 -af loudnorm=print_format=summary -f null - 2>&1 | grep -i "Input Integrated"`
Expected: entre −15,5 e −13,5 LUFS.

- [ ] **Step 4: Conferir que nenhum metadado sobreviveu**

Run: `ffprobe -v error -show_entries format_tags -of default=nw=1 saida/annibal-performance.mp4`
Expected: nenhuma linha de `TAG:` com texto de origem; só `encoder` é aceitável.

- [ ] **Step 5: Gerar a folha de contato da peça para o dono conferir**

Uma folha com um quadro por corte, rotulada só com o instante na música, em `saida/annibal-contato.jpg` (coberto pelo `.gitignore`).

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "Render da performance do Annibal"
```

Se `git status` não mostrar nada para commitar, a tarefa acabou mesmo assim: a saída é ignorada de propósito.

---

## Fechamento

- [ ] Rodar a suíte inteira: `bun test`. Comparar o número de falhas com o do merge-base — o projeto tem falhas pré-existentes, e o que importa é que o número não suba.
- [ ] Conferir que nenhum commit novo carrega nome de origem: `git log -p <merge-base>..HEAD | grep -ciE "<termo>"` para cada termo que você sabe que é proibido, sem escrevê-los em arquivo nenhum.
- [ ] `git status --porcelain -uall` tem de sair vazio.
