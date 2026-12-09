// Regras do plano de reconciliação de `musicas` (planilha -> D1). A parte perigosa é
// APAGAR: uma leitura ruim da planilha não pode esvaziar o espelho que o app lê primeiro.
import { describe, expect, it } from "bun:test";
import { planoApagarMusicas } from "./musicasReconciliacaoD1";

describe("planoApagarMusicas", () => {
  it("apaga só a chave que não existe mais na planilha", () => {
    const p = planoApagarMusicas(["t:a", "c:EMP1|X"], ["t:a", "c:EMP1|X", "c:Data|X"]);
    expect(p.sobrando).toEqual(["c:Data|X"]);
    expect(p.bloqueado).toBe(false);
  });

  it("não apaga nada quando o D1 já é igual à planilha", () => {
    expect(planoApagarMusicas(["t:a"], ["t:a"]).sobrando).toEqual([]);
  });

  it("bloqueia quando a planilha veio curta demais pra ser verdade, mas DIZ o que sobrou", () => {
    // Sem a lista, quem lê a simulação não consegue decidir se o bloqueio é susto ou lixo real.
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1", "t:2"], d1);
    expect(p.bloqueado).toBe(true);
    expect(p.sobrando.length).toBe(198);
    expect(p.motivo).toContain("198");
  });

  it("deixa apagar acima do limite quando quem chamou assumiu (forçar)", () => {
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1"], d1, { forcar: true });
    expect(p.bloqueado).toBe(false);
    expect(p.sobrando.length).toBe(199);
  });

  it("chave repetida na planilha não vira apagar nem conta duas vezes", () => {
    const p = planoApagarMusicas(["t:a", "t:a"], ["t:a", "t:b"]);
    expect(p.sobrando).toEqual(["t:b"]);
  });
});
