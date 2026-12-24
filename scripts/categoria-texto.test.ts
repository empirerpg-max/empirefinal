// Uso: bun test scripts/categoria-texto.test.ts
import { test, expect } from "bun:test";
import { detalhes, unidadePorExtenso } from "../video/src/categoria/texto";
import { PODIOS } from "../video/src/categoria/podios-apurados";

test("a abreviação da apuração vira frase", () => {
  expect(detalhes("47 sem., 19 no top 10, 3x nº1")).toEqual(["47 semanas", "19 no top 10", "3 vezes nº 1"]);
  expect(detalhes("1 sem., 1x nº1")).toEqual(["1 semana", "1 vez nº 1"]);
  expect(detalhes("")).toEqual([]);
  expect(unidadePorExtenso("pts")).toBe("pontos");
});

test("nenhum colocado das 21 categorias fica com abreviação na tela", () => {
  const ruins = PODIOS.flatMap((c) => c.recortes.flatMap((r) => r.itens.flatMap((i) => detalhes(i.detalhe))))
    .filter((d) => /sem\.|\dx /.test(d));
  expect([...new Set(ruins)].slice(0, 5)).toEqual([]);
});
