import { test, expect, mock } from "bun:test";
// Caso real (TED - end of route, 15/12/2026): a aba REGISTRO DE MÚSICA tinha
// 39 linhas, todas ocupadas; gravar na 40 estourava o limite da grade.
// Uso: bun test scripts/registro-musica-capacidade.test.ts
const real = await import("../backend/src/services/googleSheetsService.ts");
const { instalarFakeD1 } = await import("./helpers/fakeD1");
instalarFakeD1();

let rows: string[][] = [];
let grade = 39;
const capacidadePedida: number[] = [];
const registrosCharts = {
  ...real.googleSheetsService.registrosCharts,
  readValuesFresh: async () => rows.map((r) => [...r]),
  ensureRowCapacity: async (_aba: string, min: number) => {
    capacidadePedida.push(min);
    if (grade < min) grade = min + 200;
  },
  updateValues: async (_aba: string, range: string, values: unknown[][]) => {
    const linha = Number(range.match(/^B(\d+)/)![1]);
    if (linha > grade) return false; // é o que o Google faz: "exceeds grid limits"
    rows[linha - 1] = ["", ...values[0].map(String)];
    return true;
  },
};
mock.module("../backend/src/services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: { ...real.googleSheetsService, registrosCharts },
}));
const G = await import("../backend/src/controllers/gestaoController.ts");
const faixa = {
  songTitle: "TED - Track 1", tipoSingle: "TRACKLIST ALBUM", tipoMusica: "SOLO",
  album: "TED - end of route", artistaPrincipal: "TED", participantes: [],
};

test("aba cheia: cria linhas antes de gravar", async () => {
  rows = Array.from({ length: 39 }, (_, i) => ["", `faixa ${i}`]);
  grade = 39;
  await G.registrarNoRegistroDeMusica(faixa);
  expect(rows[39][1]).toBe("TED - Track 1");
});

test("linha vazia no meio: reaproveita sem consultar a capacidade", async () => {
  rows = Array.from({ length: 39 }, (_, i) => ["", i === 10 ? "" : `faixa ${i}`]);
  grade = 39;
  capacidadePedida.length = 0;
  await G.registrarNoRegistroDeMusica(faixa);
  expect(rows[10][1]).toBe("TED - Track 1");
  expect(capacidadePedida).toEqual([]);
});
