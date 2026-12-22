import { test, expect } from "bun:test";
import { comentadosDoCatalogo, maisComentados7d } from "./maisComentados";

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

test("comentadosDoCatalogo: casa pelo id do tópico (ou id do item), ignora o que não casa, respeita n", () => {
  const resumo = { "album:t-1": r(8), "album:xx": r(7), "video:vid9": r(5), "album:sem": r(3), "musica:m1": r(20) };
  const albuns = [
    { id: "a1", titulo: "Prisma", artista: "Dante", capa: null, topicoId: "T-1" },
    { id: "xx", titulo: "Pelo id", artista: "Bia", capa: "c" },
  ];
  const videos = [{ id: "vid9", titulo: "Clipe", artista: "Kai", capa: null }];
  const l = comentadosDoCatalogo(resumo, albuns, videos);
  expect(l.map((x) => x.titulo)).toEqual(["Prisma", "Pelo id", "Clipe"]);
  expect(l[0]).toMatchObject({ id: "a1", total7d: 8, tipo: "album" });
  expect(comentadosDoCatalogo(resumo, albuns, videos, 2)).toHaveLength(2);
  expect(comentadosDoCatalogo(undefined, albuns, videos)).toEqual([]);
});

test("chavesDoTopico: id do tópico, id do item sem o prefixo da lista e álbum com/sem album_", async () => {
  const { chavesDoTopico } = await import("./maisComentados");
  expect(chavesDoTopico(null, "musicas_musica_12_ab")).toEqual(["musicas_musica_12_ab", "musica_12_ab"]);
  expect(chavesDoTopico("musica_12_ab", "musicas_musica_12_ab")).toEqual(["musica_12_ab", "musicas_musica_12_ab"]);
  expect(chavesDoTopico(null, "music_videos_1638")).toEqual(["music_videos_1638", "1638"]);
  expect(chavesDoTopico(null, "album_1789_x")).toEqual(["album_1789_x", "1789_x"]);
  expect(chavesDoTopico("", "")).toEqual([]);
});

test("comentadosDoCatalogo: casa vídeo pelo id da lista sem prefixo e álbum gravado sem album_", () => {
  const resumo = { "video:1638": r(5), "album:1789_x": r(3) };
  const out = comentadosDoCatalogo(
    resumo,
    [{ id: "album_1789_x", titulo: "Disco", artista: "A", capa: null }],
    [{ id: "music_videos_1638", titulo: "Clipe", artista: "B", capa: null }],
  );
  expect(out.map((o) => o.titulo)).toEqual(["Clipe", "Disco"]);
});
