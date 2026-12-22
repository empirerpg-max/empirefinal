// Fase 4b, Task 11 (R9): as proporções que o jogador pode escolher ao recortar a foto de um post, no Beta.
// O dono decidiu: "9:16 sim, mas continue permitindo que o jogador corte a imagem e encaixe no jeito que quiser ou
// mantenha original etc" — então a lista é fixa e pequena, a primeira é o quadrado de hoje (quem não escolhe nada
// continua com o enquadramento de sempre), e "Usar original" segue existindo no modal (já existia antes desta fase).
import { describe, expect, test } from "bun:test";
import { PROPORCOES_POST } from "../src/lib/social/cartao";

describe("proporções do recorte (Beta)", () => {
  test("são exatamente três: Quadrado 1:1, Retrato 4:5 e Alto 9:16", () => {
    expect(PROPORCOES_POST).toEqual([
      { id: "1x1", rotulo: "Quadrado", w: 1080, h: 1080 },
      { id: "4x5", rotulo: "Retrato", w: 1080, h: 1350 },
      { id: "9x16", rotulo: "Alto", w: 1080, h: 1920 },
    ]);
  });

  test("a primeira é o 1x1: é o padrão de hoje, para quem não escolhe nada", () => {
    expect(PROPORCOES_POST[0].id).toBe("1x1");
    expect(PROPORCOES_POST[0].w).toBe(PROPORCOES_POST[0].h);
  });

  test("cada par bate com a razão que o rótulo promete, e a largura é sempre 1080", () => {
    const razao = { "1x1": 1, "4x5": 4 / 5, "9x16": 9 / 16 } as Record<string, number>;
    for (const p of PROPORCOES_POST) {
      expect(p.w).toBe(1080);
      expect(p.w / p.h).toBeCloseTo(razao[p.id], 5);
    }
  });

  test("nenhum id repetido e nenhum rótulo vazio (a fileira de chips mostra o texto inteiro)", () => {
    expect(new Set(PROPORCOES_POST.map((p) => p.id)).size).toBe(PROPORCOES_POST.length);
    for (const p of PROPORCOES_POST) expect(p.rotulo.trim().length).toBeGreaterThan(0);
  });
});
