import { test, expect } from "bun:test";
import { opcoesDaNota, mediaDaNota, formatarMedia, textoVencedorEnquete, NOTA_MIN_PADRAO, NOTA_MAX_PADRAO } from "./enqueteNota";

test("opcoesDaNota: as notas de min a max em texto", () => {
  expect(opcoesDaNota(7, 10)).toEqual(["7", "8", "9", "10"]);
  expect(opcoesDaNota(0, 10)).toHaveLength(11);
  expect(opcoesDaNota(0, 10)[0]).toBe("0");
  expect(opcoesDaNota(9, 10)).toEqual(["9", "10"]);
});

test("opcoesDaNota: padrão 7 a 10, como a Nota da planilha", () => {
  expect(opcoesDaNota(NOTA_MIN_PADRAO, NOTA_MAX_PADRAO)).toEqual(["7", "8", "9", "10"]);
});

test("opcoesDaNota: limites (inteiros, 0 ≤ min < max ≤ 10)", () => {
  expect(() => opcoesDaNota(10, 7)).toThrow();
  expect(() => opcoesDaNota(7, 7)).toThrow();
  expect(() => opcoesDaNota(-1, 5)).toThrow();
  expect(() => opcoesDaNota(0, 11)).toThrow();
  expect(() => opcoesDaNota(7.5, 10)).toThrow();
  expect(() => opcoesDaNota(Number.NaN, 10)).toThrow();
  expect(() => opcoesDaNota("7" as unknown as number, 10)).toThrow();
});

test("mediaDaNota: média ponderada com 1 casa decimal", () => {
  expect(mediaDaNota(["7", "8", "9", "10"], [1, 0, 0, 1])).toBe(8.5);
  expect(mediaDaNota(["7", "8", "9", "10"], [0, 0, 1, 0])).toBe(9);
  expect(mediaDaNota(["7", "8", "9", "10"], [1, 1, 1, 0])).toBe(8);
  // 7+7+8 = 22/3 = 7,333… → 7,3
  expect(mediaDaNota(["7", "8", "9", "10"], [2, 1, 0, 0])).toBe(7.3);
  // 9+10+10 = 29/3 = 9,666… → 9,7
  expect(mediaDaNota(["7", "8", "9", "10"], [0, 0, 1, 2])).toBe(9.7);
});

test("mediaDaNota: sem votos → null", () => {
  expect(mediaDaNota(["7", "8", "9", "10"], [0, 0, 0, 0])).toBeNull();
  expect(mediaDaNota(["7", "8"], [])).toBeNull();
});

test("formatarMedia: vírgula e 1 casa (pt-BR)", () => {
  expect(formatarMedia(8.5)).toBe("8,5");
  expect(formatarMedia(9)).toBe("9,0");
  expect(formatarMedia(10)).toBe("10,0");
});

test("textoVencedorEnquete: Nota diz a média; única/múltipla seguem como antes", () => {
  const nota = { tipo: "nota" as const, opcoes: ["7", "8", "9", "10"], contagem: [1, 0, 0, 1], vencedores: [0, 3] };
  expect(textoVencedorEnquete(nota)).toBe("média 8,5");
  expect(textoVencedorEnquete({ ...nota, contagem: [0, 0, 0, 0], vencedores: [] })).toBe("sem votos");
  // "resultado só no fim" ainda aberta: sem contagem, sem média.
  expect(textoVencedorEnquete({ ...nota, contagem: null, vencedores: [] })).toBe("sem votos");
  const unica = { tipo: "unica" as const, opcoes: ["A", "B"], contagem: [2, 1], vencedores: [0] };
  expect(textoVencedorEnquete(unica)).toBe("A");
  expect(textoVencedorEnquete({ ...unica, vencedores: [0, 1] })).toBe("empate");
  expect(textoVencedorEnquete({ ...unica, vencedores: [] })).toBe("sem votos");
});
