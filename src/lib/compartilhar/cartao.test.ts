import { describe, expect, test } from "bun:test";
import { MEDIDAS, nomeArquivoCartao, quebrarLinhas, textoEtiqueta } from "./cartao";

describe("cartão de compartilhar", () => {
  test("medidas: feed 1080×1350 e stories 1080×1920", () => {
    expect(MEDIDAS.feed).toEqual({ w: 1080, h: 1350 });
    expect(MEDIDAS.stories).toEqual({ w: 1080, h: 1920 });
  });
  test("etiqueta segue o chart; sem posição é faixa avulsa", () => {
    expect(textoEtiqueta({ pos: 1, st: "↑" }).texto).toBe("Nº 1");
    expect(textoEtiqueta({ pos: 5, st: "NEW" }).texto).toBe("Estreia");
    expect(textoEtiqueta({}).texto).toBe("Faixa do Empire Hub");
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
