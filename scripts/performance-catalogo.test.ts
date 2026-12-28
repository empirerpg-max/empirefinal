import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases.json";
import { pedacos } from "./performance/catalogo";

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
  expect(P.filter((p) => p.tipo === "aoRedor").length).toBeGreaterThanOrEqual(11);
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
    expect(p.dur).toBeLessThanOrEqual(3.8);
  }
});
