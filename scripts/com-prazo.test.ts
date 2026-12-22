// Uso: bun test scripts/com-prazo.test.ts
import { describe, expect, it } from "bun:test";
import { comPrazo } from "../backend/src/services/comPrazo";

const depoisDe = <T>(ms: number, v: T) => new Promise<T>((ok) => setTimeout(() => ok(v), ms));

describe("comPrazo", () => {
  it("devolve o valor quando chega a tempo", async () => {
    expect(await comPrazo(depoisDe(5, "pronto"), 500, "padrão")).toBe("pronto");
  });

  it("devolve o padrão quando estoura o prazo, sem esperar o resto", async () => {
    const comecou = Date.now();
    expect(await comPrazo(depoisDe(5000, "tarde demais"), 30, "padrão")).toBe("padrão");
    expect(Date.now() - comecou).toBeLessThan(1000);
  });

  it("promessa que nunca termina também devolve o padrão", async () => {
    expect(await comPrazo(new Promise<string>(() => {}), 30, "padrão")).toBe("padrão");
  });

  it("erro vira o padrão, nunca estoura pra quem chamou", async () => {
    expect(await comPrazo(Promise.reject(new Error("caiu")), 500, "padrão")).toBe("padrão");
  });

  it("false é um valor como outro qualquer (não vira o padrão)", async () => {
    expect(await comPrazo(Promise.resolve(false), 500, true)).toBe(false);
  });
});
