import { test, expect, mock, beforeEach, afterAll } from "bun:test";
// Parte B (comentários de NPC), Task 8: leitura junta NPC liberado aos comentários reais, ocultar, denunciar,
// curtir do dono e contador do cartão. Uso: bash scripts/rodar-testes-isolados.sh scripts/social-npc-comentarios.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken, ADMIN_TG_ID } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");
const { comentariosExibidos } = await import("../src/lib/social/cartao");

const g = globalThis as Record<string, unknown>;
const antes = { kv: g.__FLAGS_KV__, db: g.__CATALOGO_DB__ };
const origLer = googleSheetsService.usuarios.readValues;
afterAll(() => {
  g.__FLAGS_KV__ = antes.kv;
  g.__CATALOGO_DB__ = antes.db;
  googleSheetsService.usuarios.readValues = origLer;
});

const H = 3_600_000;
const iso = (msAtras: number) => new Date(Date.now() - msAtras).toISOString();
const ANALYTICS = JSON.stringify({ likes: 0, comments: 1, shares: 0, likedBy: [] });
const abas: Record<string, string[][]> = {
  SOCIAL_POSTS: [
    ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    ["p-1", "Twitter", "", "Nova Valente", "oi", "", ANALYTICS, iso(5 * H), "77", "", "", "", ""],
    ["p-2", "Twitter", "", "Nova Valente", "outro", "", ANALYTICS, iso(5 * H), "77", "", "", "", ""],
  ],
  SOCIAL_COMMENTS: [
    ["postId", "autor", "texto", "data", "tg"],
    ["p-1", "Jogadora", "primeiro!", iso(3 * H), "55555"],
  ],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Twitter", "@nova", "bio", "n.jpg", "77", "0", "10"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
};

let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let dono: string;
let jogadora: string;

function npc(id: string, postId: string, npcId: string, liberaEm: number, curtidas = 10) {
  sqlite
    .query("INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, resp_a, libera_em_ms, curtidas_npc_total) VALUES (?, ?, ?, ?, NULL, ?, ?)")
    .run(id, postId, npcId, `texto ${id}`, liberaEm, curtidas);
}

beforeEach(async () => {
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof origLer;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  kv = new Map([["ia-social-config", JSON.stringify({ ligado: true })]]);
  g.__FLAGS_KV__ = { get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => void kv.set(k, v) };
  dono = await issueSessionToken("Dono", "77");
  jogadora = await issueSessionToken("Jogadora", "55555");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  sqlite.query("INSERT INTO npc_perfil (id, nome, handle, foto_url, bio) VALUES ('n1', 'Bia Fã', '@biafa', 'f.jpg', 'amo pop')").run();
  sqlite
    .query("INSERT INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, comentarios_total, gerado_em_ms) VALUES ('p-1', 'fa', 'Nova Valente', 'Twitter', 40, 2, ?)")
    .run(Date.now() - 5 * H);
  npc("p-1:npc:1", "p-1", "n1", Date.now() - 4 * H);
  npc("p-1:npc:2", "p-1", "n1", Date.now() + H);
});

const listar = async (postId: string, comNpc = true) =>
  (await (await C.getSocialComentariosController(new Request(`http://x/api/social/comentarios?postId=${postId}${comNpc ? "&npc=1" : ""}`))).json()) as Record<string, any>[];
const post = (caminho: string, corpo: unknown, token: string | null) =>
  new Request(`http://x${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const ocultar = (comentarioId: string, tgId: string, token: string | null) =>
  C.ocultarComentarioNpcController(post("/api/social/npc/ocultar", { comentarioId, tgId }, token));
const efeitos = () =>
  JSON.stringify([
    sqlite.query("SELECT * FROM social_contador ORDER BY artista, rede").all(),
    sqlite.query("SELECT analytics_json FROM social_post ORDER BY id").all(),
    sqlite.query("SELECT COUNT(*) AS n FROM fila_backup_planilha").get(),
    sqlite.query("SELECT COUNT(*) AS n FROM social_comentario").get(),
  ]);

test("comentário de NPC futuro não aparece; o liberado aparece com npc preenchido", async () => {
  const lidos = await listar("p-1");
  expect(lidos.map((c) => c.texto)).toEqual(["texto p-1:npc:1", "primeiro!"]); // por data
  expect(lidos[0]).toMatchObject({
    id: "p-1:npc:1",
    autor: "Bia Fã",
    avatar: "f.jpg",
    npc: { id: "n1", handle: "@biafa", foto: "f.jpg", bio: "amo pop" },
    curtido: false,
  });
  expect(lidos[0]!.curtidasNpc).toBeGreaterThan(0);
  expect(lidos[0]!.curtidasNpc).toBeLessThanOrEqual(10);
  expect(lidos[0]!.liberaEmMs).toBeLessThanOrEqual(Date.now());
  expect(lidos[0]!.telegram_id).toBeUndefined();
});

test("sem npc=1 (tela antiga) só vêm os comentários reais, como antes", async () => {
  expect((await listar("p-1", false)).map((c) => c.texto)).toEqual(["primeiro!"]);
});

test("comentário de jogador não ganha curtidasNpc", async () => {
  const real = (await listar("p-1")).find((c) => c.texto === "primeiro!")!;
  expect(real.curtidasNpc).toBeUndefined();
  expect(real.npc).toBeUndefined();
});

test("oculto some só daquele post", async () => {
  npc("p-2:npc:1", "p-2", "n1", Date.now() - H);
  const antesDe = efeitos();
  const r = await ocultar("p-1:npc:1", "77", dono);
  expect(await r.json()).toEqual({ ok: true });
  expect((await listar("p-1")).map((c) => c.texto)).toEqual(["primeiro!"]);
  expect((await listar("p-2")).map((c) => c.texto)).toEqual(["texto p-2:npc:1"]);
  expect(efeitos()).toBe(antesDe);
});

test("ocultar por quem não é dono dá 403", async () => {
  expect((await ocultar("p-1:npc:1", "55555", jogadora)).status).toBe(403);
  expect((await ocultar("p-1:npc:1", "77", null)).status).toBe(401);
  expect((await ocultar("p-1:npc:99", "77", dono)).status).toBe(404);
  expect(await listar("p-1")).toHaveLength(2);
  expect((await ocultar("p-1:npc:1", ADMIN_TG_ID, await issueSessionToken("Admin", ADMIN_TG_ID))).status).toBe(200);
});

test("denunciar soma denuncias, exige sessão e não mexe em mais nada", async () => {
  const antesDe = efeitos();
  const denunciar = (token: string | null) =>
    C.denunciarComentarioNpcController(post("/api/social/npc/denunciar", { comentarioId: "p-1:npc:1", tgId: "55555" }, token));
  expect((await denunciar(null)).status).toBe(401);
  expect((await denunciar(jogadora)).status).toBe(200);
  expect((await denunciar(jogadora)).status).toBe(200);
  expect(sqlite.query("SELECT denuncias FROM social_comentario_npc WHERE id = 'p-1:npc:1'").get()).toEqual({ denuncias: 2 });
  expect(efeitos()).toBe(antesDe);
});

test("só o dono curte comentário de NPC; liga e desliga sem contar para nada", async () => {
  const antesDe = efeitos();
  const curtir = (curtir: boolean, tgId: string, token: string) =>
    C.curtirComentarioNpcController(post("/api/social/npc/curtir", { comentarioId: "p-1:npc:1", tgId, curtir }, token));
  expect((await curtir(true, "55555", jogadora)).status).toBe(403);
  expect((await curtir(true, "77", dono)).status).toBe(200);
  expect((await curtir(true, "77", dono)).status).toBe(200);
  expect((await listar("p-1"))[0]!.curtido).toBe(true);
  expect((await curtir(false, "77", dono)).status).toBe(200);
  expect((await listar("p-1"))[0]!.curtido).toBe(false);
  expect(efeitos()).toBe(antesDe);
});

test("excluir o post apaga também as curtidas do dono", async () => {
  await C.curtirComentarioNpcController(post("/api/social/npc/curtir", { comentarioId: "p-1:npc:1", tgId: "77", curtir: true }, dono));
  await S.excluirPostNoD1("p-1");
  expect(sqlite.query("SELECT COUNT(*) AS n FROM social_npc_curtida").get()).toEqual({ n: 0 });
});

test("contador do cartão soma a fração de NPC", () => {
  const base = { analytics: { likes: 0, comments: 3, shares: 0 } };
  const npcDoPost = { modo: "fa" as const, curtidasTotal: 0, comentariosTotal: 20, geradoEmMs: 1_000 };
  expect(comentariosExibidos(base, 999_999_999)).toBe(3);
  expect(comentariosExibidos({ ...base, npc: npcDoPost }, 1_000)).toBe(3);
  expect(comentariosExibidos({ ...base, npc: npcDoPost }, 1_000 + 2 * H)).toBe(3 + 8); // 40%
  expect(comentariosExibidos({ ...base, npc: npcDoPost }, 1_000 + 30 * H)).toBe(23);
});

test("comentário ainda não liberado responde 404 em curtir, ocultar e denunciar, como inexistente", async () => {
  const corpo = (comentarioId: string) => ({ comentarioId, tgId: "77", curtir: true });
  const rotas = [
    C.curtirComentarioNpcController,
    C.ocultarComentarioNpcController,
    C.denunciarComentarioNpcController,
  ];
  for (const rota of rotas) {
    const futuro = await rota(post("/api/social/npc/x", corpo("p-1:npc:2"), dono));
    const nada = await rota(post("/api/social/npc/x", corpo("p-1:npc:99"), dono));
    expect(futuro.status).toBe(404);
    expect(await futuro.json()).toEqual(await nada.json());
  }
  expect(sqlite.query("SELECT oculto, denuncias FROM social_comentario_npc WHERE id = 'p-1:npc:2'").get()).toEqual({ oculto: 0, denuncias: 0 });
  expect(sqlite.query("SELECT COUNT(*) AS n FROM social_npc_curtida").get()).toEqual({ n: 0 });
});
