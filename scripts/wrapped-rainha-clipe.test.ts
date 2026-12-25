// A Rainha do Billboard 200 só conta álbum lançado no ano. O clipe na tela tem de
// ser de um deles: o Paul Carter já apareceu com uma música do álbum anterior.
//
// Uso: bun test scripts/wrapped-rainha-clipe.test.ts
import { expect, test } from "bun:test";
import { LANCADOS_NO_ANO } from "../backend/src/services/wrapped/lancamentos";
import { CLIPES, clipeDe } from "../video/src/categoria/clipes";
import { PODIOS } from "../video/src/categoria/podios-apurados";

test("o clipe de cada colocado da Rainha é de um álbum lançado em 2026", () => {
  const nome = "Rainha do Billboard 200";
  const itens = PODIOS.find((c) => c.categoria === nome)!.recortes[0]!.itens;
  const fora = itens.filter((i) => !(LANCADOS_NO_ANO[2026] ?? []).includes(CLIPES[clipeDe(nome, i.rotulo)!]?.album ?? ""));
  expect(fora.map((i) => i.rotulo)).toEqual([]);
});
