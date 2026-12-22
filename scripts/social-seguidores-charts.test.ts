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
  linhaCruaDeAlbum,
  linhasDosAlbuns,
  passoMensal,
  passoSemanal,
  simularHistorico,
  type LinhaChartMes,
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
    "BILLBOARD 200": 0.15,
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

describe("simularHistorico", () => {
  const linha = (mes: string, extra: Partial<LinhaChartMes> = {}): LinhaChartMes => ({
    chart: "SPOTIFY",
    mes,
    titulo: "Ana - Y",
    artistas: ["Ana"],
    fatia: 0.1,
    pontos: 0,
    semanas: 1,
    semanasEm1: 0,
    ...extra,
  });
  const simular = (linhas: LinhaChartMes[], mesFim: string, extras: Record<string, number> = {}) =>
    simularHistorico({
      linhas,
      semanasPorChartMes: {
        ...Object.fromEntries(linhas.map((l) => [`${l.chart}|${l.mes}`, 1])),
        ...extras,
      },
      mesInicio: "2020-05",
      mesFim,
      canonizar: criarCanonizador([], []),
    });

  test("o último mês vale só as semanas que tem: 3 mudam menos que o mês inteiro", () => {
    // junho sempre com a mesma fatia média (0,1 por semana); só muda quantas semanas existem
    const ate = (semanas: number) =>
      simular([linha("2020-05"), linha("2020-06", { fatia: 0.1 * semanas })], "2020-06", {
        "SPOTIFY|2020-06": semanas,
      }).get("Ana")!;
    // com junho no fim, maio é um mês inteiro
    const fimDeMaio = passoMensal(K.ig * 0.1 * 12, "ig", 0.1, 0);
    const tres = ate(3).ig - fimDeMaio;
    const cheio = ate(52 / 12).ig - fimDeMaio;
    expect(Math.abs(tres)).toBeLessThan(Math.abs(cheio));
    expect(tres).toBeCloseTo(passoMensal(fimDeMaio, "ig", 0.1, 0, 3 / (52 / 12)) - fimDeMaio);
  });

  test("semente de um ano e depois o passo do primeiro mês", () => {
    const x = simular([linha("2020-05")], "2020-05").get("Ana")!;
    expect(x.ig).toBeCloseTo(passoSemanal(K.ig * 0.1 * 12, "ig", 0.1, 0));
    // sem YouTube no mês, o TikTok anda só com metade da força (×0,6 antes de 2022)
    expect(x.tt).toBeCloseTo(passoSemanal(K.tt * 0.1 * 6, "tt", 0.5 * 0.1 * 0.6, 0));
    expect(x.tw).toBeCloseTo(passoSemanal(K.tw * 0.1 * 12, "tw", 0.1, 0));
  });

  test("quem sumiu depois de mai/2020 perde base aos poucos", () => {
    const junho = simular([linha("2020-05")], "2020-06").get("Ana")!;
    const fim = simular([linha("2020-05")], "2026-12").get("Ana")!;
    expect(fim.ig).toBeGreaterThan(0);
    expect(fim.ig).toBeLessThan(junho.ig);
  });

  test("meses sem chart nenhum são ligados pelos vizinhos", () => {
    const linhas = [linha("2023-11"), linha("2024-04")];
    const interpolado = simular(linhas, "2024-04").get("Ana")!;
    const zerado = simular(linhas, "2024-04", {
      "SPOTIFY|2023-12": 1,
      "SPOTIFY|2024-01": 1,
      "SPOTIFY|2024-02": 1,
      "SPOTIFY|2024-03": 1,
    }).get("Ana")!;
    expect(interpolado.ig).toBeGreaterThan(zerado.ig);
  });

  test("Billboard usa os pontos: 1º lugar numa semana vale 100/5050", () => {
    const x = simular(
      [linha("2020-05", { chart: "BILLBOARD HOT 100", fatia: 0, pontos: 100 })],
      "2020-05",
    ).get("Ana")!;
    const f = 100 / 5050;
    expect(x.ig).toBeCloseTo(passoSemanal(K.ig * f * 12, "ig", f, 0));
  });

  test("a fatia é a média das semanas do chart no mês, com 30% para o feat", () => {
    const m = simular([linha("2020-05", { titulo: "Ana - Y (feat. Zeca)" })], "2020-05", {
      "SPOTIFY|2020-05": 2,
    });
    const f = (0.1 / 2) * 0.3;
    expect(m.get("Zeca")!.ig).toBeCloseTo(passoMensal(K.ig * f * 12, "ig", f, 0, 2 / (52 / 12)));
  });

  test("grafias do mesmo nome somam numa entrada só", () => {
    const m = simular(
      [
        linha("2020-05", { titulo: "Ana - A (feat. Novo)" }),
        linha("2020-05", { titulo: "Ana - B (feat. NOVO)" }),
      ],
      "2020-05",
    );
    expect([...m.keys()]).toEqual(["Ana", "Novo"]);
  });
});

test("grafias com barra, hífen e barras nas pontas viram o mesmo artista", () => {
  expect(chaveNome("tainted / ratchet")).toBe(chaveNome("Tainted/Ratchet"));
  const semPerfil = criarCanonizador([], ["tainted / ratchet", "tainted/ratchet"]);
  expect(semPerfil("tainted/ratchet")).toBe("tainted / ratchet");
  // o perfil vence a grafia da base
  const comPerfil = criarCanonizador(["tainted/ratchet"], ["tainted / ratchet"]);
  expect(comPerfil("tainted / ratchet")).toBe("tainted/ratchet");
  const c = criarCanonizador([], ["Skale A Ton", "|808|"]);
  expect(c("Skale A Ton")).toBe("Skale-A-Ton");
  expect(c("|808|")).toBe("808");
});

describe("álbuns (Billboard 200 da planilha)", () => {
  const linha = (data: string, pos: string, titulo: string, vendas: string, artista: string) => [
    "BILLBOARD 200",
    data,
    pos,
    titulo,
    vendas,
    "x",
    "",
    "",
    "",
    "",
    "",
    "POP",
    artista,
  ];

  test("linhaCruaDeAlbum: converte data e vendas com ponto; ignora outro chart e linha vazia", () => {
    expect(
      linhaCruaDeAlbum(linha("16/12/2026", "1", "Cowboy Fresh - DERBY", "146.636", "Cowboy Fresh")),
    ).toEqual(["2026-12-16", 1, "Cowboy Fresh - DERBY", 146636, "Cowboy Fresh"]);
    expect(
      linhaCruaDeAlbum(["OUTRO", "16/12/2026", "1", "A - B", "1", "", "", "", "", "", "", "", "A"]),
    ).toBeNull();
    expect(linhaCruaDeAlbum([])).toBeNull();
    expect(linhaCruaDeAlbum(linha("", "1", "A - B", "1", "A"))).toBeNull();
  });

  test("linhasDosAlbuns: fatia = vendas ÷ total da semana, somada no mês; semanas por mês", () => {
    const { linhas, semanas } = linhasDosAlbuns([
      ["2026-12-09", 1, "SA5M - Geisha", 300, "SA5M"],
      ["2026-12-09", 2, "Samantha Cooper - eve/lilith", 100, "Samantha Cooper"],
      ["2026-12-16", 1, "SA5M - Geisha", 100, "SA5M"],
      ["2026-12-16", 2, "Various Artists - Trilha", 100, "Various Artists"],
      ["2026-11-25", 1, "OVERDRIVE: The EP", 50, "Overdrive"],
    ]);
    expect(semanas).toEqual({ "BILLBOARD 200|2026-12": 2, "BILLBOARD 200|2026-11": 1 });
    const geisha = linhas.find((l) => l.titulo === "SA5M - Geisha")!;
    expect(geisha).toMatchObject({
      chart: "BILLBOARD 200",
      mes: "2026-12",
      artistas: ["SA5M"],
      semanas: 2,
      semanasEm1: 1,
    });
    expect(geisha.fatia).toBeCloseTo(0.75 + 0.5);
    expect(linhas.find((l) => l.titulo.startsWith("Various"))).toBeUndefined();
    expect(linhas.find((l) => l.titulo === "OVERDRIVE: The EP")).toMatchObject({
      artistas: ["Overdrive"],
      fatia: 1,
    });
  });

  test("álbum entra no histórico e pesa como vendas digitais", () => {
    const { linhas, semanas } = linhasDosAlbuns([["2026-12-16", 1, "SA5M - Geisha", 100, "SA5M"]]);
    const bases = simularHistorico({
      linhas,
      semanasPorChartMes: semanas,
      mesInicio: "2026-12",
      mesFim: "2026-12",
      canonizar: (n) => n,
    });
    expect(bases.get("SA5M")!.ig).toBeGreaterThan(0);
  });
});

test("começo do histórico: o ano de carreira inicial usa a média do primeiro ano, não só o 1º mês", () => {
  const linha = (mes: string, fatia: number) => ({
    chart: "SPOTIFY",
    mes,
    titulo: "Estreia - Hit",
    artistas: ["Estreia"],
    fatia,
    pontos: 0,
    semanas: 1,
    semanasEm1: 0,
  });
  const semanasPorChartMes: Record<string, number> = {};
  for (let m = 1; m <= 12; m++)
    semanasPorChartMes[`SPOTIFY|2020-${String(m).padStart(2, "0")}`] = 1;
  const bases = simularHistorico({
    linhas: [linha("2020-01", 0.6)],
    semanasPorChartMes,
    mesInicio: "2020-01",
    mesFim: "2020-12",
    canonizar: (n) => n,
  });
  // só um mês forte: o "ano de carreira" inicial é 1/12 do que seria com o 1º mês valendo o ano todo
  expect(bases.get("Estreia")!.ig).toBeLessThan(K.ig * 0.6 * 12 * 0.25);
});
