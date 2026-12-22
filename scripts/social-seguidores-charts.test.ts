import { describe, expect, test } from "bun:test";
import {
  APELIDOS,
  K,
  PERDA,
  PERDA_SEM_POST,
  PESOS_CHART,
  PISO,
  TETOS,
  baseExibida,
  chaveNome,
  creditosDoTitulo,
  criarCanonizador,
  fatiasDaMusica,
  fatorSocial,
  forcaDoMes,
  ganhoDaRede,
  passoMensal,
} from "../src/lib/social/seguidoresCharts";

test("constantes do plano", () => {
  expect(TETOS).toEqual({ ig: 120_000_000, tt: 60_000_000, tw: 50_000_000 });
  expect(PISO).toBe(50_000);
  expect(PESOS_CHART).toEqual({
    SPOTIFY: 0.35,
    YOUTUBE: 0.25,
    "APPLE MUSIC": 0.15,
    "DIGITAL SALES": 0.15,
    "BILLBOARD HOT 100": 0.1,
  });
  expect(K).toEqual({ ig: 60e6, tt: 25.2e6, tw: 21e6 });
  expect(PERDA).toEqual({ ig: 0.004, tt: 0.012, tw: 0.008 });
  expect(PERDA_SEM_POST).toBe(0.003);
  for (const chave of Object.keys(APELIDOS)) expect(chaveNome(chave)).toBe(chave);
});

test("chaveNome: sem acento, sem maiúscula, espaços simples, sem .() nas pontas", () => {
  expect(chaveNome("  (Anníbal\u00a0  PÁRIS). ")).toBe("annibal paris");
});

describe("creditosDoTitulo", () => {
  test("feat. e artista principal", () => {
    expect(creditosDoTitulo("TED - Mind Maze (feat. Rayna)", ["TED"])).toEqual({
      principais: ["TED"],
      feats: ["Rayna"],
    });
  });

  test("dois principais, MAX separado, apelido no feat", () => {
    expect(creditosDoTitulo("Luke & MAX - Better Days (feat. Annibal Paris)", [])).toEqual({
      principais: ["Luke", "MAX"],
      feats: ["Anníbal Páris"],
    });
  });

  test("travessão e 'with' entre parênteses", () => {
    for (const t of ["–", "—"]) {
      expect(creditosDoTitulo(`TED ${t} Clown Rodeo (Cowgirl Version with Rayna)`, [])).toEqual({
        principais: ["TED"],
        feats: ["Rayna"],
      });
    }
  });

  test("'with' fora de parênteses não é participação", () => {
    expect(creditosDoTitulo("Raven - Fight With Me", [])).toEqual({
      principais: ["Raven"],
      feats: [],
    });
  });

  test("vs, com ou sem ponto", () => {
    expect(creditosDoTitulo("KIM vs RED - X", []).principais).toEqual(["KIM", "RED"]);
    expect(creditosDoTitulo("KIM vs. RED - X", []).principais).toEqual(["KIM", "RED"]);
  });

  test("nomes da base que faltam entram como feats, sem repetir principal", () => {
    expect(creditosDoTitulo("TED - X", ["ted & Rayna", "Luna"])).toEqual({
      principais: ["TED"],
      feats: ["Rayna", "Luna"],
    });
  });

  test("título sem ' - ' não vira artista: o primeiro da base é o principal", () => {
    expect(creditosDoTitulo("Fight With Me", ["Raven", "TED"])).toEqual({
      principais: ["Raven"],
      feats: ["TED"],
    });
    expect(creditosDoTitulo("Fight With Me", [])).toEqual({ principais: [], feats: [] });
  });

  test("aceita o canonizador de quem chama", () => {
    const canonizar = criarCanonizador(["TED"], []);
    expect(creditosDoTitulo("ted - X", ["TED"], canonizar)).toEqual({
      principais: ["TED"],
      feats: [],
    });
  });
});

test("canonizador: perfis, base, apelidos", () => {
  const c = criarCanonizador(["Max Gorghan"], []);
  expect(c("MAX")).toBe("MAX");
  expect(c("max gorghan")).toBe("Max Gorghan");
  expect(c("A Young")).toBe("A-Young");
  expect(c("Toonya")).toBe("Toonya Parker");
  expect(c("  Raven ")).toBe("Raven");

  const comBase = criarCanonizador(["EVA"], ["Paul Carter & eva", "PAUL CARTER", "AYoung"]);
  expect(comBase("paul carter")).toBe("Paul Carter");
  expect(comBase("Eva")).toBe("EVA");
  // o erro de digitação que está na base não vence o apelido
  expect(comBase("AYoung")).toBe("A-Young");
});

test("fatiasDaMusica: 70/30", () => {
  const com = fatiasDaMusica({ principais: ["A", "B"], feats: ["C"] }, 1);
  expect(com.get("A")).toBeCloseTo(0.35);
  expect(com.get("B")).toBeCloseTo(0.35);
  expect(com.get("C")).toBeCloseTo(0.3);
  const sem = fatiasDaMusica({ principais: ["A", "B"], feats: [] }, 1);
  expect([...sem]).toEqual([
    ["A", 0.5],
    ["B", 0.5],
  ]);
});

test("forcaDoMes: chart ausente divide o peso", () => {
  expect(forcaDoMes({ SPOTIFY: 0.1 }, ["SPOTIFY", "YOUTUBE"])).toBeCloseTo((0.1 * 0.35) / 0.6);
  expect(forcaDoMes({}, ["SPOTIFY"])).toBe(0);
  expect(forcaDoMes({}, [])).toBeNull();
});

test("passoMensal: perda, ganho e saturação", () => {
  expect(passoMensal(120e6, "ig", 1, 0)).toBeLessThanOrEqual(120e6);
  expect(passoMensal(0, "ig", 0.01, 0)).toBeCloseTo(600_000);
  expect(passoMensal(1e6, "tt", 0, PERDA_SEM_POST)).toBeCloseTo(1e6 * (1 - 0.015));
  expect(passoMensal(60e6, "tw", 1, 0)).toBeCloseTo(60e6 * 0.992);
});

test("ganhoDaRede", () => {
  expect(ganhoDaRede("ig", 0.2, 0.4, 3, "2021-06")).toBeCloseTo(0.2);
  expect(ganhoDaRede("tt", 0.2, 0.4, 0, "2021-12")).toBeCloseTo(0.3 * 0.6);
  expect(ganhoDaRede("tt", 0.2, 0.4, 0, "2022-01")).toBeCloseTo(0.3);
  expect(ganhoDaRede("tw", 0.2, 0, 2, "2022-01")).toBeCloseTo(0.3);
  expect(ganhoDaRede("tw", 0.2, 0, 9, "2022-01")).toBeCloseTo(0.4);
});

test("fatorSocial", () => {
  expect(fatorSocial(0, 0, 0)).toBe(0.9);
  expect(fatorSocial(400, 99999, 99999)).toBeCloseTo(1.15 * 1.12);
  expect(fatorSocial(4, 20, 2)).toBeCloseTo((0.92 + 0.07) * Math.max(0.9, (6 / 9) ** 0.35));
});

test("baseExibida: piso e teto", () => {
  expect(baseExibida(null, "ig")).toBe(50_000);
  expect(baseExibida(10, "tt")).toBe(50_000);
  expect(baseExibida(2e9, "tw")).toBe(50e6);
});
