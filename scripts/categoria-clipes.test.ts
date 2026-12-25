// O clipe na tela tem de ser da resposta anunciada: a música dela, uma faixa
// daquele álbum, ou uma música daquele artista. Trocar um id aqui é creditar a
// pessoa errada numa cerimônia.
//
// Uso: bun test scripts/categoria-clipes.test.ts
import { expect, test } from "bun:test";
import { CLIPES, TRECHOS, clipeDe, duraDoClipe } from "../video/src/categoria/clipes";
import CORTADOS from "../video/src/categoria/clipes-cortados.json";
import { daCategoria } from "../video/src/categoria/dados";
import { PODIOS } from "../video/src/categoria/podios-apurados";
import { chaveMusica, semAcentoMaiusculo } from "../backend/src/services/chartsD1/artistas";

const limpo = (t: string) =>
  chaveMusica(t).replace(/\s*[([].*$/, "").replace(/\s*(feat\.|ft\.).*$/, "").trim();
const GERAIS = PODIOS.map((c) => ({ c, itens: c.recortes.find((r) => r.recorte === "Geral")!.itens }));

test("todo colocado do Geral tem clipe, em todas as categorias", () => {
  const sem = GERAIS.flatMap(({ c, itens }) => itens.filter((i) => !clipeDe(c.categoria, i.rotulo)).map((i) => `${c.categoria}: ${i.rotulo}`));
  expect(sem).toEqual([]);
});

test("o clipe é da música, do álbum ou do artista anunciado", () => {
  for (const { c, itens } of GERAIS)
    for (const i of itens) {
      const clipe = CLIPES[clipeDe(c.categoria, i.rotulo)!]!;
      if (/Álbum (do Ano|Mais Vendido)|No Repeat/.test(c.categoria)) expect([i.rotulo, clipe.album]).toEqual([i.rotulo, i.rotulo]);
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

test("as seis categorias de pódio quase igual (13, 15, 16, 23, 25 e 26) não repetem trecho de clipe", () => {
  const iguais = ["Música Mais Ouvida do Spotify", "Vídeo Mais Visto do YouTube", "Música Mais Vendida em Digital Sales", "Melhor Estreia no Spotify", "Melhor Estreia no YouTube", "Melhor Estreia em Streaming"];
  const tocam = iguais.flatMap((c) =>
    daCategoria(c).itens.map((i) => {
      const nome = i.clipe!.nome;
      const de = TRECHOS[nome]?.de ?? (CORTADOS as Record<string, { de?: number }>)[nome]!.de ?? CLIPES[nome]!.de!;
      return { nome, base: TRECHOS[nome]?.clipe ?? nome, de, ate: de + (i.pos === 1 ? 31.5 : 11.5) };
    }),
  );
  const batem = tocam.flatMap((a, i) => tocam.slice(i + 1).filter((b) => a.base === b.base && a.de < b.ate && b.de < a.ate).map((b) => `${a.nome} x ${b.nome}`));
  expect(batem).toEqual([]);
  // Trecho extra é sempre do clipe do próprio colocado.
  for (const c of iguais) for (const i of daCategoria(c).itens) if (TRECHOS[i.clipe!.nome]) expect(TRECHOS[i.clipe!.nome]!.clipe).toBe(clipeDe(c, i.rotulo)!);
});

test("liderar só com um trecho extra não estica o clipe de base, que já está em vídeo pronto", () => {
  expect(duraDoClipe("ted-prize-of-the-year-d")).toBe(10);
  expect(duraDoClipe("rose-thompson-marilyn-monroe-d")).toBe(30);
  expect(duraDoClipe("rose-thompson-boulangerie")).toBe(10);
});

test("nos dois lados do ano nenhum trecho aparece em duas categorias", () => {
  const lados = PODIOS.filter((c) => c.categoria.includes(" do Lado ")).map((c) => c.categoria);
  expect(lados).toHaveLength(12);
  const nomes = lados.flatMap((c) => daCategoria(c).itens.map((i) => i.clipe!.nome));
  expect(nomes.filter((n, i) => nomes.indexOf(n) !== i)).toEqual([]);
});
