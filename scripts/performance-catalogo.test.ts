import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases.json";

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
