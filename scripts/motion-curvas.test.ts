import { describe, expect, test } from "bun:test";
import { kf, mola, passo, trilha } from "../video/src/motion/curvas";

// As curvas que fazem o movimento parecer de editor, e não de interpolação
// linear. A diferença entre as duas é inteira: uma coisa que vai de A a B em
// velocidade constante lê como planilha; uma que arranca, passa do ponto e
// assenta lê como peso.

describe("a mola", () => {
  test("sai do zero e assenta no um", () => {
    expect(mola(0)).toBe(0);
    expect(mola(2)).toBeCloseTo(1, 2);
  });

  test("passa do ponto antes de assentar", () => {
    // O overshoot é o que dá peso. Sem ele a chegada é mole.
    const pico = Math.max(...Array.from({ length: 200 }, (_, i) => mola(i / 100, 14, 0.6)));
    expect(pico).toBeGreaterThan(1.05);
  });

  test("amortecimento 1 não passa do ponto", () => {
    const pico = Math.max(...Array.from({ length: 200 }, (_, i) => mola(i / 100, 14, 1)));
    expect(pico).toBeLessThanOrEqual(1.0001);
  });

  test("mais velocidade, chega antes", () => {
    expect(mola(0.2, 22)).toBeGreaterThan(mola(0.2, 8));
  });
});

describe("a trilha", () => {
  test("parte do valor inicial", () => {
    expect(trilha(10, [[1, 50]])(0)).toBe(10);
  });

  test("alcança cada alvo que recebe", () => {
    const f = trilha(0, [[0, 100], [2, 30]]);
    expect(f(1.5)).toBeCloseTo(100, 0);
    expect(f(4)).toBeCloseTo(30, 0);
  });
});

describe("os quadros-chave", () => {
  test("segura antes do primeiro e depois do último", () => {
    const f = kf([[1, 10], [2, 20]]);
    expect(f(0)).toBe(10);
    expect(f(9)).toBe(20);
  });

  test("no meio do trecho, está entre os dois", () => {
    const v = kf([[0, 0], [1, 100]])(0.5);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(100);
  });
});

describe("o passo", () => {
  test("mede o avanço dentro da janela e prende nas pontas", () => {
    expect(passo(5, 0, 10)).toBe(0.5);
    expect(passo(-3, 0, 10)).toBe(0);
    expect(passo(99, 0, 10)).toBe(1);
  });
});
