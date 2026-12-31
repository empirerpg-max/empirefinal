// O que a barra de baixo pode mostrar em cada momento.
//
// O dono viu o vídeo e perguntou "por que os spoilers já embaixo?". Estava
// certo: a revelação é decrescente (5, 4, 3, 2, 1), e a barra mostrava o nome
// de TODAS as posições o tempo todo — só o primeiro lugar ficava oculto. Ou
// seja, no 5º lugar já dava para ler quem era o 4º, o 3º e o 2º, que é o
// contrário de uma contagem regressiva.
//
// Uso: bun test scripts/categoria-revelacao.test.ts
import { test, expect } from "bun:test";
import { jaRevelado } from "../video/src/categoria/revelacao";

test("na cartela de abertura, nenhum nome aparece", () => {
  for (const pos of [5, 4, 3, 2, 1]) expect(jaRevelado(pos, 0)).toBe(false);
});

test("no 5º lugar, só o 5º aparece", () => {
  expect(jaRevelado(5, 5)).toBe(true);
  for (const pos of [4, 3, 2, 1]) expect(jaRevelado(pos, 5)).toBe(false);
});

test("no 3º lugar, aparecem o 5º, o 4º e o 3º — e mais nenhum", () => {
  expect(jaRevelado(5, 3)).toBe(true);
  expect(jaRevelado(4, 3)).toBe(true);
  expect(jaRevelado(3, 3)).toBe(true);
  expect(jaRevelado(2, 3)).toBe(false);
  expect(jaRevelado(1, 3)).toBe(false);
});

test("o primeiro lugar só aparece quando é a vez dele", () => {
  // É o momento inteiro da premiação: não pode vazar em lugar nenhum antes.
  for (const atual of [0, 5, 4, 3, 2]) expect(jaRevelado(1, atual)).toBe(false);
  expect(jaRevelado(1, 1)).toBe(true);
});

test("no respiro antes do primeiro, o segundo já apareceu e o primeiro não", () => {
  // O respiro é o silêncio depois do 2º lugar, antes de abrir o 1º.
  expect(jaRevelado(2, -1)).toBe(true);
  expect(jaRevelado(1, -1)).toBe(false);
});
