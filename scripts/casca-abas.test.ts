import { describe, expect, test } from "bun:test";
import { ABAS_CASCA, abaDaRota, fileiraDaRota, mostrarVendoComo, tamanhoCasca } from "../src/lib/casca/abas";

describe("casca: abas", () => {
  test("abaDaRota", () => {
    expect(abaDaRota("/")).toBe("inicio");
    expect(abaDaRota("/tv")).toBe("inicio");
    expect(abaDaRota("/tours/minha-tour")).toBe("inicio");
    expect(abaDaRota("/awards/vma")).toBe("inicio");
    expect(abaDaRota("/empire-play")).toBe("catalogo");
    expect(abaDaRota("/empire-play/playlists/abc")).toBe("catalogo");
    expect(abaDaRota("/artistas/Nova Valente")).toBe("catalogo");
    expect(abaDaRota("/empire-play/forum")).toBe("forum");
    expect(abaDaRota("/charts")).toBe("charts");
    expect(abaDaRota("/social")).toBe("social");
    expect(abaDaRota("/acervo")).toBe("social");
    for (const r of ["/perfil", "/empire-play/gestao", "/empire-play/gestao-presave", "/ponto", "/market/leilao",
                     "/premiacoes/votacao", "/beta-admin", "/tutorial", "/acoes/tour",
                     "/empire-play/presave/abc", "/festivais/inscricao", "/acesso-rapido", "/premiacoes"])
      expect(abaDaRota(r)).toBeNull();
  });
  test("prefixo respeita limite de segmento", () => {
    expect(abaDaRota("/tv-teste-som")).toBeNull();
    expect(abaDaRota("/charts-x")).toBeNull();
  });
  test("fileiraDaRota", () => {
    expect(fileiraDaRota("/", {})).toBe("inicio");
    expect(fileiraDaRota("/tv", {})).toBe("inicio");
    expect(fileiraDaRota("/tv", { sala: "x" })).toBeNull();
    expect(fileiraDaRota("/tours", {})).toBe("inicio");
    expect(fileiraDaRota("/tours/x", {})).toBeNull();
    expect(fileiraDaRota("/acervo", {})).toBe("social");
    expect(fileiraDaRota("/social", {})).toBeNull();
    expect(fileiraDaRota("/charts", {})).toBeNull();
  });
  test("tamanhoCasca", () => {
    expect(tamanhoCasca(320)).toBe("celular");
    expect(tamanhoCasca(699)).toBe("celular");
    expect(tamanhoCasca(700)).toBe("tablet");
    expect(tamanhoCasca(999)).toBe("tablet");
    expect(tamanhoCasca(1000)).toBe("computador");
  });
  test("mostrarVendoComo", () => {
    expect(mostrarVendoComo({ versao: "beta", impersonando: true })).toBe(true);
    expect(mostrarVendoComo({ versao: "beta", impersonando: false })).toBe(false);
    expect(mostrarVendoComo({ versao: "anterior", impersonando: true })).toBe(false);
  });
  test("ABAS_CASCA tem 5 abas na ordem do spec", () => {
    expect(ABAS_CASCA.map((a) => a.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
  });
});
