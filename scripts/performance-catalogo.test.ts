import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases.json";
import { pedacos, PLANOS, APARA } from "./performance/catalogo";

const planos = planosJson as number[][];
const frases = frasesJson as { dur: number; frases: [number, number][]; vazios: [number, number][] };

test("planos.json tem os 23 planos medidos, em ordem e sem buraco", () => {
  expect(planos.length).toBe(23);
  expect(planos[0]![0]!).toBeCloseTo(0, 2);
  // Inicio e duracao sao arredondados a 2 casas de forma independente, entao a
  // soma desliza ate 0,01 numa junta. O limite fica acima disso e bem abaixo de
  // um quadro a 15 fps (0,0667 s): um buraco de verdade ainda reprova.
  for (let i = 1; i < planos.length; i++)
    expect(Math.abs(planos[i]![0]! - (planos[i - 1]![0]! + planos[i - 1]![1]!))).toBeLessThan(0.011);
  const fim = planos[22]![0]! + planos[22]![1]!;
  expect(fim).toBeGreaterThan(107.9);
  expect(fim).toBeLessThan(108.2);
});

test("frases.json cobre 154 s cantados em 37 frases, dentro da duracao", () => {
  expect(frases.frases.length).toBe(37);
  const canta = frases.frases.reduce((s, [a, b]) => s + b - a, 0);
  expect(canta).toBeGreaterThan(153);
  expect(canta).toBeLessThan(156);
  expect(frases.dur).toBeCloseTo(258.46, 1);
  // O intro e instrumental: a primeira frase nao comeca no zero.
  expect(frases.frases[0]![0]).toBeGreaterThan(34);
  expect(frases.frases[36]![1]).toBeLessThan(frases.dur);
  for (const [a, b] of frases.frases) expect(b).toBeGreaterThan(a);
  for (let i = 1; i < frases.frases.length; i++)
    expect(frases.frases[i]![0]).toBeGreaterThan(frases.frases[i - 1]![1]);
});

// ---------------------------------------------------------------- catalogo

test("plano com marca ou cartela nunca vira pedaco", () => {
  const dentro = new Set(pedacos(planos).map((p) => p.plano));
  for (const i of [6, 13, 19, 22]) expect(dentro.has(i)).toBe(false);
});

test("plano longo rende varios pedacos; plano curto rende um", () => {
  const P = pedacos(planos);
  expect(P.filter((p) => p.plano === 21).length).toBeGreaterThanOrEqual(3); // 9,87 s
  expect(P.filter((p) => p.plano === 15).length).toBe(1); // 1,73 s
  expect(P.filter((p) => p.tipo === "canto").length).toBeGreaterThanOrEqual(13);
  expect(P.filter((p) => p.tipo === "aoRedor").length).toBeGreaterThanOrEqual(10);
});

// Review Focus 4: um pedaco que passa do fim do plano puxa quadro do plano
// seguinte, ou seja, esconde um corte dentro do que deveria ser continuo.
test("nenhum pedaco passa do fim do seu plano", () => {
  for (const p of pedacos(planos)) {
    const [ini, dur] = planos[p.plano] as [number, number];
    expect(p.inicio).toBeGreaterThanOrEqual(ini);
    expect(p.inicio + p.dur).toBeLessThanOrEqual(ini + dur + 1e-9);
  }
});

test("todo pedaco de canto declara legibilidade da boca, e so ele", () => {
  for (const p of pedacos(planos)) {
    if (p.tipo === "canto") expect(p.boca).toBeDefined();
    else expect(p.boca).toBeUndefined();
  }
});

test("todo pedaco tem duracao de trabalho, nem lasca nem plano inteiro longo", () => {
  for (const p of pedacos(planos)) {
    expect(p.dur).toBeGreaterThan(1.0);
    expect(p.dur).toBeLessThan(4.0);
  }
});

// ------------------------------------------------- planos com marca (tarefa 3)

// O detector de cortes trabalha a 15 fps, entao a borda que ele aponta pode
// estar ate um quadro seu (0,067 s) adiantada. Medido: o quadro a 12,01 s, que
// o JSON poe dentro do plano 02, ja e o plano seguinte. A apara tem de cobrir
// isso com folga, senao um pedaco leva quadro de outro plano.
test("a apara cobre a resolucao do detector de cortes", () => {
  expect(APARA).toBeGreaterThanOrEqual(2 / 15);
});

// Marca que ANDA pelo quadro nao se resolve com retangulo fixo: resolve-se
// usando so o trecho do plano em que ela ainda nao aparece.
test("plano de marca movel entra so pela janela limpa", () => {
  const p11 = PLANOS.find((p) => p.i === 11)!;
  expect(p11.tipo).toBe("aoRedor");
  expect(p11.janela).toBeDefined();
  const [a, z] = p11.janela!;
  expect(a).toBeGreaterThanOrEqual(44.8);
  expect(z).toBeLessThanOrEqual(48.9); // em 49,4 o nome ja se le na proa
  for (const q of pedacos(planos).filter((q) => q.plano === 11)) {
    expect(q.inicio).toBeGreaterThanOrEqual(a);
    expect(q.inicio + q.dur).toBeLessThanOrEqual(z + 1e-9);
  }
});

// O dono liberou a marca do PIANO (28/12), e so ela: o plano das maos dela no
// teclado voltou, e com ele o momento "sentada", que era o lado magro do
// catalogo. Nome de empresa no casco e cartela de fecho continuam fora.
test("a marca do piano entra; nome de empresa e cartela de fecho nao", () => {
  const p2 = PLANOS.find((p) => p.i === 2)!;
  expect(p2.tipo).toBe("canto");
  expect(p2.momento).toBe(1);
  expect(pedacos(planos).some((q) => q.plano === 2)).toBe(true);
  for (const i of [6, 13, 19, 22]) expect(PLANOS.find((p) => p.i === i)!.tipo).toBe("fora");
});

// Sem a janela do plano 11 sobram 11 pedacos ao redor; com ela, 12. O reuso de
// ~3,7x nao depende do tamanho do pedaco: ele e material util (70,1 s) contra
// musica (258,5 s), e fatiar mais fino so pede mais cortes na mesma proporcao.
// Achado na folha de contato: o primeiro plano abre com fade de preto. Luz
// medida quadro a quadro, 6,6 -> 54,8, so estabilizando em 4,2 s. Os cortes que
// caiam ali sairam pretos na folha.
test("plano que abre em fade de preto entra so depois do fade", () => {
  const p0 = PLANOS.find((p) => p.i === 0)!;
  expect(p0.janela).toBeDefined();
  expect(p0.janela![0]).toBeGreaterThanOrEqual(4.2);
  for (const q of pedacos(planos).filter((q) => q.plano === 0))
    expect(q.inicio).toBeGreaterThanOrEqual(p0.janela![0]);
});

test("a janela do plano 11 devolve material ao redor", () => {
  const a = pedacos(planos).filter((p) => p.tipo === "aoRedor");
  // 10 e nao 11 desde que o plano aberto do convés (p9) passou a contar como
  // ela cantando: e ela ao piano, de longe, nao o lugar sem ela.
  expect(a.length).toBe(10);
  expect(a.some((p) => p.plano === 11)).toBe(true);
});
