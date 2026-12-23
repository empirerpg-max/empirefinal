import { expect, mock, test } from "bun:test";
// Caso "Troublemaker" (22/12/2026) do começo ao fim: planilhas e D1 falsos com os valores reais das duas músicas.
// Uso: bun test scripts/musicas-trocadas.test.ts   (mock.module: roda isolado)
import { criarD1Sqlite } from "./charts-d1-sqlite";
import { CHARTS_D1_SCHEMA, corrigirMusicaNosCharts } from "../backend/src/services/chartsD1/repo";
import { MUSICAS_CREATE_STATEMENTS } from "../backend/src/services/musicasDbService";
const R = new URL("../backend/src/", import.meta.url).pathname;
const L = (n: number, c: Record<number, string>) => { const l = Array(n).fill(""); for (const k in c) l[+k] = c[k]; return l; };
const LETRA_AMANDA = "Eu te disse nas mensagens, liguei sem parar, te procurei a noite inteira. ".repeat(3);
const LETRA_COWBOY = "Nos aproximamos, fomos companheiros. Um sentimento era proibido. ".repeat(3);
const [PERO, TROUBLE, ERRADA] = ["Cowboy Fresh - Pero Tú", "Amanda Brokne - Troublemaker", "Cowboy Fresh - Troublemaker"];
const novas = () => ({
  Musicas: [
    L(31, { 7: "Nome da música", 25: "Código único" }),
    L(31, { 2: "audio-pero-tu", 4: LETRA_AMANDA, 5: "f", 6: "g", 7: ERRADA, 10: "Cowboy Fresh - DERBY", 13: "Cowboy Fresh", 14: "Marco", 23: "Sim", 25: "EMP001" }),
    L(31, { 1: "musica_1", 4: LETRA_AMANDA, 7: TROUBLE, 13: "Amanda Brokne", 25: "EMP002" }),
    // Renomeação que não chegou em EDIÇÃO CHARTS: sem prova, só alerta.
    L(31, { 4: "outra letra", 7: "Ana - Sol", 13: "Ana", 25: "EMP003" }),
    // Ruído que existe de verdade e não é problema: feat., acento, dupla no nome, artista abreviado.
    L(31, { 7: "TED - Buffy (feat. SA5M)", 13: "TED", 25: "EMP004" }),
    L(31, { 7: "TED x BREMM - Unica", 13: "TED", 25: "EMP005" }),
    // Código repetido (dívida antiga): não acusa.
    L(31, { 7: "Rox - A", 13: "Rox", 25: "EMP006" }), L(31, { 7: "Rox - B", 13: "Rox", 25: "EMP006" }),
  ],
  "EDIÇÃO CHARTS": [
    L(56, { 1: "MÚSICA" }), L(56, { 1: PERO, 7: "Cowboy Fresh", 8: "Marco" }), L(56, { 1: ERRADA, 7: "Amanda Brokne" }), L(56, { 1: "Ana - Track 1", 7: "Ana" }),
    L(56, { 1: "TED - buffy", 7: "TED" }), L(56, { 1: "TED x BREMM - Única", 7: "TED" }), L(56, { 1: "Zé - Z", 7: "Zé" }),
  ],
  Albuns: [L(13, {})],
  "INFOS MÚSICAS": [["MÚSICA"], [ERRADA]],
});
let abas: Record<string, string[][]> = novas();
const escritas: string[] = [];
const col = (l: string) => [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const ler = async (aba: string, i = "A1:ZZ20000") => { const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(i)!; return abas[aba].slice(+m[2] - 1, +m[4]).map((r) => r.slice(col(m[1]), col(m[3]) + 1)); };
const planilha = {
  readValues: ler, readValuesFresh: ler,
  updateValues: async (aba: string, i: string, v: string[][]) => { const m = /^([A-Z]+)(\d+)/.exec(i)!; v[0].forEach((x, k) => { abas[aba][+m[2] - 1][col(m[1]) + k] = x; }); escritas.push(`${aba}!${i}`); return true; },
};
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { ...real.googleSheetsService, principal: planilha, edicaoCharts: planilha, registrosCharts: planilha } }));
const logs: any[] = [];
const log = await import(R + "services/logSistemaService.ts");
mock.module(R + "services/logSistemaService.ts", () => ({ ...log, registrarLogSistema: async (l: any) => { logs.push(l); } }));

const db = criarD1Sqlite();
for (const s of [...CHARTS_D1_SCHEMA, ...MUSICAS_CREATE_STATEMENTS]) db.exec(s);
db.exec("CREATE TABLE bkp_musicas_20261117 (codigo_unico TEXT, titulo TEXT, letra TEXT)");
await db.prepare("INSERT INTO bkp_musicas_20261117 VALUES ('EMP001', ?, ?)").bind(PERO, LETRA_COWBOY).run();
await db.prepare("INSERT INTO musicas (chave, codigo_unico, titulo, artista, letra) VALUES (?, 'EMP001', ?, 'Cowboy Fresh', ?)").bind(`c:EMP001|${ERRADA}`, ERRADA, LETRA_AMANDA).run();
(globalThis as any).__CATALOGO_DB__ = db;
const linha = (chart: string, data: string, pos: number, t: string, valor: number, total: number | null, acum: number, art: string[], mov: (string | number | null)[]) =>
  db.prepare(`INSERT INTO chart_semana (chart,data,pos,titulo,titulo_norm,valor,valor_total,valor_acumulado,artistas,fonte_artistas,status,pos_anterior,peak,semanas,semanas_n1) VALUES (?,?,?,?,?,?,?,?,?,'catalogo',?,?,?,?,?)`)
    .bind(chart, data, pos, t, t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), valor, total, acum, JSON.stringify(art), ...mov).run();
// Os valores reais da produção (22/12).
const A = ["Amanda Brokne"], C = ["Cowboy Fresh", "Marco"];
await linha("APPLE MUSIC", "2026-11-04", 33, TROUBLE, 1562080, 1562080, 1562080, A, ["NEW", null, 33, 1, 0]);
await linha("APPLE MUSIC", "2026-11-11", 29, TROUBLE, 1266326, 2828406, 2828406, A, ["↑", 33, 29, 2, 0]);
await linha("APPLE MUSIC", "2026-11-18", 33, TROUBLE, 1477690, 4306096, 4306096, A, ["↓", 29, 29, 3, 0]);
await linha("APPLE MUSIC", "2026-11-25", 46, ERRADA, 1272472, 5578568, 5578568, C, ["NEW", null, 46, 1, 0]);
await linha("APPLE MUSIC", "2026-12-02", 43, ERRADA, 1273287, 6851854, 6851854, C, ["↑", 46, 43, 2, 0]);
await linha("APPLE MUSIC", "2026-12-02", 1, "Bia - Outra", 9, 9, 9, ["Bia"], ["NEW", null, 1, 1, 1]);
await linha("BILLBOARD HOT 100", "2026-11-11", 88, TROUBLE, 3, null, 3, A, ["NEW", null, 88, 1, 0]);
await linha("BILLBOARD HOT 100", "2026-11-18", 98, TROUBLE, 4, null, 7, A, ["↓", 88, 88, 2, 0]);
await linha("BILLBOARD HOT 100", "2026-12-16", 21, ERRADA, 188, null, 188, C, ["NEW", null, 21, 1, 0]);
await linha("BILLBOARD HOT 100", "2026-11-25", 78, PERO, 5, null, 5, C, ["NEW", null, 78, 1, 0]);
await linha("BILLBOARD HOT 100", "2026-12-16", 61, PERO, 6, null, 11, ["Cowboy Fresh"], ["↑", 78, 61, 2, 0]);
await db.prepare("INSERT INTO chart_artista_musica (artista_key,chart,titulo_norm,titulo,peak,semanas_n1,run) VALUES ('MARCO','APPLE MUSIC','cowboy fresh - troublemaker',?,43,0,'46 - 43')").bind(ERRADA).run();

const { conferirMusicasTrocadas, repararMusicasTrocadas, adminConferirMusicasTrocadasController } = await import(R + "controllers/adminConferirMusicasTrocadasController.ts");
const q = async (sql: string) => (await db.prepare(sql).all<any>()).results;

test("acha as duas linhas do caso com prova, o divergente só como alerta, e nada do ruído", async () => {
  expect((await conferirMusicasTrocadas()).map((c: any) => [c.codigo, c.onde, c.tituloCerto])).toEqual([
    ["EMP001", "musicas", PERO], ["EMP002", "charts", TROUBLE], ["EMP003", "indefinido", ""],
  ]);
});
test("título igual ao de outra música, mas com letra própria: não é prova, não conserta", async () => {
  abas.Musicas[1][4] = LETRA_COWBOY;
  expect((await conferirMusicasTrocadas())[0]).toMatchObject({ codigo: "EMP001", onde: "indefinido", tituloCerto: "" });
  abas.Musicas[1][4] = LETRA_AMANDA;
});
test("consertar pela rota exige administração; conferir não grava nada", async () => {
  const r = await adminConferirMusicasTrocadasController(new Request("http://x/api/gestao/admin/conferir-musicas-trocadas?reparar=1"));
  expect(r.status).toBe(403);
  expect(escritas).toEqual([]);
});
test("conserto: Pero Tú volta com a letra dela, Troublemaker volta para a Amanda nos charts, e rodar de novo não faz nada", async () => {
  const feitos = await repararMusicasTrocadas(await conferirMusicasTrocadas());
  expect(feitos.map((f: any) => [f.codigo, f.ok])).toEqual([["EMP001", true], ["EMP002", true]]);
  expect(escritas).toEqual(["Musicas!E2:H2", "INFOS MÚSICAS!A2", "EDIÇÃO CHARTS!B3"]);
  expect(abas.Musicas[1].slice(2, 8)).toEqual(["audio-pero-tu", "", LETRA_COWBOY, "f", "g", PERO]);
  expect(abas["EDIÇÃO CHARTS"][2][1]).toBe(TROUBLE);
  expect(await q("SELECT chave, titulo, letra FROM musicas")).toEqual([{ chave: `c:EMP001|${PERO}`, titulo: PERO, letra: LETRA_COWBOY.trim() }]);

  expect(await q("SELECT count(*) n FROM chart_semana WHERE titulo_norm = 'cowboy fresh - troublemaker'")).toEqual([{ n: 0 }]);
  const mov = (chart: string, t: string) => q(`SELECT data, status, pos_anterior a, peak p, semanas s, valor_acumulado v, artistas FROM chart_semana WHERE chart='${chart}' AND titulo_norm='${t}' ORDER BY data`);
  expect((await mov("APPLE MUSIC", "amanda brokne - troublemaker")).slice(3)).toEqual([
    { data: "2026-11-25", status: "↓", a: 33, p: 29, s: 4, v: 5578568, artistas: '["Amanda Brokne"]' },
    { data: "2026-12-02", status: "↑", a: 46, p: 29, s: 5, v: 6851854, artistas: '["Amanda Brokne"]' },
  ]);
  expect((await mov("BILLBOARD HOT 100", "amanda brokne - troublemaker"))[2]).toMatchObject({ p: 21, s: 3, v: 195 });
  expect((await mov("BILLBOARD HOT 100", "cowboy fresh - pero tu"))[1]).toMatchObject({ s: 2, v: 11, artistas: '["Cowboy Fresh","Marco"]' });
  expect(await q("SELECT artista_key k, run FROM chart_artista_musica WHERE chart='APPLE MUSIC' AND titulo_norm LIKE '%troublemaker'")).toEqual([{ k: "AMANDA BROKNE", run: "33 - 29 - 33 - 46 - 43" }]);
  expect(await q("SELECT artista_key k, run FROM chart_artista_musica WHERE artista_key='MARCO'")).toEqual([{ k: "MARCO", run: "78 - 61" }]);
  expect(await q("SELECT status, peak FROM chart_semana WHERE titulo = 'Bia - Outra'")).toEqual([{ status: "NEW", peak: 1 }]);
  expect(logs.at(-1).categoria).toBe("Ação concluída");

  const antes = escritas.length;
  expect((await conferirMusicasTrocadas()).map((c: any) => c.codigo)).toEqual(["EMP003"]);
  expect(await repararMusicasTrocadas(await conferirMusicasTrocadas())).toEqual([]);
  expect(escritas.length).toBe(antes);
});
test("as duas músicas na mesma semana do chart = não são a mesma: não mexe", async () => {
  expect(await corrigirMusicaNosCharts(db, { antigos: [PERO], novo: TROUBLE, artistas: A })).toBe(0);
});
