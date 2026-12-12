import { describe, expect, test } from "bun:test";
import {
  motivoBloqueio,
  passoAtual,
  resumoStatus,
  rotuloEstado,
  type StatusSocialD1,
} from "./painelD1";

const vazio: StatusSocialD1 = {
  estado: "off",
  noD1: { posts: 0, comentarios: 0, perfis: 0, news: 0, banners: 0, curtidas: 0, totalLikes: 0 },
  contadores: { perfis: 0, posts: 0, curtidas: 0, comentarios: 0, reposts: 0 },
};
const carregado: StatusSocialD1 = {
  ...vazio,
  noD1: { ...vazio.noD1, posts: 120, comentarios: 300, perfis: 40, curtidas: 900, totalLikes: 900 },
};
const comContadores: StatusSocialD1 = { ...carregado, contadores: { ...vazio.contadores, perfis: 40, posts: 120 } };
const ligado: StatusSocialD1 = { ...comContadores, estado: "on" };

describe("passoAtual", () => {
  test("nada no D1: o passo é carregar", () => {
    expect(passoAtual(vazio)).toBe("migrar");
  });
  test("carregado e sem contadores: o passo é montar os contadores", () => {
    expect(passoAtual(carregado)).toBe("contadores");
  });
  test("carregado e com contadores: o passo é ligar", () => {
    expect(passoAtual(comContadores)).toBe("ligar");
  });
  test("já ligado: o único passo é desligar", () => {
    expect(passoAtual(ligado)).toBe("desligar");
  });
});

describe("motivoBloqueio: o painel recusa antes do servidor, com o mesmo motivo", () => {
  test("do zero, só o carregar está liberado", () => {
    expect(motivoBloqueio(vazio, "migrar")).toBeNull();
    expect(motivoBloqueio(vazio, "contadores")).toMatch(/carregue/i);
    expect(motivoBloqueio(vazio, "ligar")).toMatch(/carregue/i);
    expect(motivoBloqueio(vazio, "desligar")).toMatch(/já está lendo da planilha/i);
  });

  test("carregado: contadores liberados, ligar ainda não", () => {
    expect(motivoBloqueio(carregado, "contadores")).toBeNull();
    expect(motivoBloqueio(carregado, "ligar")).toMatch(/contadores/i);
  });

  test("com contadores: ligar liberado", () => {
    expect(motivoBloqueio(comContadores, "ligar")).toBeNull();
  });

  test("ligado: carregar e contadores bloqueados pelo motivo que o servidor usa (perderia o que só existe no D1)", () => {
    expect(motivoBloqueio(ligado, "migrar")).toMatch(/desligue/i);
    expect(motivoBloqueio(ligado, "contadores")).toMatch(/desligue/i);
    expect(motivoBloqueio(ligado, "ligar")).toMatch(/já está lendo do D1/i);
    expect(motivoBloqueio(ligado, "desligar")).toBeNull();
  });

  test("em transição (carregando/pausado): nada é liberado", () => {
    const transicao: StatusSocialD1 = { ...carregado, estado: "carregando" };
    for (const passo of ["migrar", "contadores", "ligar", "desligar"] as const) {
      expect(motivoBloqueio(transicao, passo)).toMatch(/espere/i);
    }
  });
});

describe("texto da tela", () => {
  test("rotuloEstado diz de onde o app está lendo, não o nome técnico", () => {
    expect(rotuloEstado("off")).toBe("Planilha (antigo)");
    expect(rotuloEstado("on")).toBe("D1 (planilha = cópia)");
    expect(rotuloEstado("carregando")).toBe("Ligando…");
    expect(rotuloEstado("pausado")).toBe("Desligando…");
  });

  test("resumoStatus junta as contagens dos dois lados numa linha", () => {
    expect(resumoStatus(comContadores)).toBe(
      "Planilha (antigo) · no D1: 120 posts, 300 comentários, 40 perfis, 900 curtidas · contadores de 40 perfis",
    );
  });

  test("resumoStatus no estado virgem não finge ter dado", () => {
    expect(resumoStatus(vazio)).toBe(
      "Planilha (antigo) · no D1: nada carregado · contadores não montados",
    );
  });
});
