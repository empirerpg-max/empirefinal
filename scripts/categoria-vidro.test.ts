// Uso: bun test scripts/categoria-vidro.test.ts
import { test, expect } from "bun:test";
import { fioDeVidro, fundoDeVidro, raioDoVidro } from "../video/src/categoria/vidro";

test("o raio do canto é 3,9% da largura, como na referência", () => {
  expect(raioDoVidro(720)).toBe(28);
  expect(raioDoVidro(1920)).toBe(75);
});

test("o fio é forte em cima e quase some embaixo", () => {
  const forcas = [...fioDeVidro().background.matchAll(/\/ ([\d.]+)\)/g)].map((m) => Number(m[1]));
  expect(forcas).toHaveLength(3);
  expect(forcas[0]).toBeGreaterThan(forcas[1] * 2);
  expect(forcas[1]).toBeGreaterThan(forcas[2] * 2);
});

test("o interior borra o que está atrás", () => {
  expect(fundoDeVidro().backdropFilter).toContain("blur(");
});
