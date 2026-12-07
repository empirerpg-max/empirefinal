import { describe, expect, test } from "bun:test";
import { destinoRota, validarTipoBusca } from "./rotas";

describe("destinoRota: Beta", () => {
  test("as telas de hoje do Catálogo viram o Buscar e a Biblioteca", () => {
    expect(destinoRota("beta", "/empire-play/musicas", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "musicas" } });
    expect(destinoRota("beta", "/empire-play/videos", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "videos" } });
    expect(destinoRota("beta", "/empire-play/albuns", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "albuns" } });
    expect(destinoRota("beta", "/empire-play/albuns-antigos", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "albuns" } });
    expect(destinoRota("beta", "/albuns", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "albuns" } });
    expect(destinoRota("beta", "/empire-play/playlists", {})).toEqual({ to: "/empire-play/biblioteca" });
  });
  test("barra final não muda o destino", () => {
    expect(destinoRota("beta", "/empire-play/musicas/", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "musicas" } });
    expect(destinoRota("beta", "/empire-play/albuns-antigos/", {})).toEqual({ to: "/empire-play/buscar", search: { tipo: "albuns" } });
  });
  test("álbum antigo ganha o prefixo antigo-", () => {
    expect(destinoRota("beta", "/album/a1", {})).toEqual({ to: "/empire-play/album/antigo-a1" });
  });
  test("Beta: álbum antigo na rota nova vai para a tela de álbum antigo de hoje; álbum atual fica na rota nova", () => {
    expect(destinoRota("beta", "/empire-play/album/antigo-a1", {})).toEqual({ to: "/empire-play/albuns-antigos/a1" });
    expect(destinoRota("beta", "/empire-play/album/al1", {})).toBeNull();
  });
  test("o que fica: Fórum com id, charts, páginas filhas, artistas, editor", () => {
    expect(destinoRota("beta", "/empire-play/forum", { tab: "albuns", id: "7" })).toBeNull();
    expect(destinoRota("anterior", "/empire-play/forum", { tab: "albuns", id: "7" })).toBeNull();
    expect(destinoRota("beta", "/charts", { tab: "hot100" })).toBeNull();
    expect(destinoRota("anterior", "/charts", { tab: "hot100" })).toBeNull();
    expect(destinoRota("beta", "/empire-play", {})).toBeNull();
    expect(destinoRota("beta", "/empire-play/playlists/pl1", {})).toBeNull();
    expect(destinoRota("beta", "/empire-play/albuns-antigos/a1", {})).toBeNull();
    expect(destinoRota("beta", "/artistas", {})).toBeNull();
    expect(destinoRota("beta", "/album/a1/editar", {})).toBeNull();
    expect(destinoRota("beta", "/empire-play/buscar", { tipo: "musicas" })).toBeNull();
  });
});

describe("destinoRota: versão anterior (quem abrir uma rota nova pela URL)", () => {
  test("Buscar volta para a lista de hoje do tipo", () => {
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "musicas" })).toEqual({ to: "/empire-play/musicas" });
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "videos" })).toEqual({ to: "/empire-play/videos" });
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "albuns" })).toEqual({ to: "/empire-play/albuns" });
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "artistas" })).toEqual({ to: "/artistas" });
    expect(destinoRota("anterior", "/empire-play/buscar", {})).toEqual({ to: "/empire-play" });
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "tudo" })).toEqual({ to: "/empire-play" });
    expect(destinoRota("anterior", "/empire-play/buscar", { tipo: "lixo" })).toEqual({ to: "/empire-play" });
  });
  test("Biblioteca, gênero, álbum e lançamentos", () => {
    expect(destinoRota("anterior", "/empire-play/biblioteca", {})).toEqual({ to: "/empire-play/playlists" });
    expect(destinoRota("anterior", "/empire-play/genero/pop", {})).toEqual({ to: "/empire-play" });
    expect(destinoRota("anterior", "/empire-play/album/antigo-a1", {})).toEqual({ to: "/empire-play/albuns-antigos/a1" });
    expect(destinoRota("anterior", "/empire-play/album/7", {})).toEqual({ to: "/empire-play/forum", search: { tab: "albuns", id: "7" } });
    expect(destinoRota("anterior", "/meus-lancamentos", {})).toEqual({ to: "/empire-play" });
  });
  test("as telas de hoje ficam como estão", () => {
    for (const p of ["/empire-play/musicas", "/empire-play/videos", "/empire-play/albuns", "/empire-play/playlists", "/album/a1", "/albuns", "/artistas", "/empire-play"]) {
      expect(destinoRota("anterior", p, {})).toBeNull();
    }
  });
});

describe("validarTipoBusca", () => {
  test("aceita os cinco e cai em tudo no resto", () => {
    for (const t of ["tudo", "musicas", "videos", "albuns", "artistas"]) expect(validarTipoBusca(t)).toBe(t as never);
    expect(validarTipoBusca("x")).toBe("tudo");
    expect(validarTipoBusca(undefined)).toBe("tudo");
    expect(validarTipoBusca(3)).toBe("tudo");
  });
});
