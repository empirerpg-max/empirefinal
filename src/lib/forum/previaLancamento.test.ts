import { describe, expect, test } from "bun:test";
import { previaDaLista } from "./previaLancamento";
import { dadosDaMidia } from "./lancamento";
import type { TopicoLista } from "./lista";

const base: TopicoLista = {
  chave: "musica:musica_1",
  tipo: "musica",
  id: "musica_1",
  topicoId: "musica_1",
  titulo: "Vidro Quebrado",
  artista: "Ana Luz & Bia",
  artistaBase: "Ana Luz",
  verificado: true,
  capa: "https://exemplo/capa.jpg",
  album: "Noite",
  premiado: false,
  presave: false,
  comentei: null,
  lancadoEm: "12/11/2026",
  dataIso: "2026-11-12",
  criadoMs: 1,
};

describe("previaDaLista", () => {
  test("leva título, capa e data que a lista já tem", () => {
    const p = previaDaLista(base);
    expect(p.titulo).toBe("Vidro Quebrado");
    expect(p.capa).toBe("https://exemplo/capa.jpg");
    expect(p.data).toBe("12/11/2026");
  });

  test("artista de mostrar e artista principal são os dois da lista", () => {
    const p = previaDaLista(base);
    expect(p.displayArtists).toBe("Ana Luz & Bia");
    expect(p.artista).toBe("Ana Luz");
  });

  test("sem capa na lista, a prévia não inventa capa", () => {
    expect(previaDaLista({ ...base, capa: null }).capa).toBeNull();
  });

  test("vídeo leva o tipo e a nota de Likes que a lista tem", () => {
    const p = previaDaLista({ ...base, tipo: "video", tipoVideo: "Clipe", notaLikes: "88" });
    expect(p.tipo_video).toBe("Clipe");
    expect(p.nota).toBe("88");
  });

  test("música não ganha nota nem tipo de vídeo", () => {
    const p = previaDaLista(base);
    expect(p.nota).toBeUndefined();
    expect(p.tipo_video).toBeUndefined();
  });

  test("o cabeçalho lê a prévia igual lê o tópico (dadosDaMidia)", () => {
    const d = dadosDaMidia(previaDaLista(base), "musica")!;
    expect(d.titulo).toBe("Vidro Quebrado");
    expect(d.artistas).toBe("Ana Luz & Bia");
    expect(d.artistaPrincipal).toBe("Ana Luz");
    expect(d.capa).toBe("https://exemplo/capa.jpg");
    expect(d.lancamento).toBe("12/11/2026");
  });

  test("prévia não inventa o que ela não sabe: nada tocável e nada de material extra", () => {
    const d = dadosDaMidia(previaDaLista(base), "musica")!;
    expect(d.link).toBeNull();
    expect(d.codigoUnico).toBeNull();
    expect(d.semanasNoChart).toBeNull();
  });
});
