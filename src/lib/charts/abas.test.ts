import { describe, expect, test } from "bun:test";
import { ABAS_CHARTS_BETA, abaDaUrl } from "./abas";

describe("abas do Charts no Beta", () => {
  test("8 abas na ordem do protótipo", () => {
    expect(ABAS_CHARTS_BETA.map((a) => a.rotulo)).toEqual(["Ao vivo", "Global 100", "Paradas", "Spotify", "Apple Music", "YouTube", "Álbuns", "Sales"]);
  });
  test("?tab= válido abre a aba; sem tab ou inválido abre Ao vivo", () => {
    expect(abaDaUrl("hot100")).toBe("hot100");
    expect(abaDaUrl("albums")).toBe("albums");
    expect(abaDaUrl(undefined)).toBe("live");
    expect(abaDaUrl("xyz")).toBe("live");
  });
});
