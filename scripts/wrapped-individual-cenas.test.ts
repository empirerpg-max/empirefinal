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
  const novas: AnoDoArtista = {
    ...ted,
    maiores: [
      ...ted.maiores,
      { ...obra("streaming-estreia", "TED - Prize", 262_900_000, "estreia"), pos: 3, quando: "20/01" },
      { ...obra("semana-do-ano", "TED x BREMM - Only Option", 299_200_000, "semana"), pos: 5, quando: "11/02" },
      { ...obra("lado-a-musica", "TED - Prize", 1010, "posicao"), pos: 1 },
      { ...obra("lado-a-spotify", "TED - Prize", 2_407_000_000), pos: 2 },
      { ...obra("lado-a-apple", "TED - Prize", 90, "posicao"), pos: null },
      { ...obra("lado-b-album", "TED - Disco", 1240, "posicao"), pos: 2 },
    ],
    colocacoes: [
      ...ted.colocacoes,
      { categoria: "lado-a-artista", rotulo: "Icon do Lado A", medida: "posicao", pos: 1, valor: 3090, recorte: { rotulo: "Masculino", pos: 1 } },
    ],
  };
  test("estreia, melhor semana e os dois lados entram depois das músicas e antes das colocações", () => {
    expect(cenasDoArtista(novas).map((x) => x.id)).toEqual([
      "carta", "streams", "maior-musica", "top", "estreia", "semana", "clipe", "album", "hot", "lado-a", "lado-b", "colocacoes",
    ]);
  });
  test("a estreia e a melhor semana dizem a data, o número e o lugar", () => {
    const c = cenasDoArtista(novas);
    const e = c.find((x) => x.id === "estreia")!;
    expect(e.tipo === "obra" && [e.nome, e.metricas.map((m) => m.valor)]).toEqual(["Prize", ["262,9 mi", "20/01", "3º"]]);
    const s = c.find((x) => x.id === "semana")!;
    expect(s.tipo === "numero" && [s.numero, s.frase]).toEqual([
      "299,2 mi",
      "Streams de Only Option na semana de 11/02, com Spotify e Apple Music somados. Foi a 5ª maior semana do ano.",
    ]);
  });
  test("cada lado lista só onde o artista tem lugar, do melhor para o pior", () => {
    const a = cenasDoArtista(novas).find((x) => x.id === "lado-a")!;
    expect(a.tipo === "colocacoes" && [a.titulo, a.linhas]).toEqual([
      "Meu Lado A, de janeiro a junho",
      [
        { rotulo: "Hino", pos: 1, recorte: "Prize" },
        { rotulo: "Icon", pos: 1, recorte: "1º em Masculino" },
        { rotulo: "Chiclete", pos: 2, recorte: "Prize" },
      ],
    ]);
  });
  test("as colocações do ano não misturam as de um lado", () => {
    const u = cenasDoArtista(novas).at(-1)!;
    expect(u.tipo === "colocacoes" && u.linhas.map((l) => l.rotulo)).toEqual(["Artista do Ano", "Artista do Spotify no Ano"]);
  });
  test("a cor não repete nem quando faltam telas no meio", () => {
    for (const sem of ["musica-do-ano", "streaming-estreia", "semana-do-ano", "youtube-volume", "album-volume"])
      for (const top of [novas.top, []])
        for (const hot of [novas.hot, null]) {
          const c = cenasDoArtista({ ...novas, top, hot, maiores: novas.maiores.filter((m) => m.categoria !== sem) });
          for (let i = 1; i < c.length; i++) expect(c[i]!.acento).not.toBe(c[i - 1]!.acento);
        }
  });
  test("o nome do artista não se repete na música dele, mas a parceria aparece", () => {
    expect(tituloDaObra("TED - Prize", "TED")).toEqual({ titulo: "Prize", credito: null });
    expect(tituloDaObra("TED x BREMM - Only Option", "TED")).toEqual({ titulo: "Only Option", credito: "TED x BREMM" });
    expect(tituloDaObra("Sem hífen", "TED")).toEqual({ titulo: "Sem hífen", credito: null });
  });
});
