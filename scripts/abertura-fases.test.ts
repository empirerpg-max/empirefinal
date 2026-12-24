// A tabela de quadros da abertura, provada sem renderizar nada.
//
// É o que torna a peça inteira verificável: a Tarefa 6 compara os cortes que o
// ffmpeg detecta no MP4 contra o que esta tabela declara. Se a tabela estiver
// errada, a peça passa num teste errado.
//
// Uso: bun test scripts/abertura-fases.test.ts
import { test, expect } from "bun:test";
import { FASES, TOTAL } from "../video/src/abertura/fases";

test("a peça tem 465 quadros, que são 15,5 segundos a 30 fps", () => {
  expect(TOTAL).toBe(465);
  expect(TOTAL / 30).toBe(15.5);
});

test("as fases cobrem a peça inteira, sem buraco e sem sobreposição", () => {
  expect(FASES[0].de).toBe(0);
  expect(FASES[FASES.length - 1].ate).toBe(TOTAL - 1);
  for (let i = 1; i < FASES.length; i++) {
    expect(FASES[i].de).toBe(FASES[i - 1].ate + 1);
  }
});

test("a abertura tem os 29 cortes da referência", () => {
  expect(FASES.reduce((s, f) => s + f.cortes.length, 0)).toBe(29);
});

test("todo corte cai dentro da sua própria fase", () => {
  for (const f of FASES) {
    for (const c of f.cortes) {
      expect(c).toBeGreaterThanOrEqual(f.de);
      expect(c).toBeLessThanOrEqual(f.ate);
    }
  }
});

test("a metralhadora são 15 cortes espaçados de exatamente 2 quadros", () => {
  const m = FASES.find((f) => f.nome === "metralhadora")!;
  expect(m.cortes.length).toBe(15);
  for (let i = 1; i < m.cortes.length; i++) {
    expect(m.cortes[i] - m.cortes[i - 1]).toBe(2);
  }
});

test("o primeiro ato é contínuo: nenhum corte antes do quadro 146", () => {
  const cortes = FASES.flatMap((f) => f.cortes);
  expect(Math.min(...cortes)).toBe(146);
});

test("a chegada é contínua: nenhum corte depois do quadro 278", () => {
  const cortes = FASES.flatMap((f) => f.cortes);
  expect(Math.max(...cortes)).toBe(278);
});

test("o brilho abre escuro e termina travado em 173", () => {
  expect(FASES[0].brilho[0]).toBe(43);
  const fim = FASES[FASES.length - 1].brilho;
  expect(fim[0]).toBe(173);
  expect(fim[1]).toBe(173);
});
