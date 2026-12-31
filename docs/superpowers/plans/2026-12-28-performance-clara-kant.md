# Performance da Clara Kant — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Montar um vídeo de performance de 4:18 em que a Clara Kant aparece
cantando nas frases cantadas da música e cenas ao redor preenchem o resto, a
partir de um vídeo base de 1:48 reaproveitado por pedaços.

**Architecture:** Três camadas. A **medição** (Python, numpy + onnxruntime) lê o
vídeo e a música uma vez e deposita JSON: os planos do vídeo e as frases
cantadas. O **catálogo e o motor de montagem** (TypeScript, `bun test`) leem esse
JSON e produzem a lista de cortes — é a única parte com regra que pode errar de
forma interessante, e é a única com testes. O **render** (TypeScript, `bun`)
transforma a lista de cortes em folha de contato e depois em MP4, com ffmpeg.

**Tech Stack:** Python 3.13 (numpy, onnxruntime; sem scipy, sem librosa — não
estão instalados), TypeScript com Bun, ffmpeg 6.1. Nada de Remotion: a peça não
usa identidade visual nenhuma.

**Spec:** `docs/superpowers/specs/2026-12-28-performance-cover-design.md`

## Global Constraints

- Saída **1920×1080, 30 fps**, H.264.
- **Faixa de TV (16–235)** do começo ao fim: `-color_range tv` no encode e
  `in_range=tv:out_range=tv` em todo filtro que converte.
- Áudio entre **−14 e −17 LUFS**.
- **`-map_metadata -1`** no MP4: nada de título, autor, comentário ou software
  herdados do arquivo de origem.
- **Nenhum nome real, marca ou referência a outro programa** em arquivo, nome de
  arquivo, JSON gerado, comentário de código ou metadado. Os arquivos de origem
  não são nomeados em nada que vá para o git.
- **Planos 06, 13, 19 e 22 nunca entram.** Planos 02 e 11 só entram recortados.
- **Nenhuma transição decorativa.** Corte seco na virada de seção; fusão curta
  (~8 quadros) só dentro de série.
- O render grava em **`.parte.mp4`** e só renomeia no fim (arquivo pela metade
  não pode contar como pronto).
- **Um render por vez.**
- Os arquivos de origem vivem fora do repositório; todo script os recebe como
  argumento de caminho, nunca embutido.

## Review Focus

Falhas que o design implica e que nenhum teste de caminho feliz pega. Cada uma
tem um teste atribuído à tarefa que é dona do código.

1. **Frase sem pedaço elegível.** Se a janela de não-repetição, a regra de boca
   e o tipo exigido se cruzarem e não sobrar pedaço nenhum, o motor não pode
   travar nem devolver buraco — tem de afrouxar a janela por passos até achar
   um. *(Tarefa 4)*
2. **A cauda da música.** A última frase acaba em 255,86 s e a música em
   258,46 s. A lista de cortes tem de cobrir até o último quadro; sobra vira
   tela preta no fim da performance. *(Tarefa 4)*
3. **Arredondamento para 30 fps.** Fronteiras de frase em tempo contínuo viram
   quadros inteiros. Arredondar cada corte isolado abre buracos e sobreposições
   de 1 quadro, que no concat viram engasgo. *(Tarefa 4)*
4. **Pedaço que vaza do próprio plano.** Um pedaço cujo início mais duração
   passa do fim do plano puxa quadro do plano seguinte — um corte escondido
   dentro do que deveria ser material contínuo. *(Tarefa 2)*
5. **Vídeo e áudio de durações diferentes.** Se a soma dos cortes não bater com
   a duração da música, sobra silêncio ou o fim da música é cortado. *(Tarefa 5)*

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `scripts/performance/medir.py` | Python. Subcomandos `planos`, `separar`, `frases`. Lê vídeo e música, escreve JSON. Roda uma vez. |
| `scripts/performance/dados/planos.json` | Os 23 planos medidos: início, duração, luz, movimento. |
| `scripts/performance/dados/frases.json` | As frases cantadas e os buracos sem voz. |
| `scripts/performance/catalogo.ts` | Classificação à mão dos planos (canto/ao redor/fora, legibilidade da boca, recorte) e a quebra em pedaços de 2–3 s. |
| `scripts/performance/montar.ts` | O motor: frases + pedaços → lista de cortes. |
| `scripts/performance/render.ts` | Lista de cortes → folha de contato e MP4, por ffmpeg. |
| `scripts/performance-catalogo.test.ts` | Testes do catálogo e da quebra em pedaços. |
| `scripts/performance-montagem.test.ts` | Testes do motor de montagem. |
| `saida/performance-clara-kant-cortes.json` | A lista de cortes entregue. |
| `saida/performance-clara-kant.mp4` | A peça. Ignorada pelo git. |

A classificação de plano mora em `catalogo.ts` e em mais lugar nenhum: ela veio
de olhar os quadros, não de medir, e duplicá-la é como o texto do critério
morava em dois arquivos e só um foi corrigido.

---

### Task 1: Medição — planos, voz e frases

Porta para o repositório os três medidores já validados nesta sessão e grava a
saída. Os números já são conhecidos: servem de teste.

**Files:**
- Create: `scripts/performance/medir.py`
- Create: `scripts/performance/dados/planos.json`, `scripts/performance/dados/frases.json`
- Test: `scripts/performance-catalogo.test.ts` (parte de dados)

**Interfaces:**
- Consumes: nada.
- Produces: `planos.json` = `[[inicio, duracao, luz, movimento], ...]`, 23
  entradas, segundos com 2 casas. `frases.json` =
  `{ dur: number, frases: [inicio, fim][], vazios: [inicio, fim][] }`.

- [ ] **Step 1: Escrever o teste que falha**

Em `scripts/performance-catalogo.test.ts`:

```ts
import { test, expect } from "bun:test";
import planos from "./performance/dados/planos.json";
import frases from "./performance/dados/frases.json";

test("planos.json tem os 23 planos medidos, em ordem e sem buraco", () => {
  expect(planos.length).toBe(23);
  expect(planos[0][0]).toBeCloseTo(0, 2);
  for (let i = 1; i < planos.length; i++)
    expect(planos[i][0]).toBeCloseTo(planos[i - 1][0] + planos[i - 1][1], 2);
  const fim = planos[22][0] + planos[22][1];
  expect(fim).toBeGreaterThan(107.9);
  expect(fim).toBeLessThan(108.2);
});

test("frases.json cobre 154 s cantados em 37 frases, dentro da duracao", () => {
  expect(frases.frases.length).toBe(37);
  const canta = frases.frases.reduce((s, [a, b]) => s + b - a, 0);
  expect(canta).toBeGreaterThan(153);
  expect(canta).toBeLessThan(156);
  expect(frases.dur).toBeCloseTo(258.46, 1);
  expect(frases.frases[0][0]).toBeGreaterThan(34);   // o intro e instrumental
  expect(frases.frases[36][1]).toBeLessThan(frases.dur);
  for (const [a, b] of frases.frases) expect(b).toBeGreaterThan(a);
  for (let i = 1; i < frases.frases.length; i++)
    expect(frases.frases[i][0]).toBeGreaterThan(frases.frases[i - 1][1]);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-catalogo.test.ts`
Expected: FAIL, os JSON não existem.

- [ ] **Step 3: Escrever `scripts/performance/medir.py`**

Um arquivo com três subcomandos, no estilo de `scripts/filme/cenas.py` (que usa
`sys.argv[1]` como subcomando):

- `planos VIDEO SAIDA.json` — decodifica a 96×54 px e 15 fps por ffmpeg para
  `rawvideo rgb24`, monta `np.ndarray` de quadros, e aplica a função `partes` de
  `scripts/filme/cenas.py` **sem alterar o algoritmo**: corta onde a diferença
  média entre quadros vizinhos passa de 6 **e** de 2,8× a mediana da vizinhança
  de ±5 quadros mais 2,5.
- `separar MODELO.onnx MUSICA.wav VOZ.wav BASE.wav [threads]` — o mesmo caminho
  de `scripts/mashup/2-separar-voz.py`: STFT de N=7680, H=1024, janela de Hann
  **periódica** (`0.5 - 0.5*cos(2πn/N)`, não `np.hanning`, que é simétrica),
  blocos de DT=256 quadros, DF=3072 bins, entrada ONNX `[1, 4, 3072, 256]` com
  real e imaginário intercalados e os 3 primeiros bins zerados, saída
  multiplicada por 1,009.
- `frases VOZ.wav BASE.wav SAIDA.json` — energia RMS em janelas de 1024
  amostras nas duas faixas; a voz manda quando está **acima do piso absoluto
  (quantil 0,30 mais 9 dB) e acima de −14 dB em relação à base**; histerese
  solta em +5 dB e −18 dB; junta buracos abaixo de 0,40 s; descarta frase abaixo
  de 0,5 s.

O modelo é o `Kim_Vocal_2.onnx` de `seanghay/uvr_models`; o script recebe o
caminho, não baixa nada.

- [ ] **Step 4: Rodar a medição e gerar os JSON**

```bash
python3 -I scripts/performance/medir.py planos <VIDEO> scripts/performance/dados/planos.json
python3 -I scripts/performance/medir.py separar <MODELO> <MUSICA.wav> /tmp/voz.wav /tmp/base.wav 4
python3 -I scripts/performance/medir.py frases /tmp/voz.wav /tmp/base.wav scripts/performance/dados/frases.json
```

- [ ] **Step 5: Conferir a olho, que é o que o medidor sozinho não garante**

Gerar `showspectrumpic` da música e uma folha de contato com um quadro por
plano a 640 px. Olhar as duas. O espectrograma tem de mostrar pilhas harmônicas
onde `frases.json` diz que há voz — foi exatamente isso que pegou o erro do
primeiro medidor, que dizia 31% contra 60%.

- [ ] **Step 6: Rodar os testes**

Run: `bun test scripts/performance-catalogo.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add scripts/performance/medir.py scripts/performance/dados scripts/performance-catalogo.test.ts
git commit -m "Medicao dos planos e das frases cantadas"
```

---

### Task 2: Catálogo de pedaços

Transforma 23 planos em ~35 pedaços utilizáveis. É aqui que mora a classificação
à mão e a quebra que fez a música inteira caber.

**Files:**
- Create: `scripts/performance/catalogo.ts`
- Modify: `scripts/performance-catalogo.test.ts`

**Interfaces:**
- Consumes: `dados/planos.json` da Tarefa 1.
- Produces:
```ts
export type Boca = "escondida" | "media" | "sustentada" | "ilegivel";
export type Recorte = { x: number; y: number; w: number; h: number };
export interface Plano { i: number; tipo: "canto" | "aoRedor" | "fora";
  boca?: Boca; recorte?: Recorte; motivo?: string }
export interface Pedaco { plano: number; inicio: number; dur: number;
  tipo: "canto" | "aoRedor"; boca?: Boca; recorte?: Recorte }
export const PLANOS: Plano[];
export function pedacos(planos: number[][], min?: number, max?: number): Pedaco[];
```

`PLANOS` é tabela escrita à mão (veio de olhar, não de medir):

| Plano | tipo | boca | Plano | tipo | boca |
|---|---|---|---|---|---|
| 00 | aoRedor | — | 12 | canto | escondida |
| 01 | aoRedor | — | 13 | **fora** | — |
| 02 | aoRedor (recorte) | — | 14 | aoRedor | — |
| 03 | aoRedor | — | 15 | canto | escondida |
| 04 | aoRedor | — | 16 | aoRedor | — |
| 05 | canto | escondida | 17 | canto | sustentada |
| 06 | **fora** | — | 18 | aoRedor | — |
| 07 | canto | escondida | 19 | **fora** | — |
| 08 | aoRedor | — | 20 | canto | sustentada |
| 09 | aoRedor | — | 21 | canto | ilegivel |
| 10 | canto | media | 22 | **fora** | — |
| 11 | aoRedor (recorte) | — | | | |

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { PLANOS, pedacos } from "./performance/catalogo";
import planosJson from "./performance/dados/planos.json";

test("plano com marca ou cartela nunca vira pedaco", () => {
  const dentro = new Set(pedacos(planosJson).map((p) => p.plano));
  for (const i of [6, 13, 19, 22]) expect(dentro.has(i)).toBe(false);
});

test("plano longo rende varios pedacos; plano curto rende um", () => {
  const P = pedacos(planosJson);
  expect(P.filter((p) => p.plano === 21).length).toBeGreaterThanOrEqual(3); // 9,87 s
  expect(P.filter((p) => p.plano === 15).length).toBe(1);                   // 1,73 s
  expect(P.filter((p) => p.tipo === "canto").length).toBeGreaterThanOrEqual(13);
  expect(P.filter((p) => p.tipo === "aoRedor").length).toBeGreaterThanOrEqual(16);
});

// Review Focus 4: pedaco que vaza do proprio plano puxa quadro do plano seguinte
test("nenhum pedaco passa do fim do seu plano", () => {
  for (const p of pedacos(planosJson)) {
    const [ini, dur] = planosJson[p.plano];
    expect(p.inicio).toBeGreaterThanOrEqual(ini);
    expect(p.inicio + p.dur).toBeLessThanOrEqual(ini + dur + 1e-9);
  }
});

test("todo pedaco de canto declara legibilidade da boca", () => {
  for (const p of pedacos(planosJson))
    if (p.tipo === "canto") expect(p.boca).toBeDefined();
    else expect(p.boca).toBeUndefined();
});

test("pedaco de plano recortado carrega o recorte", () => {
  for (const p of pedacos(planosJson))
    if (p.plano === 2 || p.plano === 11) expect(p.recorte).toBeDefined();
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-catalogo.test.ts`
Expected: FAIL, `catalogo` não existe.

- [ ] **Step 3: Implementar `catalogo.ts`**

`pedacos` ignora os planos `fora`; para cada um que resta, apara ~0,1 s de cada
ponta (margem contra o quadro de transição) e divide o que sobra em fatias
iguais de `min`..`max` segundos (padrão 2,0 e 3,2), escolhendo o número de
fatias que deixa cada uma mais perto de 2,6 s. Plano abaixo de `max` vira um
pedaço só. O recorte do plano vai em cada pedaço dele.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/performance-catalogo.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/catalogo.ts scripts/performance-catalogo.test.ts
git commit -m "Catalogo de pedacos a partir dos planos"
```

---

### Task 3: Recorte dos planos 02 e 11

Os dois planos têm nome legível e valem 14,9 s de cena ao redor — um sexto de
todo o material. Esta tarefa decide o retângulo e prova que ele está limpo no
plano inteiro, não num quadro.

**Files:**
- Modify: `scripts/performance/catalogo.ts` (os valores de `recorte`)
- Modify: `scripts/performance-catalogo.test.ts`

**Interfaces:**
- Consumes: `Recorte` da Tarefa 2.
- Produces: valores concretos de `recorte` para os planos 2 e 11.

- [ ] **Step 1: Extrair quadros dos dois planos inteiros**

8 quadros igualmente espaçados de cada um, a 960 px, cobrindo do primeiro ao
último quadro do plano — **não só o meio**: os dois têm câmera em movimento e o
nome pode entrar no quadro em outro momento.

- [ ] **Step 2: Olhar os 16 quadros e escolher o retângulo**

Plano 02: o nome está no tampo, à direita das mãos; o recorte guarda as mãos e a
manga. Plano 11: o nome está na proa, abaixo do centro; o recorte tira a faixa
de baixo. O retângulo mantém 16:9 e é o maior que exclui o nome em **todos** os
8 quadros.

- [ ] **Step 3: Escrever o teste que trava o recorte**

```ts
test("recorte dos planos 02 e 11 e 16:9 e cabe no quadro de origem", () => {
  for (const i of [2, 11]) {
    const r = PLANOS.find((p) => p.i === i)!.recorte!;
    expect(r.w / r.h).toBeCloseTo(16 / 9, 2);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1920);
    expect(r.y + r.h).toBeLessThanOrEqual(1080);
    expect(r.w).toBeGreaterThanOrEqual(1152);  // nao perder mais de 40% da largura
  }
});
```

- [ ] **Step 4: Gravar os valores e rodar os testes**

Run: `bun test scripts/performance-catalogo.test.ts`
Expected: PASS.

- [ ] **Step 5: Conferir o recorte aplicado**

Recortar os mesmos 8 quadros de cada plano com o retângulo escolhido e olhar.
**Se o nome aparecer em qualquer um dos 16, o plano sai do catálogo** (vira
`fora`, motivo marca) e os testes da Tarefa 2 que contam pedaços se ajustam ao
número real. O design prevê isso: não há reserva, e a falta se cobre afrouxando
a janela de repetição, nunca com efeito.

- [ ] **Step 6: Commit**

```bash
git add scripts/performance/catalogo.ts scripts/performance-catalogo.test.ts
git commit -m "Recorte dos dois planos com nome legivel"
```

---

### Task 4: Motor de montagem

A regra do design vira código. É a tarefa com mais risco de erro interessante,
e por isso a com mais teste.

**Files:**
- Create: `scripts/performance/montar.ts`
- Create: `scripts/performance-montagem.test.ts`

**Interfaces:**
- Consumes: `Pedaco`, `pedacos()` da Tarefa 2; `frases.json` da Tarefa 1.
- Produces:
```ts
export interface Corte { t: number; dur: number; plano: number;
  fonte: number; recorte?: Recorte; fusao: number }
export interface Frases { dur: number; frases: [number, number][]; vazios: [number, number][] }
export function montar(frases: Frases, pecas: Pedaco[], fps?: number,
  janela?: number): Corte[];
```

`t` é o tempo na peça, `fonte` o tempo no vídeo base, `fusao` o número de
quadros de fusão com o corte anterior (0 = corte seco).

- [ ] **Step 1: Escrever os testes que falham**

```ts
const FPS = 30;
const plan = () => montar(frases as Frases, pedacos(planosJson), FPS);

test("a peca cobre a musica inteira, sem buraco nem sobreposicao", () => {
  const C = plan();
  expect(C[0].t).toBe(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i].t).toBeCloseTo(C[i - 1].t + C[i - 1].dur, 6);
  const fim = C.at(-1)!.t + C.at(-1)!.dur;
  expect(fim).toBeGreaterThanOrEqual(frases.dur - 1 / FPS);   // Review Focus 2
});

test("frase cantada mostra ela; buraco sem voz mostra cena ao redor", () => {
  const C = plan(), tipo = (t: number) => C.find((c) => t >= c.t && t < c.t + c.dur)!;
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a < 6)) {
    const c = tipo((a + b) / 2);
    expect(c.plano).toBeDefined();
    expect(pedacos(planosJson).find((p) => p.plano === c.plano)!.tipo).toBe("canto");
  }
  for (const [a, b] of frases.vazios.filter(([a, b]) => b - a >= 2))
    expect(pedacos(planosJson).find((p) => p.plano === tipo((a + b) / 2).plano)!.tipo)
      .toBe("aoRedor");
});

test("frase longa quebra, e no maximo um pedaco dela e cena ao redor", () => {
  const C = plan();
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a > 6)) {
    const dentro = C.filter((c) => c.t + c.dur > a && c.t < b);
    expect(dentro.length).toBeGreaterThanOrEqual(2);
    const fora = dentro.filter((c) =>
      pedacos(planosJson).find((p) => p.plano === c.plano)!.tipo === "aoRedor");
    expect(fora.length).toBeLessThanOrEqual(1);
  }
});

test("boca legivel so em nota sustentada", () => {
  const C = plan(), P = pedacos(planosJson);
  const longa = (t: number) => frases.frases.some(([a, b]) => t >= a && t < b && b - a >= 3);
  for (const c of C)
    if (P.find((p) => p.plano === c.plano)!.boca === "sustentada")
      expect(longa(c.t)).toBe(true);
});

test("repetir pode; repetir em padrao nao", () => {
  const C = plan();
  const chave = (c: Corte) => `${c.plano}@${c.fonte.toFixed(2)}`;
  const visto = new Map<string, number>();
  for (const c of C) {
    const antes = visto.get(chave(c));
    if (antes !== undefined) expect(c.t - antes).toBeGreaterThanOrEqual(14);
    visto.set(chave(c), c.t);
  }
  const pares = C.slice(1).map((c, i) => `${chave(C[i])}>${chave(c)}`);
  expect(new Set(pares).size).toBe(pares.length);
});

// Review Focus 3: arredondamento para quadro inteiro nao pode abrir buraco
test("todo corte cai em quadro inteiro e nada se perde no arredondamento", () => {
  for (const c of plan()) {
    expect(Math.abs(c.t * FPS - Math.round(c.t * FPS))).toBeLessThan(1e-6);
    expect(Math.abs(c.dur * FPS - Math.round(c.dur * FPS))).toBeLessThan(1e-6);
    expect(c.dur).toBeGreaterThanOrEqual(8 / FPS);
  }
});

// Review Focus 1: sem pedaco elegivel, afrouxa a janela em vez de travar
test("afrouxa a janela quando nao sobra pedaco, e nunca devolve buraco", () => {
  const poucos = pedacos(planosJson).filter((p) => p.tipo === "canto").slice(0, 2);
  const C = montar(frases as Frases, [...poucos,
    ...pedacos(planosJson).filter((p) => p.tipo === "aoRedor").slice(0, 2)], FPS, 20);
  expect(C.length).toBeGreaterThan(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i].t).toBeCloseTo(C[i - 1].t + C[i - 1].dur, 6);
});

test("fusao so dentro de serie, corte seco na virada", () => {
  for (const c of plan()) expect([0, 8]).toContain(c.fusao);
});

// Anti-meta do design: dois pedacos vizinhos do mesmo plano colados viram
// salto dentro da mesma imagem, nao corte
test("pedacos vizinhos do mesmo plano nunca entram colados", () => {
  const C = plan();
  for (let i = 1; i < C.length; i++)
    if (C[i].plano === C[i - 1].plano)
      expect(Math.abs(C[i].fonte - (C[i - 1].fonte + C[i - 1].dur)))
        .toBeGreaterThan(0.5);
});

// Anti-meta do design: "o fim nao pode ser sobra"
test("a frase final recebe os planos fortes", () => {
  const [a, b] = frases.frases.at(-1)!;            // 246,53 a 255,86
  const fortes = plan().filter((c) => c.t + c.dur > a && c.t < b)
    .filter((c) => c.plano === 17 || c.plano === 21);
  expect(fortes.length).toBeGreaterThanOrEqual(1);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-montagem.test.ts`
Expected: FAIL, `montar` não existe.

- [ ] **Step 3: Implementar `montar`**

Percorre a linha do tempo da música do 0 ao fim. Em cada ponto decide o tipo
exigido (dentro de frase = `canto`, fora = `aoRedor`; dentro de frase acima de
6 s, um dos pedaços pode ser `aoRedor`), filtra os pedaços elegíveis pelo tipo,
pela regra de boca e pela janela de não-repetição, e escolhe entre os elegíveis
o que ficou mais tempo sem aparecer, desempatando por variar a vizinhança — o
par (anterior, escolhido) não pode já ter acontecido.

Três coisas que o teste cobra e o laço tem de respeitar:

- Trabalhar **em quadros inteiros**, não em segundos: converter os limites de
  frase para quadro na entrada e só voltar para segundos na saída. Isso é o que
  impede buraco de 1 quadro.
- Quando o filtro não devolver ninguém, **afrouxar a janela** por passos (20 →
  17 → 14 → 0) antes de desistir; nunca devolver buraco.
- O **último corte estica até o fim da música**, mesmo que passe do fim da
  última frase.

Mais duas, que vêm das anti-metas do design: dois pedaços do mesmo plano nunca
entram colados (seria salto dentro da mesma imagem), e a **última frase é
servida antes das outras** — reserva um pedaço do plano 17 ou do 21 para ela
antes de distribuir o resto, senão o fim fica com sobra.

- [ ] **Step 4: Rodar e ver passar**

Run: `bun test scripts/performance-montagem.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/performance/montar.ts scripts/performance-montagem.test.ts
git commit -m "Motor de montagem: frases e pedacos viram lista de cortes"
```

---

### Task 5: Render, folha de contato e conferência

**Files:**
- Create: `scripts/performance/render.ts`
- Create: `saida/performance-clara-kant-cortes.json`
- Modify: `scripts/performance-montagem.test.ts`

**Interfaces:**
- Consumes: `montar()` da Tarefa 4.
- Produces: `comandoFfmpeg(cortes, video, musica, saida): string[]`, e os
  arquivos de saída.

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { comandoFfmpeg } from "./performance/render";

test("o encode respeita as regras globais", () => {
  const a = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  expect(a).toContain("-map_metadata -1");
  expect(a).toContain("-color_range tv");
  expect(a).toContain("out_range=tv");
  expect(a).toContain(".parte.mp4");            // nunca grava direto no final
  expect(a).toMatch(/loudnorm|I=-1[4-7]/);
  expect(a).toContain("1920:1080");
  expect(a).toContain("fps=30");
});

// Procurar os nomes proibidos exigiria ESCREVE-LOS aqui, que e a propria coisa
// que a Global Constraint proibe. A forma invertida e mais forte: exige que a
// lista de cortes nao tenha texto livre nenhum, so numeros. Pega qualquer nome,
// nao so os que alguem se lembrou de listar.
test("a lista de cortes nao carrega texto livre", () => {
  for (const c of plan())
    for (const [k, v] of Object.entries(c))
      expect(typeof v, `campo ${k}`).toBe("number");
});

// Review Focus 5: video e audio tem de ter a mesma duracao
test("a soma dos cortes bate com a duracao da musica", () => {
  const total = plan().reduce((s, c) => s + c.dur, 0);
  expect(Math.abs(total - frases.dur)).toBeLessThan(1 / 30);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `bun test scripts/performance-montagem.test.ts`
Expected: FAIL, `render` não existe.

- [ ] **Step 3: Implementar `render.ts`**

`comandoFfmpeg` monta um `-filter_complex` com um `trim`/`setpts` por corte,
`crop` onde o pedaço tem recorte, `scale=1920:1080` com
`in_range=tv:out_range=tv`, `fps=30`, `setsar=1`, e `concat`. A música entra como
segunda entrada, com `loudnorm` para −15 LUFS. Saída em `.parte.mp4`, renomeada
só no fim.

Subcomando `folha` gera, em vez do MP4, uma folha de contato com 1 quadro por
corte a 480 px, numerada.

- [ ] **Step 4: Gerar a folha de contato e olhar, antes de renderizar**

```bash
bun scripts/performance/render.ts folha <VIDEO> saida/folha-performance.jpg
```

Procurar, nessa ordem: nome ou marca em qualquer quadro (condena a peça); um
ângulo voltando perto demais; o fim caindo em sobra em vez dos planos fortes.
**Se a repetição aparecer, encurtar a peça** (tirar o verso 2 ou a ponte leva a
~3:10 e o reuso a ~2,4×) — nunca encher com transição ou efeito.

- [ ] **Step 5: Renderizar, um por vez**

```bash
bun scripts/performance/render.ts video <VIDEO> <MUSICA> saida/performance-clara-kant.mp4
```

- [ ] **Step 6: Conferir o arquivo pronto**

`ffprobe` tem de dizer 1920×1080, 30 fps, duração dentro de 1 quadro de 258,46 s,
e **nenhuma tag de metadado**. Medir o LUFS e conferir que está entre −14 e −17.

- [ ] **Step 7: Rodar todos os testes e commitar**

```bash
bun test scripts/performance-catalogo.test.ts scripts/performance-montagem.test.ts
git add scripts/performance/render.ts scripts/performance-montagem.test.ts saida/performance-clara-kant-cortes.json
git commit -m "Render da performance e folha de contato"
```

---

### Task 6: Os ensinamentos de lipsync, no `editarvideos`

Entrega separada, no outro repositório, pedida pelo dono no mesmo dia. Não faz
parte da performance.

**Files:**
- Create: `/home/user/editarvideos/docs/eventos/lipsync.md`
- Create: `/home/user/editarvideos/scripts/lipsync/preparar.sh`

**Interfaces:**
- Consumes: nada.
- Produces: documentação.

- [ ] **Step 1: Escrever `docs/eventos/lipsync.md`**

O que o documento tem de responder, porque é o que esta sessão descobriu:

- **Quando não precisa.** Primeiro: medir a legibilidade da boca no material.
  Perfil, microfone na frente, plano aberto e cabeça jogada para trás já
  escondem a articulação. Neste caso 7 dos 8 planos de canto estavam escondidos,
  e lipsync teria sido trabalho jogado fora.
- **O que cada modelo pede de máquina.** MuseTalk: GPU, e dependência de
  mmcv/mmpose que não se sustenta em CPU. LatentSync: difusão, não anda sem
  CUDA. A sessão em que isto foi escrito tinha 4 CPUs e 15 GB, e nenhum dos dois
  era viável.
- **O caminho de instalação**, com os hosts que o ambiente de nuvem precisa
  liberar: `huggingface.co` **e o CDN** `us.aws.cdn.hf.co` — o
  `huggingface.co` sozinho não basta, o download redireciona para lá e falha com
  403.
- **Se for usar mesmo assim:** só nos planos em que a boca é legível e só nas
  frases cantadas. Aplicar no clipe inteiro é gastar horas de GPU em quadro que
  ninguém olha.

- [ ] **Step 2: Escrever `scripts/lipsync/preparar.sh`**

Prepara o material para o dia em que houver GPU: recebe vídeo e áudio, extrai
só os trechos em que a boca é legível e há voz (lendo a mesma `frases.json` que
este plano gera), e deixa cada trecho num arquivo numerado, pronto para entrar
no modelo. Não roda o modelo — não há GPU aqui, e script que nunca foi executado
não entra como se funcionasse. O cabeçalho diz isso em uma linha.

- [ ] **Step 3: Commit no `editarvideos`**

```bash
cd /home/user/editarvideos
git add docs/eventos/lipsync.md scripts/lipsync/preparar.sh
git commit -m "Ensinamentos de lipsync: quando nao precisa, e o que pedir de maquina"
```

---

## Ordem e dependências

1 → 2 → 3 → 4 → 5 em linha: cada uma consome a saída da anterior. A Tarefa 6 é
independente e pode sair a qualquer momento.

O ponto de parada que vale o dono ver é o **Step 4 da Tarefa 5**, a folha de
contato: é o último momento barato antes do render, e é onde a decisão de
encurtar a peça, se precisar, ainda custa nada.
