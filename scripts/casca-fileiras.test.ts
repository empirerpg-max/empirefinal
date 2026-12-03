import { describe, expect, test } from "bun:test";
import { ehDeslizeLateral, ITENS_INICIO, itemSelecionado, itensDaFileira, proximaAbaInicio } from "../src/lib/casca/fileiras";

describe("casca: fileiras de seção", () => {
  test("Início", () => {
    expect(itensDaFileira("inicio").map((i) => i.rotulo)).toEqual(["Para você", "Empire TV", "Turnês", "Premiações"]);
    expect(itemSelecionado("inicio", "/", {})).toBe("inicio");
    expect(itemSelecionado("inicio", "/tv", {})).toBe("tv");
    expect(itemSelecionado("inicio", "/tours", {})).toBe("turnes");
  });
  test("Social: Imprensa por último e selecionada em /acervo", () => {
    const it = itensDaFileira("social");
    expect(it[it.length - 1]).toMatchObject({ rotulo: "Imprensa", para: "/acervo" });
    expect(itemSelecionado("social", "/acervo", {})).toBe("imprensa");
    expect(it.slice(0, -1).every((i) => i.para === "/social" && i.busca?.aba === i.id)).toBe(true);
  });
  test("Premiações na fileira do Início", () => {
    expect(ITENS_INICIO.map((i) => i.rotulo)).toEqual(["Para você", "Empire TV", "Turnês", "Premiações"]);
    expect(ITENS_INICIO[3]).toEqual({ id: "premiacoes", rotulo: "Premiações", para: "/", busca: { aba: "premiacoes" } });
    expect(itemSelecionado("inicio", "/", { aba: "premiacoes" })).toBe("premiacoes");
    expect(itemSelecionado("inicio", "/awards", {})).toBe("premiacoes");
    expect(itemSelecionado("inicio", "/", {})).toBe("inicio");
  });
  test("proximaAbaInicio", () => {
    expect(proximaAbaInicio("inicio", 1)?.id).toBe("tv");
    expect(proximaAbaInicio("tv", 1)?.id).toBe("turnes");
    expect(proximaAbaInicio("turnes", 1)?.id).toBe("premiacoes");
    expect(proximaAbaInicio("premiacoes", 1)).toBeNull();
    expect(proximaAbaInicio("inicio", -1)).toBeNull();
    expect(proximaAbaInicio("premiacoes", -1)?.id).toBe("turnes");
    expect(proximaAbaInicio("xyz", 1)).toBeNull();
  });
  test("ehDeslizeLateral", () => {
    expect(ehDeslizeLateral(80, 10)).toBe(true);
    expect(ehDeslizeLateral(-80, 10)).toBe(true);
    expect(ehDeslizeLateral(60, 0)).toBe(true);
    expect(ehDeslizeLateral(50, 0)).toBe(false);
    expect(ehDeslizeLateral(80, 50)).toBe(false);
    expect(ehDeslizeLateral(80, 40)).toBe(false);
  });
});
