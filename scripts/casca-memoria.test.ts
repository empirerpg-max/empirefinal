import { describe, expect, test } from "bun:test";
import { destinoAoTocar, lembrar } from "../src/lib/casca/memoriaAbas";

describe("casca: memória por aba", () => {
  test("tocar na aba ativa = topo", () => {
    expect(destinoAoTocar({}, "social", "social")).toEqual({ tipo: "topo" });
  });
  test("tocar em outra aba volta onde parou", () => {
    const m = lembrar({}, "catalogo", "/empire-play/playlists/abc", 640);
    expect(destinoAoTocar(m, "catalogo", "inicio")).toEqual({ tipo: "ir", href: "/empire-play/playlists/abc", rolagem: 640 });
  });
  test("aba nunca visitada vai para a raiz com rolagem 0", () => {
    expect(destinoAoTocar({}, "charts", "inicio")).toEqual({ tipo: "ir", href: "/charts", rolagem: 0 });
  });
  test("lembrar é imutável", () => {
    const m = {};
    const n = lembrar(m, "charts", "/charts", 5);
    expect(m).toEqual({});
    expect(n.charts).toEqual({ href: "/charts", rolagem: 5, raiz: { href: "/charts", rolagem: 5 } });
  });
});

describe("casca: tocar na aba ativa numa tela de dentro volta à raiz", () => {
  test("artista no Catálogo, nunca viu raiz: vai para /empire-play", () => {
    expect(destinoAoTocar({}, "catalogo", "catalogo", "/artistas/Ann%C3%ADbal%20P%C3%A1ris")).toEqual({
      tipo: "ir",
      href: "/empire-play",
      rolagem: 0,
    });
  });
  test("Buscar → artista: volta para o Buscar com a rolagem", () => {
    let m = lembrar({}, "catalogo", "/empire-play/buscar?tipo=tudo", 300);
    m = lembrar(m, "catalogo", "/album/7", 50);
    expect(destinoAoTocar(m, "catalogo", "catalogo", "/artistas/X")).toEqual({
      tipo: "ir",
      href: "/empire-play/buscar?tipo=tudo",
      rolagem: 300,
    });
  });
  test("na raiz continua subindo ao topo", () => {
    expect(destinoAoTocar({}, "catalogo", "catalogo", "/empire-play/biblioteca")).toEqual({ tipo: "topo" });
    expect(destinoAoTocar({}, "charts", "charts", "/charts?aba=global")).toEqual({ tipo: "topo" });
  });
  test("tópico do Fórum aberto: volta para a lista com os filtros", () => {
    const m = lembrar({}, "forum", "/empire-play/forum?tab=musicas", 120);
    expect(destinoAoTocar(m, "forum", "forum", "/empire-play/forum?tab=musicas&id=abc")).toEqual({
      tipo: "ir",
      href: "/empire-play/forum?tab=musicas",
      rolagem: 120,
    });
  });
  test("Awards (dentro do Início) volta ao Início", () => {
    expect(destinoAoTocar({}, "inicio", "inicio", "/awards/VMA")).toEqual({ tipo: "ir", href: "/", rolagem: 0 });
  });
  test("outra aba com memória funda continua indo onde parou", () => {
    const m = lembrar({}, "catalogo", "/artistas/X", 10);
    expect(destinoAoTocar(m, "catalogo", "inicio", "/")).toEqual({ tipo: "ir", href: "/artistas/X", rolagem: 10 });
  });
});
