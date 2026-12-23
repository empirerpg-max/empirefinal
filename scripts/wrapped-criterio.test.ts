import { expect, test } from "bun:test";
// Wrapped Empire 2026 — o critério de pontuação do Hot 100.
// Trava as duas correções que vieram de regras do jogo (spec 2026-12-23-wrapped-empire-2026-design):
//   1. JANELA DE IMPULSO: toda música tem 6 semanas de impulso; depois ela só cai. Da 7ª em diante
//      ela nunca sobe de faixa. Sem isso, "Rose Thompson - Marilyn Monroe" contava 9 lideranças,
//      sendo que 4 foram em junho/julho num chart deserto (uma semana de março somava 19 mil
//      pontos; uma de junho somava 1.100), com a música já em queda, valendo 41 pontos.
//   2. TETO DE 5 MÚSICAS no Artista do Ano. Sem ele o prêmio vira "quem tem o catálogo maior":
//      Rayna colocou 70 músicas no Hot 100 em 2026 e o rodapé do chart é catálogo antigo.
// Uso: bun test scripts/wrapped-criterio.test.ts
import { FAIXAS, IMPULSO, TETO_DO_ANO, faixa, pontosDaCorrida, pontosDoArtista } from "../backend/src/services/wrapped/criterio";

test("a curva A premia por faixa de posição", () => {
  expect(faixa(1)).toBe(100);
  expect(faixa(2)).toBe(80);
  expect(faixa(3)).toBe(80);
  expect(faixa(4)).toBe(60);
  expect(faixa(10)).toBe(60);
  expect(faixa(11)).toBe(40);
  expect(faixa(21)).toBe(20);
  expect(faixa(51)).toBe(10);
  expect(faixa(100)).toBe(10);
  expect(faixa(101)).toBe(0);
  expect(faixa(0)).toBe(0);
  expect(FAIXAS.length).toBe(6);
});

test("dentro da janela de impulso, a posição vale integralmente", () => {
  expect(IMPULSO).toBe(6);
  const r = pontosDaCorrida([1, 1, 1, 1, 1, 4]);
  expect(r.pontos).toBe(100 * 5 + 60);
  expect(r.n1Validos).toBe(5);
});

test("depois da janela, a música nunca sobe de faixa", () => {
  // Corrida real de Marilyn Monroe: 5 semanas em 1º, uma em 4º, cai para 91º e depois
  // "volta" a 1º num chart vazio. As voltas valem a faixa de queda, não 100.
  const corrida = [1, 1, 1, 1, 1, 4, 91, 40, 30, 3, 2, 1, 1, 1];
  const r = pontosDaCorrida(corrida);
  //          janela: 5x100 + 60        | fora: 8 semanas presas na faixa de 10
  expect(r.pontos).toBe(500 + 60 + 8 * 10);
  expect(r.n1Validos).toBe(5); // só os 5 reais, os 3 de fora da janela não contam
});

test("a faixa fora da janela só desce, nunca volta a subir", () => {
  // 20º (faixa 11–20, vale 40) na 7ª semana; depois dois 5º (faixa 60) NÃO devolvem a faixa boa.
  const r = pontosDaCorrida([1, 1, 1, 1, 1, 1, 20, 5, 5]);
  expect(r.pontos).toBe(600 + 40 + 40 + 40);
  // e se depois cair mais, a faixa acompanha a queda
  expect(pontosDaCorrida([1, 1, 1, 1, 1, 1, 20, 5, 70]).pontos).toBe(600 + 40 + 40 + 10);
});

test("corrida mais curta que a janela não quebra", () => {
  expect(pontosDaCorrida([]).pontos).toBe(0);
  expect(pontosDaCorrida([1]).pontos).toBe(100);
  expect(pontosDaCorrida([1]).n1Validos).toBe(1);
});

test("música fora do chart naquela semana não pontua", () => {
  expect(pontosDaCorrida([101, 1]).pontos).toBe(100);
});

test("Artista do Ano conta só as 5 melhores músicas", () => {
  expect(TETO_DO_ANO).toBe(5);
  // sete músicas; só as cinco maiores entram
  expect(pontosDoArtista([900, 800, 700, 600, 500, 400, 300])).toBe(900 + 800 + 700 + 600 + 500);
  // com menos de cinco, soma o que tem
  expect(pontosDoArtista([120, 80])).toBe(200);
  expect(pontosDoArtista([])).toBe(0);
});
