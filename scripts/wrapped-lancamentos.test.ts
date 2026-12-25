// Rainha do Billboard 200 conta só álbum lançado no ano; o catálogo inteiro tem
// categoria própria (pedido do dono, 25/12: 7 dos 11 álbuns da SA5M eram antigos,
// postos no chart de uma vez em 23/09).
// Uso: bun test scripts/wrapped-lancamentos.test.ts
import { expect, test } from "bun:test";
import type { LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { apurarTudo } from "../backend/src/services/wrapped/edicao";
import { LANCADOS_NO_ANO, soLancamentos } from "../backend/src/services/wrapped/lancamentos";

const semana = (titulo: string, data: string, pos: number): LinhaAno => ({ chart: "BILLBOARD 200", data, pos, titulo, valor: 10, genero: null });
const linhas = [
  semana("SA5M - Geisha", "30/09/2026", 1),
  semana("SA5M - LUSH", "30/09/2026", 2),
  semana("Rayna - WASTELAND", "30/09/2026", 3),
  semana("Rayna - Lasso", "30/09/2026", 4),
  semana("Loreena - LoReeina", "30/09/2026", 5),
];
const podio = (id: string) => apurarTudo(linhas, new Set(), new Map()).filter((l) => l.categoria === id).map((l) => [l.rotulo, l.valor]);

test("a Rainha conta só os lançamentos, e o catálogo conta todos", () => {
  expect(podio("albuns-lancados")).toEqual([["Loreena", 1], ["Rayna", 1]]);
  expect(podio("albuns-distintos")[0]).toEqual(["Rayna", 2]);
  expect(podio("albuns-distintos")).toContainEqual(["SA5M", 2]);
});

test("álbum que trocou de nome entra pelo nome atual", () => {
  expect(soLancamentos(linhas).map((l) => l.titulo)).toEqual(["Rayna - Lasso", "Loreena - LoReeina"]);
});

test("ano sem lista não premia ninguém, em vez de contar o catálogo todo", () => {
  expect(soLancamentos([semana("Rayna - Lasso", "06/01/2027", 1)])).toEqual([]);
});

test("a lista não repete álbum", () => {
  for (const l of Object.values(LANCADOS_NO_ANO)) expect(new Set(l).size).toBe(l.length);
});
