import { test, expect } from "bun:test";
import { maisComentados7d } from "./maisComentados";

const r = (total7d: number, total = total7d) => ({ total, total7d, ultimoEm: "", ultimoAutor: "", ultimoTrecho: "" });

test("ordena por total7d (maior primeiro) e ignora quem tem 0", () => {
  const l = maisComentados7d({ "album:a": r(2), "musica:m": r(9), "video:v": r(0, 50), "album:b": r(5) });
  expect(l.map((x) => x.chave)).toEqual(["musica:m", "album:b", "album:a"]);
  expect(l[0]).toMatchObject({ tipo: "musica", topico: "m", total7d: 9 });
});

test("empate: o de mais comentários no total vem antes; limite n (padrão 10)", () => {
  const l = maisComentados7d({ "album:a": r(3, 10), "album:b": r(3, 30) });
  expect(l.map((x) => x.topico)).toEqual(["b", "a"]);
  const muitos = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`album:t${i}`, r(i + 1)]));
  expect(maisComentados7d(muitos)).toHaveLength(10);
  expect(maisComentados7d(muitos, 3)).toHaveLength(3);
});

test("sem resumo, vazio ou chave estranha → lista vazia / ignorada", () => {
  expect(maisComentados7d(undefined)).toEqual([]);
  expect(maisComentados7d({})).toEqual([]);
  expect(maisComentados7d({ semtipo: r(4), "album:": r(4), "outro:x": r(4) })).toEqual([]);
});
