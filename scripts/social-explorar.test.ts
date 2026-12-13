import { test, expect } from "bun:test";
import { ehPostDoExplorar, ehCelulaGrande, PEDIDO_EXPLORAR, POR_PAGINA_EXPLORAR } from "../src/lib/social/explorar";

const p = (tipo: string, subtipo: string | undefined, media_url: string | undefined) =>
  ({ tipo, subtipo, media_url }) as never;

test("entra: Instagram e TikTok com mídia", () => {
  expect(ehPostDoExplorar(p("Instagram", "Feed", "foto.jpg"))).toBe(true);
  expect(ehPostDoExplorar(p("TikTok", undefined, "video.mp4"))).toBe(true);
});
test("entra: linha antiga sem subtipo, com mídia", () => {
  expect(ehPostDoExplorar(p("Instagram", undefined, "foto.jpg"))).toBe(true);
  expect(ehPostDoExplorar(p("Instagram", "", "foto.jpg"))).toBe(true);
});
test("Story NUNCA entra, nem com mídia, nem em caixa trocada", () => {
  expect(ehPostDoExplorar(p("Instagram", "Story", "foto.jpg"))).toBe(false);
  expect(ehPostDoExplorar(p("instagram", "story", "foto.jpg"))).toBe(false);
  expect(ehPostDoExplorar(p("Instagram", " Story ", "foto.jpg"))).toBe(false);
});
test("sem mídia não entra", () => {
  expect(ehPostDoExplorar(p("Instagram", "Feed", undefined))).toBe(false);
  expect(ehPostDoExplorar(p("Instagram", "Feed", "   "))).toBe(false);
});
test("Twitter não entra nem com foto", () => {
  expect(ehPostDoExplorar(p("Twitter", "", "foto.jpg"))).toBe(false);
  expect(ehPostDoExplorar(p("twitter", "presave", "foto.jpg"))).toBe(false);
});
test("arranjo: a grande alterna de lado a cada bloco de 6", () => {
  const arranjo = (n: number) => [...Array(n).keys()].map((i) => ehCelulaGrande(i, n));
  expect(arranjo(6)).toEqual([true, false, false, false, false, false]);
  expect(arranjo(12).slice(6)).toEqual([false, true, false, false, false, false]);
  expect(arranjo(18).slice(12)).toEqual([true, false, false, false, false, false]);
});
test("REVIEW FOCUS 3: bloco incompleto não ganha grande que não cabe", () => {
  // 4 posts: a grande (2x2) deixaria buraco sem as cinco pequenas que a cercam
  expect([...Array(4).keys()].map((i) => ehCelulaGrande(i, 4))).toEqual([false, false, false, false]);
  // 7 posts: o 1o bloco está completo e ganha a grande; o 2o (1 post) não
  expect([...Array(7).keys()].map((i) => ehCelulaGrande(i, 7))).toEqual([true, false, false, false, false, false, false]);
});
test("o pedido do Explorar é o barato, e é um só", () => {
  expect(PEDIDO_EXPLORAR).toEqual({
    redes: ["Instagram", "TikTok"], semSubtipo: "Story", comMidia: true, semPerfis: true, ordem: "data", limite: 30,
  });
  expect(POR_PAGINA_EXPLORAR).toBe(30);
});
