import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases.json";
import { pedacos } from "./performance/catalogo";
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
