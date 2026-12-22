import { test, expect, mock, beforeEach } from "bun:test";
// Seguidores calculados, contadores que só crescem e pesos ajustáveis (fase 4, Task 6; spec 5.6.6).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-seguidores.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const origPrestigio = await import(R + "services/prestigioService.ts");
mock.module(R + "services/prestigioService.ts", () => ({ ...origPrestigio, somarPrestigio: async () => {} }));
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({ ...origNotif, registrarNotificacao: async () => true }));
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");
const Seg = await import(R + "services/socialSeguidores.ts");
const { adminSocialPesosController } = await import(R + "controllers/adminSocialPesosController.ts");
const { adminMigrarSocialD1Controller } = await import(R + "controllers/adminMigrarSocialD1Controller.ts");
const { invalidateCache } = await import(R + "services/shortCache.ts");
const { PESOS_PADRAO, seguidoresDoPerfil, formatarSeguidores, seguindoDoPerfil, lerPesos, definirPesos, montarContadoresDesdeSempre } = Seg;

const A = (likes: number) => JSON.stringify({ likes, comments: 0, shares: 0, likedBy: [] });
const iso = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const abas = () => ({
  posts: [
    ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    ["p-1", "Instagram", "Feed", "Nova Valente", "a", "", A(3), iso(2), "77", "", "", "", ""],
    ["p-2", "Instagram", "Feed", "Nova Valente", "b", "", A(0), iso(3), "77", "", "", "", ""],
    ["p-3", "Twitter", "", "Pitchfork", "c", "", A(5), iso(4), "9", "", "", "", ""],
  ],
  comentarios: [
    ["postId", "autor", "texto", "data", "tg"],
    ["p-1", "Kai", "legal", iso(1), "99"],
    ["p-1", "Kai", "de novo", iso(1), "99"],
    ["p-3", "Kai", "oi", iso(1), "99"],
  ],
  perfis: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "0", "10"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"],
  ],
  news: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
});

let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
beforeEach(() => {
  sqlite = instalarFakeD1();
  kv = new Map();
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => void kv.set(k, v),
    delete: async (k: string) => void kv.delete(k),
  };
  invalidateCache("social:pesos");
  invalidateCache("seguidores-charts-config");
  S._zerarCacheSocialParaTeste();
});

async function ligarD1() {
  expect((await S.migrarSocialDasAbas(abas())).conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
}
const contador = (artista: string, rede: string) =>
  sqlite.query("SELECT posts, curtidas, comentarios, reposts FROM social_contador WHERE artista = ? AND rede = ?").get(artista, rede) as
    | { posts: number; curtidas: number; comentarios: number; reposts: number }
    | null;
const pedido = (corpo: unknown, token: string) =>
  new Request("http://x/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  });
const perfis = async () => (await S.lerPerfisDoD1()) as { artista: string; seguidores: number; seguindo: number }[];

test("o exemplo do spec 5.6.6 dá 29.460 e aparece como '29,4 mil'", () => {
  const n = seguidoresDoPerfil({ posts: 48, curtidas: 900, comentarios: 210, reposts: 30 }, PESOS_PADRAO);
  expect(n).toBe(29_460);
  expect(formatarSeguidores(n)).toBe("29,4 mil");
});

test("faixas de exibição", () => {
  expect(formatarSeguidores(0)).toBe("0");
  expect(formatarSeguidores(9_999)).toBe("9.999");
  expect(formatarSeguidores(10_000)).toBe("10 mil");
  expect(formatarSeguidores(1_234_567)).toBe("1,2 mi");
});

test("contador só cresce: excluir post e comentar/curtir de novo não baixam nada", async () => {
  await ligarD1();
  await montarContadoresDesdeSempre();
  const tokenDono = await issueSessionToken("Dono", "77");
  const tokenJogador = await issueSessionToken("Jogadora", "55555");
  await C.curtirSocialPostController(pedido({ postId: "p-1", tgId: "55555", autor: "X" }, tokenJogador));
  await C.curtirSocialPostController(pedido({ postId: "p-1", tgId: "55555", autor: "X" }, tokenJogador)); // 2ª não conta
  await C.comentarSocialPostController(
    pedido({ tgId: "55555", payload: JSON.stringify({ postId: "p-1", autor: "X", texto: "oi" }) }, tokenJogador),
  );
  await C.createSocialPostController(
    pedido({ tgId: "77", payload: JSON.stringify({ tipo: "Instagram", autor: "Nova Valente", texto: "novo" }) }, tokenDono),
  );
  // o contador sobe para o DONO do post (Nova Valente/instagram), não para quem curtiu
  expect(contador("nova valente", "instagram")).toEqual({ posts: 3, curtidas: 4, comentarios: 3, reposts: 0 });
  expect(contador("55555", "instagram")).toBeNull();
  const r = await C.deleteSocialPostController(pedido({ postId: "p-1", tgId: "77" }, tokenDono));
  expect(r.status).toBe(200);
  expect(contador("nova valente", "instagram")).toEqual({ posts: 3, curtidas: 4, comentarios: 3, reposts: 0 });
});

test("perfil de mídia continua com o número da planilha; artista vem calculado", async () => {
  await ligarD1();
  await montarContadoresDesdeSempre();
  const lista = await perfis();
  expect(lista.find((p) => p.artista === "Pitchfork")!.seguidores).toBe(10_000_000);
  // Nova Valente: 2 posts, 3 curtidas, 2 comentários, 0 reposts, pesos padrão
  expect(lista.find((p) => p.artista === "Nova Valente")!.seguidores).toBe(2 * 120 + 3 * 15 + 2 * 40);
});

test("pesos tortos no KV caem no padrão, campo por campo", async () => {
  kv.set("home-config", JSON.stringify({ outra: 1, socialPesos: { P: "x", C: 20, M: -5, R: null } }));
  expect(await lerPesos()).toEqual({ P: 120, C: 20, M: 40, R: 60 });
  invalidateCache("social:pesos");
  kv.delete("social:pesos"); // o valor pronto também fica no KV
  kv.delete("home-config");
  expect(await lerPesos()).toEqual({ P: 120, C: 15, M: 40, R: 60 });
  // salvar mexe só no campo socialPesos e vale na hora
  kv.set("home-config", JSON.stringify({ outra: 1 }));
  await definirPesos({ P: 1, C: 2, M: 3, R: 4 });
  expect(JSON.parse(kv.get("home-config")!)).toEqual({ outra: 1, socialPesos: { P: 1, C: 2, M: 3, R: 4 } });
  expect(await lerPesos()).toEqual({ P: 1, C: 2, M: 3, R: 4 });
});

test("P7: formatarSeguidores nas bordas (999.999, 1.000.000, NaN, negativo, infinito)", () => {
  expect(formatarSeguidores(999_999)).toBe("999,9 mil"); // trunca: nunca vira "1.000 mil"
  expect(formatarSeguidores(1_000_000)).toBe("1 mi");
  expect(formatarSeguidores(Number.NaN)).toBe("0");
  expect(formatarSeguidores(-5)).toBe("0");
  expect(formatarSeguidores(Number.POSITIVE_INFINITY)).toBe("0");
  expect(formatarSeguidores(9_999.9)).toBe("9.999"); // inteiro para baixo
});

test("P3: falha do KV devolve o padrão SEM guardá-lo (nem no KV, nem no isolate)", async () => {
  kv.set("home-config", JSON.stringify({ socialPesos: { P: 1, C: 2, M: 3, R: 4 } }));
  const g = globalThis as Record<string, any>;
  const bom = g.__FLAGS_KV__;
  g.__FLAGS_KV__ = { ...bom, get: async () => { throw new Error("KV fora do ar"); } };
  expect(await lerPesos()).toEqual({ P: 120, C: 15, M: 40, R: 60 });
  expect(kv.has("social:pesos")).toBe(false); // o padrão da falha não foi para o cache do KV
  g.__FLAGS_KV__ = bom; // o KV voltou
  expect(await lerPesos()).toEqual({ P: 1, C: 2, M: 3, R: 4 }); // e o isolate não ficou preso ao padrão
});

test("seguindo = digitado + quantos aquele perfil segue de verdade", async () => {
  expect(seguindoDoPerfil(210, 3)).toBe(213);
  await ligarD1();
  sqlite.query("INSERT INTO social_segue (artista, rede, artista_seguido, data_ms) VALUES ('nova valente','instagram','pitchfork',1)").run();
  sqlite.query("INSERT INTO social_segue (artista, rede, artista_seguido, data_ms) VALUES ('nova valente','instagram','outra',2)").run();
  expect((await perfis()).find((p) => p.artista === "Nova Valente")!.seguindo).toBe(12); // 10 digitado + 2 reais
});

test("contadores desde sempre: posts, analytics.likes e comentários do histórico", async () => {
  await ligarD1();
  expect(await montarContadoresDesdeSempre()).toEqual({ perfis: 2 });
  expect(contador("nova valente", "instagram")).toEqual({ posts: 2, curtidas: 3, comentarios: 2, reposts: 0 });
  expect(contador("pitchfork", "twitter")).toEqual({ posts: 1, curtidas: 5, comentarios: 1, reposts: 0 });
  // rodar de novo dá o mesmo
  await montarContadoresDesdeSempre();
  expect(contador("nova valente", "instagram")).toEqual({ posts: 2, curtidas: 3, comentarios: 2, reposts: 0 });
});

test("admin: salvar pesos recusa valor torto (400) e grava o certo; GET devolve pesos e perfis para a prévia", async () => {
  await ligarD1();
  await montarContadoresDesdeSempre();
  const post = (corpo: unknown) =>
    adminSocialPesosController(new Request("http://x/api/admin/social-pesos", { method: "POST", body: JSON.stringify(corpo) }));
  expect((await post({ P: "x", C: 1, M: 1, R: 1 })).status).toBe(400);
  expect((await post({ P: -1, C: 1, M: 1, R: 1 })).status).toBe(400);
  expect((await post({ P: 1, C: 1, M: 1 })).status).toBe(400);
  expect(kv.has("home-config")).toBe(false); // nada gravado nos casos tortos
  expect((await post({ P: 100, C: 10, M: 30, R: 50 })).status).toBe(200);
  const r = (await (await adminSocialPesosController(new Request("http://x/api/admin/social-pesos"))).json()) as {
    data: { pesos: unknown; perfis: { artista: string; midia: boolean; posts: number }[] };
  };
  expect(r.data.pesos).toEqual({ P: 100, C: 10, M: 30, R: 50 });
  expect(r.data.perfis.find((p) => p.artista === "Pitchfork")!.midia).toBe(true);
  expect(r.data.perfis.find((p) => p.artista === "Nova Valente")!.posts).toBe(2);
  // e o número do perfil já usa o peso novo
  expect((await perfis()).find((p) => p.artista === "Nova Valente")!.seguidores).toBe(2 * 100 + 3 * 10 + 2 * 30);
});

test("admin: 'contadores' monta, aparece no status e é recusada (409) com a leitura ligada", async () => {
  expect((await S.migrarSocialDasAbas(abas())).conferido).toBe(true);
  const req = new Request("http://x/api/admin/social-d1/contadores", { method: "POST" });
  expect((await adminMigrarSocialD1Controller(req, "contadores")).status).toBe(200);
  const st = (await (await adminMigrarSocialD1Controller(req, "status")).json()) as { data: { contadores: { perfis: number; posts: number } } };
  expect(st.data.contadores).toMatchObject({ perfis: 2, posts: 3 });
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  expect((await adminMigrarSocialD1Controller(req, "contadores")).status).toBe(409);
});

type Previa = {
  success: boolean;
  data: {
    chartsLigado: boolean;
    pesos?: unknown;
    perfis: { artista: string; base: number | null; fator: number | null }[];
  };
};
const adminGet = async () =>
  (await (
    await adminSocialPesosController(new Request("http://x/api/admin/social-pesos"))
  ).json()) as Previa;
const adminPost = (corpo: unknown) =>
  adminSocialPesosController(
    new Request("http://x/api/admin/social-pesos", { method: "POST", body: JSON.stringify(corpo) }),
  );

test("admin: GET devolve chartsLigado desligado e, por perfil, base (ou null) e fator", async () => {
  await ligarD1();
  sqlite
    .query(
      "INSERT INTO social_seguidores_base (artista_norm, rede_norm, base, fator, atualizado_em) VALUES ('nova valente','instagram',1234567,1.05,'2026-12-16')",
    )
    .run();
  const r = await adminGet();
  expect(r.data.chartsLigado).toBe(false);
  expect(r.data.perfis.find((p) => p.artista === "Nova Valente")).toMatchObject({
    base: 1_234_567,
    fator: 1.05,
  });
  expect(r.data.perfis.find((p) => p.artista === "Pitchfork")).toMatchObject({
    base: null,
    fator: null,
  });
});

test("admin: POST chartsLigado liga e desliga; valor que não é booleano dá 400 e não grava", async () => {
  await ligarD1();
  for (const torto of ["sim", 1, null])
    expect((await adminPost({ chartsLigado: torto })).status).toBe(400);
  expect(kv.has("seguidores-charts-config")).toBe(false);
  const liga = await adminPost({ chartsLigado: true });
  expect(liga.status).toBe(200);
  expect(((await liga.json()) as Previa).data.chartsLigado).toBe(true);
  expect((await adminGet()).data.chartsLigado).toBe(true);
  expect(kv.has("home-config")).toBe(false); // a chave não mexe nos pesos
  expect((await adminPost({ chartsLigado: false })).status).toBe(200);
  expect((await adminGet()).data.chartsLigado).toBe(false);
});

test("admin: salvar pesos não mexe na chave dos charts", async () => {
  await ligarD1();
  await adminPost({ chartsLigado: true });
  expect((await adminPost({ P: 1, C: 2, M: 3, R: 4 })).status).toBe(200);
  const r = await adminGet();
  expect(r.data.chartsLigado).toBe(true);
  expect(r.data.pesos).toEqual({ P: 1, C: 2, M: 3, R: 4 });
});
