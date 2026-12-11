import { test, expect, beforeEach, mock } from "bun:test";
// Resumo do Fórum (/api/forum/resumo): montagem pura + controller com D1 falso
// (sqlite real: recusa tabela/coluna inexistente) e planilha trocada por contador.
// Uso: scripts/rodar-testes-isolados.sh scripts/forum-resumo.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";

const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

const { montarResumo, limparCacheResumoParaTeste, INTERVALO_MS, intervaloPara, comentariosLidosDoD1 } = await import(R + "services/forumResumo.ts");
const G = await import(R + "services/googleSheetsService.ts");
const { getForumResumoController, invalidarCacheComentariosForum } = await import(R + "controllers/forumController.ts");

const AGORA = Date.UTC(2026, 11, 5, 15, 0, 0); // 05/12/2026 12:00 em Brasília
const c = (tipo: string, topicId: string, jogador: string, comentario: string, data: string) => ({
  tipo, topicId, jogador, comentario, data,
});

test("montarResumo: total, total7d, último por data, trecho sem tags e cortado em 80", () => {
  const longo = "<p>" + "a".repeat(100) + "</p>";
  const r = montarResumo(
    [
      c("musica", "Musica_1", "Ana", "<b>oi</b> mundo", "01/12/2026 10:00:00"),
      c("musica", "musica_1", "Bia", longo, "04/12/2026, 09:30:00"),
      c("musica", "musica_1", "Caio", "velho", "20/11/2026 10:00:00"),
      c("video", "musica_1", "Dani", "outro tipo", "04/12/2026 10:00:00"),
    ],
    AGORA,
  );
  expect(Object.keys(r).sort()).toEqual(["musica:musica_1", "video:musica_1"]);
  const m = r["musica:musica_1"];
  expect(m.total).toBe(3);
  expect(m.total7d).toBe(2);
  expect(m.ultimoAutor).toBe("Bia");
  expect(m.ultimoTrecho).toBe("a".repeat(80));
  expect(m.ultimoEm).toBe("2026-12-04T12:30:00.000Z");
  expect(r["video:musica_1"].total).toBe(1);
});

test("montarResumo: o último vem da data, não da ordem; linha sem tópico é ignorada", () => {
  const r = montarResumo(
    [c("album", "a1", "Zé", "novo", "05/12/2026 10:00:00"), c("album", "a1", "Lu", "antigo", "01/11/2026 10:00:00"), c("album", " ", "X", "x", "")],
    AGORA,
  );
  expect(r["album:a1"].ultimoAutor).toBe("Zé");
  expect(Object.keys(r)).toEqual(["album:a1"]);
});

test("montarResumo: a nota de música/álbum nunca entra (nem como campo, nem no texto do resumo)", () => {
  // O comentário processado nem carrega a nota (coluna de reações/nota fica fora); o resumo só tem 5 campos.
  const r = montarResumo([{ ...c("musica", "m1", "Ana", "gostei", "05/12/2026 10:00:00"), nota: "9", rating: 9 } as any], AGORA);
  expect(Object.keys(r["musica:m1"]).sort()).toEqual(["total", "total7d", "ultimoAutor", "ultimoEm", "ultimoTrecho"]);
  expect(JSON.stringify(r)).not.toMatch(/nota|rating|"9"/);
});

// ---- controller ----
let sqlite: any;
let leituras: string[] = [];
let planilhaFalha = false;
const linhasMV: string[][] = [
  ["ID do tópico", "id", "jogador", "comentario", "data", "rx", "pai"],
  ["v1", "j1", "Ana", "<i>oi</i>", "05/12/2026 10:00:00", "", ""],
  ["v1", "j2", "Bia", "segundo", "05/12/2026 11:00:00", "", ""],
];
const linhasMusica: string[][] = [
  ["ID do tópico", "id", "jogador", "comentario", "rx", "data", "pai"],
  ["m1", "j1", "Ana", "ótima", "", "01/12/2026 10:00:00", ""],
];

beforeEach(() => {
  sqlite = instalarFakeD1();
  leituras = [];
  planilhaFalha = false;
  limparCacheResumoParaTeste();
  invalidarCacheComentariosForum();
  (G.googleSheetsService.principal as any).readValues = async (aba: string) => {
    leituras.push(aba);
    if (planilhaFalha) return [];
    if (aba === "Comentarios_MV") return linhasMV;
    if (aba === "Comentarios_Musicas") return linhasMusica;
    return [["cab"]];
  };
  (G.googleSheetsService.usuarios as any).readValues = async () => [["id", "foto_do_perfil"]];
});

const chamar = async (agoraMs?: number) => {
  if (agoraMs) {
    const real = Date.now;
    Date.now = () => agoraMs;
    try { return await getForumResumoController(); } finally { Date.now = real; }
  }
  return getForumResumoController();
};
const lidasMV = () => leituras.filter((a) => a === "Comentarios_MV").length;

test("controller: 1ª chamada cria a tabela, reconstrói e grava; resposta com Cache-Control 60", async () => {
  const res = await getForumResumoController();
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toContain("max-age=60");
  const j = await res.json();
  expect(j.success).toBe(true);
  expect(j.data["video:v1"].total).toBe(2);
  expect(j.data["video:v1"].ultimoAutor).toBe("Bia");
  expect(j.data["musica:m1"].total).toBe(1);
  const linha = sqlite.query("SELECT json, gerado_em, gerando_ate FROM forum_resumo WHERE id = 1").get();
  expect(JSON.parse(linha.json)["video:v1"].total).toBe(2);
  expect(linha.gerando_ate).toBe(0);
});

test("controller: 2ª chamada dentro de 10 min não lê a planilha", async () => {
  await getForumResumoController();
  const antes = leituras.length;
  limparCacheResumoParaTeste(); // outro isolate: sem cache em memória, só a linha do D1
  const j = await (await getForumResumoController()).json();
  expect(j.success).toBe(true);
  expect(j.data["video:v1"].total).toBe(2);
  expect(leituras.length).toBe(antes);
});

test("controller: cache em memória de 60 s nem consulta o D1", async () => {
  await getForumResumoController();
  sqlite.exec("DROP TABLE forum_resumo");
  const res = await getForumResumoController();
  expect((await res.json()).success).toBe(true);
});

test("controller: duas chamadas simultâneas vencidas → 1 reconstrução (mesmo isolate e entre isolates)", async () => {
  const [a, b] = await Promise.all([getForumResumoController(), getForumResumoController()]);
  expect((await a.json()).success && (await b.json()).success).toBe(true);
  expect(lidasMV()).toBe(1);
  // Entre isolates: a trava no D1 deixa só um reconstruir.
  sqlite.exec("UPDATE forum_resumo SET gerado_em = 0, gerando_ate = 0");
  limparCacheResumoParaTeste();
  const antes = lidasMV();
  const { obterResumoForum } = await import(R + "services/forumResumo.ts");
  const carregar = async () => { leituras.push("Comentarios_MV"); await new Promise((r) => setTimeout(r, 20)); return []; };
  const g = globalThis as any;
  const p1 = obterResumoForum(carregar, Date.now());
  // segundo "isolate": zera a promessa em andamento e o cache, mas a trava do D1 continua
  limparCacheResumoParaTeste();
  const p2 = obterResumoForum(carregar, Date.now());
  await Promise.all([p1, p2]);
  expect(lidasMV() - antes).toBe(1);
  void g;
});

test("controller: vencido há mais de 10 min reconstrói uma vez", async () => {
  await getForumResumoController();
  sqlite.exec(`UPDATE forum_resumo SET gerado_em = ${Date.now() - INTERVALO_MS - 1000}`);
  limparCacheResumoParaTeste();
  invalidarCacheComentariosForum();
  linhasMV.push(["v1", "j3", "Caio", "terceiro", "05/12/2026 12:00:00", "", ""]);
  const j = await (await getForumResumoController()).json();
  linhasMV.pop();
  expect(j.data["video:v1"].total).toBe(3);
  expect(lidasMV()).toBe(2);
});

test("controller: planilha falhando mantém o JSON anterior com success true", async () => {
  await getForumResumoController();
  sqlite.exec(`UPDATE forum_resumo SET gerado_em = ${Date.now() - INTERVALO_MS - 1000}`);
  limparCacheResumoParaTeste();
  invalidarCacheComentariosForum();
  planilhaFalha = true; // leituras devolvem [] (como o .catch(() => []) do código real)
  const j = await (await getForumResumoController()).json();
  expect(j.success).toBe(true);
  expect(j.data["video:v1"].total).toBe(2);
  // planilha que LANÇA também mantém o anterior
  sqlite.exec(`UPDATE forum_resumo SET gerado_em = ${Date.now() - INTERVALO_MS - 1000}, gerando_ate = 0`);
  limparCacheResumoParaTeste();
  invalidarCacheComentariosForum();
  (G.googleSheetsService.principal as any).readValues = async () => { throw new Error("quota"); };
  (G.googleSheetsService.usuarios as any).readValues = async () => { throw new Error("quota"); };
  const j2 = await (await getForumResumoController()).json();
  expect(j2.success).toBe(true);
  expect(j2.data["video:v1"].total).toBe(2);
});

test("controller: D1 fora → success false, 503, sem quebrar", async () => {
  (globalThis as any).__CATALOGO_DB__ = undefined;
  const res = await getForumResumoController();
  expect(res.status).toBe(503);
  expect((await res.json()).success).toBe(false);
});

test("o simulador recusa tabela/coluna inexistente (garantia do próprio teste)", () => {
  expect(() => sqlite.query("SELECT json FROM tabela_que_nao_existe").all()).toThrow();
  sqlite.exec("CREATE TABLE forum_resumo (id INTEGER PRIMARY KEY, json TEXT)");
  expect(() => sqlite.query("SELECT coluna_fantasma FROM forum_resumo").all()).toThrow();
});

test("intervaloPara: cresce com os comentários de vídeo para a conta do dia nunca passar de 150 mil linhas", () => {
  expect(intervaloPara(0)).toBe(INTERVALO_MS);
  expect(intervaloPara(1000)).toBe(INTERVALO_MS);
  for (const n of [1100, 3000, 10_000, 50_000]) {
    const ms = intervaloPara(n);
    expect(ms).toBeGreaterThan(INTERVALO_MS);
    expect(Math.floor((24 * 3600_000) / ms) * (n + 5)).toBeLessThanOrEqual(150_000);
  }
  expect(intervaloPara(10_000_000)).toBe(24 * 3600_000);
});

test("comentariosLidosDoD1 soma só as chaves dos tipos que vêm do D1", () => {
  const r = { "video:a": { total: 3 }, "video:b": { total: 2 }, "musica:a": { total: 9 } } as never;
  expect(comentariosLidosDoD1(r)).toBe(5);
  // Com a aba de música também "D1 primeiro", a conta do dia passa a incluí-la.
  expect(comentariosLidosDoD1(r, ["video", "musica"])).toBe(14);
  expect(comentariosLidosDoD1(r, [])).toBe(0);
});
