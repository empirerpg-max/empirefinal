// A ordem das telas do Wrapped individual, e o que some quando o artista não
// tem o dado: quem não lançou clipe não pode ver uma tela de clipe vazia.
//
// Uso: bun test scripts/wrapped-individual-cenas.test.ts
import { describe, expect, test } from "bun:test";
import { cenasDoArtista, tituloDaObra, type AnoDoArtista } from "../src/lib/wrappedIndividual";

const obra = (categoria: string, titulo: string, valor: number, medida = "volume") =>
  ({ categoria, medida, titulo, valor, pos: 1, semanas: 47, melhor: 1, capa: "c" }) as AnoDoArtista["maiores"][number];
const ted: AnoDoArtista = {
  chave: "TED", rotulo: "TED", foto: null,
  top: [obra("", "TED - Prize", 1240), obra("", "TED x BREMM - Only Option", 930)],
  maiores: [
    obra("musica-do-ano", "TED - Prize", 1240, "posicao"), obra("spotify-volume", "TED - Prize", 2_566_827_671),
    obra("youtube-volume", "TED - Prize", 1_350_818_427), obra("album-volume", "TED - Disco", 900_000),
  ],
  colocacoes: [
    { categoria: "spotify-artista", rotulo: "Artista do Spotify no Ano", medida: "posicao", pos: 4, valor: 10, recorte: { rotulo: "Masculino", pos: 2 } },
    { categoria: "artista-do-ano", rotulo: "Artista do Ano", medida: "posicao", pos: 1, valor: 4090, recorte: { rotulo: "Masculino", pos: 1 } },
  ],
  totais: { SPOTIFY: 9_000_000_000 },
  hot: { musicas: 12, semanas: 300, top10: 80, numero1: 9, melhor: 1 },
};
const vazio: AnoDoArtista = { ...ted, top: [], maiores: [obra("spotify-volume", "Kim - Uma", 1)], colocacoes: [], totais: { SPOTIFY: 1 }, hot: null };

describe("telas do ano do artista", () => {
  test("começa na carta e termina nas colocações, da melhor para a pior", () => {
    const c = cenasDoArtista(ted);
    expect(c.map((x) => x.id)).toEqual(["carta", "streams", "maior-musica", "top", "clipe", "album", "hot", "colocacoes"]);
    const ultima = c.at(-1)!;
    expect(ultima.tipo === "colocacoes" && ultima.linhas.map((l) => l.pos)).toEqual([1, 4]);
  });
  test("os recordes por plataforma só viram lista com mais de um", () => {
    const c = cenasDoArtista({ ...ted, maiores: [...ted.maiores, obra("apple-volume", "TED - Prize", 5)] });
    const r = c.find((x) => x.id === "recordes")!;
    expect(r.tipo === "lista" && [r.numerada, r.linhas.map((l) => [l.titulo, l.nota])]).toEqual([
      false,
      [["2,57 bi no Spotify", "Prize"], ["5 no Apple Music", "Prize"]],
    ]);
  });
  test("telas vizinhas nunca repetem a cor", () => {
    const c = cenasDoArtista(ted);
    for (let i = 1; i < c.length; i++) expect(c[i]!.acento).not.toBe(c[i - 1]!.acento);
  });
  test("quem não entrou no Hot 100 vê só o que tem", () => {
    expect(cenasDoArtista(vazio).map((x) => x.id)).toEqual(["carta", "streams"]);
  });
  test("o nome do artista não se repete na música dele, mas a parceria aparece", () => {
    expect(tituloDaObra("TED - Prize", "TED")).toEqual({ titulo: "Prize", credito: null });
    expect(tituloDaObra("TED x BREMM - Only Option", "TED")).toEqual({ titulo: "Only Option", credito: "TED x BREMM" });
    expect(tituloDaObra("Sem hífen", "TED")).toEqual({ titulo: "Sem hífen", credito: null });
  });
});
