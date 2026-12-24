// Prova que a troca entre posições é o que a referência faz.
//
// Uso: bun test scripts/categoria-motion.test.ts
import { test, expect } from "bun:test";
import { COEXISTEM, TROCA, aQueEntra, aQueSai, zoomDaCena } from "../video/src/categoria/motion";

test("a cena nunca para: o zoom corre do começo ao fim", () => {
  // A referência mede movimento 0,95 e 72% de quadros parados ao mesmo tempo:
  // parada por quadro, nunca parada no total. Um modelo que entra, assenta e
  // congela dá o oposto — pico na entrada e nada depois.
  const dura = 300;
  for (let q = 1; q < dura; q++) {
    expect(zoomDaCena(q, dura)).toBeGreaterThan(zoomDaCena(q - 1, dura));
  }
  expect(zoomDaCena(dura, dura)).toBeCloseTo(1.055, 3);
});

test("a tela que sai CRESCE, não encolhe", () => {
  // É o contrário do que a intuição pede, e é o que a referência faz: a que
  // sai vira o primeiro plano por um instante.
  expect(aQueSai(1).escala).toBeGreaterThan(aQueSai(0).escala);
  expect(aQueSai(0).escala).toBe(1);
});

test("a tela que entra vem de baixo, menor, e assenta no tamanho", () => {
  expect(aQueEntra(0).escala).toBeLessThan(1);
  expect(aQueEntra(0).sobe).toBeGreaterThan(0);
  expect(aQueEntra(1).escala).toBeCloseTo(1, 3);
  expect(aQueEntra(1).sobe).toBeCloseTo(0, 3);
});

test("o borrão é máximo no meio do movimento, não no fim", () => {
  // É a velocidade que borra, e ela é máxima a meio caminho.
  expect(aQueSai(0.5).borrao).toBeGreaterThan(aQueSai(0.9).borrao);
  expect(aQueSai(0.5).borrao).toBeGreaterThan(aQueSai(0.1).borrao);
  expect(aQueSai(0).borrao).toBeCloseTo(0, 5);
  expect(aQueSai(1).borrao).toBeCloseTo(0, 5);
});

test("as duas telas ficam juntas por um trecho da troca", () => {
  // Na referência são 6 quadros de 33. Não há instante em que só uma esteja
  // visível — é o que faz parecer navegação em vez de slide.
  expect(COEXISTEM).toBeGreaterThan(0);
  expect(COEXISTEM).toBeLessThan(TROCA);
  const meio = COEXISTEM / 2 / TROCA;
  expect(aQueSai(meio).opacidade).toBeGreaterThan(0);
  expect(aQueEntra(meio).opacidade).toBeGreaterThan(0);
});

test("a troca dura o que a referência dura", () => {
  // 33 quadros a 60 fps na referência; 17 a 30 fps aqui.
  expect(TROCA).toBe(17);
  expect(Math.round((TROCA / 30) * 100) / 100).toBeCloseTo(0.57, 2);
});
