/**
 * Trava a apuração do Wrapped: quem conta, quem não conta, e como cada
 * categoria soma. Cada caso aqui veio de um erro real nos dados de 2026.
 *
 * Uso: bun test scripts/wrapped-apuracao.test.ts
 */
import { describe, expect, test } from "bun:test";
import {
  CHART_DO_ANO,
  ehLinhaDeTeste,
  linhasValidas,
  principais,
  rankingDeArtistas,
  membrosDaDupla,
  nomeDaObra,
  normalizarSexo,
  medidaPadrao,
  rankingDeObras,
  rankingDePresenca,
  unificarGrafia,
  type InfoArtista,
  type LinhaAno,
  type Sexo,
} from "../backend/src/services/wrapped/apuracao";

const CADASTRADOS = new Set(
  [
    "SA5M & MOON GIRLS",
    "TAINTED / RATCHET",
    "|808|",
    "SA5M",
    "TED",
    "BREMM",
    "RAYNA",
    "PAUL CARTER",
    "EVA",
    "ROSE THOMPSON",
    "AMANDA BROKNE",
    "TOONYA PARKER",
    "MOON GIRLS",
    "JESSICA JOHNSON",
    "SABINE",
    "RAVEN",
    "SOLAR",
  ],
);

const info = new Map<string, InfoArtista>([
  ["TED", { sexo: "MULHER", genero: "POP" }],
  ["PAUL CARTER", { sexo: "HOMEM", genero: "ALTERNATIVE/ROCK" }],
  ["SA5M & MOON GIRLS", { sexo: "BANDA", genero: "POP" }],
  ["|808|", { sexo: "BANDA" }],
  ["EVA", { sexo: "MULHER", genero: "LATIN" }],
]);

const hot = (titulo: string, semanas: Array<[string, number]>): LinhaAno[] =>
  semanas.map(([data, pos]) => ({ chart: CHART_DO_ANO, data, pos, titulo }));

const vol = (
  titulo: string,
  semanas: Array<[string, number, number]>,
  chart: "SPOTIFY" | "YOUTUBE" = "SPOTIFY",
): LinhaAno[] => semanas.map(([data, pos, valor]) => ({ chart, data, pos, titulo, valor }));

describe("quem é o artista da linha", () => {
  test("o nome mora no título e participação não conta", () => {
    expect(principais("TED - Prize of the Year", CADASTRADOS)).toEqual(["TED"]);
    expect(principais("TED - Glass Skin feat. Rose Thompson", CADASTRADOS)).toEqual(["TED"]);
    expect(principais("Raven - Santa Emoji (feat. Paul Carter)", CADASTRADOS)).toEqual(["Raven"]);
    expect(principais("Solar - No Voy a Volver (feat. EVA)", CADASTRADOS)).toEqual(["Solar"]);
  });

  test("x, & e vírgula são todos artistas principais", () => {
    expect(principais("TED x BREMM - Only Option", CADASTRADOS)).toEqual(["TED", "BREMM"]);
    expect(principais("Rayna & Paul Carter - Kids Are Alright", CADASTRADOS)).toEqual([
      "Rayna",
      "Paul Carter",
    ]);
  });

  test("crédito que é um artista cadastrado fica inteiro", () => {
    // Partir isso em "Sa5m" e "Moon Girls" tira da SA5M as categorias de banda.
    expect(principais("Sa5m & Moon Girls - Supercombo", CADASTRADOS)).toEqual([
      "Sa5m & Moon Girls",
    ]);
    expect(principais("tainted / ratchet - FIGHT SONG", CADASTRADOS)).toEqual([
      "tainted / ratchet",
    ]);
  });

  test("grafias unificadas", () => {
    expect(unificarGrafia("808")).toBe("|808|");
    expect(unificarGrafia("Abigal")).toBe("Abigail");
    expect(unificarGrafia("Toonya")).toBe("Toonya Parker");
    expect(unificarGrafia("ACT PRINCIPAL")).toBe("Amanda Brokne");
    expect(principais("808 - Human", CADASTRADOS)).toEqual(["|808|"]);
  });
});

describe("o que é excluído", () => {
  test("linha de teste", () => {
    expect(ehLinhaDeTeste("empire - teste")).toBe(true);
    expect(ehLinhaDeTeste("TESTE-CLAUDE-RETESTE - Álbum Verificação")).toBe(true);
    expect(ehLinhaDeTeste("Emma - BABYLON")).toBe(false);
  });

  test("semana repetida conta uma vez, a primeira", () => {
    const linhas: LinhaAno[] = [
      { chart: CHART_DO_ANO, data: "18/03/2026", pos: 7, titulo: "TED - Prize of the Year" },
      { chart: CHART_DO_ANO, data: "18/03/2026", pos: 7, titulo: "Matthew - Phantom" },
    ];
    const ok = linhasValidas(linhas, CADASTRADOS);
    expect(ok).toHaveLength(1);
    expect(ok[0]?.titulo).toBe("TED - Prize of the Year");
  });

  test("artista banido não concorre, nem estando no cadastro", () => {
    // O bug: o atalho de "crédito inteiro é artista cadastrado" devolvia antes
    // de conferir os banidos, e a Jessica Johnson ganhava o Álbum do Ano com
    // 3.342.913 unidades de "Bad Behavior".
    expect(CADASTRADOS.has("JESSICA JOHNSON")).toBe(true);
    expect(principais("Jessica Johnson - Bad Behavior", CADASTRADOS)).toEqual([]);
    const linhas = [
      ...hot("Jessica Johnson - REIGN", [["07/01/2026", 1]]),
      ...vol("Jessica Johnson - Bad Behavior", [["07/01/2026", 1, 3_342_913]]),
    ];
    expect(linhasValidas(linhas, CADASTRADOS)).toHaveLength(0);
    expect(rankingDeObras(linhas, CHART_DO_ANO, CADASTRADOS, info)).toHaveLength(0);
    expect(rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info)).toHaveLength(0);
    expect(rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info)).toHaveLength(0);
  });

  test("Various Artists conta como obra, mas não dá ponto a artista nenhum", () => {
    const linhas = vol("Various Artists - Empire Hits", [["07/01/2026", 1, 1_000]]);
    expect(principais("Various Artists - Empire Hits", CADASTRADOS)).toEqual([]);
    expect(rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info)).toHaveLength(1);
    expect(rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info)).toHaveLength(0);
  });
});

describe("categorias de volume", () => {
  test("soma as unidades de todas as semanas, de um chart só", () => {
    const linhas = [
      ...vol("EVA - Hot Lens 70mm", [
        ["27/01/2026", 12, 56_810_777],
        ["04/02/2026", 15, 51_103_134],
        ["11/02/2026", 1, 484_944_933],
      ]),
      ...vol("EVA - Hot Lens 70mm", [["11/02/2026", 1, 999]], "YOUTUBE"),
    ];
    const r = rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info);
    expect(r[0]?.valor).toBe(56_810_777 + 51_103_134 + 484_944_933);
  });

  test("caixa diferente é a mesma obra", () => {
    // Sem isso o FOLLIA perde o prêmio por estar partido em dois.
    const linhas = [
      ...vol("TED - FOLLIA", [["07/01/2026", 3, 100]]),
      ...vol("TED - Follia", [["13/01/2026", 4, 50]]),
    ];
    const r = rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info);
    expect(r).toHaveLength(1);
    expect(r[0]?.valor).toBe(150);
  });

  test("artista no volume não tem teto e colaboração soma inteira para cada um", () => {
    const linhas = [
      ...vol("TED x BREMM - Only Option", [["07/01/2026", 1, 1_000]]),
      ...vol("TED - Prize of the Year", [["07/01/2026", 2, 500]]),
    ];
    const r = rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info);
    const porNome = new Map(r.map((i) => [i.chave, i.valor]));
    expect(porNome.get("TED")).toBe(1_500);
    expect(porNome.get("BREMM")).toBe(1_000);
  });
});

describe("categorias do Ano (Hot 100)", () => {
  test("a obra pontua pela curva, com a janela de impulso", () => {
    // Marilyn Monroe: corrida real de 18/03 a 21/04, cinco semanas em 1º e uma
    // em 4º; depois as lideranças fantasmas do chart deserto.
    const linhas = hot("Rose Thompson - Marilyn Monroe", [
      ["18/03/2026", 1],
      ["25/03/2026", 1],
      ["31/03/2026", 1],
      ["07/04/2026", 1],
      ["14/04/2026", 1],
      ["21/04/2026", 4],
      ["28/04/2026", 6],
      ["05/05/2026", 10],
      ["12/05/2026", 6],
      ["19/05/2026", 1],
      ["26/05/2026", 1],
    ]);
    const r = rankingDeObras(linhas, CHART_DO_ANO, CADASTRADOS, info);
    // 5x100 na janela + 60 (pos 4, ainda na janela) + 5 semanas de teto 60.
    expect(r[0]?.valor).toBe(500 + 60 + 60 * 5);
    // As duas lideranças depois da janela não rendem ponto de nº 1, mas
    // aconteceram: o detalhe conta as sete, como quem abre o chart conta.
    expect(r[0]?.detalhe).toContain("7x nº1");
  });

  test("artista do Ano conta só as 5 melhores músicas", () => {
    const linhas = [
      ...hot("TED - a", [["07/01/2026", 1]]),
      ...hot("TED - b", [["07/01/2026", 2]]),
      ...hot("TED - c", [["07/01/2026", 4]]),
      ...hot("TED - d", [["07/01/2026", 11]]),
      ...hot("TED - e", [["07/01/2026", 21]]),
      ...hot("TED - f", [["07/01/2026", 51]]),
      ...hot("TED - g", [["07/01/2026", 90]]),
    ];
    const r = rankingDeArtistas(linhas, CHART_DO_ANO, CADASTRADOS, info);
    // 100 + 80 + 60 + 40 + 20, e as duas de 10 ficam de fora.
    expect(r[0]?.valor).toBe(300);
    expect(r[0]?.detalhe).toBe("7 obras");
  });
});

describe("sexo do cadastro e duplas", () => {
  test("o cadastro grava GRUPO/DUO; a categoria se chama Banda", () => {
    expect(normalizarSexo("GRUPO/DUO")).toBe("BANDA");
    expect(normalizarSexo("MULHER")).toBe("MULHER");
    expect(normalizarSexo("HOMEM")).toBe("HOMEM");
    // Pendência de cadastro fica de fora dos recortes, não vira erro.
    expect(normalizarSexo("?")).toBeUndefined();
    expect(normalizarSexo("")).toBeUndefined();
    expect(normalizarSexo(null)).toBeUndefined();
  });

  test("dupla é a junção literal de dois cadastrados, e só isso", () => {
    expect(membrosDaDupla("Sa5m & Moon Girls", CADASTRADOS)).toEqual(["Sa5m", "Moon Girls"]);
    // Não está cadastrada como dupla: divide normalmente, não é "dupla".
    expect(membrosDaDupla("SA5M & Sabine", CADASTRADOS)).toEqual([]);
    // Cadastrado, mas não é junção de dois.
    expect(membrosDaDupla("TED", CADASTRADOS)).toEqual([]);
    expect(membrosDaDupla("tainted / ratchet", CADASTRADOS)).toEqual([]);
  });

  test("fora de Banda a dupla abre nos membros; em Banda vale inteira", () => {
    const linhas = vol("Sa5m & Moon Girls - Supercombo", [["07/01/2026", 1, 1_000]]);
    const geral = rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info).map((i) => i.rotulo);
    expect(geral).toEqual(["Moon Girls", "Sa5m"]);
    const banda = rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info, { sexo: "BANDA" });
    expect(banda.map((i) => i.rotulo)).toEqual(["Sa5m & Moon Girls"]);
    expect(banda[0]?.valor).toBe(1_000);
  });

  test("a SA5M recebe o crédito da própria música nos dois formatos", () => {
    // O bug que a regra conserta: cadastrar o par tirava o crédito dela.
    const linhas = [
      ...vol("Sa5m & Moon Girls - Supercombo", [["07/01/2026", 1, 1_000]]),
      ...vol("SA5M & Sabine - Nitro", [["07/01/2026", 2, 500]]),
    ];
    const porNome = new Map(
      rankingDeArtistas(linhas, "SPOTIFY", CADASTRADOS, info).map((i) => [i.chave, i.valor]),
    );
    expect(porNome.get("SA5M")).toBe(1_500);
  });
});

describe("recortes", () => {
  const linhas = [
    ...vol("TED - Prize of the Year", [["07/01/2026", 1, 1_000]]),
    ...vol("Paul Carter - Lion's Den", [["07/01/2026", 2, 900]]),
    ...vol("Sa5m & Moon Girls - Supercombo", [["07/01/2026", 3, 800]]),
  ];

  test("sexo e gênero da obra vêm do primeiro crédito principal", () => {
    const so = (sexo: Sexo) =>
      rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info, { sexo }).map((i) => i.rotulo);
    expect(so("MULHER")).toEqual(["TED - Prize of the Year"]);
    expect(so("HOMEM")).toEqual(["Paul Carter - Lion's Den"]);
    expect(so("BANDA")).toEqual(["Sa5m & Moon Girls - Supercombo"]);
  });

  test("gênero musical da obra filtra as famílias de obra", () => {
    const pop = rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info, { genero: "POP" });
    expect(pop.map((i) => i.rotulo)).toEqual([
      "TED - Prize of the Year",
      "Sa5m & Moon Girls - Supercombo",
    ]);
  });

  test("o gênero gravado na linha ganha do gênero do artista", () => {
    const comGenero: LinhaAno[] = [
      { chart: "SPOTIFY", data: "07/01/2026", pos: 1, titulo: "TED - sertanejo", valor: 10, genero: "LATIN" },
    ];
    expect(rankingDeObras(comGenero, "SPOTIFY", CADASTRADOS, info, { genero: "POP" })).toHaveLength(0);
    expect(rankingDeObras(comGenero, "SPOTIFY", CADASTRADOS, info, { genero: "LATIN" })).toHaveLength(1);
  });
});

describe("ranking por presença", () => {
  // As duas categorias em que a SA5M é primeira: 11 álbuns distintos no
  // Billboard 200 (contra 6 de Rayna e Alexxa Hills) e 294 semanas-álbum
  // (contra 233 de Paul Carter). Aqui o tamanho do catálogo é o que se mede,
  // então o teto de 5 obras não se aplica.
  // pos própria por obra: duas obras na mesma (chart, data, pos) seriam a mesma
  // linha e uma delas some na deduplicação.
  const alb = (titulo: string, semanas: number, pos: number): LinhaAno[] =>
    Array.from({ length: semanas }, (_, i) => ({
      chart: "BILLBOARD 200" as const,
      data: `${String(i + 1).padStart(2, "0")}/01/2026`,
      pos,
      titulo,
      valor: 1_000,
    }));

  const linhas = [
    ...alb("SA5M - Geisha", 3, 1),
    ...alb("SA5M - Supermodel", 2, 2),
    ...alb("SA5M - bookers list", 1, 3),
    ...alb("Paul Carter - Judas's Last Words", 4, 4),
  ];

  test("conta obras distintas, sem teto", () => {
    const r = rankingDePresenca(linhas, "BILLBOARD 200", CADASTRADOS, info, "obras");
    expect(r[0]).toMatchObject({ pos: 1, rotulo: "SA5M", valor: 3, detalhe: "6 semanas" });
    expect(r[1]).toMatchObject({ rotulo: "Paul Carter", valor: 1 });
  });

  test("conta semanas-obra, e aí quem ficou mais tempo ganha", () => {
    const r = rankingDePresenca(linhas, "BILLBOARD 200", CADASTRADOS, info, "semanas");
    expect(r[0]).toMatchObject({ rotulo: "SA5M", valor: 6, detalhe: "3 obras" });
    expect(r[1]).toMatchObject({ rotulo: "Paul Carter", valor: 4 });
  });

  test("no Hot 100 as semanas vêm da corrida da música", () => {
    const linhasHot = [
      ...hot("TED - a", [["07/01/2026", 1], ["13/01/2026", 2], ["20/01/2026", 5]]),
      ...hot("TED - b", [["07/01/2026", 9]]),
    ];
    const r = rankingDePresenca(linhasHot, CHART_DO_ANO, CADASTRADOS, info, "semanas");
    expect(r[0]).toMatchObject({ rotulo: "TED", valor: 4, detalhe: "2 obras" });
  });

  test("não conta o banido nem a semana repetida", () => {
    const sujas = [
      ...alb("Jessica Johnson - Bad Behavior", 5, 1),
      ...alb("SA5M - Geisha", 2, 2),
      ...alb("SA5M - Geisha", 2, 2), // mesma (chart, data, pos): já contada
    ];
    const r = rankingDePresenca(sujas, "BILLBOARD 200", CADASTRADOS, info, "semanas");
    expect(r.map((i) => i.rotulo)).toEqual(["SA5M"]);
    expect(r[0]?.valor).toBe(2);
  });
});

describe("posição x volume", () => {
  // Por que existe: a escala de volume de uma semana varia até 49 vezes ao longo
  // do ano e a concentração do chart, 14 — somar unidades premia quem estourou
  // quando a régua era grande. A posição é comparável entre semanas.
  // Ver docs/wrapped/peso-da-semana.md.
  const regua: LinhaAno[] = [
    // "Cara": a semana em que o chart inteiro valia muito.
    { chart: "SPOTIFY", data: "11/02/2026", pos: 1, titulo: "TED - cara", valor: 499_000_000 },
    { chart: "SPOTIFY", data: "24/02/2026", pos: 1, titulo: "TED - cara", valor: 480_000_000 },
    // "Barata": nº 1 também, mas dentro do buraco de maio a julho.
    { chart: "SPOTIFY", data: "09/06/2026", pos: 1, titulo: "Raven - barata", valor: 13_000_000 },
    { chart: "SPOTIFY", data: "16/06/2026", pos: 1, titulo: "Raven - barata", valor: 12_000_000 },
    { chart: "SPOTIFY", data: "23/06/2026", pos: 1, titulo: "Raven - barata", valor: 11_000_000 },
    { chart: "SPOTIFY", data: "30/06/2026", pos: 1, titulo: "Raven - barata", valor: 10_000_000 },
  ];

  test("no volume, duas semanas em nº 1 valem mais que quatro", () => {
    const r = rankingDeObras(regua, "SPOTIFY", CADASTRADOS, info, {}, "volume");
    expect(r.map((i) => i.rotulo)).toEqual(["TED - cara", "Raven - barata"]);
    expect(r[0]?.valor).toBe(979_000_000);
  });

  test("na posição, quatro semanas em nº 1 valem mais que duas", () => {
    const r = rankingDeObras(regua, "SPOTIFY", CADASTRADOS, info, {}, "posicao");
    expect(r.map((i) => i.rotulo)).toEqual(["Raven - barata", "TED - cara"]);
    // O detalhe é o que a cerimônia anuncia, não o número de streams.
    expect(r[0]?.detalhe).toBe("4 sem., 4 no top 10, 4x nº1");
  });

  test("o artista segue a medida da categoria", () => {
    const porVolume = rankingDeArtistas(regua, "SPOTIFY", CADASTRADOS, info, {}, "volume");
    expect(porVolume[0]?.rotulo).toBe("TED");
    const porPosicao = rankingDeArtistas(regua, "SPOTIFY", CADASTRADOS, info, {}, "posicao");
    expect(porPosicao[0]?.rotulo).toBe("Raven");
  });

  test("a medida padrão de cada chart", () => {
    // O Hot 100 nunca teve volume comparável; o default dos demais é o
    // comportamento antigo, e quem decide é o catálogo de categorias.
    expect(medidaPadrao(CHART_DO_ANO)).toBe("posicao");
    expect(medidaPadrao("SPOTIFY")).toBe("volume");
    expect(medidaPadrao("BILLBOARD 200")).toBe("volume");
  });

  test("a corrida é guardada em todo chart, não só no Hot 100", () => {
    // Era o bloqueio: juntarObras só preenchia `corrida` no Hot 100, então
    // pedir "posicao" em qualquer outro chart devolvia zero.
    const r = rankingDeObras(regua, "SPOTIFY", CADASTRADOS, info, {}, "posicao");
    expect(r.every((i) => i.valor > 0)).toBe(true);
  });
});

describe("empate se decide pelo que a tela mostra, nunca pela letra do nome", () => {
  const semanas = (titulo: string, posicoes: number[], chart: LinhaAno["chart"]): LinhaAno[] =>
    posicoes.map((pos, i) => ({ chart, data: `${String(i + 1).padStart(2, "0")}/01/2026`, pos, titulo }));

  test("obra: quem ficou mais semanas em nº 1, depois no top 10", () => {
    // 100 + 20 = 60 + 60: mesmos pontos, e só uma das duas liderou.
    const linhas = [
      ...semanas("Alfa - a", [4, 5], CHART_DO_ANO),
      ...semanas("Zeta - z", [1, 30], CHART_DO_ANO),
    ];
    const r = rankingDeObras(linhas, CHART_DO_ANO, new Set(), new Map());
    expect(r.map((i) => [i.rotulo, i.valor])).toEqual([["Zeta - z", 120], ["Alfa - a", 120]]);
    expect(Object.keys(r[0]!).sort()).toEqual(["chave", "detalhe", "pos", "rotulo", "valor"]);
  });

  test("Catálogo do Billboard 200: com os mesmos álbuns, vale quem ficou mais semanas", () => {
    // Max Gorghan (5 álbuns, 66 semanas) saía à frente de Paul Carter (5, 233).
    const linhas = [
      ...semanas("Alfa - a", [10], "BILLBOARD 200"),
      ...semanas("Zeta - z", [20, 21, 22], "BILLBOARD 200"),
    ];
    const r = rankingDePresenca(linhas, "BILLBOARD 200", new Set(), new Map(), "obras");
    expect(r.map((i) => i.rotulo)).toEqual(["Zeta", "Alfa"]);
  });
});

describe("obra que mudou de nome no meio do ano conta uma vez", () => {
  // Erro de 25/12: "SLUT" e "SLUT!" viravam duas músicas, e a Dagny perdia o 2º
  // lugar do Apple Music para uma música que vendeu menos que as duas juntas.
  const titulos = (linhas: LinhaAno[]) => linhasValidas(linhas, CADASTRADOS).map((l) => l.titulo);

  test("o nome do artista repetido no título sai", () => {
    expect(nomeDaObra("Rayna - Rayna & Paul Carter - Kids Are Alright")).toBe("Rayna & Paul Carter - Kids Are Alright");
    expect(nomeDaObra("Marco - Marco - One Man Show")).toBe("Marco - One Man Show");
    // Quem se chama parecido, ou canta uma música com hífen, fica como está.
    expect(nomeDaObra("Rayna - Raynaldo - Azul")).toBe("Rayna - Raynaldo - Azul");
    expect(nomeDaObra("TED - Prize of the Year")).toBe("TED - Prize of the Year");
  });

  test("cada troca de nome conhecida cai no nome atual", () => {
    expect(nomeDaObra("TED - Solivagant")).toBe("TED - Solivagant: The Next Route");
    expect(nomeDaObra("Dagny - SLUT")).toBe("Dagny - SLUT!");
    expect(nomeDaObra("Skorpion & Solar - RIO")).toBe("Skorpion, SOLAR & Destiny - RIO");
    expect(nomeDaObra("Anníbal Páris - I Don’t Know Yet")).toBe("Anníbal Páris - I Don't Know Yet");
    expect(nomeDaObra("ACT PRINCIPAL - Lighthouse")).toBe("Amanda Brokne - Lighthouse");
    expect(nomeDaObra("Cowboy Fresh - Troublemaker")).toBe("Amanda Brokne - Troublemaker");
  });

  test("versão que esteve no chart junto com a outra continua separada", () => {
    for (const t of ["Dagny - JULY (MTV 00's Version)", "Alexxa Hills - villain", "Rayna - Teenage Rage (feat. Alexxa Hills)"])
      expect(nomeDaObra(t)).toBe(t);
  });

  test("as semanas dos dois nomes somam numa obra só", () => {
    const linhas = [
      ...vol("TED - Solivagant", [["03/03/2026", 5, 100]]),
      ...vol("TED - Solivagant: The Next Route", [["11/03/2026", 2, 250]]),
    ];
    expect(titulos(linhas)).toEqual(Array(2).fill("TED - Solivagant: The Next Route"));
    const r = rankingDeObras(linhas, "SPOTIFY", CADASTRADOS, info);
    expect(r.map((x) => [x.rotulo, x.valor])).toEqual([["TED - Solivagant: The Next Route", 350]]);
  });

  test("os dois nomes na mesma semana valem uma semana só, a melhor", () => {
    const linhas = [
      ...hot("Rayna - Boys", [["02/09/2026", 40]]),
      ...hot("Rayna - Rayna - Boys", [["02/09/2026", 12]]),
    ];
    expect(linhasValidas(linhas, CADASTRADOS).map((l) => l.pos)).toEqual([12]);
  });
});
