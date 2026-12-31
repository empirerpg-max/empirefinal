// Postar numa rede exige ter perfil NELA (pedido do dono, 31/12/2026).
//
// O caso: apareceu em produção um post do TED no TikTok sem @, porque ele só
// tem perfil de Instagram. Perfil quem cria é o artista, então em vez de o app
// remendar a leitura, ele passa a pedir o perfil ANTES de deixar postar — e
// manda criar. O que já foi postado fica como está ("o que passou, passou").
//
// Três ressalvas que o desenho tem de respeitar, achadas ao ler o caminho:
//  1. O pre-save publica no Social pelo MESMO controller (`confiarNoCorpo`).
//     Portão sem ressalva mataria anúncio de lançamento calado.
//  2. O admin precisa poder postar por qualquer um (legado, conserto).
//  3. A conferência usa a MESMA normalização da leitura, senão recusa quem TEM
//     perfil escrito com caixa ou acento diferente — trocar "post sem @" por
//     "jogador que não posta" seria pior que o buraco.
//
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-postar-exige-perfil.test.ts
import { test, expect, mock, beforeEach, describe } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
import type { Database } from "bun:sqlite";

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

const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { ADMIN_TG_ID, issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

// Nova Valente e TED têm perfil SÓ de Instagram — é o caso do TED, de produção.
const PERFIS = [
  ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
  ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "55555", "0", "10"],
  ["TED", "Instagram", "@ted", "bio", "t.jpg", "55555", "0", "10"],
];
const ABAS = () => ({
  SOCIAL_POSTS: [["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"]],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: PERFIS.map((l) => [...l]),
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
});

let sqlite: Database;
let abas: ReturnType<typeof ABAS>;
let tokenJogador: string, tokenAdmin: string;
let consultas: string[];
const orig = { readValues: googleSheetsService.usuarios.readValues, updateValues: googleSheetsService.usuarios.updateValues, appendRow: googleSheetsService.usuarios.appendRow };

beforeEach(async () => {
  abas = ABAS();
  googleSheetsService.usuarios.readValues = (async (a: string) => (abas as Record<string, string[][]>)[a] ?? []) as typeof orig.readValues;
  googleSheetsService.usuarios.updateValues = (async () => true) as typeof orig.updateValues;
  googleSheetsService.usuarios.appendRow = (async () => 2) as typeof orig.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenJogador = await issueSessionToken("Jogadora", "55555");
  tokenAdmin = await issueSessionToken("Admin", ADMIN_TG_ID);
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  consultas = [];
  const db = (globalThis as Record<string, unknown>).__CATALOGO_DB__ as { prepare: (s: string) => unknown };
  const real = db.prepare.bind(db);
  db.prepare = (s: string) => {
    consultas.push(s);
    return real(s);
  };
});

const pedido = (corpo: unknown, token: string | null) =>
  new Request("http://x/api/social/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const postar = (campos: Record<string, unknown>, tgId: string, token: string | null, opcoes = {}) =>
  C.createSocialPostController(pedido({ tgId, payload: JSON.stringify({ texto: "oi", ...campos }) }, token), opcoes);
const nPosts = () => (sqlite.query("SELECT COUNT(*) AS n FROM social_post").get() as { n: number }).n;

describe("postar exige perfil na rede", () => {
  test("rede COM perfil: posta normalmente", async () => {
    const r = await postar({ tipo: "Instagram", autor: "Nova Valente" }, "55555", tokenJogador);
    expect(r.status).toBe(200);
    expect(nPosts()).toBe(1);
  });

  test("rede SEM perfil: recusa, não grava nada e diz o que criar", async () => {
    const antes = nPosts();
    const r = await postar({ tipo: "TikTok", autor: "TED" }, "55555", tokenJogador);
    expect(r.status).toBe(409);
    const j = (await r.json()) as { ok: boolean; error?: string; precisaCriarPerfil?: { artista: string; rede: string } };
    expect(j.ok).toBe(false);
    expect(j.precisaCriarPerfil).toEqual({ artista: "TED", rede: "TikTok" });
    expect(nPosts()).toBe(antes); // falha fechada: nada gravado
  });

  test("caixa e acento não derrubam ninguém: mesma normalização da leitura", async () => {
    // O perfil está como "Nova Valente"/"Instagram"; o corpo manda em minúsculas.
    const r = await postar({ tipo: "instagram", autor: "nova valente" }, "55555", tokenJogador);
    expect(r.status).toBe(200);
  });

  test("pre-save (confiarNoCorpo) passa sem perfil: anúncio de lançamento nunca morre calado", async () => {
    const r = await postar({ tipo: "TikTok", autor: "TED" }, "55555", null, { confiarNoCorpo: true });
    expect(r.status).toBe(200);
    expect(nPosts()).toBe(1);
  });

  test("admin passa sem perfil: precisa poder postar por qualquer um (legado, conserto)", async () => {
    const r = await postar({ tipo: "TikTok", autor: "TED" }, ADMIN_TG_ID, tokenAdmin);
    expect(r.status).toBe(200);
  });

  test("Blackout passa sem perfil: postar sob pseudônimo é recurso do jogo", async () => {
    // O jogador esconde o próprio artista atrás de um apelido que nunca teve
    // perfil. Barrar isso quebraria o recurso — e não é brecha, porque o post
    // de Blackout não é atribuído a artista nenhum (aparece como o apelido).
    const r = await postar({ tipo: "TikTok", autor: "coruja_123", npc_blackout: true }, "55555", tokenJogador);
    expect(r.status).toBe(200);
    expect(nPosts()).toBe(1);
  });

  test("CATRACA de custo: a conferência lê UMA linha, nunca a tabela de perfis", async () => {
    await postar({ tipo: "TikTok", autor: "TED" }, "55555", tokenJogador);
    const dePerfil = consultas.filter((s) => s.includes("FROM social_perfil"));
    expect(dePerfil.length).toBeGreaterThan(0);
    for (const q of dePerfil) {
      expect(q).toMatch(/WHERE/i);
      expect(q).toMatch(/LIMIT 1|artista_norm = \?/i);
    }
  });
});
