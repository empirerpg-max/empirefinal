import { describe, expect, test } from "bun:test";
import { iniciaisDe } from "../src/lib/casca/iniciais";

describe("casca: iniciais do jogador no topo", () => {
  test("nome e sobrenome", () => expect(iniciaisDe("Nova Valente")).toBe("NV"));
  test("três nomes: primeira e última", () => expect(iniciaisDe("Ana Maria Souza")).toBe("AS"));
  test("uma palavra: duas letras", () => expect(iniciaisDe("revisor")).toBe("RE"));
  test("usuário com ponto", () => expect(iniciaisDe("nova.valente")).toBe("NV"));
  test("vazio", () => expect(iniciaisDe("  ")).toBe(""));
  test("acento", () => expect(iniciaisDe("íris sol")).toBe("ÍS"));
});
