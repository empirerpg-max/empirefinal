// Regras do plano de reconciliação de `musicas` (planilha -> D1). A parte perigosa é
// APAGAR: uma leitura ruim da planilha não pode esvaziar o espelho que o app lê primeiro.
import { describe, expect, it } from "bun:test";
import { planoApagarMusicas } from "./musicasReconciliacaoD1";

describe("planoApagarMusicas", () => {
  it("apaga só a chave que não existe mais na planilha", () => {
    const p = planoApagarMusicas(["t:a", "c:EMP1|X"], ["t:a", "c:EMP1|X", "c:Data|X"]);
    expect(p.apagar).toEqual(["c:Data|X"]);
    expect(p.bloqueado).toBe(false);
  });

  it("não apaga nada quando o D1 já é igual à planilha", () => {
    expect(planoApagarMusicas(["t:a"], ["t:a"]).apagar).toEqual([]);
  });

  it("bloqueia (e não apaga) quando a planilha veio curta demais pra ser verdade", () => {
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1", "t:2"], d1);
    expect(p.bloqueado).toBe(true);
    expect(p.apagar).toEqual([]);
    expect(p.motivo).toContain("198");
  });

  it("deixa apagar acima do limite quando quem chamou assumiu (forçar)", () => {
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1"], d1, { forcar: true });
    expect(p.bloqueado).toBe(false);
    expect(p.apagar.length).toBe(199);
  });

  it("chave repetida na planilha não vira apagar nem conta duas vezes", () => {
    const p = planoApagarMusicas(["t:a", "t:a"], ["t:a", "t:b"]);
    expect(p.apagar).toEqual(["t:b"]);
  });
});
