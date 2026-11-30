import { describe, expect, test } from "bun:test";
import { itemSelecionado, itensDaFileira } from "../src/lib/casca/fileiras";

describe("casca: fileiras de seção", () => {
  test("Início", () => {
    expect(itensDaFileira("inicio").map((i) => i.rotulo)).toEqual(["Para você", "Empire TV", "Turnês"]);
    expect(itemSelecionado("inicio", "/")).toBe("inicio");
    expect(itemSelecionado("inicio", "/tv")).toBe("tv");
    expect(itemSelecionado("inicio", "/tours")).toBe("turnes");
  });
  test("Social: Imprensa por último e selecionada em /acervo", () => {
    const it = itensDaFileira("social");
    expect(it[it.length - 1]).toMatchObject({ rotulo: "Imprensa", para: "/acervo" });
    expect(itemSelecionado("social", "/acervo")).toBe("imprensa");
    expect(it.slice(0, -1).every((i) => i.para === "/social" && i.busca?.aba === i.id)).toBe(true);
  });
});
