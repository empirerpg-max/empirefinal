import { expect, test } from "bun:test";
import { aparar, entradaAparada, MAX_TITULO_BIBLIOTECA } from "./biblioteca";

test("aparar tira espaços das pontas (igual ao servidor)", () => {
  expect(aparar("  Artista X \n")).toBe("Artista X");
});

test("entradaAparada: ref e título aparados, título cortado em 200, capa vazia vira null", () => {
  const e = entradaAparada({ tipo: "artista", ref: " Bia Kalli ", titulo: "  Bia Kalli  ", capa: "  " });
  expect(e).toEqual({ tipo: "artista", ref: "Bia Kalli", titulo: "Bia Kalli", capa: null });
  const longo = entradaAparada({ tipo: "album", ref: "a1", titulo: "x".repeat(300), capa: " https://x/c.jpg " });
  expect(longo.titulo.length).toBe(MAX_TITULO_BIBLIOTECA);
  expect(longo.capa).toBe("https://x/c.jpg");
});
