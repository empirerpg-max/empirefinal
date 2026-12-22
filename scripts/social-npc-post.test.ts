import { test, expect, mock, beforeEach } from "bun:test";
// Parte A (curtidas de NPC sem IA), Task 2: tabela `social_npc_post`, gravação ao postar e leitura no feed.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-npc-post.test.ts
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
const N = await import(R + "services/socialNpcDb.ts");
const E = await import("../src/lib/social/npc/engajamento");

type Aba = string[][];
let abas: Record<string, Aba>;
const H = 3_600_000;
const iso = (msAtras: number) => new Date(Date.now() - msAtras).toISOString();
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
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
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof orig.readValues;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  kv = new Map([["ia-social-config", JSON.stringify({ ligado: true })]]);
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = { get: async (k: string) => kv.get(k) ?? null };
  tokenDono = await issueSessionToken("Dono", "77");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  // 100 curtidas reais => 1.500 seguidores (peso C = 15) para a Nova Valente
  sqlite.query("INSERT OR REPLACE INTO social_contador (artista, rede, posts, curtidas, comentarios, reposts) VALUES ('nova valente', 'twitter', 0, 100, 0, 0)").run();
});

const criar = async (campos: Record<string, unknown>) => {
  const r = await C.createSocialPostController(
    new Request("http://x/api/social/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", authorization: `Bearer ${tokenDono}` },
      body: JSON.stringify({ tgId: "77", payload: JSON.stringify({ tipo: "Twitter", autor: "Nova Valente", texto: "novo", ...campos }) }),
    }),
  );
  return (await r.json()) as { ok: boolean; id: string };
};
const npcDe = (id: string) => sqlite.query("SELECT * FROM social_npc_post WHERE post_id = ?").get(id) as Record<string, unknown> | null;
const contadores = () => JSON.stringify(sqlite.query("SELECT * FROM social_contador ORDER BY artista, rede").all());

test("post com modo fa grava social_npc_post com curtidas > 0 e nenhum contador sobe", async () => {
  const r = await criar({ npc_modo: "fa" });
  expect(r.ok).toBe(true);
  const npc = npcDe(r.id)!;
  expect(npc).toMatchObject({ modo: "fa", artista: "Nova Valente", rede: "Twitter", impacto: 5 });
  expect(Number(npc.curtidas_total)).toBeGreaterThan(0);
  expect(Number(npc.comentarios_total)).toBe(0); // só o cron grava comentários
  expect(Number(npc.gerado_em_ms)).toBeGreaterThan(0);
  // só o contador de posts do artista subiu (o post em si conta, o NPC não)
  const c = sqlite.query("SELECT posts, curtidas, comentarios, reposts FROM social_contador WHERE artista = 'nova valente' AND rede = 'twitter'").get() as Record<string, number>;
  expect(c).toEqual({ posts: 1, curtidas: 100, comentarios: 0, reposts: 0 });
  const analytics = JSON.parse((sqlite.query("SELECT analytics_json FROM social_post WHERE id = ?").get(r.id) as { analytics_json: string }).analytics_json);
  expect(analytics.likes).toBe(0);
  // nada de NPC na fila de cópia para a planilha além do post
  const fila = sqlite.query("SELECT aba FROM fila_backup_planilha").all() as { aba: string }[];
  expect(fila.every((f) => f.aba === "SOCIAL_POSTS")).toBe(true);
});

test("se o registro de NPC lançar, o post ainda responde ok", async () => {
  // config ligada (a leitura do KV funciona); o INSERT em social_npc_post é que falha
  sqlite.exec("DROP TABLE social_npc_post");
  const erros: unknown[][] = [];
  const origErro = console.error;
  console.error = (...a: unknown[]) => void erros.push(a);
  try {
    const r = await criar({ npc_modo: "fa" });
    expect(r.ok).toBe(true);
    expect(typeof r.id).toBe("string");
    expect(sqlite.query("SELECT id FROM social_post WHERE id = ?").get(r.id)).not.toBeNull();
    expect(erros.some((e) => String(e[0]).includes("NPC não registrado"))).toBe(true); // o throw chegou ao .catch
  } finally {
    console.error = origErro;
  }
});

test("npc_artista de imprensa é cortado em 100 caracteres", async () => {
  const r = await criar({ autor: "Pitchfork", npc_modo: "fa", npc_artista: "   " + "x".repeat(99) });
  expect((npcDe(r.id)!.artista as string).length).toBe(99); // com trim 99; sem trim viraria 100
});

test("modo nenhum não grava nada", async () => {
  const r = await criar({ npc_modo: "nenhum" });
  expect(r.ok).toBe(true);
  expect(npcDe(r.id)).toBeNull();
  const s = await criar({});
  expect(npcDe(s.id)).toBeNull();
});

test("config desligada não grava nada", async () => {
  kv.set("ia-social-config", JSON.stringify({ ligado: false }));
  const r = await criar({ npc_modo: "fa" });
  expect(r.ok).toBe(true);
  expect(npcDe(r.id)).toBeNull();
});

test("post de imprensa sem npc_artista vira nenhum; com npc_artista usa o artista", async () => {
  const sem = await criar({ autor: "Pitchfork", npc_modo: "fa" });
  expect(sem.ok).toBe(true);
  expect(npcDe(sem.id)).toBeNull();
  const com = await criar({ autor: "Pitchfork", npc_modo: "fa_hater", npc_artista: "Nova Valente" });
  expect(npcDe(com.id)).toMatchObject({ modo: "fa_hater", artista: "Nova Valente", rede: "Twitter" });
});

test("registrarNpcDoPost usa seguidores do perfil e sorte injetada (determinístico)", async () => {
  await N.registrarNpcDoPost({ postId: "p-1", modo: "fa", artista: "Nova Valente", rede: "Twitter", agoraMs: 1234 }, () => 0.5);
  // 1.500 seguidores; sorte 1,0; razão 16,5
  const esperado = E.metaEngajamento({ seguidores: 1500, taxa: E.taxaDeCurtidas(1500, E.CONFIG_NPC_PADRAO.curvaTaxaCurtidas), impacto: 5, sorte: 1, razaoComentarios: 16.5 });
  expect(esperado.curtidas).toBeGreaterThan(50);
  expect(npcDe("p-1")).toMatchObject({ comentarios_total: 0, curtidas_total: esperado.curtidas, gerado_em_ms: 1234 });
  // perfil inexistente => 0 seguidores => 0 curtidas, não lança
  await N.registrarNpcDoPost({ postId: "p-2", modo: "fa", artista: "Ninguém", rede: "Twitter", agoraMs: 1 }, () => 0.5);
  expect(npcDe("p-2")).toMatchObject({ comentarios_total: 0, curtidas_total: 0 });
  // gravar de novo não duplica nem sobrescreve
  await N.registrarNpcDoPost({ postId: "p-1", modo: "fa", artista: "Nova Valente", rede: "Twitter", agoraMs: 9999 }, () => 0.9);
  expect(npcDe("p-1")!.gerado_em_ms).toBe(1234);
});

test("seguidores informados evitam ler o perfil", async () => {
  await N.registrarNpcDoPost({ postId: "p-1", modo: "fa", artista: "Ninguém", rede: "Twitter", agoraMs: 1, seguidores: 1000 }, () => 0.5);
  expect(Number(npcDe("p-1")!.curtidas_total)).toBeGreaterThan(0);
});

test("lerConfigNpc: mescla sobre o padrão, campo inválido cai no padrão e a curva é ordenada", async () => {
  kv.set("ia-social-config", JSON.stringify({ ligado: true, probTreplica: 7, chamadasDiaMax: 50, curvaTaxaCurtidas: [[100, 0.05], [10, 0.1]] }));
  const c = await N.lerConfigNpc();
  expect(c.ligado).toBe(true);
  expect(c.probTreplica).toBe(0.35);
  expect(c.chamadasDiaMax).toBe(50);
  expect(c.curvaTaxaCurtidas).toEqual([[10, 0.1], [100, 0.05]]);
  kv.set("ia-social-config", JSON.stringify({ curvaTaxaCurtidas: [[10, 0], [100, 0.05]] }));
  expect((await N.lerConfigNpc()).curvaTaxaCurtidas).toEqual(E.CONFIG_NPC_PADRAO.curvaTaxaCurtidas);
  kv.set("ia-social-config", "lixo{");
  expect((await N.lerConfigNpc()).ligado).toBe(false);
});

test("lerPostsDoD1 devolve npc só para quem tem linha", async () => {
  await N.registrarNpcDoPost({ postId: "p-1", modo: "fa_hater", artista: "Nova Valente", rede: "Twitter", agoraMs: 500 }, () => 0.5);
  const { itens } = await S.lerPostsDoD1({});
  const p1 = itens.find((p: { id: string }) => p.id === "p-1")!;
  const p2 = itens.find((p: { id: string }) => p.id === "p-2")!;
  expect(p1.npc).toEqual({ modo: "fa_hater", curtidasTotal: expect.any(Number), comentariosTotal: expect.any(Number), geradoEmMs: 500, artista: expect.any(String) });
  expect(p2.npc).toBeUndefined();
  expect("npc" in p2).toBe(false);
});

test("excluir o post apaga a linha de social_npc_post", async () => {
  await N.registrarNpcDoPost({ postId: "p-1", modo: "fa", artista: "Nova Valente", rede: "Twitter", agoraMs: 1 }, () => 0.5);
  expect(npcDe("p-1")).not.toBeNull();
  await S.excluirPostNoD1("p-1");
  expect(npcDe("p-1")).toBeNull();
});

test("perfil de mídia com telegram_id ' todos ' (espaços e minúsculas) usa npc_artista", async () => {
  abas.SOCIAL_PERFIS[2]![5] = " todos ";
  await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  S._zerarCacheSocialParaTeste();
  const r = await criar({ autor: "Pitchfork", npc_modo: "fa", npc_artista: "Nova Valente" });
  expect(r.ok).toBe(true);
  expect(npcDe(r.id)).toMatchObject({ artista: "Nova Valente" });
});

test("GET /api/social/npc/config devolve só { ligado } (ligado e desligado) e falha vira desligado", async () => {
  const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");
  const pedir = async () => {
    const r = await handleEmpireApiRoutes(new Request("https://w.exemplo/api/social/npc/config"));
    expect(r).not.toBeNull();
    expect(r!.status).toBe(200);
    return (await r!.json()) as Record<string, unknown>;
  };
  expect(await pedir()).toEqual({ ligado: true });
  kv.set("ia-social-config", JSON.stringify({ ligado: false, modelo: "x", curvaTaxaCurtidas: [[1, 0.5]] }));
  expect(await pedir()).toEqual({ ligado: false });
  kv.set("ia-social-config", "lixo{");
  expect(await pedir()).toEqual({ ligado: false });
});

test("criar post lê a config do KV uma única vez", async () => {
  let leituras = 0;
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = { get: async (k: string) => (k === "ia-social-config" && leituras++, kv.get(k) ?? null) };
  const r = await criar({ npc_modo: "fa" });
  expect(r.ok).toBe(true);
  expect(npcDe(r.id)).not.toBeNull();
  expect(leituras).toBe(1);
});

// Curtidas automáticas (interruptor próprio, `curtidasLigado`), independentes dos comentários.
const soCurtidas = () => kv.set("ia-social-config", JSON.stringify({ ligado: false, curtidasLigado: true }));
const filaIa = () => sqlite.query("SELECT id FROM ia_fila").all();

test("curtidas ligadas e comentários desligados: qualquer modo ganha curtidas, sem fila da IA", async () => {
  soCurtidas();
  for (const npc_modo of ["nenhum", "trancado", "fa", "fa_hater", undefined]) {
    const r = await criar({ npc_modo });
    const npc = npcDe(r.id)!;
    expect(npc).toMatchObject({ modo: npc_modo ?? "nenhum", artista: "Nova Valente" });
    expect(Number(npc.curtidas_total)).toBeGreaterThan(0);
  }
  expect(filaIa()).toEqual([]);
});

test("as duas chaves ligadas: modo nenhum só ganha curtidas; modo fa ganha curtidas e fila", async () => {
  kv.set("ia-social-config", JSON.stringify({ ligado: true, curtidasLigado: true }));
  const nenhum = await criar({ npc_modo: "nenhum" });
  expect(npcDe(nenhum.id)).not.toBeNull();
  expect(filaIa()).toEqual([]);
  const fa = await criar({ npc_modo: "fa" });
  expect(npcDe(fa.id)).not.toBeNull();
  expect(filaIa()).toEqual([{ id: `post:${fa.id}` }]);
});

test("as duas chaves desligadas não gravam nada", async () => {
  kv.set("ia-social-config", JSON.stringify({ ligado: false, curtidasLigado: false }));
  const r = await criar({ npc_modo: "fa" });
  expect(npcDe(r.id)).toBeNull();
  expect(filaIa()).toEqual([]);
});

test("curtidas em perfil de mídia: só com artista marcado, pelos seguidores do perfil de mídia", async () => {
  soCurtidas();
  const sem = await criar({ autor: "Pitchfork", npc_modo: "nenhum" });
  expect(npcDe(sem.id)).toBeNull();
  const com = await criar({ autor: "Pitchfork", npc_modo: "trancado", npc_artista: "Nova Valente" });
  expect(npcDe(com.id)).toMatchObject({ modo: "trancado", artista: "Nova Valente" });
  const seguidores = (await S.lerPerfilDoD1("Pitchfork", "Twitter"))!.contagens.seguidores;
  const faixa = (sorte: number) =>
    E.metaEngajamento({ seguidores, taxa: E.taxaDeCurtidas(seguidores, E.CONFIG_NPC_PADRAO.curvaTaxaCurtidas), impacto: 5, sorte, razaoComentarios: 10 }).curtidas;
  expect(Number(npcDe(com.id)!.curtidas_total)).toBeGreaterThanOrEqual(faixa(0.7));
  expect(Number(npcDe(com.id)!.curtidas_total)).toBeLessThanOrEqual(faixa(1.3));
});

test("story não ganha curtidas nem linha de NPC", async () => {
  soCurtidas();
  const r = await criar({ tipo: "Twitter", subtipo: "Story", npc_modo: "nenhum" });
  expect(r.ok).toBe(true);
  expect(npcDe(r.id)).toBeNull();
  kv.set("ia-social-config", JSON.stringify({ ligado: true, curtidasLigado: true }));
  const s = await criar({ subtipo: "Story", npc_modo: "fa" });
  expect(npcDe(s.id)).toBeNull();
  expect(filaIa()).toEqual([]);
});

test("blackout não ganha curtidas nem linha de NPC, mesmo com pseudônimo igual a um perfil", async () => {
  soCurtidas();
  for (const autor of ["coruja_123", "Nova Valente"]) {
    const r = await criar({ autor, npc_modo: "nenhum", npc_blackout: true });
    expect(r.ok).toBe(true);
    expect(npcDe(r.id)).toBeNull();
  }
});
