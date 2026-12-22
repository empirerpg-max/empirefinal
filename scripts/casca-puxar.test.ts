import { describe, expect, test } from "bun:test";
import { LIMIAR_PUXAR, MAXIMO_PUXAR, aoSoltar, distanciaPuxada, fasePuxar, textoPuxar } from "../src/lib/casca/puxar";

describe("casca: puxar para atualizar", () => {
  test("arrasto para cima ou nulo não puxa", () => {
    expect(distanciaPuxada(0)).toBe(0);
    expect(distanciaPuxada(-30)).toBe(0);
    expect(distanciaPuxada(Number.NaN)).toBe(0);
  });
  test("resistência: o indicador anda metade do dedo e tem teto", () => {
    expect(distanciaPuxada(100)).toBe(50);
    expect(distanciaPuxada(10_000)).toBe(MAXIMO_PUXAR);
  });
  test("limiar de 70 px", () => {
    expect(LIMIAR_PUXAR).toBe(70);
    expect(fasePuxar(0)).toBe("parado");
    expect(fasePuxar(69.9)).toBe("puxando");
    expect(fasePuxar(70)).toBe("solte");
    expect(aoSoltar(69)).toBe("cancelar");
    expect(aoSoltar(70)).toBe("atualizar");
  });
  test("textos do indicador", () => {
    expect(textoPuxar("solte")).toBe("Solte para atualizar");
    expect(textoPuxar("atualizando")).toBe("Atualizando…");
    expect(textoPuxar("puxando")).toBe("Puxe para atualizar");
  });
});
