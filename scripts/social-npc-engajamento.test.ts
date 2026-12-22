import { test, expect } from "bun:test";
// Lógica pura do engajamento de NPC e das curvas (Parte A, Task 1).
import {
  CONFIG_NPC_PADRAO,
  baseDeSeguidores,
  metaEngajamento,
  tetoPedido,
  fracaoCurtidas,
  curtidasNpcVisiveis,
} from "../src/lib/social/npc/engajamento";

test("curva de seguidores nos pontos do spec", () => {
  const c = CONFIG_NPC_PADRAO.curvaSeguidores;
  expect(baseDeSeguidores(0, c)).toBe(5);
  expect(baseDeSeguidores(10_000, c)).toBe(35);
  expect(baseDeSeguidores(5_000_000, c)).toBe(90);
  expect(baseDeSeguidores(3_000, c)).toBeGreaterThan(15);
  expect(baseDeSeguidores(3_000, c)).toBeLessThan(35);
});
test("curva: pontos intermediários, negativos e curva vazia", () => {
  const c = CONFIG_NPC_PADRAO.curvaSeguidores;
  expect(baseDeSeguidores(1_000, c)).toBe(15);
  expect(baseDeSeguidores(100_000, c)).toBe(60);
  expect(baseDeSeguidores(-10, c)).toBe(5);
  expect(baseDeSeguidores(100, [])).toBe(0);
});
test("meta: teto 100, piso 3, likes com bônus de impacto", () => {
  expect(metaEngajamento({ base: 90, impacto: 10, sorte: 1.3, sorteLikes: 10 }).comentarios).toBe(100);
  expect(metaEngajamento({ base: 5, impacto: 1, sorte: 0.7, sorteLikes: 8 }).comentarios).toBe(3);
  expect(metaEngajamento({ base: 50, impacto: 7, sorte: 1, sorteLikes: 10 })).toEqual({ comentarios: 62, curtidas: 930 });
});
test("teto pedido", () => {
  expect(tetoPedido(50)).toBe(75);
  expect(tetoPedido(90)).toBe(100);
});
test("fração de curtidas nos marcos e nas bordas", () => {
  const h = 3_600_000;
  expect(fracaoCurtidas(-5 * h)).toBe(0);
  expect(fracaoCurtidas(0)).toBe(0);
  expect(fracaoCurtidas(2 * h)).toBeCloseTo(0.4, 2);
  expect(fracaoCurtidas(6 * h)).toBeCloseTo(0.7, 2);
  expect(fracaoCurtidas(14 * h)).toBeCloseTo(0.9, 2);
  expect(fracaoCurtidas(24 * h)).toBe(1);
  expect(fracaoCurtidas(30 * h)).toBe(1);
  expect(fracaoCurtidas(4 * h)).toBeCloseTo(0.55, 2);
});
test("visíveis nunca passam do total nem ficam negativas", () => {
  expect(curtidasNpcVisiveis(500, 1000, 0)).toBe(0);
  expect(curtidasNpcVisiveis(500, 0, 48 * 3_600_000)).toBe(500);
  expect(curtidasNpcVisiveis(-5, 0, 48 * 3_600_000)).toBe(0);
  expect(curtidasNpcVisiveis(500, 0, 2 * 3_600_000)).toBe(200);
});
