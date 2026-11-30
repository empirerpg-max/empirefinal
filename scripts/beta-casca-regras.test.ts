import { test, expect } from "bun:test";
import { abaDaRota, tamanhoDaCasca, naFileiraInicio, ABAS_BETA, ITENS_CRIAR } from "../src/lib/beta/casca";

test("abaDaRota segue a tabela 5.1", () => {
  expect(abaDaRota("/")).toBe("inicio");
  expect(abaDaRota("/tv")).toBe("inicio");
  expect(abaDaRota("/tours/Nova%20Valente")).toBe("inicio");
  expect(abaDaRota("/awards/vma")).toBe("inicio");
  expect(abaDaRota("/empire-play")).toBe("catalogo");
  expect(abaDaRota("/empire-play/playlists/abc")).toBe("catalogo");
  expect(abaDaRota("/artistas/Nova")).toBe("catalogo");
  expect(abaDaRota("/empire-play/forum")).toBe("forum");
  expect(abaDaRota("/charts")).toBe("charts");
  expect(abaDaRota("/social")).toBe("social");
  expect(abaDaRota("/acervo")).toBe("social");
  expect(abaDaRota("/empire-play/gestao")).toBeNull();
  expect(abaDaRota("/empire-play/gestao-presave")).toBeNull();
  expect(abaDaRota("/perfil")).toBeNull();
  expect(abaDaRota("/ponto/valores")).toBeNull();
  expect(abaDaRota("/tvx")).toBeNull(); // prefixo só vale até a barra
});

test("tamanhoDaCasca: 699 celular, 700 tablet, 999 tablet, 1000 computador", () => {
  expect(tamanhoDaCasca(320)).toBe("celular");
  expect(tamanhoDaCasca(699)).toBe("celular");
  expect(tamanhoDaCasca(700)).toBe("tablet");
  expect(tamanhoDaCasca(999)).toBe("tablet");
  expect(tamanhoDaCasca(1000)).toBe("computador");
});

test("fileira do Início só em /, /tv, /tours*, /awards*", () => {
  for (const p of ["/", "/tv", "/tours", "/tours/x", "/awards", "/awards/vma"]) expect(naFileiraInicio(p)).toBe(true);
  for (const p of ["/charts", "/perfil", "/tv-teste-som"]) expect(naFileiraInicio(p)).toBe(false);
});

test("5 abas na ordem do spec e Criar com 6 principais", () => {
  expect(ABAS_BETA.map((a) => a.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
  expect(ITENS_CRIAR.principais).toHaveLength(6);
  expect(ITENS_CRIAR.mais.filter((i) => i.soAdmin).map((i) => i.id)).toEqual(["banners", "tv", "painel"]);
});
