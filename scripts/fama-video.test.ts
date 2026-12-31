// As regras que a Fama precisa obedecer para não estragar a peça em silêncio.
//
// As duas primeiras nascem de coisas medidas no pacote do mascote, não de
// suposição (ver docs/superpowers/specs/2026-12-24-cerimonia-wrapped-design.md,
// seção 6.5): as sequências de líquido têm o símbolo a 251 px, então pedir 600
// de altura é esticar 2,4× e borrar; e pedir um quadro que a sequência não tem
// faria o componente congelar no último, que na tela parece travamento.
//
// Uso: bun test scripts/fama-video.test.ts
import { test, expect } from "bun:test";
import { validarFama, alturaDaImagem, QUADROS, ALTURA_MAXIMA } from "../video/src/comum/fama-regras";

test("as seis ações da abertura têm a contagem de quadros medida do pacote", () => {
  expect(QUADROS).toEqual({
    dormir: 72, susto: 51, sorrir: 48, piscar: 39,
    esticar: 210, "esticar-e-partir": 210,
  });
});

test("a altura máxima separa as ações do líquido", () => {
  expect(ALTURA_MAXIMA.sorrir).toBe(752);
  expect(ALTURA_MAXIMA.susto).toBe(752);
  expect(ALTURA_MAXIMA.esticar).toBe(251);
  expect(ALTURA_MAXIMA["esticar-e-partir"]).toBe(251);
});

test("uma faixa dentro da sequência passa", () => {
  expect(() => validarFama("piscar", 0, 38, 400)).not.toThrow();
});

test("pedir um quadro que a sequência não tem é erro, não congelamento", () => {
  expect(() => validarFama("piscar", 0, 99, 400)).toThrow(/piscar.*39/);
});

test("esticar a Fama além do que a sequência aguenta é erro", () => {
  expect(() => validarFama("esticar", 0, 100, 600)).toThrow(/251/);
});

test("a mesma altura que é demais no líquido passa numa ação", () => {
  expect(() => validarFama("sorrir", 0, 47, 600)).not.toThrow();
});

test("faixa invertida é erro", () => {
  expect(() => validarFama("sorrir", 30, 10, 400)).toThrow();
});

test("a conversão de altura leva em conta a fração que o símbolo ocupa", () => {
  // Numa ação o símbolo é 752 de 857; no líquido, 251 de 960.
  expect(Math.round(alturaDaImagem("sorrir", 200))).toBe(228);
  expect(Math.round(alturaDaImagem("esticar", 200))).toBe(765);
});
