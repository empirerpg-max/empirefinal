/**
 * A conversão de cor que as auditorias de navegador usam para medir contraste.
 *
 * O que isto trava: o app pinta em `oklch()`, e nem o canvas nem
 * `getComputedStyle` convertem para rgb — os dois devolvem a string oklch como
 * veio. Um parser de números lê "oklch(0.98 0.01 250)" como [0.98, 0.01, 250] e
 * inventa o contraste. Foi o que escondeu, numa auditoria que passou "limpa", o
 * número da medalha do 1º lugar em 2,96:1 no modo claro.
 *
 * Uso: bun test scripts/cor-navegador.test.ts
 */
import { expect, test } from "bun:test";
import { contraste, paraRgb } from "./navegador/cor.mjs";

test("oklch vira sRGB, não três números soltos", () => {
  expect(paraRgb("oklch(0 0 0)")).toEqual([0, 0, 0]);
  expect(paraRgb("oklch(1 0 0)")).toEqual([255, 255, 255]);
  // O fundo escuro do app é o slate-950 (#020617).
  expect(paraRgb("oklch(0.129 0.042 264.695)")).toEqual([2, 6, 24]);
  // Um parser de números devolveria [0.129, 0.042, 264.695], que não é cor.
  expect(paraRgb("oklch(0.129 0.042 264.695)").every((v) => Number.isInteger(v) && v <= 255)).toBe(true);
});

test("aceita porcentagem, rgb e hex", () => {
  expect(paraRgb("oklch(55.6% 0 0)")).toEqual(paraRgb("oklch(0.556 0 0)"));
  expect(paraRgb("rgb(12, 34, 56)")).toEqual([12, 34, 56]);
  expect(paraRgb("#f6f5fc")).toEqual([246, 245, 252]);
  expect(paraRgb("#fff")).toEqual([255, 255, 255]);
});

test("os dois tons de ouro do app, que invertem entre os temas", () => {
  // Escuro: amber-400, claro o bastante para texto preto em cima.
  expect(paraRgb("#fbbf24")).toEqual([251, 191, 36]);
  // Claro: amber-800, escuro o bastante para exigir texto branco.
  expect(paraRgb("#92400e")).toEqual([146, 64, 14]);
});

test("a razão de contraste, nos dois sentidos", () => {
  const preto = [0, 0, 0];
  const branco = [255, 255, 255];
  expect(contraste(preto, branco)).toBeCloseTo(21, 5);
  expect(contraste(branco, preto)).toBeCloseTo(21, 5);
  expect(contraste(preto, preto)).toBeCloseTo(1, 5);
  // O caso que motivou tudo: preto sobre o ouro do modo claro não passa AA.
  expect(contraste(paraRgb("#000000"), paraRgb("#92400e"))).toBeLessThan(4.5);
  // Branco sobre o mesmo ouro passa.
  expect(contraste(paraRgb("#ffffff"), paraRgb("#92400e"))).toBeGreaterThan(4.5);
  // E no escuro o ouro é claro, então quem passa é o preto.
  expect(contraste(paraRgb("#000000"), paraRgb("#fbbf24"))).toBeGreaterThan(4.5);
});
