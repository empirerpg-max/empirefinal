import { test, expect, mock, beforeEach } from "bun:test";
// Post trancado para comentários: a trava (`social_post_trava`) é gravada ao postar, o servidor recusa o
// comentário e o feed marca `trancado`.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-trava.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

type Aba = string[][];
let abas: Record<string, Aba>;
const H = 3_600_000;
const iso = (msAtras: number) => new Date(Date.now() - msAtras).toISOString();
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    [
      "id",
      "tipo",
      "subtipo",
      "autor",
      "texto",
      "media",
      "analytics",
      "data",
      "tg",
      "mt",
      "mat",
      "extra",
      "audio",
    ],
    ["p-1", "Twitter", "", "Nova Valente", "oi", "", ANALYTICS, iso(2 * H), "77", "", "", "", ""],
    ["p-2", "Twitter", "", "Pitchfork", "resenha", "", ANALYTICS, iso(3 * H), "77", "", "", "", ""],
  ],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Twitter", "@nova", "bio", "n.jpg", "77", "0", "10"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000", "1"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
});

const orig = { readValues: googleSheetsService.usuarios.readValues };
let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let tokenDono: string;

beforeEach(async () => {
  abas = abasIniciais();
  googleSheetsService.usuarios.readValues = (async (aba: string) =>
    (abas[aba] ?? []).map((l) => [...l])) as typeof orig.readValues;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  kv = new Map([["ia-social-config", JSON.stringify({ ligado: true })]]);
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
  };
  tokenDono = await issueSessionToken("Dono", "77");
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS,
    comentarios: abas.SOCIAL_COMMENTS,
    perfis: abas.SOCIAL_PERFIS,
    news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  // 100 curtidas reais => 1.500 seguidores (peso C = 15) para a Nova Valente
  sqlite
    .query(
      "INSERT OR REPLACE INTO social_contador (artista, rede, posts, curtidas, comentarios, reposts) VALUES ('nova valente', 'twitter', 0, 100, 0, 0)",
    )
    .run();
});

const criar = async (campos: Record<string, unknown>) => {
  const r = await C.createSocialPostController(
    new Request("http://x/api/social/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", authorization: `Bearer ${tokenDono}` },
      body: JSON.stringify({
        tgId: "77",
        payload: JSON.stringify({
          tipo: "Twitter",
          autor: "Nova Valente",
          texto: "novo",
          ...campos,
        }),
      }),
    }),
  );
  return (await r.json()) as { ok: boolean; id: string };
};
const um = (sql: string, ...args: string[]) =>
  sqlite.query(sql).get(...args) as Record<string, unknown> | null;
const travas = () =>
  sqlite.query("SELECT post_id, criado_em_ms FROM social_post_trava").all() as {
    post_id: string;
    criado_em_ms: number;
  }[];
const comentar = async (postId: string) => {
  const r = await C.comentarSocialPostController(
    new Request("http://x/api/social/comentar", {
      method: "POST",
      headers: { "Content-Type": "application/json", authorization: `Bearer ${tokenDono}` },
      body: JSON.stringify({
        tgId: "77",
        payload: JSON.stringify({ postId, autor: "@nova", texto: "oi" }),
      }),
    }),
  );
  return { status: r.status, corpo: await r.json() };
};

test("criar post com npc_modo trancado grava a trava (mesmo com a chave de NPC desligada)", async () => {
  kv.set("ia-social-config", JSON.stringify({ ligado: false }));
  const r = await criar({ npc_modo: "trancado" });
  expect(r.ok).toBe(true);
  expect(travas()).toEqual([{ post_id: r.id, criado_em_ms: expect.any(Number) }]);
  expect(travas()[0]!.criado_em_ms).toBeGreaterThan(0);
});

test("os outros modos não gravam trava", async () => {
  for (const npc_modo of ["fa", "fa_hater", "nenhum", undefined]) await criar({ npc_modo });
  expect(travas()).toEqual([]);
});

test("comentar em post trancado: 403 e nada gravado", async () => {
  const { id } = await criar({ npc_modo: "trancado" });
  const filaAntes = um("SELECT COUNT(*) AS n FROM fila_backup_planilha")!.n;
  const r = await comentar(id);
  expect(r.status).toBe(403);
  expect(r.corpo).toEqual({ ok: false, error: "Comentários desativados neste post." });
  expect(um("SELECT COUNT(*) AS n FROM social_comentario")!.n).toBe(0);
  expect(um("SELECT COUNT(*) AS n FROM fila_backup_planilha")!.n).toBe(filaAntes);
  expect(
    JSON.parse(
      um("SELECT analytics_json FROM social_post WHERE id = ?", id)!.analytics_json as string,
    ).comments,
  ).toBe(0);
});

test("pelo caminho antigo (planilha) o post trancado também é recusado", async () => {
  const { id } = await criar({ npc_modo: "trancado" });
  await S.definirLeituraSocialNoD1(false);
  S._zerarCacheSocialParaTeste();
  const escritas: unknown[] = [];
  const origAppend = googleSheetsService.usuarios.appendRow;
  googleSheetsService.usuarios.appendRow = (async (...a: unknown[]) =>
    void escritas.push(a)) as typeof origAppend;
  try {
    const r = await comentar(id);
    expect(r.status).toBe(403);
    expect(escritas).toEqual([]);
  } finally {
    googleSheetsService.usuarios.appendRow = origAppend;
  }
});

test("post sem trava continua aceitando comentário", async () => {
  const { id } = await criar({ npc_modo: "nenhum" });
  const r = await comentar(id);
  expect(r.status).toBe(200);
  expect(r.corpo).toEqual({ ok: true });
  expect(um("SELECT COUNT(*) AS n FROM social_comentario WHERE post_id = ?", id)!.n).toBe(1);
});

test("o feed devolve trancado só para o post trancado", async () => {
  const { id } = await criar({ npc_modo: "trancado" });
  const { itens } = await S.lerPostsDoD1({});
  expect(
    itens.filter((p: { trancado?: boolean }) => p.trancado).map((p: { id: string }) => p.id),
  ).toEqual([id]);
  expect(itens.filter((p: object) => "trancado" in p)).toHaveLength(1);
  // o ramo por rede (UNION ALL) usa as mesmas colunas
  const redes = await S.lerPostsDoD1({ redes: ["Twitter", "Instagram"] });
  expect(redes.itens.find((p: { id: string }) => p.id === id)!.trancado).toBe(true);
});

test("excluir o post apaga a trava", async () => {
  const { id } = await criar({ npc_modo: "trancado" });
  await S.excluirPostNoD1(id);
  expect(travas()).toEqual([]);
});

test("post trancado continua mostrando as curtidas de NPC (o feed devolve npc com modo trancado)", async () => {
  const { id } = await criar({ npc_modo: "trancado" });
  const db = (globalThis as Record<string, unknown>).__CATALOGO_DB__ as { prepare(s: string): { bind(...a: unknown[]): { run(): Promise<unknown> } } };
  await db
    .prepare("INSERT OR REPLACE INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, gerado_em_ms) VALUES (?, 'trancado', 'X', 'Instagram', 5000, 1)")
    .bind(id)
    .run();
  S._zerarCacheSocialParaTeste();
  const { itens } = await S.lerPostsDoD1({});
  const p = itens.find((x: { id: string }) => x.id === id) as { npc?: { modo: string; curtidasTotal: number } };
  expect(p.npc).toMatchObject({ modo: "trancado", curtidasTotal: 5000 });
});

test("curtida de jogador dá impulso nas curtidas de NPC: 2%, depois menos, uma vez por jogador", async () => {
  const { id } = await criar({ npc_modo: "nenhum" });
  const db = (globalThis as Record<string, unknown>).__CATALOGO_DB__ as { prepare(s: string): { bind(...a: unknown[]): { run(): Promise<unknown> } } };
  await db
    .prepare("INSERT OR REPLACE INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, gerado_em_ms) VALUES (?, 'nenhum', 'X', 'Instagram', 1000000, 1)")
    .bind(id)
    .run();
  const total = () => um("SELECT curtidas_total AS n FROM social_npc_post WHERE post_id = ?", id)!.n as number;
  await S.curtirNoD1({ postId: id, jogadorId: "501", autor: "" });
  expect(total()).toBe(1020000); // +2%
  await S.curtirNoD1({ postId: id, jogadorId: "502", autor: "" });
  expect(total()).toBe(1020000 + Math.floor((1020000 * 2) / 140)); // +~1,4%
  const depois = total();
  await S.curtirNoD1({ postId: id, jogadorId: "501", autor: "" }); // repetir não dá outro impulso
  expect(total()).toBe(depois);
});

test("post sem NPC: curtida de jogador não cria linha de NPC", async () => {
  const { id } = await criar({ npc_modo: "nenhum" });
  await S.curtirNoD1({ postId: id, jogadorId: "601", autor: "" });
  expect(um("SELECT COUNT(*) AS n FROM social_npc_post WHERE post_id = ?", id)!.n).toBe(0);
});
