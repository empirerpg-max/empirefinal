import { describe, expect, test } from "bun:test";
import { dadosDaMidia, iniciaisDe, linhaDoTipo, msDoComentario, quandoDoComentario, refDoLink, trechoDoComentario, ultimoComentario } from "./lancamento";
import type { ComentarioTopico } from "./topico";

const c = (id: string, data: string): ComentarioTopico => ({ id, data, titulo: "", jogador: "x", jogadorId: "", comentario: "t", nota: "", rowIndex: 1, sheetComments: "s", reactions: {}, reactedBy: {} });

describe("refDoLink", () => {
  test("aba manda; prefixo antigo-; prefixo do id quando falta a aba", () => {
    expect(refDoLink("albuns", "al1")).toEqual({ tipo: "album", id: "al1", origem: "atual" });
    expect(refDoLink("musicas", "antigo-12")).toEqual({ tipo: "musica", id: "12", origem: "antigo" });
    expect(refDoLink(undefined, "video_1_x")).toEqual({ tipo: "video", id: "video_1_x", origem: "atual" });
    expect(refDoLink("xyz", "abc").tipo).toBe("musica");
  });
});

describe("dadosDaMidia / linhaDoTipo", () => {
  test("mídia ausente = null (tópico não encontrado)", () => expect(dadosDaMidia(null, "musica")).toBeNull());
  test("álbum: faixas contadas; música/vídeo não", () => {
    const m = { title: "Ruído Branco", artist: "Dante Cruz", displayArtists: "Dante Cruz, Íris", releaseDate: "14/11/2026", tracks: [{}, {}, {}], semanasNoChart: 6, metacriticAvg: "88" };
    const d = dadosDaMidia(m, "album")!;
    expect(d.faixas).toBe(3);
    expect(d.artistas).toBe("Dante Cruz, Íris");
    expect(d.artistaPrincipal).toBe("Dante Cruz");
    expect(d.semanasNoChart).toBe(6);
    expect(linhaDoTipo("album", d)).toBe("Álbum · Lançamento: 14/11/2026 · 3 faixas");
    expect(dadosDaMidia(m, "musica")!.faixas).toBeNull();
  });
  test("vídeo usa o tipo do vídeo e não inventa data", () => {
    const d = dadosDaMidia({ title: "Clipe", artist: "A", tipo_video: "Performance" }, "video")!;
    expect(linhaDoTipo("video", d)).toBe("Performance");
  });
});

describe("tempo e último comentário", () => {
  const agora = Date.parse("2026-12-06T15:00:00Z");
  test("data da planilha (BR, UTC-3) e ISO", () => {
    expect(msDoComentario("06/12/2026 11:55:00")).toBe(Date.parse("2026-12-06T14:55:00Z"));
    expect(quandoDoComentario("06/12/2026 11:55", agora)).toBe("há 5 min");
    expect(quandoDoComentario("2026-12-06T14:00:00Z", agora)).toBe("há 1 h");
    expect(quandoDoComentario("ontem à noite", agora)).toBe("ontem à noite");
  });
  test("último = maior data; sem data legível = último da lista; vazio = null", () => {
    expect(ultimoComentario([c("a", "05/12/2026 10:00"), c("b", "06/12/2026 10:00"), c("c", "01/12/2026 10:00")])!.id).toBe("b");
    expect(ultimoComentario([c("a", ""), c("b", "")])!.id).toBe("b");
    expect(ultimoComentario([])).toBeNull();
  });
  test("trecho tira marcas e corta", () => {
    expect(trechoDoComentario("**oi** __tudo__ bem")).toBe("oi tudo bem");
    expect(trechoDoComentario("x".repeat(200), 20).length).toBe(20);
  });
  test("iniciais", () => {
    expect(iniciaisDe("Bia Kalli")).toBe("BK");
    expect(iniciaisDe("")).toBe("?");
  });
});

// ---- Performance em fotos (23/12): a galeria e o texto no lugar do player -------------------

test("dadosDaMidia leva as fotos e o texto do tópico de performance em fotos", () => {
  const d = dadosDaMidia(
    {
      title: "Noite no Teatro",
      artist: "Ana",
      category: "Performance em fotos",
      fotos: ["u1", "u2", "u3"],
      description: "Um.\nDois.\nTrês.\nQuatro.\nCinco.",
    },
    "video",
  )!;
  expect(d.fotos).toEqual(["u1", "u2", "u3"]);
  expect(d.texto).toBe("Um.\nDois.\nTrês.\nQuatro.\nCinco.");
  expect(d.tipoVideo).toBe("Performance em fotos");
});

test("vídeo comum não tem foto nem texto", () => {
  const d = dadosDaMidia({ title: "Clipe", artist: "Ana", videoUrl: "https://youtu.be/x" }, "video")!;
  expect(d.fotos).toEqual([]);
  expect(d.texto).toBeNull();
});

test("fotos que vêm como lixo da API não viram galeria", () => {
  expect(dadosDaMidia({ title: "X", fotos: "u1,u2" }, "video")!.fotos).toEqual([]);
  expect(dadosDaMidia({ title: "X", fotos: [1, null, "  "] }, "video")!.fotos).toEqual([]);
});
