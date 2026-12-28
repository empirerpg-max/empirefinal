import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases.json";
import { pedacos, PLANOS, APARA } from "./performance/catalogo";
import { comandoFfmpeg } from "./performance/render";
import { montar, type Corte, type Frases } from "./performance/montar";

const planos = planosJson as number[][];
const frases = frasesJson as Frases;
const FPS = 30;
const plan = () => montar(frases, pedacos(planos), FPS);
const peca = (c: Corte) => pedacos(planos).find((p) => p.plano === c.plano)!;

test("a peca cobre a musica inteira, sem buraco nem sobreposicao", () => {
  const C = plan();
  expect(C[0]!.t).toBe(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i]!.t).toBeCloseTo(C[i - 1]!.t + C[i - 1]!.dur, 6);
  const fim = C.at(-1)!.t + C.at(-1)!.dur;
  expect(fim).toBeGreaterThanOrEqual(frases.dur - 1 / FPS); // Review Focus 2
});

test("frase cantada mostra ela; buraco sem voz mostra cena ao redor", () => {
  const C = plan();
  const em = (t: number) => C.find((c) => t >= c.t && t < c.t + c.dur)!;
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a < 6))
    expect(peca(em((a + b) / 2)).tipo).toBe("canto");
  for (const [a, b] of frases.vazios.filter(([a, b]) => b - a >= 2))
    expect(peca(em((a + b) / 2)).tipo).toBe("aoRedor");
});

// Um limite de frase como 76,09 s nao cai em quadro: na grade de 30 fps ele
// vira 76,10, e o corte anterior termina ali. Sobreposicao menor do que um
// quadro e a grade, nao um corte dentro da frase.
const QUADRO = 1 / FPS;
const dentroDe = (C: Corte[], a: number, b: number) =>
  C.filter((c) => c.t + c.dur > a + QUADRO && c.t < b - QUADRO);

test("frase longa quebra, e no maximo um pedaco dela e cena ao redor", () => {
  const C = plan();
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a > 6)) {
    const dentro = dentroDe(C, a, b);
    expect(dentro.length).toBeGreaterThanOrEqual(2);
    expect(dentro.filter((c) => peca(c).tipo === "aoRedor").length).toBeLessThanOrEqual(1);
  }
});

test("boca legivel so em nota sustentada", () => {
  const longa = (t: number) => frases.frases.some(([a, b]) => t >= a && t < b && b - a >= 3);
  for (const c of plan()) if (peca(c).boca === "sustentada") expect(longa(c.t)).toBe(true);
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
  const pares = C.slice(1).map((c, i) => `${chave(C[i]!)}>${chave(c)}`);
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
  const P = pedacos(planos);
  const C = montar(frases, [...P.filter((p) => p.tipo === "canto").slice(0, 2),
    ...P.filter((p) => p.tipo === "aoRedor").slice(0, 2)], FPS, 20);
  expect(C.length).toBeGreaterThan(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i]!.t).toBeCloseTo(C[i - 1]!.t + C[i - 1]!.dur, 6);
});

test("fusao so onde ha material para fundir, corte seco no resto", () => {
  const C = plan();
  for (let i = 0; i < C.length; i++) {
    expect([0, 8]).toContain(C[i]!.fusao);
    // Fundir exige imagem parecida dos dois lados E material entre os dois
    // trechos. So o salto dentro do mesmo plano tem as duas coisas.
    if (C[i]!.fusao === 8) expect(C[i - 1]!.plano).toBe(C[i]!.plano);
  }
  expect(C[0]!.fusao).toBe(0);
});

// Anti-meta do design: dois pedacos vizinhos do mesmo plano colados viram salto
// dentro da mesma imagem, nao corte
test("pedacos vizinhos do mesmo plano nunca entram colados", () => {
  const C = plan();
  for (let i = 1; i < C.length; i++)
    if (C[i]!.plano === C[i - 1]!.plano)
      expect(Math.abs(C[i]!.fonte - (C[i - 1]!.fonte + C[i - 1]!.dur))).toBeGreaterThan(0.5);
});

// Anti-meta do design: "o fim nao pode ser sobra"
test("a frase final recebe os planos fortes", () => {
  const [a, b] = frases.frases.at(-1)!;
  const fortes = dentroDe(plan(), a, b).filter((c) => c.plano === 17 || c.plano === 21);
  expect(fortes.length).toBeGreaterThanOrEqual(1);
});

// Global Constraint: nenhum nome real, marca ou referencia vaza para o que o
// git guarda. Em vez de procurar os nomes proibidos (que teria de escreve-los
// aqui), exige que a lista de cortes nao tenha texto livre nenhum.
test("a lista de cortes nao carrega texto livre", () => {
  for (const c of plan())
    for (const [k, v] of Object.entries(c))
      expect(typeof v, `campo ${k}`).toBe("number");
});

// ------------------------------------------------------------ render (tarefa 5)

test("o encode respeita as regras globais", () => {
  const a = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  expect(a).toContain("-map_metadata -1");
  expect(a).toContain("-color_range tv");
  expect(a).toContain("out_range=tv");
  expect(a).toContain(".parte.mp4"); // nunca grava direto no final
  expect(a).toMatch(/loudnorm|I=-1[4-7]/);
  expect(a).toContain("1920:1080");
  expect(a).toContain("fps=30");
});

// Review Focus 5: video e audio tem de ter a mesma duracao
test("a soma dos cortes bate com a duracao da musica", () => {
  const total = plan().reduce((s, c) => s + c.dur, 0);
  expect(Math.abs(total - frases.dur)).toBeLessThan(1 / 30);
});

// A conferencia de marca que nao depende de olho: todo quadro que entra sai de
// um plano liberado, e o plano de marca movel sai de dentro da janela limpa.
test("nenhum corte sai de plano proibido nem de fora da janela limpa", () => {
  for (const c of plan()) {
    const p = PLANOS.find((x) => x.i === c.plano)!;
    expect(p.tipo, `plano ${c.plano}`).not.toBe("fora");
    if (p.janela) {
      expect(c.fonte).toBeGreaterThanOrEqual(p.janela[0]);
      expect(c.fonte + c.dur).toBeLessThanOrEqual(p.janela[1] + 1e-9);
    }
  }
});

// A fusao estende o corte anterior 8 quadros dentro do proprio plano, para a
// duracao total nao mudar. Esses quadros tem de existir mesmo.
test("toda fusao tem material de sobra dentro do plano", () => {
  const C = plan();
  for (let i = 1; i < C.length; i++) {
    if (C[i]!.fusao === 0) continue;
    const linha = planos[C[i - 1]!.plano] as [number, number];
    const p = PLANOS.find((x) => x.i === C[i - 1]!.plano)!;
    const fim = p.janela ? p.janela[1] : linha[0] + linha[1];
    expect(C[i - 1]!.fonte + C[i - 1]!.dur + C[i]!.fusao / FPS).toBeLessThanOrEqual(fim);
  }
});

// Medido no primeiro render: 7755 quadros para uma lista de 7754. A fonte roda
// a 25 fps e a saida a 30, entao cada clipe erra ate um quadro na conversao —
// e o erro NAO acumula (130 clipes deram +1 no total, nao +130). Mesmo assim o
// arquivo tem de ter o comprimento da musica, senao o fim some ou sobra.
test("o encode fixa o numero de quadros pela lista de cortes", () => {
  const C = plan();
  const quadros = Math.round(C.reduce((s, c) => s + c.dur, 0) * FPS);
  const a = comandoFfmpeg(C, "v.mp4", "m.m4a", "s.mp4");
  expect(a).toContain("-frames:v");
  expect(a[a.indexOf("-frames:v") + 1]).toBe(String(quadros));
});

test("o encode nao deixa nem a tag de quem encodou", () => {
  const a = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  expect(a).toContain("-fflags +bitexact");
  expect(a).toContain("-map_metadata:s:v -1");
  expect(a).toContain("-map_metadata:s:a -1");
});

// ------------------------------------------------- achados da revisao final

// O design poe ALVO e fps "no alto do script, para re-rodar sem reescrever
// nada". Entao a regra que nunca cede — nenhum quadro de plano proibido — tem
// de valer em QUALQUER ajuste dos dois, nao so no que esta gravado hoje.
test("nenhum corte le quadro fora da regiao liberada, em qualquer ALVO e fps", () => {
  for (const alvo of [2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2])
    for (const fps of [25, 30]) {
      const P = pedacos(planos, alvo);
      for (const c of montar(frases, P, fps)) {
        const p = PLANOS.find((x) => x.i === c.plano)!;
        const [ini, dur] = planos[c.plano] as [number, number];
        const onde = `alvo ${alvo} fps ${fps} plano ${c.plano} t=${c.t.toFixed(2)}`;
        expect(c.fonte, onde).toBeGreaterThanOrEqual((p.janela?.[0] ?? ini + APARA) - 1e-9);
        expect(c.fonte + c.dur, onde).toBeLessThanOrEqual(
          (p.janela?.[1] ?? ini + dur - APARA) + 1e-9,
        );
      }
    }
});

// Uma lasca de 0,27 s entre cortes de 1 a 3,8 s nao le como corte, le como
// defeito.
// A musica tem uma frase de 0,65 s, e mostra-la por 0,63 s e o certo. O que
// nao pode e corte curto que seja sobra de divisao, e nao a propria frase.
test("corte curto so onde a propria frase e curta", () => {
  for (const c of plan().filter((c) => c.dur < 0.8 - 1e-9)) {
    const fr = frases.frases.find(([a, b]) => c.t >= a - 0.05 && c.t < b);
    const onde = `t=${c.t.toFixed(2)} dur=${c.dur.toFixed(2)}`;
    expect(fr, `${onde}: corte curto fora de frase curta`).toBeDefined();
    expect(fr![1] - fr![0], onde).toBeLessThan(0.8);
  }
});

// Anti-meta do design: "nao e um angulo voltar — e ele voltar sempre depois do
// mesmo vizinho. A ordem tem de variar". Alivio sempre no mesmo lugar da frase
// e padrao do mesmo jeito.
test("o alivio dentro de frase longa nao cai sempre na mesma posicao", () => {
  const C = plan();
  const pos = new Set<number>();
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a > 6)) {
    const i = dentroDe(C, a, b).findIndex((c) => peca(c).tipo === "aoRedor");
    if (i >= 0) pos.add(i);
  }
  expect(pos.size).toBeGreaterThanOrEqual(2);
});

// Dois pedacos do mesmo plano seguidos ja sao um salto dentro da mesma imagem;
// quatro seguidos sao a imagem pulando para a frente e para tras dentro de si.
test("nao mais de dois cortes seguidos do mesmo plano", () => {
  const C = plan();
  let corrida = 1;
  for (let i = 1; i < C.length; i++) {
    corrida = C[i]!.plano === C[i - 1]!.plano ? corrida + 1 : 1;
    expect(corrida, `t=${C[i]!.t.toFixed(2)} plano ${C[i]!.plano}`).toBeLessThanOrEqual(2);
  }
});
