// O clipe na tela tem de ser da resposta anunciada: a música dela, uma faixa
// daquele álbum, ou uma música daquele artista. Trocar um id aqui é creditar a
// pessoa errada numa cerimônia.
//
// Uso: bun test scripts/categoria-clipes.test.ts
import { expect, test } from "bun:test";
import { CLIPES, clipeDe } from "../video/src/categoria/clipes";
import { PODIOS } from "../video/src/categoria/podios-apurados";
import { chaveMusica, semAcentoMaiusculo } from "../backend/src/services/chartsD1/artistas";

const limpo = (t: string) =>
  chaveMusica(t).replace(/\s*[([].*$/, "").replace(/\s*(feat\.|ft\.).*$/, "").trim();
const GERAIS = PODIOS.map((c) => ({ c, itens: c.recortes.find((r) => r.recorte === "Geral")!.itens }));

test("todo colocado do Geral tem clipe, nas 21 categorias", () => {
  const sem = GERAIS.flatMap(({ c, itens }) => itens.filter((i) => !clipeDe(c.categoria, i.rotulo)).map((i) => `${c.categoria}: ${i.rotulo}`));
  expect(sem).toEqual([]);
});

test("o clipe é da música, do álbum ou do artista anunciado", () => {
  for (const { c, itens } of GERAIS)
    for (const i of itens) {
      const clipe = CLIPES[clipeDe(c.categoria, i.rotulo)!]!;
      if (/Álbum (do Ano|Mais Vendido)/.test(c.categoria)) expect([i.rotulo, clipe.album]).toEqual([i.rotulo, i.rotulo]);
      else if (i.rotulo.includes(" - ")) expect([c.categoria, limpo(clipe.titulo)]).toEqual([c.categoria, limpo(i.rotulo)]);
      else expect(semAcentoMaiusculo(clipe.titulo.split(" - ")[0]!)).toBe(semAcentoMaiusculo(i.rotulo));
    }
});

test("na mesma categoria ninguém divide clipe, e nenhum id está repetido", () => {
  for (const { c, itens } of GERAIS) {
    const nomes = itens.map((i) => clipeDe(c.categoria, i.rotulo));
    expect(new Set(nomes).size).toBe(itens.length);
  }
  const ids = Object.values(CLIPES).map((x) => x.id);
  expect(new Set(ids).size).toBe(ids.length);
});
