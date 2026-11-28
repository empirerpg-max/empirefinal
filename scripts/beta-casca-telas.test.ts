import { describe, test, expect } from "bun:test";
import {
  itensTopoBeta,
  mostrarVendoComo,
  alturaTopoBeta,
  ALTURA_TOPO_BETA,
  ALTURA_VENDO_COMO,
} from "../src/lib/beta/casca-telas";

describe("TopoBeta (regras puras)", () => {
  test("topo do Beta tem lupa, Criar, sino e Meu Império, sem ☰", () => {
    const itens = itensTopoBeta({ mostrarCriar: true });
    expect(itens.map((i) => i.id)).toEqual(["busca", "criar", "sino", "perfil"]);
    const labels = itens.map((i) => i.ariaLabel);
    expect(labels).toContain("Criar");
    expect(labels).toContain("Meu Império");
    expect(labels).not.toContain("Abrir menu");
    expect(labels).not.toContain("Recarregar");
  });
  test("Criar some quando mostrarCriar=false", () => {
    const ids = itensTopoBeta({ mostrarCriar: false }).map((i) => i.id);
    expect(ids).not.toContain("criar");
    expect(ids).toEqual(["busca", "sino", "perfil"]);
  });
  test("faixa Vendo como só com isImpersonating", () => {
    expect(mostrarVendoComo(true)).toBe(true);
    expect(mostrarVendoComo(false)).toBe(false);
  });
  test("alturas do topo", () => {
    expect(ALTURA_TOPO_BETA).toBe(56);
    expect(ALTURA_VENDO_COMO).toBe(32);
    expect(alturaTopoBeta(false)).toBe("calc(56px + env(safe-area-inset-top))");
    expect(alturaTopoBeta(true)).toBe("calc(88px + env(safe-area-inset-top))");
  });
});
