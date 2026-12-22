import { describe, expect, test } from "bun:test";
import {
  detalheMigracao,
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

describe("detalheMigracao: o que a conferência achou, em linhas para a tela", () => {
  const base = {
    posts: 534, comentarios: 656, perfis: 116, news: 94, banners: 0, curtidas: 2161, totalLikes: 2337,
    noD1: { posts: 526, comentarios: 656, perfis: 116, news: 94, banners: 0, curtidas: 2161, totalLikes: 2337 },
    duplicadas: { posts: [], perfis: [], news: [], banners: [] },
    ignoradas: [],
    conferido: false,
  };

  test("conferência que bateu não gera linha nenhuma", () => {
    expect(detalheMigracao({ ...base, posts: 526, conferido: true })).toEqual([]);
  });

  test("diz o que não bate, com os dois números", () => {
    const l = detalheMigracao(base);
    expect(l[0]).toBe("Não bate: posts, 534 na planilha × 526 no D1.");
  });

  test("lista as linhas repetidas por aba, com o nome da aba", () => {
    const l = detalheMigracao({ ...base, duplicadas: { ...base.duplicadas, posts: [527, 528, 529] } });
    expect(l.some((x) => x === "Linhas repetidas em SOCIAL_POSTS (o D1 guarda uma vez só): 527, 528, 529.")).toBe(true);
  });

  test("lista comprida é cortada com a conta do resto", () => {
    const muitas = Array.from({ length: 25 }, (_, i) => i + 100);
    const l = detalheMigracao({ ...base, duplicadas: { ...base.duplicadas, news: muitas } });
    expect(l.some((x) => /SOCIAL_NEWS/.test(x) && /e mais 5\.$/.test(x))).toBe(true);
  });

  test("linhas sem id aparecem separadas das repetidas", () => {
    const l = detalheMigracao({ ...base, ignoradas: [12, 40] });
    expect(l.some((x) => x === "Linhas sem id, deixadas de fora: 12, 40.")).toBe(true);
  });

  test("sem dados (resposta antiga ou erro) não quebra", () => {
    expect(detalheMigracao(null)).toEqual([]);
    expect(detalheMigracao({} as never)).toEqual([]);
  });
});
