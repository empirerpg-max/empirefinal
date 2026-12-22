import { test, expect } from "bun:test";
// Lógica pura do engajamento de NPC e das curvas (Parte A, Task 1).
import {
  CONFIG_NPC_PADRAO,
  taxaDeCurtidas,
  metaEngajamento,
  tetoPedido,
  fracaoCurtidas,
  curtidasNpcVisiveis,
} from "../src/lib/social/npc/engajamento";

test("taxa de curtidas nos pontos do spec", () => {
  const c = CONFIG_NPC_PADRAO.curvaTaxaCurtidas;
  expect(taxaDeCurtidas(1_000, c)).toBeCloseTo(0.08, 3);
  expect(taxaDeCurtidas(10, c)).toBeCloseTo(0.12, 3);
  expect(taxaDeCurtidas(5_000_000, c)).toBeCloseTo(0.015, 3);
});
test("taxa: intermediários, inválidos e curva vazia", () => {
  const c = CONFIG_NPC_PADRAO.curvaTaxaCurtidas;
  expect(taxaDeCurtidas(10_000, c)).toBeCloseTo(0.05, 3);
  expect(taxaDeCurtidas(3_000, c)).toBeLessThan(0.08);
  expect(taxaDeCurtidas(3_000, c)).toBeGreaterThan(0.05);
  expect(taxaDeCurtidas(-10, c)).toBeCloseTo(0.12, 3);
  expect(taxaDeCurtidas(NaN, c)).toBeCloseTo(0.12, 3);
  expect(taxaDeCurtidas(100, [])).toBe(0);
});
test("meta parte dos seguidores", () => {
  expect(metaEngajamento({ seguidores: 1_000, taxa: 0.08, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 80, comentarios: 8 });
  expect(metaEngajamento({ seguidores: 120, taxa: 0.1168, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 14, comentarios: 3 });
  expect(metaEngajamento({ seguidores: 1_000_000, taxa: 0.015, impacto: 10, sorte: 1.3, razaoComentarios: 8 }).comentarios).toBe(100);
  expect(metaEngajamento({ seguidores: 100, taxa: 0.5, impacto: 5, sorte: 1, razaoComentarios: 10 }).curtidas).toBe(25);
  expect(metaEngajamento({ seguidores: 0, taxa: 0.12, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 0, comentarios: 0 });
});
test("meta: entrada não finita vira zero", () => {
  expect(metaEngajamento({ seguidores: NaN, taxa: 0.1, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 0, comentarios: 0 });
  expect(metaEngajamento({ seguidores: 1000, taxa: NaN, impacto: 5, sorte: 1, razaoComentarios: 10 })).toEqual({ curtidas: 0, comentarios: 0 });
});
test("teto pedido", () => {
  expect(tetoPedido(1_000, 0.08)).toBe(metaEngajamento({ seguidores: 1_000, taxa: 0.08, impacto: 10, sorte: 1.3, razaoComentarios: 8 }).comentarios);
  expect(tetoPedido(1_000_000, 0.015)).toBe(100);
  expect(tetoPedido(0, 0.12)).toBe(0);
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
