import { describe, expect, test } from "bun:test";
import { MEDIDAS, nomeArquivoCartao, quebrarLinhas, textoEtiqueta, textoRodape } from "./cartao";

describe("cartão de compartilhar", () => {
  test("medidas: feed 1080×1350 e stories 1080×1920", () => {
    expect(MEDIDAS.feed).toEqual({ w: 1080, h: 1350 });
    expect(MEDIDAS.stories).toEqual({ w: 1080, h: 1920 });
  });
  test("etiqueta segue o chart; sem posição é faixa avulsa", () => {
    expect(textoEtiqueta({ pos: 1, st: "↑" }).texto).toBe("Nº 1");
    expect(textoEtiqueta({ pos: 5, st: "NEW" }).texto).toBe("Nº 5 · Estreia");
    expect(textoEtiqueta({ pos: 12, st: "-3" }).texto).toBe("Nº 12");
    expect(textoEtiqueta({}).texto).toBe("Faixa do Empire Hub");
  });
  test("rodapé com o chart e a data dele", () => {
    expect(textoRodape({ chartNome: "Global 100", dataChart: "05/12/2026" })).toBe("Global 100 · 05/12/2026 · ♛ EMPIRE HUB");
    expect(textoRodape({ chartNome: "Global 100" })).toBe("Global 100 · ♛ EMPIRE HUB");
    expect(textoRodape({})).toBe("♛ EMPIRE HUB");
  });
  test("nome do arquivo sem acento nem símbolo", () => {
    expect(nomeArquivoCartao({ titulo: "Vidro Quebrado (Ão!)" }, "feed")).toBe("empire-vidro-quebrado-ao-feed.png");
    expect(nomeArquivoCartao({ titulo: "!!!" }, "stories")).toBe("empire-cartao-stories.png");
  });
  test("quebra de linhas: cabe, quebra e corta com reticências só no limite", () => {
    const m = (s: string) => s.length * 10;
    expect(quebrarLinhas(m, "aa bb", 100, 2)).toEqual(["aa bb"]);
    expect(quebrarLinhas(m, "aaaa bbbb cccc", 90, 3)).toEqual(["aaaa bbbb", "cccc"]);
    expect(quebrarLinhas(m, "aaaa bbbb cccc dddd", 90, 2)).toEqual(["aaaa bbbb", "cccc dddd"]);
    expect(quebrarLinhas(m, "aaaa bbbb cccc dddd eeee", 90, 2)[1].endsWith("…")).toBe(true);
    expect(quebrarLinhas(m, "", 90, 2)).toEqual([]);
  });
});
