import { describe, expect, test } from "bun:test";
import { LIMIAR_ARRASTO, decidirArrasto, deslocamentoArrasto, inclinacaoPorVelocidade } from "../src/lib/casca/arrasto";

describe("casca: arrastar a folha para fechar", () => {
  test("limiar de 80 px", () => {
    expect(LIMIAR_ARRASTO).toBe(80);
    expect(decidirArrasto(120, 0.1)).toBe("fechar");
    expect(decidirArrasto(80, 0)).toBe("fechar");
    expect(decidirArrasto(79, 0.1)).toBe("voltar");
    expect(decidirArrasto(30, 0.1)).toBe("voltar");
  });
  test("peteleco rápido fecha com arrasto curto, mas não num toque", () => {
    expect(decidirArrasto(40, 0.8)).toBe("fechar");
    expect(decidirArrasto(10, 2)).toBe("voltar");
  });
  test("subir ou não mover nunca fecha", () => {
    expect(decidirArrasto(-200, 3)).toBe("voltar");
    expect(decidirArrasto(0, 0)).toBe("voltar");
    expect(decidirArrasto(Number.NaN, 1)).toBe("voltar");
  });
  test("deslocamento só para baixo", () => {
    expect(deslocamentoArrasto(50)).toBe(50);
    expect(deslocamentoArrasto(-30)).toBe(0);
  });
  test("inclinacaoPorVelocidade", () => {
    expect(inclinacaoPorVelocidade(0)).toBe(0);
    expect(inclinacaoPorVelocidade(750)).toBeCloseTo(4);
    expect(inclinacaoPorVelocidade(99999)).toBe(8);
    expect(inclinacaoPorVelocidade(-99999)).toBe(-8);
  });
});
