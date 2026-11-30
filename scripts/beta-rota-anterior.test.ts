import { beforeEach, describe, expect, test } from "bun:test";
import { limparRotas, podeVoltar, registrarRota, rotaAbaixo, rotuloVoltar } from "../src/lib/beta/rotaAnterior";

describe("rota de baixo da página empilhada", () => {
  beforeEach(() => limparRotas());
  test("sem entrada embaixo: Início e não volta pelo histórico", () => {
    expect(rotuloVoltar(0)).toBe("Início");
    expect(podeVoltar(0)).toBe(false);
    expect(rotuloVoltar(undefined)).toBe("Início");
  });
  test("nome da aba da tela de baixo", () => {
    registrarRota(0, "/charts");
    registrarRota(1, "/perfil");
    expect(rotaAbaixo(1)).toBe("/charts");
    expect(rotuloVoltar(1)).toBe("Charts");
    registrarRota(0, "/empire-play/forum");
    expect(rotuloVoltar(1)).toBe("Fórum");
  });
  test("tela sem aba ou desconhecida: Voltar", () => {
    registrarRota(2, "/ponto");
    expect(rotuloVoltar(3)).toBe("Voltar");
    expect(rotuloVoltar(7)).toBe("Voltar");
    expect(podeVoltar(7)).toBe(true);
  });
});
