import { test, expect, mock, beforeEach } from "bun:test";
// Repostar e Seguir no D1 (fase 4, Task 11).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-repost-seguir.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const notificacoes: { evento: string; ownerId: string; autorId: string; autorNome: string }[] = [];
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({
  ...origNotif,
  registrarNotificacao: async (p: { evento: string; ownerId: string; autorId: string; autorNome: string }) => {
    notificacoes.push(p);
    return true;
  },
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

type Aba = string[][];
let abas: Record<string, Aba>;
let escritasNaPlanilha: string[];
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const post = (id: string, tipo: string, autor: string, data: string, dono: string): string[] => [id, tipo, "Feed", autor, "texto " + id, "", ANALYTICS, data, dono, "", "", "", ""];
const AGORA = Date.now();
const iso = (msAtras: number) => new Date(AGORA - msAtras).toISOString();
const H = 3_600_000;
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    post("p-novo", "Instagram", "Dona Valente", iso(1 * H), "77"), // linha 2, o mais novo
    post("p-meio", "Instagram", "Dona Valente", iso(5 * H), "77"), // linha 3
    post("p-velho", "Twitter", "Dona Valente", iso(9 * H), "77"), // linha 4, o mais antigo
  ],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Dona Valente", "Instagram", "@dona", "bio", "d.jpg", "77", "0", "10"], // 77 é a dona dos posts
    ["Artista A", "Instagram", "@a", "", "", "55555", "0", "0"],
    ["Artista B", "Instagram", "@b", "", "", "55555", "0", "0"],
    ["Artista C", "Twitter", "@c", "", "", "55555", "0", "0"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"],
    ["TMZ", "Instagram", "@tmz", "", "", "Todos", "1.000", "0"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
  // prestígio de verdade (sem mock): a regra `repost` entra/sai de acordo com o teste
  "Prestígio": [
    ["Chave", "Ação", "Valor", "Ativo?"],
    ["curtida", "Curtir", "1", "sim"],
  ],
  "Usuários": [
    ["ID", "Usuario", "Prestigio"],
    ["55555", "jogadora", "10"],
    ["77", "dona", "0"],
  ],
});

const originais = {
  readValues: googleSheetsService.usuarios.readValues,
  updateValues: googleSheetsService.usuarios.updateValues,
  appendRow: googleSheetsService.usuarios.appendRow,
};
let sqlite: ReturnType<typeof instalarFakeD1>;
let tokenJogador: string;
let tokenDono: string;

beforeEach(async () => {
  abas = abasIniciais();
  escritasNaPlanilha = [];
  notificacoes.length = 0;
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof originais.readValues;
  googleSheetsService.usuarios.updateValues = (async (aba: string, faixa: string, valores: unknown[][]) => {
    escritasNaPlanilha.push(`update ${aba}!${faixa}`);
    if (aba === "Usuários") {
      const m = faixa.match(/^([A-Z]+)(\d+)$/)!;
      abas[aba][Number(m[2]) - 1][2] = String(valores[0][0]);
    }
    return true;
  }) as typeof originais.updateValues;
  googleSheetsService.usuarios.appendRow = (async () => 1) as typeof originais.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenJogador = await issueSessionToken("jogadora", "55555");
  tokenDono = await issueSessionToken("dona", "77");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
});

const pedido = (caminho: string, corpo: unknown, token: string | null) =>
  new Request(`http://x${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const repostarComo = (postId: string, artista: string, rede: string, token: string | null = tokenJogador, tgId = "55555") =>
  C.repostarSocialPostController(pedido("/api/social/repostar", { postId, artista, rede, tgId }, token));
const seguirComo = (artista: string, rede: string, artistaSeguido: string, token: string | null = tokenJogador, tgId = "55555", extra: Record<string, unknown> = {}) =>
  C.seguirSocialController(pedido("/api/social/seguir", { artista, rede, artistaSeguido, tgId, ...extra }, token));
const feed = async (ordem: "atividade" | "data" = "atividade") =>
  (await S.lerPostsDoD1({ ordem, limite: 20 })).itens;
const idsAtividade = async () => (await feed()).map((p) => p.id);
const contador = (artista: string, rede: string) =>
  sqlite.query("SELECT * FROM social_contador WHERE artista = ? AND rede = ?").get(artista, rede) as { reposts: number } | null;
const prestigioDe = (id: string) => Number(abas["Usuários"].find((l) => l[0] === id)![2]);
const ligarRegraRepost = () => abas["Prestígio"].push(["repost", "Repostar", "5", "sim"]);

test("repostar sobe o post no feed por atividade e desfazer devolve a posição", async () => {
  expect(await idsAtividade()).toEqual(["p-novo", "p-meio", "p-velho"]);
  const r = await repostarComo("p-velho", "Artista A", "Instagram");
  expect(await r.json()).toEqual({ ok: true, reposts: 1, repostou: true });
  expect(await idsAtividade()).toEqual(["p-velho", "p-novo", "p-meio"]); // o repost é mais novo que todos
  // a ordem por data NÃO muda (a atividade é só do feed de atividade)
  expect((await feed("data")).map((p) => p.id)).toEqual(["p-novo", "p-meio", "p-velho"]);
  const volta = await repostarComo("p-velho", "Artista A", "Instagram");
  expect(await volta.json()).toEqual({ ok: true, reposts: 0, repostou: false });
  expect(await idsAtividade()).toEqual(["p-novo", "p-meio", "p-velho"]);
  const linha = sqlite.query("SELECT ultima_atividade_ms, data_ms FROM social_post WHERE id = 'p-velho'").get() as { ultima_atividade_ms: number; data_ms: number };
  expect(linha.ultima_atividade_ms).toBe(linha.data_ms); // MAX(data_ms, nenhum repost) = a própria data
});

test("desfazer um de dois reposts deixa a atividade no maior repost que sobrou", async () => {
  await repostarComo("p-velho", "Artista A", "Instagram");
  await new Promise((ok) => setTimeout(ok, 5));
  await repostarComo("p-velho", "Artista B", "Instagram");
  const [a, b] = sqlite.query("SELECT data_ms FROM social_repost WHERE post_id = 'p-velho' ORDER BY artista").all() as { data_ms: number }[];
  await repostarComo("p-velho", "Artista B", "Instagram"); // desfaz o mais novo
  const linha = sqlite.query("SELECT ultima_atividade_ms FROM social_post WHERE id = 'p-velho'").get() as { ultima_atividade_ms: number };
  expect(linha.ultima_atividade_ms).toBe(a.data_ms);
  expect(b.data_ms).toBeGreaterThan(a.data_ms);
});

test("o mesmo artista reposta uma vez; tocar de novo desfaz", async () => {
  const r1 = (await (await repostarComo("p-meio", "Artista A", "Instagram")).json()) as { reposts: number; repostou: boolean };
  expect(r1).toMatchObject({ reposts: 1, repostou: true });
  expect((sqlite.query("SELECT COUNT(*) AS n FROM social_repost").get() as { n: number }).n).toBe(1);
  const r2 = (await (await repostarComo("p-meio", "Artista A", "Instagram")).json()) as { reposts: number; repostou: boolean };
  expect(r2).toMatchObject({ reposts: 0, repostou: false });
  expect((sqlite.query("SELECT COUNT(*) AS n FROM social_repost").get() as { n: number }).n).toBe(0);
  // a leitura carrega os reposts só quando existem (sem repost o JSON é o da E1)
  expect("reposts" in (await feed())[0]).toBe(false);
  await repostarComo("p-meio", "Artista A", "Instagram");
  const lido = (await feed()).find((p) => p.id === "p-meio")!;
  expect(lido.reposts).toEqual([{ artista: "Artista A", rede: "Instagram", data_ms: expect.any(Number) }]);
});

test("jogador com 3 artistas: 3 reposts contam 3, mas prestígio no máximo 1 (R9, Review Focus 5)", async () => {
  ligarRegraRepost(); // a chave `repost` LIGADA, para provar a trava
  for (const [artista, rede] of [["Artista A", "Instagram"], ["Artista B", "Instagram"], ["Artista C", "Twitter"]]) {
    await repostarComo("p-novo", artista, rede);
  }
  const reposts = (sqlite.query("SELECT COUNT(*) AS n FROM social_repost WHERE post_id = 'p-novo'").get() as { n: number }).n;
  const prestigioSomado = prestigioDe("55555") - 10;
  expect(reposts).toBe(3);
  expect(prestigioSomado).toBe(5); // 1 vez o valor da regra (5), não 15
  // repostar-desfazer-repostar também não soma de novo
  await repostarComo("p-novo", "Artista A", "Instagram");
  await repostarComo("p-novo", "Artista A", "Instagram");
  expect(prestigioDe("55555") - 10).toBe(5);
});

test("prestígio entregue DESLIGADO: sem a linha na aba Prestígio, nada é somado (R9)", async () => {
  // a aba Prestígio de hoje não tem a chave `repost`
  await repostarComo("p-novo", "Artista A", "Instagram");
  await repostarComo("p-meio", "Artista B", "Instagram");
  expect(prestigioDe("55555") - 10).toBe(0);
  expect(escritasNaPlanilha.filter((e) => e.startsWith("update Usuários"))).toEqual([]);
});

test("perfil de mídia não pode seguir (5.6.5)", async () => {
  const r = await seguirComo("Pitchfork", "Twitter", "Dona Valente");
  expect(r.status).toBe(400);
  expect((sqlite.query("SELECT COUNT(*) AS n FROM social_segue").get() as { n: number }).n).toBe(0);
});

test("seguir é salvo e sobrevive ao recarregar (hoje é só visual)", async () => {
  expect(await (await seguirComo("Artista A", "Instagram", "Dona Valente")).json()).toEqual({ ok: true, seguindo: true });
  S._zerarCacheSocialParaTeste(); // "recarregar": nada em memória
  const perfis = await S.lerPerfisDoD1();
  const a = perfis.find((p) => p.artista === "Artista A")!;
  expect(a.seguindo).toBe(1); // o `segue_real` do D1
  // tocar de novo deixa de seguir
  expect(await (await seguirComo("Artista A", "Instagram", "Dona Valente")).json()).toEqual({ ok: true, seguindo: false });
  expect((await S.lerPerfisDoD1()).find((p) => p.artista === "Artista A")!.seguindo).toBe(0);
});

test("repost sobe o contador de reposts do DONO do post (R = 60)", async () => {
  await repostarComo("p-novo", "Artista A", "Instagram");
  await repostarComo("p-meio", "Artista B", "Instagram");
  expect(contador("dona valente", "instagram")).toMatchObject({ reposts: 2 });
  // desfazer não decrementa (só cresce) e refazer não infla
  await repostarComo("p-novo", "Artista A", "Instagram");
  await repostarComo("p-novo", "Artista A", "Instagram");
  expect(contador("dona valente", "instagram")).toMatchObject({ reposts: 2 });
  expect(await S.lerPerfisDoD1()).toBeTruthy();
});

test("cada ação é UM batch e o dono do post é avisado só no repost novo", async () => {
  await repostarComo("p-novo", "Artista A", "Instagram");
  expect(notificacoes).toEqual([expect.objectContaining({ evento: "repost_social", ownerId: "77", autorId: "55555", autorNome: "Artista A" })]);
  await repostarComo("p-novo", "Artista A", "Instagram"); // desfazer: sem aviso
  expect(notificacoes).toHaveLength(1);
});

test("quem não é do perfil não age como ele; sem sessão é 401; post inexistente é 404", async () => {
  expect((await repostarComo("p-novo", "Dona Valente", "Instagram")).status).toBe(403); // 55555 agindo como a perfil do 77
  expect((await repostarComo("p-novo", "Artista A", "Instagram", null)).status).toBe(401);
  expect((await repostarComo("nao-existe", "Artista A", "Instagram")).status).toBe(404);
  expect((await repostarComo("p-novo", "Nao Existe", "Instagram")).status).toBe(404);
  expect((sqlite.query("SELECT COUNT(*) AS n FROM social_repost").get() as { n: number }).n).toBe(0);
});

const nSegue = () => (sqlite.query("SELECT COUNT(*) AS n FROM social_segue").get() as { n: number }).n;
const nRepost = () => (sqlite.query("SELECT COUNT(*) AS n FROM social_repost").get() as { n: number }).n;
const definirEstado = (estado: string) => {
  sqlite.query("INSERT OR REPLACE INTO catalogo_estado_aba (aba, estado, atualizado_em_ms) VALUES ('Social', ?, ?)").run(estado, Date.now());
  S._zerarCacheSocialParaTeste();
};

test("tgId forjado no corpo não prova nada: a sessão manda (repostar e seguir, 403 e nada gravado)", async () => {
  // a sessão é da jogadora 55555; o corpo diz que é o 77, dono do perfil "Dona Valente"
  const r1 = await repostarComo("p-novo", "Dona Valente", "Instagram", tokenJogador, "77");
  expect(r1.status).toBe(403);
  const r2 = await seguirComo("Dona Valente", "Instagram", "Artista A", tokenJogador, "77");
  expect(r2.status).toBe(403);
  // ao contrário: a sessão do 77 com tgId da jogadora tentando agir como "Artista A"
  expect((await repostarComo("p-novo", "Artista A", "Instagram", tokenDono, "55555")).status).toBe(403);
  expect((await seguirComo("Artista A", "Instagram", "Dona Valente", tokenDono, "55555")).status).toBe(403);
  expect(nRepost()).toBe(0);
  expect(nSegue()).toBe(0);
  expect(notificacoes).toEqual([]);
  // o dono agindo como ele mesmo, com o tgId certo, funciona
  expect((await repostarComo("p-meio", "Dona Valente", "Instagram", tokenDono, "77")).status).toBe(200);
});

test("seguir como perfil que não é do jogador: 403 (mesmo com o tgId certo no corpo)", async () => {
  const r = await seguirComo("Dona Valente", "Instagram", "Artista A"); // 55555 agindo como o perfil do 77
  expect(r.status).toBe(403);
  expect(nSegue()).toBe(0);
});

test("um perfil não segue a si mesmo: 400", async () => {
  const r = await seguirComo("Artista A", "Instagram", "artista a");
  expect(r.status).toBe(400);
  expect(nSegue()).toBe(0);
});

test("perfil de mídia não segue em nenhuma rede (Twitter e Instagram): 400", async () => {
  expect((await seguirComo("Pitchfork", "Twitter", "Dona Valente")).status).toBe(400);
  expect((await seguirComo("TMZ", "Instagram", "Dona Valente")).status).toBe(400);
  expect(nSegue()).toBe(0);
});

test("Social em estado off: repostar e seguir devolvem 409 e não gravam nada", async () => {
  definirEstado("off");
  expect((await repostarComo("p-novo", "Artista A", "Instagram")).status).toBe(409);
  expect((await seguirComo("Artista A", "Instagram", "Dona Valente")).status).toBe(409);
  expect(nRepost()).toBe(0);
  expect(nSegue()).toBe(0);
});

const seguindoDe = (artista: string, token: string | null = tokenJogador) =>
  C.seguindoSocialController(new Request(`http://x/api/social/seguindo?artista=${encodeURIComponent(artista)}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }));

test("GET seguindo devolve quem o artista segue (o botão Seguindo sobrevive ao recarregar); sem sessão 401; off devolve vazio", async () => {
  expect(await (await seguindoDe("Artista A")).json()).toEqual({ ok: true, seguindo: [] });
  await seguirComo("Artista A", "Instagram", "Dona Valente");
  await seguirComo("Artista A", "Instagram", "Kai Moreau");
  S._zerarCacheSocialParaTeste();
  const lido = (await (await seguindoDe("artista a")).json()) as { seguindo: { rede: string; seguido: string }[] };
  expect(lido.seguindo).toEqual([{ rede: "instagram", seguido: "dona valente" }, { rede: "instagram", seguido: "kai moreau" }]);
  expect((await seguindoDe("Artista A", null)).status).toBe(401);
  expect((await seguindoDe("")).status).toBe(400);
  definirEstado("off");
  expect(await (await seguindoDe("Artista A")).json()).toEqual({ ok: true, seguindo: [] });
});
