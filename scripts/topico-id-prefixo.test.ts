import { test, expect } from "bun:test";
import { candidatosDoTopico } from "../backend/src/services/topicoIds";

test("id com o prefixo do tipo busca pelas duas formas", () => {
  expect(candidatosDoTopico("musicas_musica_1796823093330_qyx0nq", "musicas")).toEqual([
    "musicas_musica_1796823093330_qyx0nq",
    "musica_1796823093330_qyx0nq",
  ]);
  expect(candidatosDoTopico("videos_video_9", "videos_")).toEqual(["videos_video_9", "video_9"]);
});

test("id já sem prefixo busca só por ele", () => {
  expect(candidatosDoTopico("musica_1796823093330_qyx0nq", "musicas")).toEqual([
    "musica_1796823093330_qyx0nq",
  ]);
  // prefixo de outro tipo não é tirado
  expect(candidatosDoTopico("albuns_album_3", "musicas")).toEqual(["albuns_album_3"]);
});

test("vazio e prefixo sozinho não viram busca por string vazia", () => {
  expect(candidatosDoTopico("", "musicas")).toEqual([]);
  expect(candidatosDoTopico("   ", "musicas")).toEqual([]);
  expect(candidatosDoTopico("musicas_", "musicas")).toEqual(["musicas_"]);
});
