import { test, expect, beforeEach, mock } from "bun:test";
// Biblioteca do Catálogo (Beta, P2): /api/biblioteca, /salvar, /remover. D1 falso = sqlite real (recusa
// tabela/coluna inexistente). Sessão real (token assinado). Uso: scripts/rodar-testes-isolados.sh scripts/biblioteca.test.ts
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

const { issueSessionToken } = await import(R + "services/sessionService.ts");
const { MAX_ITENS_BIBLIOTECA, TIPOS_BIBLIOTECA, MAX_GRAVACOES_DIA, salvarItem, removerItem } = await import(R + "services/bibliotecaService.ts");
const { listarBibliotecaController, salvarBibliotecaController, removerBibliotecaController } = await import(
  R + "controllers/bibliotecaController.ts"
);

let sqlite: any;
beforeEach(() => {
  sqlite = instalarFakeD1();
});

const token = async (id: string) => issueSessionToken("u" + id, id);
const req = async (metodo: string, caminho: string, quem: string | null, corpo?: unknown) =>
  new Request("https://x.test" + caminho, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(quem ? { Authorization: `Bearer ${await token(quem)}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const ler = async (quem: string | null) => listarBibliotecaController(await req("GET", "/api/biblioteca", quem));
const salvar = async (quem: string | null, corpo: unknown) => salvarBibliotecaController(await req("POST", "/api/biblioteca/salvar", quem, corpo));
const remover = async (quem: string | null, corpo: unknown) => removerBibliotecaController(await req("POST", "/api/biblioteca/remover", quem, corpo));
const total = () =>
  sqlite.query("SELECT name FROM sqlite_master WHERE name = 'biblioteca_item'").get()
    ? sqlite.query("SELECT COUNT(*) n FROM biblioteca_item").get().n
    : 0;
const item = (ref: string, tipo = "album", extra: Record<string, unknown> = {}) => ({ tipo, ref, titulo: `Título ${ref}`, capa: null, ...extra });

test("esquema: tipos permitidos e teto de 500", () => {
  expect([...TIPOS_BIBLIOTECA]).toEqual(["album", "video", "playlist", "artista"]);
  expect(MAX_ITENS_BIBLIOTECA).toBe(500);
});

test("salvar, ler e remover: cada jogador só vê o dele", async () => {
  expect((await salvar("10", item("a1"))).status).toBe(200);
  expect((await salvar("10", item("v1", "video", { capa: "https://x/c.jpg" }))).status).toBe(200);
  expect((await salvar("20", item("a1"))).status).toBe(200);
  const meus = await (await ler("10")).json();
  expect(meus.success).toBe(true);
  expect(meus.data.map((i: any) => `${i.tipo}:${i.ref}`).sort()).toEqual(["album:a1", "video:v1"]);
  expect(meus.data.find((i: any) => i.tipo === "video").capa).toBe("https://x/c.jpg");
  expect(typeof meus.data[0].em).toBe("number");
  const dele = await (await ler("20")).json();
  expect(dele.data).toHaveLength(1);
  // jogador comum não lê a biblioteca de outro (nem pedindo pelo id na query)
  const req2 = new Request("https://x.test/api/biblioteca?jogadorId=10&tgId=10", { headers: { Authorization: `Bearer ${await token("20")}` } });
  expect((await (await listarBibliotecaController(req2)).json()).data).toHaveLength(1);

  expect((await remover("10", { tipo: "album", ref: "a1" })).status).toBe(200);
  expect((await (await ler("10")).json()).data.map((i: any) => i.ref)).toEqual(["v1"]);
  expect((await (await ler("20")).json()).data).toHaveLength(1);
});

test("salvar de novo o mesmo item não duplica (atualiza título e capa, mantém a data)", async () => {
  await salvar("10", item("a1"));
  const antes = sqlite.query("SELECT em FROM biblioteca_item").get().em;
  await new Promise((r) => setTimeout(r, 5));
  await salvar("10", item("a1", "album", { titulo: "Novo nome", capa: "c" }));
  const linhas = sqlite.query("SELECT * FROM biblioteca_item").all();
  expect(linhas).toHaveLength(1);
  expect(linhas[0].titulo).toBe("Novo nome");
  expect(linhas[0].capa).toBe("c");
  expect(linhas[0].em).toBe(antes);
});

test("sem sessão → 401 nas três rotas, e nada é gravado", async () => {
  expect((await ler(null)).status).toBe(401);
  expect((await salvar(null, item("a1"))).status).toBe(401);
  expect((await remover(null, { tipo: "album", ref: "a1" })).status).toBe(401);
  const lixo = new Request("https://x.test/api/biblioteca", { headers: { Authorization: "Bearer lixo" } });
  expect((await listarBibliotecaController(lixo)).status).toBe(401);
  expect(total()).toBe(0);
});

test("o jogador vem da sessão: jogador_id/tgId do corpo são ignorados (jogador comum tenta gravar no de outro)", async () => {
  const r = await salvar("20", { ...item("a9"), jogador_id: "10", jogadorId: "10", tgId: "10" });
  expect(r.status).toBe(200);
  expect(sqlite.query("SELECT jogador_id FROM biblioteca_item").all()).toEqual([{ jogador_id: "20" }]);
  expect((await (await ler("10")).json()).data).toEqual([]);
  // remover com o id de outro no corpo também só mexe no da sessão
  await salvar("10", item("a9"));
  await remover("20", { tipo: "album", ref: "a9", jogador_id: "10" });
  expect(sqlite.query("SELECT jogador_id FROM biblioteca_item").all()).toEqual([{ jogador_id: "10" }]);
});

test("corpo inválido → 400: tipo fora da lista, ref/título vazios ou grandes, JSON ruim", async () => {
  for (const c of [item("a", "musica"), item(""), item("  "), { ...item("a"), titulo: "" }, { ...item("a"), titulo: "x".repeat(201) }, item("r".repeat(201)), { tipo: "album" }, { ...item("a"), capa: 5 }, { ...item("a"), capa: "x".repeat(1001) }]) {
    expect((await salvar("10", c)).status).toBe(400);
  }
  const ruim = new Request("https://x.test/api/biblioteca/salvar", { method: "POST", headers: { Authorization: `Bearer ${await token("10")}` }, body: "{quebrado" });
  expect((await salvarBibliotecaController(ruim)).status).toBe(400);
  expect((await remover("10", { tipo: "musica", ref: "a" })).status).toBe(400);
  expect(total()).toBe(0);
});

test("o 501º item → 409 'Biblioteca cheia'; item que já existe ainda atualiza; remover libera", async () => {
  await salvar("10", item("0"));
  const agora = Date.now();
  const ins = sqlite.prepare("INSERT INTO biblioteca_item (jogador_id, tipo, ref, titulo, capa, em) VALUES ('10','video',?,?,NULL,?)");
  for (let i = 1; i < MAX_ITENS_BIBLIOTECA; i++) ins.run(`v${i}`, "t", agora);
  expect(sqlite.query("SELECT COUNT(*) n FROM biblioteca_item WHERE jogador_id='10'").get().n).toBe(500);
  const r = await salvar("10", item("novo"));
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Biblioteca cheia");
  expect((await salvar("10", item("0", "album", { titulo: "Atualizado" }))).status).toBe(200);
  expect((await salvar("20", item("novo"))).status).toBe(200); // o teto é por jogador
  await remover("10", { tipo: "video", ref: "v1" });
  expect((await salvar("10", item("novo"))).status).toBe(200);
});

test("remover item que não existe é ok (idempotente)", async () => {
  expect((await remover("10", { tipo: "album", ref: "nao-tem" })).status).toBe(200);
});

test("o simulador de D1 recusa tabela/coluna que não existe (a consulta do serviço está certa)", async () => {
  await salvar("10", item("a1"));
  expect(() => sqlite.query("SELECT coluna_que_nao_existe FROM biblioteca_item").all()).toThrow();
  expect(() => sqlite.query("SELECT * FROM biblioteca_outra").all()).toThrow();
  // a tabela é a do d1/schema.sql
  const sql = sqlite.query("SELECT sql FROM sqlite_master WHERE name = 'biblioteca_item'").get().sql as string;
  expect(sql).toContain("PRIMARY KEY (jogador_id, tipo, ref)");
  expect(sql).toContain("WITHOUT ROWID");
  expect(sql).toContain("CHECK (tipo IN ('album','video','playlist','artista'))");
});

test("banco fora do ar → 503 (não 500)", async () => {
  delete (globalThis as any).__CATALOGO_DB__;
  expect((await ler("10")).status).toBe(503);
  expect((await salvar("10", item("a1"))).status).toBe(503);
});

test("teto de gravações por jogador por dia: 200 salvar/remover, depois 429 com mensagem clara; o outro jogador não é afetado", async () => {
  expect(MAX_GRAVACOES_DIA).toBe(200);
  for (let i = 0; i < MAX_GRAVACOES_DIA; i++) expect((await salvar("10", item(`a${i}`))).status).toBe(200);
  const r = await salvar("10", item("a-extra"));
  expect(r.status).toBe(429);
  const corpo = await r.json();
  expect(corpo.success).toBe(false);
  expect(corpo.error).toContain("limite");
  expect(corpo.error).toContain("amanhã");
  expect(total()).toBe(MAX_GRAVACOES_DIA); // a 201ª não gravou
  expect((await remover("10", { tipo: "album", ref: "a0" })).status).toBe(429); // remover também conta
  expect(total()).toBe(MAX_GRAVACOES_DIA);
  expect((await salvar("20", item("a0"))).status).toBe(200);
  // ler não conta
  expect((await ler("10")).status).toBe(200);
});

test("o teto zera no dia seguinte (UTC) e remover conta junto com salvar", async () => {
  const db = (globalThis as any).__CATALOGO_DB__;
  const dia = 86_400_000;
  const t0 = Math.floor(Date.now() / dia) * dia + 1000;
  for (let i = 0; i < 100; i++) expect(await salvarItem(db, "10", { tipo: "album", ref: `a${i}`, titulo: "t", capa: null }, t0)).toBe("ok");
  for (let i = 0; i < 100; i++) expect(await removerItem(db, "10", "album", `a${i}`, t0)).toBe("ok");
  expect(await removerItem(db, "10", "album", "a0", t0)).toBe("limite");
  expect(await salvarItem(db, "10", { tipo: "album", ref: "b", titulo: "t", capa: null }, t0)).toBe("limite");
  expect(await salvarItem(db, "10", { tipo: "album", ref: "b", titulo: "t", capa: null }, t0 + dia)).toBe("ok");
});

test("salvar de novo o que já está igual não grava nem gasta o teto", async () => {
  const db = (globalThis as any).__CATALOGO_DB__;
  const t = Date.now();
  expect(await salvarItem(db, "10", { tipo: "album", ref: "a", titulo: "T", capa: null }, t)).toBe("ok");
  for (let i = 0; i < 300; i++) expect(await salvarItem(db, "10", { tipo: "album", ref: "a", titulo: "T", capa: null }, t)).toBe("ok");
  expect(sqlite.query("SELECT n FROM biblioteca_gravacao_dia WHERE jogador_id='10'").get().n).toBe(1);
  // mudou o título: grava (e conta)
  expect(await salvarItem(db, "10", { tipo: "album", ref: "a", titulo: "Novo", capa: null }, t)).toBe("ok");
  expect(sqlite.query("SELECT titulo FROM biblioteca_item WHERE jogador_id='10'").get().titulo).toBe("Novo");
  expect(sqlite.query("SELECT n FROM biblioteca_gravacao_dia WHERE jogador_id='10'").get().n).toBe(2);
});

test("o 'Biblioteca cheia' (409) não gasta o teto do dia", async () => {
  const agora = Date.now();
  await salvar("10", item("0"));
  const ins = sqlite.prepare("INSERT INTO biblioteca_item (jogador_id, tipo, ref, titulo, capa, em) VALUES ('10','video',?,?,NULL,?)");
  for (let i = 1; i < MAX_ITENS_BIBLIOTECA; i++) ins.run(`v${i}`, "t", agora);
  const antes = sqlite.query("SELECT n FROM biblioteca_gravacao_dia WHERE jogador_id='10'").get().n;
  expect((await salvar("10", item("novo"))).status).toBe(409);
  expect(sqlite.query("SELECT n FROM biblioteca_gravacao_dia WHERE jogador_id='10'").get().n).toBe(antes);
});
