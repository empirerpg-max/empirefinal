import { test, expect, beforeEach, mock } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
import { erroDeLinhaChatTv } from "../backend/src/services/chatTvInsert";
// Rotas e aviso no chat das enquetes da Empire TV.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-enquetes-rotas.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const realG = await import(R + "services/googleSheetsService.ts");
let agenda: string[][] = [];
let appends: Array<{ aba: string; rows: unknown[][]; range: string }> = [];
let appendFalha = false;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  appendRows: async (_k: string, aba: string, rows: unknown[][], range: string) => {
    if (appendFalha) throw new Error("planilha fora");
    appends.push({ aba, rows, range });
  },
  googleSheetsService: {
    ...realG.googleSheetsService,
    agendaTV: {
      readValues: async (aba: string) => (aba === "Agenda_TV" ? agenda : aba === "Regras" ? [["TIPO", "Label", "Faixa"]] : []),
      appendRow: async () => 2,
    },
    registrosCharts: { readValues: async () => [], updateValues: async () => {} },
  },
}));
mock.module(R + "services/prestigioService.ts", () => ({ somarPrestigio: async () => {} }));
let token: string | null = "tok";
let admin = true;
let sessao: { id: string; usuario: string } | null = { id: "j1", usuario: "Ana" };
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => sessao,
  extractBearerToken: () => token,
  requestProvesAdmin: async () => admin,
}));

const C = await import(R + "controllers/tvController.ts");
const E = await import(R + "services/tvEnquetes.ts");

process.env.SUPABASE_URL = "http://supa";
process.env.SUPABASE_SERVICE_ROLE_KEY = "k";
let inserts: Array<{ url: string; headers: any; body: any }> = [];
let supaFalha = false;
globalThis.fetch = (async (url: string, init?: any) => {
  if (init?.method === "POST") {
    // Como o PostgREST: coluna inexistente ou sem user_name é recusada (o I1 passou batido por aqui).
    const erroLinha = erroDeLinhaChatTv(JSON.parse(init.body));
    if (erroLinha) return new Response(JSON.stringify({ message: erroLinha }), { status: 400 });
    inserts.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (supaFalha) throw new Error("supabase fora");
    return new Response("", { status: 201 });
  }
  return new Response("[]", { status: 200 });
}) as unknown as typeof fetch;

let sqls: string[] = [];
let n = 0;
function nova() {
  instalarFakeD1();
  const db = (globalThis as any).__CATALOGO_DB__;
  const prep = db.prepare;
  db.prepare = (s: string) => {
    sqls.push(s);
    return prep(s);
  };
  return db;
}
const req = (path: string, metodo: string, corpo?: unknown) =>
  new Request("http://x" + path, { method: metodo, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
const criar = (extra: Record<string, unknown> = {}, prog?: string) =>
  C.criarEnqueteChatController(
    req("/api/tv/enquetes", "POST", { programa_id: prog ?? "p" + n, pergunta: "Qual?", tipo: "unica", opcoes: ["A", "B"], ...extra }),
  );
const lerVotos = () => sqls.filter((s) => s.includes("FROM tv_enquete_voto")).length;

beforeEach(() => {
  n++;
  nova();
  sqls = [];
  appends = [];
  inserts = [];
  appendFalha = false;
  supaFalha = false;
  token = "tok";
  admin = true;
  sessao = { id: "j1", usuario: "Ana" };
  delete (globalThis as any).__FLAGS_KV__;
});

test("criar: 401 sem token, 403 sem admin, 400 inválida, 503 sem banco", async () => {
  token = null;
  expect((await criar()).status).toBe(401);
  token = "tok";
  admin = false;
  expect((await criar()).status).toBe(403);
  admin = true;
  const r = await criar({ opcoes: ["A"] });
  expect(r.status).toBe(400);
  expect((await r.json()).erro).toContain("2 a 10");
  expect(inserts.length).toBe(0);
  (globalThis as any).__CATALOGO_DB__ = undefined;
  expect((await criar()).status).toBe(503);
});

test("criar: devolve id e insere ENQ:: no chat como Empire TV", async () => {
  const r = await criar();
  const j = await r.json();
  expect(r.status).toBe(200);
  expect(j.ok).toBe(true);
  expect(inserts.length).toBe(1);
  expect(inserts[0].url).toBe("http://supa/rest/v1/tv_chat_messages");
  expect(inserts[0].headers.Prefer).toBe("return=minimal");
  // Fase 1d: o aviso vai para a chave fixa da sala (o chat é um só).
  expect(inserts[0].body).toEqual({ programa_id: "sala-empire-tv", user_name: "Empire TV", user_id: "empire-tv", text: `ENQ::${j.id}` });
});

test("criar: encerra_em_min vira horário do servidor; outros valores → 400", async () => {
  const db = (globalThis as any).__CATALOGO_DB__;
  const lerFim = async (id: string) =>
    (await db.prepare("SELECT encerra_em FROM tv_enquete WHERE programa_id = ? AND id = ?").bind("p" + n, id).all()).results[0].encerra_em;
  for (const min of [2, 5, 10, 15]) {
    const antes = Date.now();
    const r = await criar({ pergunta: "Qual " + min + "?", encerra_em_min: min });
    const depois = Date.now();
    expect(r.status).toBe(200);
    const fim = await lerFim((await r.json()).id);
    expect(fim).toBeGreaterThanOrEqual(antes + min * 60_000);
    expect(fim).toBeLessThanOrEqual(depois + min * 60_000);
  }
  const sem = await criar({ pergunta: "Sem?" });
  expect(await lerFim((await sem.json()).id)).toBeNull();
  const zero = await criar({ pergunta: "Zero?", encerra_em_min: 0 });
  expect(await lerFim((await zero.json()).id)).toBeNull();
  // horário absoluto do aparelho não é mais aceito como encerramento
  const abs = await criar({ pergunta: "Abs?", encerra_em: Date.now() + 120_000 });
  expect(await lerFim((await abs.json()).id)).toBeNull();
  const antes = inserts.length;
  for (const ruim of [1, 3, 7, 30, -5, "5x", 2.5, true]) {
    const r = await criar({ pergunta: "Ruim?", encerra_em_min: ruim });
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toContain("Encerramento automático");
  }
  expect(inserts.length).toBe(antes);
});

test("falha do Supabase não impede a criação", async () => {
  supaFalha = true;
  const r = await criar();
  expect(r.status).toBe(200);
  expect((await r.json()).id.length).toBeGreaterThan(10);
});

test("votar: 401 sem sessão, 400 inválida, 200, 409 encerrada", async () => {
  const id = (await (await criar()).json()).id;
  const votar = (corpo: unknown) => C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", corpo));
  const base = { programa_id: "p" + n, enquete_id: id };
  sessao = null;
  expect((await votar({ ...base, opcoes: [0] })).status).toBe(401);
  sessao = { id: "j1", usuario: "Ana" };
  expect((await votar({ ...base, opcoes: [5] })).status).toBe(400);
  expect((await votar({ ...base, opcoes: [0] })).status).toBe(200);
  await C.encerrarEnqueteChatController(req("/api/tv/enquetes/encerrar", "POST", base));
  expect((await votar({ ...base, opcoes: [1] })).status).toBe(409);
});

test("encerrar: 403 sem admin; admin grava 1 appendRows e 1 inserção ENQRES", async () => {
  const id = (await (await criar()).json()).id;
  const base = { programa_id: "p" + n, enquete_id: id };
  await C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { ...base, opcoes: [1] }));
  const enc = () => C.encerrarEnqueteChatController(req("/api/tv/enquetes/encerrar", "POST", base));
  admin = false;
  expect((await enc()).status).toBe(403);
  admin = true;
  inserts = [];
  expect((await enc()).status).toBe(200);
  expect(inserts.map((i) => i.body.text)).toEqual([`ENQRES::${id}`]);
  expect(appends.length).toBe(1);
  expect(appends[0].aba).toBe("Enquetes_TV");
  expect(appends[0].range).toBe("A:G");
  expect(appends[0].rows.map((r) => r.slice(1))).toEqual([
    ["p" + n, "Qual?", "unica", "A", 0, 0],
    ["p" + n, "Qual?", "unica", "B", 1, 100],
  ]);
  // segunda vez: já encerrada, nada novo
  await enc();
  expect(appends.length).toBe(1);
  expect(inserts.length).toBe(1);
});

test("falha da planilha ou do Supabase não derruba o encerrar", async () => {
  const id = (await (await criar()).json()).id;
  appendFalha = true;
  supaFalha = true;
  const r = await C.encerrarEnqueteChatController(req("/api/tv/enquetes/encerrar", "POST", { programa_id: "p" + n, enquete_id: id }));
  expect(r.status).toBe(200);
});

test("GET: exige programa_id; sem sessão meuVoto null; com sessão traz o voto", async () => {
  const id = (await (await criar()).json()).id;
  const get = (q: string) => C.listarEnquetesChatController(req("/api/tv/enquetes" + q, "GET"));
  expect((await get("")).status).toBe(400);
  await C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { programa_id: "p" + n, enquete_id: id, opcoes: [1] }));
  sessao = null;
  let j = await (await get("?programa_id=p" + n)).json();
  expect(j.enquetes[0]).toMatchObject({ id, meuVoto: null, total: 1 });
  sessao = { id: "j1", usuario: "Ana" };
  j = await (await get("?programa_id=p" + n)).json();
  expect(j.enquetes[0].meuVoto).toEqual([1]);
  sessao = { id: "j2", usuario: "Bia" };
  j = await (await get("?programa_id=p" + n)).json();
  expect(j.enquetes[0].meuVoto).toBeNull();
});

test("GET repetido sempre lê contadores do banco (sem cache): voto aparece na hora", async () => {
  const id = (await (await criar()).json()).id;
  const get = async () =>
    (await (await C.listarEnquetesChatController(req("/api/tv/enquetes?programa_id=p" + n, "GET"))).json()).enquetes[0];
  expect((await get()).total).toBe(0);
  sqls = [];
  await get();
  expect(sqls.filter((x) => /^SELECT[\s\S]*FROM tv_enquete WHERE/.test(x)).length).toBe(1);
  expect(sqls.filter((x) => x.includes("FROM tv_enquete_voto") && !x.includes("jogador_id = ?")).length).toBe(0);
  await C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { programa_id: "p" + n, enquete_id: id, opcoes: [0] }));
  const e3 = await get();
  expect(e3.total).toBe(1);
  expect(e3.meuVoto).toEqual([0]);
});

test("expiração por GET ou por votar posta ENQRES e grava a planilha uma única vez", async () => {
  const db = (globalThis as any).__CATALOGO_DB__;
  const prog = "p" + n;
  const mk = () => E.criarEnquete(db, { programaId: prog, pergunta: "Q?", tipo: "unica", opcoes: ["A", "B"], secreto: false, soFim: false, encerraEmMs: Date.now() + 40, criadaPor: "adm" }, Date.now());
  const a = await mk();
  const b = await mk();
  await new Promise((r) => setTimeout(r, 80));
  const get = () => C.listarEnquetesChatController(req("/api/tv/enquetes?programa_id=" + prog, "GET"));
  // votar na vencida: 409 + aviso
  const rv = await C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { programa_id: prog, enquete_id: a, opcoes: [0] }));
  expect(rv.status).toBe(409);
  // GET fecha a outra, duas vezes seguidas
  await Promise.all([get(), get()]);
  await get();
  expect(inserts.map((i) => i.body.text).sort()).toEqual([`ENQRES::${a}`, `ENQRES::${b}`].sort());
  expect(appends.length).toBe(2);
  // votar de novo na já fechada não repete
  await C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { programa_id: prog, enquete_id: a, opcoes: [0] }));
  expect(inserts.length).toBe(2);
});

test("evento-admin fim encerra enquetes abertas do grupo e avisa no chat", async () => {
  const MIN = 60_000;
  const p2 = (x: number) => String(x).padStart(2, "0");
  const d = new Date(Math.floor(Date.now() / MIN) * MIN - 60 * MIN - 3 * 3600_000);
  agenda = [
    ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL", "TIPO_EVENTO", "Duracao_Seg"],
    ["Show", "", "", "", `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`, "", "", "salaA", "", "Show", "1200"],
  ];
  const m = new Map<string, string>();
  (globalThis as any).__FLAGS_KV__ = { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) };
  const rowId = C.agruparTransmissoes(await C.readProgramas())[0].rowIds[0] as string;
  const db = (globalThis as any).__CATALOGO_DB__;
  const id = await E.criarEnquete(db, { programaId: rowId, pergunta: "Q?", tipo: "unica", opcoes: ["A", "B"], secreto: false, soFim: false, encerraEmMs: null, criadaPor: "adm" }, Date.now());
  const r = await C.registrarEventoAdminController(req("/api/tv/evento-admin", "POST", { programa_id: rowId, acao: "fim" }));
  expect(r.status).toBe(200);
  expect(inserts.map((i) => i.body.text)).toContain(`ENQRES::${id}`);
  expect(appends.length).toBe(1);
  expect((await E.listarEnquetes(db, rowId, null, Date.now()))[0].aberta).toBe(false);
});

test("criar enquete nova encerra as abertas da sala (ENQRES + planilha uma vez cada) antes do ENQ", async () => {
  const a = (await (await criar({ pergunta: "A?" })).json()).id;
  const b = (await (await criar({ pergunta: "B?" })).json()).id;
  const outraSala = (await (await criar({ pergunta: "X?" }, "outra" + n)).json()).id;
  inserts = [];
  appends = [];
  // inválida não fecha nada
  expect((await criar({ opcoes: ["só"] })).status).toBe(400);
  expect(inserts.length).toBe(0);
  const c = (await (await criar({ pergunta: "C?" })).json()).id;
  expect(inserts.map((i) => i.body.text)).toEqual([`ENQRES::${b}`, `ENQ::${c}`]);
  expect(appends.length).toBe(1);
  expect(appends[0].rows[0][2]).toBe("B?");
  const db = (globalThis as any).__CATALOGO_DB__;
  const lista = await E.listarEnquetes(db, "p" + n, null, Date.now());
  expect(lista.filter((e) => e.aberta).map((e) => e.id)).toEqual([c]);
  expect(lista.find((e) => e.id === a)!.aberta).toBe(false);
  expect((await E.listarEnquetes(db, "outra" + n, null, Date.now()))[0]).toMatchObject({ id: outraSala, aberta: true });
});

const votantes = (prog: string, id: string) =>
  C.votantesEnqueteChatController(req(`/api/tv/enquetes/votantes?programa_id=${prog}&enquete_id=${id}`, "GET"));
const votarComo = async (prog: string, id: string, jogador: { id: string; usuario: string }, opcoes: number[]) => {
  sessao = jogador;
  return C.votarEnqueteChatController(req("/api/tv/enquetes/votar", "POST", { programa_id: prog, enquete_id: id, opcoes }));
};

test("votantes: enquete pública devolve nomes por opção (nome da sessão, até 60), sem sessão também", async () => {
  const prog = "p" + n;
  const id = (await (await criar({ secreto: false, tipo: "multipla", opcoes: ["A", "B", "C"] })).json()).id;
  await votarComo(prog, id, { id: "j1", usuario: "Bia" }, [0, 1]);
  await votarComo(prog, id, { id: "j2", usuario: "Ana" }, [1]);
  await votarComo(prog, id, { id: "j3", usuario: "x".repeat(80) }, [1]);
  sessao = null;
  token = null;
  sqls = [];
  const r = await votantes(prog, id);
  expect(r.status).toBe(200);
  const j = await r.json();
  expect(j).toEqual({ ok: true, votantes: [["Bia"], ["Ana", "Bia", "x".repeat(60)], []] });
  // votos lidos pelo prefixo da chave primária (enquete_id)
  expect(sqls.filter((s) => s.includes("FROM tv_enquete_voto"))).toEqual(["SELECT nome, opcoes FROM tv_enquete_voto WHERE enquete_id = ?"]);
  // a lista (refresh de 5 s) nunca traz nomes
  const lista = await (await C.listarEnquetesChatController(req("/api/tv/enquetes?programa_id=" + prog, "GET"))).json();
  expect(JSON.stringify(lista)).not.toContain("Bia");
});

test("votantes: anônima recusa (403, sem ler votos); inexistente 404; sem secreto no corpo = anônima", async () => {
  const prog = "p" + n;
  const anon = (await (await criar({ secreto: true })).json()).id;
  await votarComo(prog, anon, { id: "j1", usuario: "Bia" }, [0]);
  sqls = [];
  const r = await votantes(prog, anon);
  expect(r.status).toBe(403);
  const j = await r.json();
  expect(j.ok).toBe(false);
  expect(j.votantes).toBeUndefined();
  expect(lerVotos()).toBe(0);
  const padrao = (await (await criar({ pergunta: "Padrão?" })).json()).id;
  expect((await votantes(prog, padrao)).status).toBe(403);
  expect((await votantes(prog, "nao-existe")).status).toBe(404);
  expect((await C.votantesEnqueteChatController(req("/api/tv/enquetes/votantes?programa_id=" + prog, "GET"))).status).toBe(400);
});

test("votantes: pública com 'resultado só no fim' esconde enquanto aberta e mostra depois de encerrar", async () => {
  const prog = "p" + n;
  const id = (await (await criar({ secreto: false, so_fim: true })).json()).id;
  await votarComo(prog, id, { id: "j1", usuario: "Bia" }, [1]);
  expect((await votantes(prog, id)).status).toBe(403);
  sessao = { id: "adm", usuario: "Adm" };
  await C.encerrarEnqueteChatController(req("/api/tv/enquetes/encerrar", "POST", { programa_id: prog, enquete_id: id }));
  const r = await votantes(prog, id);
  expect(r.status).toBe(200);
  expect((await r.json()).votantes).toEqual([[], ["Bia"]]);
});

// ---------------------------------------------------------------- Nota (fase 1d.2, Task 3)
const lerEnquete = async (prog: string, id: string) =>
  (await (globalThis as any).__CATALOGO_DB__.prepare("SELECT tipo, opcoes, contagem FROM tv_enquete WHERE programa_id = ? AND id = ?").bind(prog, id).all()).results[0];

test("nota: criar sem nota_min/nota_max grava 7..10 (opções do corpo ignoradas)", async () => {
  const r = await criar({ tipo: "nota", opcoes: undefined });
  expect(r.status).toBe(200);
  const id = (await r.json()).id;
  const e = await lerEnquete("p" + n, id);
  expect(e.tipo).toBe("nota");
  expect(JSON.parse(e.opcoes)).toEqual(["7", "8", "9", "10"]);
  expect(JSON.parse(e.contagem)).toEqual([0, 0, 0, 0]);
  // mesmo mandando opções, a Nota usa as notas
  const r2 = await criar({ tipo: "nota", pergunta: "Outra?", opcoes: ["A", "B"] });
  expect(JSON.parse((await lerEnquete("p" + n, (await r2.json()).id)).opcoes)).toEqual(["7", "8", "9", "10"]);
});

test("nota: nota_min/nota_max escolhidos; fora dos limites → 400 sem aviso no chat", async () => {
  const r = await criar({ tipo: "nota", nota_min: 0, nota_max: 10 });
  expect(r.status).toBe(200);
  expect(JSON.parse((await lerEnquete("p" + n, (await r.json()).id)).opcoes)).toHaveLength(11);
  const r2 = await criar({ tipo: "nota", pergunta: "Texto?", nota_min: "5", nota_max: "8" });
  expect(r2.status).toBe(200);
  expect(JSON.parse((await lerEnquete("p" + n, (await r2.json()).id)).opcoes)).toEqual(["5", "6", "7", "8"]);
  inserts = [];
  for (const [min, max] of [[10, 7], [7, 7], [-1, 5], [0, 11], [7.5, 10], ["x", 10]]) {
    const ruim = await criar({ tipo: "nota", pergunta: "Ruim?", nota_min: min, nota_max: max });
    expect(ruim.status).toBe(400);
    expect((await ruim.json()).erro).toContain("Nota");
  }
  expect(inserts.length).toBe(0);
});

test("nota: um voto só (duas notas → 400 / invalida); a média sai das contagens", async () => {
  const prog = "p" + n;
  const id = (await (await criar({ tipo: "nota" })).json()).id;
  const db = (globalThis as any).__CATALOGO_DB__;
  expect(await E.votar(db, prog, id, "j9", "Zé", [0, 3], Date.now())).toBe("invalida");
  expect((await votarComo(prog, id, { id: "j1", usuario: "Ana" }, [1, 2])).status).toBe(400);
  expect((await votarComo(prog, id, { id: "j1", usuario: "Ana" }, [2])).status).toBe(200); // 9
  expect((await votarComo(prog, id, { id: "j2", usuario: "Bia" }, [3])).status).toBe(200); // 10
  const [e] = await E.listarEnquetes(db, prog, "j1", Date.now());
  expect(e).toMatchObject({ tipo: "nota", opcoes: ["7", "8", "9", "10"], contagem: [0, 0, 1, 1], total: 2, meuVoto: [2] });
});

test("nota: encerrar grava as notas e uma linha \"Média\" na Enquetes_TV", async () => {
  const prog = "p" + n;
  const id = (await (await criar({ tipo: "nota", pergunta: "Nota do show?" })).json()).id;
  await votarComo(prog, id, { id: "j1", usuario: "Ana" }, [0]); // 7
  await votarComo(prog, id, { id: "j2", usuario: "Bia" }, [3]); // 10
  sessao = { id: "adm", usuario: "Adm" };
  inserts = [];
  await C.encerrarEnqueteChatController(req("/api/tv/enquetes/encerrar", "POST", { programa_id: prog, enquete_id: id }));
  expect(inserts.map((i) => i.body.text)).toEqual([`ENQRES::${id}`]);
  expect(appends.length).toBe(1);
  expect(appends[0].range).toBe("A:G");
  expect(appends[0].rows.map((r) => r.slice(1))).toEqual([
    [prog, "Nota do show?", "nota", "7", 1, 50],
    [prog, "Nota do show?", "nota", "8", 0, 0],
    [prog, "Nota do show?", "nota", "9", 0, 0],
    [prog, "Nota do show?", "nota", "10", 1, 50],
    [prog, "Nota do show?", "nota", "Média", 8.5, ""],
  ]);
});

// ---------------------------------------------------------------- migração do CHECK (tabela de produção)
const SQL_ANTIGO = `CREATE TABLE IF NOT EXISTS tv_enquete (programa_id TEXT NOT NULL, id TEXT NOT NULL, pergunta TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('unica','multipla')), opcoes TEXT NOT NULL, secreto INTEGER NOT NULL, so_fim INTEGER NOT NULL, encerra_em INTEGER, aberta INTEGER NOT NULL, criada_em INTEGER NOT NULL, encerrada_em INTEGER, criada_por TEXT, contagem TEXT NOT NULL DEFAULT '', total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (programa_id, id)) WITHOUT ROWID`;
const SQL_VOTO = `CREATE TABLE IF NOT EXISTS tv_enquete_voto (enquete_id TEXT NOT NULL, jogador_id TEXT NOT NULL, nome TEXT, opcoes TEXT NOT NULL, votado_em INTEGER NOT NULL, PRIMARY KEY (enquete_id, jogador_id)) WITHOUT ROWID`;

/** Banco "de produção": tabela com o CHECK antigo, 2 enquetes e 2 votos. Devolve o sqlite e um db novo por chamada. */
function bancoAntigo() {
  const sqlite = instalarFakeD1();
  const base = (globalThis as any).__CATALOGO_DB__;
  sqlite.exec(SQL_ANTIGO);
  sqlite.exec(SQL_VOTO);
  sqlite.exec(`INSERT INTO tv_enquete VALUES ('sala', 'e1', 'Look?', 'unica', '["A","B"]', 1, 0, NULL, 0, 1000, 2000, 'adm', '[1,1]', 2)`);
  sqlite.exec(`INSERT INTO tv_enquete VALUES ('sala', 'e2', 'Quais?', 'multipla', '["X","Y","Z"]', 0, 1, 99999999999999, 1, 3000, NULL, NULL, '[1,0,1]', 1)`);
  sqlite.exec(`INSERT INTO tv_enquete_voto VALUES ('e1', 'j1', 'Ana', '[0]', 1500), ('e1', 'j2', 'Bia', '[1]', 1600), ('e2', 'j1', 'Ana', '[0,2]', 3500)`);
  // Cada chamada = um isolate novo (o memo é por objeto db): conta os batches e as leituras do sqlite_master.
  const conta = { batches: 0, master: 0 };
  const novoDb = () => ({
    prepare: (s: string) => {
      if (s.includes("sqlite_master")) conta.master++;
      return base.prepare(s);
    },
    batch: (st: unknown[]) => {
      conta.batches++;
      return base.batch(st);
    },
  });
  return { sqlite, novoDb, conta };
}
const linhas = (sqlite: any, t: string) => sqlite.query(`SELECT * FROM ${t} ORDER BY 1, 2`).all();

test("migração: CHECK antigo → reconstrói uma vez, copia tudo, aceita nota; votos intactos", async () => {
  const { sqlite, novoDb, conta } = bancoAntigo();
  const antesEnq = linhas(sqlite, "tv_enquete");
  const antesVoto = linhas(sqlite, "tv_enquete_voto");
  const sqlVotoAntes = (sqlite.query("SELECT sql FROM sqlite_master WHERE name = 'tv_enquete_voto'").get() as any).sql;
  // antes: o CHECK recusa 'nota'
  expect(() => sqlite.exec(`INSERT INTO tv_enquete VALUES ('sala', 'x', 'N?', 'nota', '["7"]', 1, 0, NULL, 1, 1, NULL, NULL, '[0]', 0)`)).toThrow();

  await E.garantirTabelasEnquete(novoDb() as any);
  expect(conta.batches).toBe(1);
  expect(linhas(sqlite, "tv_enquete")).toEqual(antesEnq);
  expect(linhas(sqlite, "tv_enquete_voto")).toEqual(antesVoto);
  expect((sqlite.query("SELECT sql FROM sqlite_master WHERE name = 'tv_enquete_voto'").get() as any).sql).toBe(sqlVotoAntes);
  const sql = (sqlite.query("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'tv_enquete'").get() as any).sql as string;
  expect(sql).toContain("'nota'");
  expect(sql).toContain("WITHOUT ROWID");
  expect(sql).toContain("PRIMARY KEY (programa_id, id)");
  expect(sqlite.query("SELECT name FROM sqlite_master WHERE name = 'tv_enquete_nova'").all()).toEqual([]);
  // continua recusando tipo desconhecido; aceita 'nota'
  expect(() => sqlite.exec(`INSERT INTO tv_enquete VALUES ('sala', 'y', 'N?', 'outro', '["7"]', 1, 0, NULL, 1, 1, NULL, NULL, '[0]', 0)`)).toThrow();
  const db = novoDb() as any;
  const id = await E.criarEnquete(db, { programaId: "sala", pergunta: "Nota?", tipo: "nota", opcoes: [], secreto: true, soFim: false, encerraEmMs: null, criadaPor: "adm" }, Date.now());
  expect(await E.votar(db, "sala", id, "j1", "Ana", [2], Date.now())).toBe("ok");
  // as enquetes antigas seguem funcionando (votar na aberta, listar com o voto)
  expect(await E.votar(db, "sala", "e2", "j2", "Bia", [1], Date.now())).toBe("ok");
  const lista = await E.listarEnquetes(db, "sala", "j1", Date.now());
  expect(lista.map((e) => e.id).sort()).toEqual(["e1", "e2", id].sort());
  expect(lista.find((e) => e.id === "e1")).toMatchObject({ contagem: [1, 1], total: 2, meuVoto: [0], aberta: false });
});

test("migração: rodar de novo (outro isolate) não reconstrói nem muda nada", async () => {
  const { sqlite, novoDb, conta } = bancoAntigo();
  await E.garantirTabelasEnquete(novoDb() as any);
  const depois1 = { enq: linhas(sqlite, "tv_enquete"), voto: linhas(sqlite, "tv_enquete_voto"), sql: sqlite.query("SELECT name, sql FROM sqlite_master ORDER BY name").all() };
  await E.garantirTabelasEnquete(novoDb() as any);
  await E.garantirTabelasEnquete(novoDb() as any);
  expect(conta.batches).toBe(1);
  expect({ enq: linhas(sqlite, "tv_enquete"), voto: linhas(sqlite, "tv_enquete_voto"), sql: sqlite.query("SELECT name, sql FROM sqlite_master ORDER BY name").all() }).toEqual(depois1);
});

test("migração: banco novo nasce com 'nota' e não reconstrói", async () => {
  const sqlite = instalarFakeD1();
  const base = (globalThis as any).__CATALOGO_DB__;
  let batches = 0;
  await E.garantirTabelasEnquete({ prepare: (s: string) => base.prepare(s), batch: (st: unknown[]) => (batches++, base.batch(st)) } as any);
  expect(batches).toBe(0);
  expect((sqlite.query("SELECT sql FROM sqlite_master WHERE name = 'tv_enquete'").get() as any).sql).toContain("'nota'");
});

test("migração: no mesmo isolate a conferência roda uma vez só (não a cada pedido)", async () => {
  const { novoDb, conta } = bancoAntigo();
  const db = novoDb() as any;
  (globalThis as any).__CATALOGO_DB__ = db;
  for (let i = 0; i < 5; i++) await C.listarEnquetesChatController(req("/api/tv/enquetes?programa_id=sala", "GET"));
  await E.criarEnquete(db, { programaId: "sala", pergunta: "N?", tipo: "nota", opcoes: [], secreto: true, soFim: false, encerraEmMs: null, criadaPor: "adm" }, Date.now());
  expect(conta.master).toBe(1);
  expect(conta.batches).toBe(1);
});
