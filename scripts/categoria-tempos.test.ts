// Prova que o tempo de uma categoria é o que o dono pediu, ao quadro.
//
// Uso: bun test scripts/categoria-tempos.test.ts
import { test, expect } from "bun:test";
import {
  CARTELA, FPS, POSICAO, PRIMEIRO, RESPIRO,
  duracaoDaCategoria, roteiroDaCategoria,
} from "../video/src/categoria/tempos";

test("um pódio de cinco dura 1 min 16 s", () => {
  // 4 de cartela + 4×10 de posição + 2 de respiro + 30 do primeiro.
  expect(duracaoDaCategoria(5)).toBe(76 * FPS);
});

test("as posições 5, 4, 3 e 2 têm dez segundos cada", () => {
  const b = roteiroDaCategoria(5);
  for (const pos of [5, 4, 3, 2]) {
    expect(b.find((x) => x.pos === pos)!.dura).toBe(10 * FPS);
  }
});

test("o primeiro lugar tem trinta segundos", () => {
  expect(roteiroDaCategoria(5).find((b) => b.pos === 1)!.dura).toBe(30 * FPS);
});

test("a contagem é decrescente, e o primeiro vem por último", () => {
  const ordem = roteiroDaCategoria(5).map((b) => b.pos);
  expect(ordem).toEqual([0, 5, 4, 3, 2, -1, 1]);
});

test("os blocos são contíguos: nenhum buraco, nenhuma sobreposição", () => {
  const b = roteiroDaCategoria(5);
  for (let i = 1; i < b.length; i++) {
    expect(b[i].de).toBe(b[i - 1].de + b[i - 1].dura);
  }
});

test("pódio curto roda só o que tem, sem lugar inventado", () => {
  const b = roteiroDaCategoria(3);
  expect(b.map((x) => x.pos)).toEqual([0, 3, 2, -1, 1]);
  expect(duracaoDaCategoria(3)).toBe(CARTELA + 2 * POSICAO + RESPIRO + PRIMEIRO);
});

test("um pódio de um só é cartela, respiro e o primeiro", () => {
  expect(roteiroDaCategoria(1).map((b) => b.pos)).toEqual([0, -1, 1]);
});

test("as 22 categorias cabem no que a cerimônia comporta", () => {
  // 22 × 1 min 16 s. O número está aqui para a decisão de cortar categorias
  // ser tomada antes de alguém gravar vídeo, não depois.
  const total = (22 * duracaoDaCategoria(5)) / FPS;
  expect(Math.round(total)).toBe(1672);
  expect(Math.round(total / 60)).toBe(28);
});
