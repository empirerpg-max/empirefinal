// A fase D chamava de "miolo branco" dois estados opostos: o contêiner lento (nada
// pintou) e a tela quebrada (casca na tela, miolo vazio). Este teste prende a diferença
// e, principalmente, prende que a REPETIÇÃO só cobre o primeiro — senão um defeito de
// verdade ficaria escondido atrás de três tentativas.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import {
  TENTATIVAS_BRANCO,
  TEXTO_MINIMO,
  vereditoCedo,
} from "./navegador/percepcao-d-veredito.mjs";

describe("veredito da 1a foto da fase D", () => {
  it("casca 0 = a navegação nem pintou: a medição não vale", () => {
    expect(vereditoCedo({ casca: 0, esqueletos: 0, textoN: 0 })).toBe("nao-pintou");
    // Mesmo com área/esqueleto contados dentro do `<main>`, casca 0 manda.
    expect(vereditoCedo({ casca: 0, esqueletos: 3, textoN: 500 })).toBe("nao-pintou");
  });

  it("casca na tela e miolo sem esqueleto nem texto = DEFEITO (miolo branco)", () => {
    expect(vereditoCedo({ casca: 42, esqueletos: 0, textoN: 0 })).toBe("branca");
    expect(vereditoCedo({ casca: 1, esqueletos: 0, textoN: 9 })).toBe("branca");
  });

  it("esqueleto ou texto de verdade = passou", () => {
    expect(vereditoCedo({ casca: 42, esqueletos: 1, textoN: 0 })).toBe("ok");
    expect(vereditoCedo({ casca: 42, esqueletos: 0, textoN: 10 })).toBe("ok");
    // O caso real que reprovou por engano em 12/12 (Acervo): casca e texto na tela.
    expect(vereditoCedo({ casca: 60, esqueletos: 1, textoN: 198 })).toBe("ok");
  });

  it("os números são estes, não o que o roteiro estiver usando", () => {
    // Números literais de propósito: comparar com as próprias constantes faria o teste
    // acompanhar qualquer afrouxamento futuro e não provar nada.
    expect(TENTATIVAS_BRANCO).toBe(3);
    expect(TEXTO_MINIMO).toBe(10);
  });

  it("o roteiro só repete quando nada pintou — nunca no miolo branco", () => {
    const fonte = readFileSync(
      new URL("./navegador/percepcao-d.mjs", import.meta.url),
      "utf8",
    );
    const repeticoes = fonte
      .split("\n")
      .map((l, i) => ({ l: l.trim(), i: i + 1 }))
      .filter((x) => x.l === "continue;");
    expect(repeticoes.length).toBe(1);
    // A linha de guarda da repetição é a de cima e tem de nomear só `nao-pintou`.
    const guarda = fonte.split("\n").slice(0, repeticoes[0].i - 1).reverse()
      .find((l) => l.includes("veredito ==="));
    expect(guarda).toContain("'nao-pintou'");
    expect(guarda).not.toContain("branca");
  });
});
