// Lógica pura da Imprensa no Beta (fase 4, Task 16): fileira de 6 abas, aba da URL e destino de um ?postId=.
import { describe, expect, test } from "bun:test";
import { ABAS_IMPRENSA, abaImprensaDaUrl, destinoDoPostId } from "../src/lib/social/imprensa";
import { itemSelecionado } from "../src/lib/casca/fileiras";

describe("abas da Imprensa", () => {
  test("as 6 abas, News na frente e padrão News", () => {
    expect(ABAS_IMPRENSA).toEqual(["News", "Revistas", "Entrevistas", "Forbes", "Metacritic", "Empirefork"]);
    expect(ABAS_IMPRENSA[0]).toBe("News");
    expect(abaImprensaDaUrl({})).toBe("News");
    expect(abaImprensaDaUrl({ aba: "Metacritic" })).toBe("Metacritic");
    expect(abaImprensaDaUrl({ aba: "Settings" })).toBe("News");
  });
  test("links antigos em minúsculo (Criar, Início, notificações) continuam valendo", () => {
    expect(abaImprensaDaUrl({ aba: "revistas" })).toBe("Revistas");
    expect(abaImprensaDaUrl({ aba: "entrevistas" })).toBe("Entrevistas");
    expect(abaImprensaDaUrl({ aba: "forbes" })).toBe("Forbes");
    expect(abaImprensaDaUrl({ aba: "metacritic" })).toBe("Metacritic");
    expect(abaImprensaDaUrl({ aba: "pitchfork" })).toBe("Empirefork");
    expect(abaImprensaDaUrl({ aba: 7 })).toBe("News");
  });
});

describe("destino de um ?postId=", () => {
  test("postId de News no Beta vai para a Imprensa; de post comum fica no Social", () => {
    expect(destinoDoPostId("n-1", true)).toEqual({ to: "/acervo", search: { aba: "News", postId: "n-1" } });
    expect(destinoDoPostId("p-1", false)).toEqual({ to: "/social", search: { postId: "p-1" } });
  });
});

describe("fileira do Social em /acervo e no link antigo da News", () => {
  test("a Imprensa fica marcada em /acervo, com qualquer aba, e no antigo /social?aba=News", () => {
    expect(itemSelecionado("social", "/acervo", {})).toBe("imprensa");
    expect(itemSelecionado("social", "/acervo", { aba: "Metacritic" })).toBe("imprensa");
    expect(itemSelecionado("social", "/social", { aba: "News" })).toBe("imprensa");
    expect(itemSelecionado("social", "/social", { aba: "Videos" })).toBe("Videos");
  });
});
