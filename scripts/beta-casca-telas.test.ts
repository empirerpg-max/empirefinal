import { describe, test, expect } from "bun:test";
import {
  itensTopoBeta,
  mostrarVendoComo,
  alturaTopoBeta,
  ALTURA_TOPO_BETA,
  ALTURA_VENDO_COMO,
  itensNavegacao,
  deveSubirAoTopo,
  LATERAL_BIBLIOTECA,
  LATERAL_MEU_IMPERIO,
  LARGURA_TRILHO,
  LARGURA_LATERAL,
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

describe("NavegacaoBeta (regras puras)", () => {
  test("celular: 5 links na ordem e Fórum marcado em /empire-play/forum", () => {
    const itens = itensNavegacao("/empire-play/forum");
    expect(itens.map((i) => i.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
    expect(itens.filter((i) => i.ativa).map((i) => i.rotulo)).toEqual(["Fórum"]);
  });
  test("tocar na aba ativa sobe ao topo e não navega", () => {
    expect(deveSubirAoTopo(true)).toBe(true);
    expect(deveSubirAoTopo(false)).toBe(false);
  });
  test("computador tem Sua biblioteca e Meu Império", () => {
    expect(LATERAL_BIBLIOTECA.itens).toEqual([{ rotulo: "Minhas playlists", to: "/empire-play/playlists" }]);
    expect(LATERAL_MEU_IMPERIO.itens.map((i) => i.to)).toEqual(["/perfil", "/empire-play/gestao"]);
  });
  test("larguras", () => {
    expect(LARGURA_TRILHO).toBe(88);
    expect(LARGURA_LATERAL).toBe(240);
  });
});
