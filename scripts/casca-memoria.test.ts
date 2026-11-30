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
    expect(n.charts).toEqual({ href: "/charts", rolagem: 5 });
  });
});
