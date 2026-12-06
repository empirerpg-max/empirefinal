import { describe, expect, test } from "bun:test";
import { itensMenuLancamento } from "./menuLancamento";

describe("itensMenuLancamento (⋯ da página do lançamento)", () => {
  test("jogador comum: só Compartilhar e Reportar", () => {
    expect(itensMenuLancamento({ ehDono: false, ehAdmin: false })).toEqual(["compartilhar", "reportar"]);
  });
  test("dono: ganha Editar lançamento, nada de admin", () => {
    expect(itensMenuLancamento({ ehDono: true, ehAdmin: false })).toEqual(["compartilhar", "reportar", "editar-lancamento"]);
  });
  test("admin: todos, com as destrutivas por último", () => {
    expect(itensMenuLancamento({ ehDono: false, ehAdmin: true })).toEqual([
      "compartilhar",
      "reportar",
      "editar-lancamento",
      "editar-topico",
      "pendente",
      "excluir",
    ]);
  });
  test("admin que também é dono não repete item", () => {
    const itens = itensMenuLancamento({ ehDono: true, ehAdmin: true });
    expect(new Set(itens).size).toBe(itens.length);
    expect(itens).toHaveLength(6);
  });
  test("itens de admin nunca aparecem para quem não é admin", () => {
    for (const ehDono of [true, false]) {
      const itens = itensMenuLancamento({ ehDono, ehAdmin: false });
      for (const x of ["editar-topico", "pendente", "excluir"] as const) expect(itens).not.toContain(x);
    }
  });
});
