import { test, expect, describe } from "bun:test";
import { podeSoltarEmSegundoPlano } from "../src/components/EmpireTV/conviteDeSom";

describe("soltar o vídeo com a aba escondida", () => {
  test("ouvindo com a tela bloqueada (tocando com som): NÃO solta", () => {
    // Gente ouve transmissão com o celular no bolso. Soltar o vídeo cortaria o
    // áudio no meio e devolveria tela preta — perda de comportamento que
    // ninguém pediu, numa sala cujo conteúdo é ao vivo. (Achado na revisão.)
    expect(podeSoltarEmSegundoPlano({ pausado: false, mudo: false })).toBe(false);
  });

  test("escondido e mudo (só esquecida aberta): solta e devolve a memória", () => {
    expect(podeSoltarEmSegundoPlano({ pausado: false, mudo: true })).toBe(true);
  });

  test("escondido e pausado: solta", () => {
    expect(podeSoltarEmSegundoPlano({ pausado: true, mudo: false })).toBe(true);
  });
});
