// Prova que a troca entre posições é a da referência B, relida em 24/12 com os
// quadros grandes. A primeira leitura tinha invertido a direção.
//
// Uso: bun test scripts/categoria-motion.test.ts
import { test, expect } from "bun:test";
import { ASSENTA, SAIDA, aQueEntra, aQueSai, cai, misturaCaixa } from "../video/src/categoria/motion";

test("a que sai cresce e CAI, até sumir por baixo do quadro", () => {
  expect(aQueSai(0)).toEqual({ escala: 1, desce: 0, borrao: 0 });
  const fim = aQueSai(SAIDA);
  expect(fim.escala).toBeGreaterThan(1.3);
  // 1080 de quadro: a caixa começa em y=110, precisa descer mais que 970.
  expect(fim.desce).toBeGreaterThan(970);
  for (let q = 1; q <= SAIDA; q++) expect(aQueSai(q).desce).toBeGreaterThan(aQueSai(q - 1).desce);
});

test("a que entra já está atrás, menor, e não vem de baixo", () => {
  const e = aQueEntra(0);
  expect(e.escala).toBeLessThan(0.9);
  expect(e.escala).toBeGreaterThan(0.7);
  expect(Object.keys(e)).not.toContain("sobe");
  expect(aQueEntra(ASSENTA).escala).toBeCloseTo(1, 2);
});

test("depois de assentar, a caixa PARA", () => {
  // Medido na referência B: movimento do quadro 37 ao 147, parada até o 307.
  expect(aQueEntra(ASSENTA + 1)).toEqual(aQueEntra(ASSENTA + 200));
});

test("as duas aparecem juntas no meio da troca", () => {
  const meio = Math.round(SAIDA / 2);
  expect(aQueSai(meio).desce).toBeLessThan(800);
  expect(aQueEntra(meio).luz).toBeGreaterThan(0.4);
});

test("o texto entra depois da caixa, de baixo para cima", () => {
  expect(cai(0, 10)).toBe(1);
  expect(cai(60, 10)).toBeCloseTo(0, 2);
});

test("a caixinha 1 vira o palco sem saltar nas pontas", () => {
  const a = { x: 10, y: 20, w: 200, h: 100 }, b = { x: 100, y: 50, w: 1600, h: 800 };
  expect(misturaCaixa(a, b, 0)).toEqual(a);
  expect(misturaCaixa(a, b, 1)).toEqual(b);
});
