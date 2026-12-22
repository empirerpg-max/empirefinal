import { test, expect, describe } from "bun:test";
// Renomear música (20/12/2026): tudo o que guarda o título como texto troca
// junto, sem música repetida no D1 e sem a música "estrear de novo" no chart.
// Uso: bun test scripts/renomear-musica.test.ts
import {
  albumEhDaFaixa,
  albunsDaFaixa,
  linhaEdicaoChartsDaMusica,
  linhaInfosParaRenomear,
  renomearMusicaNosChartsD1,
  renomearNaListaDeNomes,
  statementsRenomearMusicaD1,
  tituloAntigoCompartilhado,
  titulosAntigosDistintos,
} from "../backend/src/services/renomearMusica";
import { MUSICAS_CREATE_STATEMENTS, buildMusicaUpsertStatement } from "../backend/src/services/musicasDbService";
import { ingerirSemana } from "../backend/src/services/chartsD1/repo";
import { CHARTS } from "../backend/src/services/chartsD1/tipos";
import { criarD1Sqlite } from "./charts-d1-sqlite";

describe("regras puras", () => {
  test("títulos antigos: sem vazio, sem repetir, sem o novo", () => {
    expect(titulosAntigosDistintos(["Ana - Track 1", " ana - track 1 ", "", null, "Ana - Nome"], "Ana - Nome")).toEqual(["Ana - Track 1"]);
    expect(titulosAntigosDistintos(["Ana - Nome"], "Ana - Nome")).toEqual([]);
  });

  test("nome original do clipe: troca só o item inteiro, nunca substring", () => {
    expect(renomearNaListaDeNomes("Ana - Track 1", ["Ana - Track 1"], "Ana - Sol")).toBe("Ana - Sol");
    // "Track 1" não pode casar "Track 10"
    expect(renomearNaListaDeNomes("Ana - Track 10", ["Ana - Track 1"], "Ana - Sol")).toBeNull();
    expect(renomearNaListaDeNomes("Ana - Track 10; ana - track 1", ["Ana - Track 1"], "Ana - Sol")).toBe("Ana - Track 10; Ana - Sol");
    // não deixa o nome novo repetido
    expect(renomearNaListaDeNomes("Ana - Sol; Ana - Track 1", ["Ana - Track 1"], "Ana - Sol")).toBe("Ana - Sol");
    expect(renomearNaListaDeNomes("", ["Ana - Track 1"], "Ana - Sol")).toBeNull();
  });

  test("INFOS MÚSICAS: renomeia a linha do nome velho; nunca cria duas com o mesmo nome", () => {
    const col = [["MÚSICA"], ["Ana - Track 10"], ["Ana - Track 1"]];
    expect(linhaInfosParaRenomear(col, ["Ana - Track 1"], "Ana - Sol")).toBe(3);
    expect(linhaInfosParaRenomear([...col, ["Ana - Sol"]], ["Ana - Track 1"], "Ana - Sol")).toBeNull();
    expect(linhaInfosParaRenomear([["MÚSICA"], ["Ana - Track 10"]], ["Ana - Track 1"], "Ana - Sol")).toBeNull();
  });

  test("EDIÇÃO CHARTS: código primeiro (BD ou o da fórmula), título só se for de uma música só", () => {
    const linha = (b: string, bd = "") => { const r = Array(56).fill(""); r[1] = b; r[55] = bd; return r; };
    const rows = [linha("Música", "Código único"), linha("Ana - Track 1", "EMP001"), linha("Ana - Track 1", "EMP002"), linha("Bia - X")];
    expect(linhaEdicaoChartsDaMusica(rows, "EMP002", ["Ana - Track 1"])).toBe(3);
    // BD vazio: o código da linha é o da fórmula ("EMP" & linha-1)
    expect(linhaEdicaoChartsDaMusica(rows, "EMP003", [])).toBe(4);
    // sem código: duas "Track 1" → ambíguo, não escolhe nenhuma
    expect(linhaEdicaoChartsDaMusica(rows, "", ["Ana - Track 1"])).toBeNull();
    expect(linhaEdicaoChartsDaMusica(rows, "", ["Bia - X"])).toBe(4);
  });

  test("título compartilhado: outra linha com o mesmo nome antigo", () => {
    const h = [["Nome"], ["Ana - Track 1"], ["Ana - Track 1"], ["Ana - Track 10"]];
    expect(tituloAntigoCompartilhado(h, 2, ["Ana - Track 1"])).toBe(true);
    expect(tituloAntigoCompartilhado(h, 4, ["Ana - Track 10"])).toBe(false);
  });

  test("álbuns da faixa: com ou sem o artista na frente", () => {
    const linha = Array(31).fill("");
    linha[10] = "Ana - Primeiro";
    linha[26] = "Segundo";
    const albuns = albunsDaFaixa(linha);
    expect(albumEhDaFaixa("Ana - Primeiro", albuns)).toBe(true);
    expect(albumEhDaFaixa("Ana - Segundo", albuns)).toBe(true);
    expect(albumEhDaFaixa("Ana - Terceiro", albuns)).toBe(false);
    expect(albunsDaFaixa(Array(31).fill("")).size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// D1 `musicas`: faixa pendente (chave com o título) renomeada e depois publicada
// ---------------------------------------------------------------------------
async function bancoMusicas() {
  const db = criarD1Sqlite();
  for (const sql of MUSICAS_CREATE_STATEMENTS) db.exec(sql);
  return db;
}
const faixa = (titulo: string, extra: Record<string, unknown> = {}) => ({
  codigoUnico: "EMP500", titulo, artista: "Ana", album: "Ana - Primeiro", pendente: true, ...extra,
});
const linhas = async (db: Awaited<ReturnType<typeof bancoMusicas>>) =>
  (await db.prepare("SELECT chave, titulo, id_topico, pendente FROM musicas ORDER BY chave").all<any>()).results;

describe("D1 musicas", () => {
  test("pendente renomeada: uma linha só, com a chave nova; publicar depois continua uma linha só", async () => {
    const db = await bancoMusicas();
    await buildMusicaUpsertStatement(db, faixa("Ana - Track 1")).run();

    await db.batch(statementsRenomearMusicaD1(db, { idTopico: null, codigoUnico: "EMP500", antigos: ["Ana - Track 1"], novo: "Ana - Sol" }));
    await buildMusicaUpsertStatement(db, faixa("Ana - Sol")).run(); // o upsert do editor
    expect(await linhas(db)).toEqual([{ chave: "c:EMP500|Ana - Sol", titulo: "Ana - Sol", id_topico: null, pendente: 1 }]);

    // Publicar: chega com tópico; o gatilho promove a linha pendente (pelo título NOVO)
    await buildMusicaUpsertStatement(db, faixa("Ana - Sol", { idTopico: "musica_1_ab", pendente: false })).run();
    expect(await linhas(db)).toEqual([{ chave: "t:musica_1_ab", titulo: "Ana - Sol", id_topico: "musica_1_ab", pendente: 0 }]);
  });

  test("sem a troca de chave (como era antes) a música ficava repetida", async () => {
    const db = await bancoMusicas();
    await buildMusicaUpsertStatement(db, faixa("Ana - Track 1")).run();
    await buildMusicaUpsertStatement(db, faixa("Ana - Sol")).run();
    expect((await linhas(db)).length).toBe(2);
  });

  test("sobra de renomeação antiga (linha com a chave nova já existe) é substituída", async () => {
    const db = await bancoMusicas();
    await buildMusicaUpsertStatement(db, faixa("Ana - Track 1")).run();
    await buildMusicaUpsertStatement(db, faixa("Ana - Sol")).run();
    await db.batch(statementsRenomearMusicaD1(db, { idTopico: null, codigoUnico: "EMP500", antigos: ["Ana - Track 1"], novo: "Ana - Sol" }));
    expect((await linhas(db)).map((l: any) => l.chave)).toEqual(["c:EMP500|Ana - Sol"]);
  });

  test("com tópico a chave não depende do título: nada a trocar", async () => {
    const db = await bancoMusicas();
    expect(statementsRenomearMusicaD1(db, { idTopico: "musica_1_ab", codigoUnico: "EMP500", antigos: ["Ana - Track 1"], novo: "Ana - Sol" })).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Charts no D1: o histórico segue a música pro nome novo
// ---------------------------------------------------------------------------
// 5 charts × 20 posições; na posição 1 "Ana - Track 1", na 10 "Ana - Track 10".
const semana = (dataBr: string, nomeDaPos1: string): string[][] =>
  CHARTS.flatMap((chart) =>
    Array.from({ length: 20 }, (_, i) => {
      const pos = i + 1;
      const titulo = pos === 1 ? nomeDaPos1 : pos === 10 ? "Ana - Track 10" : `Outro ${pos} - Faixa ${pos}`;
      const artista = pos === 1 || pos === 10 ? "Ana" : `Outro ${pos}`;
      return [chart, dataBr, String(pos), titulo, String(1000 - i), "", "", artista, "", "", "", ""];
    }),
  );

describe("charts D1", () => {
  test("renomeada continua a run: semanas, pico e Hall of Fame no nome novo; Track 10 intacta", async () => {
    const db = criarD1Sqlite();
    expect((await ingerirSemana(db, { linhas: semana("04/11/2026", "Ana - Track 1") })).ok).toBe(true);
    expect((await ingerirSemana(db, { linhas: semana("11/11/2026", "Ana - Track 1") })).ok).toBe(true);

    expect(await renomearMusicaNosChartsD1(db, ["Ana - Track 1"], "Ana - Sol")).toBe(10); // 5 charts × 2 semanas

    // semana seguinte já vem da planilha com o nome novo
    expect((await ingerirSemana(db, { linhas: semana("18/11/2026", "Ana - Sol") })).ok).toBe(true);
    const r = await db.prepare("SELECT status, semanas, peak FROM chart_semana WHERE chart='SPOTIFY' AND data='2026-11-18' AND pos=1").all<any>();
    expect(r.results[0].semanas).toBe(3);
    expect(r.results[0].status).not.toMatch(/NEW|ESTREIA/i);

    const velhas = await db.prepare("SELECT COUNT(*) c FROM chart_semana WHERE titulo_norm = 'ana - track 1'").all<any>();
    expect(velhas.results[0].c).toBe(0);
    const track10 = await db.prepare("SELECT COUNT(*) c FROM chart_semana WHERE titulo_norm = 'ana - track 10'").all<any>();
    expect(track10.results[0].c).toBe(15);

    const hof = await db.prepare("SELECT titulo_norm, run FROM chart_artista_musica WHERE artista_key = 'ANA' AND chart = 'SPOTIFY' ORDER BY titulo_norm").all<any>();
    expect(hof.results).toEqual([
      { titulo_norm: "ana - sol", run: "1 - 1 - 1" },
      { titulo_norm: "ana - track 10", run: "10 - 10 - 10" },
    ]);
  });

  test("renomear de novo, ou para o mesmo nome, não estraga nada", async () => {
    const db = criarD1Sqlite();
    await ingerirSemana(db, { linhas: semana("04/11/2026", "Ana - Track 1") });
    expect(await renomearMusicaNosChartsD1(db, ["Ana - Track 1"], "ana - track 1")).toBe(0);
    expect(await renomearMusicaNosChartsD1(db, ["Ana - Nunca Entrou"], "Ana - Sol")).toBe(0);
    expect(await renomearMusicaNosChartsD1(db, ["Ana - Track 1"], "Ana - Sol")).toBe(5);
    expect(await renomearMusicaNosChartsD1(db, ["Ana - Sol"], "Ana - Lua")).toBe(5);
    const hof = await db.prepare("SELECT titulo_norm FROM chart_artista_musica WHERE artista_key = 'ANA' AND chart = 'SPOTIFY' ORDER BY titulo_norm").all<any>();
    expect(hof.results.map((h: any) => h.titulo_norm)).toEqual(["ana - lua", "ana - track 10"]);
  });
});

// ---------------------------------------------------------------------------
// Prazo: título só muda na primeira semana do lançamento (20/12/2026)
// ---------------------------------------------------------------------------
import { podeTrocarTitulo, textoPrazoTituloEncerrado, ultimoDiaParaTrocarTitulo } from "../src/lib/lancamento/prazoTitulo";

describe("prazo do título", () => {
  // 20/12/2026 às 01:00 em Brasília = 04:00 UTC (ainda dia 20 lá, mesmo sendo 20 em UTC também)
  const agora = Date.UTC(2026, 11, 20, 4, 0);
  test("dia do lançamento e os 6 seguintes podem; o 7º não", () => {
    expect(podeTrocarTitulo("20/12/2026", agora)).toBe(true);
    expect(podeTrocarTitulo("15/12/2026", agora)).toBe(true); // 5 dias depois
    expect(podeTrocarTitulo("14/12/2026", agora)).toBe(true); // 6 dias depois: último dia
    expect(podeTrocarTitulo("13/12/2026", agora)).toBe(false);
    expect(podeTrocarTitulo("01/01/2026", agora)).toBe(false);
  });
  test("conta o dia em Brasília, não em UTC", () => {
    // 21/12 às 01:00 UTC ainda é 20/12 em Brasília: 14/12 continua no prazo
    expect(podeTrocarTitulo("14/12/2026", Date.UTC(2026, 11, 21, 1, 0))).toBe(true);
    expect(podeTrocarTitulo("14/12/2026", Date.UTC(2026, 11, 21, 3, 0))).toBe(false);
  });
  test("sem data legível ou com lançamento agendado, não bloqueia", () => {
    expect(podeTrocarTitulo("", agora)).toBe(true);
    expect(podeTrocarTitulo(undefined, agora)).toBe(true);
    expect(podeTrocarTitulo("31/02/2026", agora)).toBe(true);
    expect(podeTrocarTitulo("25/12/2026", agora)).toBe(true);
  });
  test("aviso diz até quando foi", () => {
    expect(ultimoDiaParaTrocarTitulo("13/12/2026")).toBe("19/12");
    expect(textoPrazoTituloEncerrado("13/12/2026")).toBe("O título só pode ser trocado na primeira semana do lançamento (foi até 19/12).");
  });
});
