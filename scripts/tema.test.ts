// A escolha do tema (fase 5, Task 2): lógica pura, a prova de storage quebrado.
import { beforeEach, describe, expect, test } from "bun:test";
import { CHAVE_TEMA, CHAVE_TEMA_ATIVO, classesDoTema, salvarTema, sincronizarTemaAtivo, temaEfetivo, temaSalvo } from "../src/lib/tema";

function storageFalso() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
}
const g = globalThis as any;
beforeEach(() => {
  g.localStorage = storageFalso();
});

describe("tema", () => {
  test("sem nada salvo: escuro", () => expect(temaSalvo()).toBe("escuro"));
  test("valor torto cai em escuro", () => {
    localStorage.setItem(CHAVE_TEMA, "roxo");
    expect(temaSalvo()).toBe("escuro");
  });
  test("salva e sobrevive", () => {
    salvarTema("claro");
    expect(temaSalvo()).toBe("claro");
  });
  test("REVIEW FOCUS 3: storage que explode não derruba a tela", () => {
    const boom = () => {
      throw new Error("negado");
    };
    g.localStorage = { getItem: boom, setItem: boom, removeItem: boom };
    expect(temaSalvo()).toBe("escuro");
    expect(() => salvarTema("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("escuro")).not.toThrow();
  });
  test("sem localStorage nenhum (modo privado/SSR): escuro e sem erro", () => {
    delete g.localStorage;
    expect(temaSalvo()).toBe("escuro");
    expect(() => salvarTema("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("claro")).not.toThrow();
  });
  test("fora do Beta o claro não vale, mesmo escolhido", () => {
    expect(temaEfetivo("claro", false)).toBe("escuro");
    expect(temaEfetivo("claro", true)).toBe("claro");
    expect(temaEfetivo("escuro", true)).toBe("escuro");
  });
  test("a chave que o script lê só existe quando o claro vale agora", () => {
    sincronizarTemaAtivo("claro");
    expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBe("claro");
    sincronizarTemaAtivo("escuro");
    expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBeNull();
  });
  test("a escolha e a chave ativa são chaves diferentes (trocar de versão não perde a escolha)", () => {
    expect(CHAVE_TEMA).toBe("empire_tema");
    expect(CHAVE_TEMA_ATIVO).toBe("empire_tema_ativo");
    salvarTema("claro");
    sincronizarTemaAtivo("escuro");
    expect(temaSalvo()).toBe("claro");
  });
  test("classesDoTema troca dark por tema-claro e volta", () => {
    expect(classesDoTema("claro")).toEqual({ poe: ["tema-claro"], tira: ["dark"] });
    expect(classesDoTema("escuro")).toEqual({ poe: ["dark"], tira: ["tema-claro"] });
  });
});
