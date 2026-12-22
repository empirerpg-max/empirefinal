import { test, expect, mock, beforeEach } from "bun:test";
// Base de seguidores dos charts somada na leitura do perfil, atrás da chave do KV (desenho de 22/12).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-seguidores-base.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const S = await import(R + "services/socialDbService.ts");
const B = await import(R + "services/socialSeguidoresBase.ts");
const { invalidateCache } = await import(R + "services/shortCache.ts");

const CONTA = 2 * 120 + 10 * 15; // posts 2, curtidas 10, pesos padrão
const abas = () => ({
  posts: [["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"]],
  comentarios: [["postId", "autor", "texto", "data", "tg"]],
  perfis: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "0", "10"],
    ["Têd", "Instagram", "@ted", "bio", "t.jpg", "88", "0", "0"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "777", "0"],
  ],
  news: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
});

let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
beforeEach(async () => {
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
  expect((await S.migrarSocialDasAbas(abas())).conferido).toBe(true);
  S._zerarCacheSocialParaTeste();
  sqlite
    .query("INSERT INTO social_contador (artista, rede, posts, curtidas) VALUES ('nova valente','instagram',2,10), ('ted','instagram',2,10)")
    .run();
});

const porArtista = async (artista: string) =>
  ((await S.lerPerfisDoD1()) as { artista: string; rede: string; seguidores: number }[]).filter((p) => p.artista === artista);
const seguidores = async (artista: string) => (await porArtista(artista))[0].seguidores;
const base = (artista: string, rede: string, valor: number) =>
  sqlite.query("INSERT INTO social_seguidores_base (artista_norm, rede_norm, base) VALUES (?, ?, ?)").run(artista, rede, valor);
const ligar = () => B.definirConfigSeguidoresCharts({ ligado: true });

test("chave desligada por padrão: número igual ao de hoje mesmo com linha na base", async () => {
  base("nova valente", "instagram", 98_700_000);
  expect(await B.lerConfigSeguidoresCharts()).toEqual({ ligado: false });
  expect(await seguidores("Nova Valente")).toBe(CONTA);
  expect((await S.lerPerfilDoD1("Nova Valente", "Instagram"))!.perfil.seguidores).toBe(CONTA);
});

test("chave ligada: soma a base na lista e no perfil único; desligar volta na hora", async () => {
  base("nova valente", "instagram", 98_700_000);
  expect(await seguidores("Nova Valente")).toBe(CONTA);
  await ligar();
  expect(await seguidores("Nova Valente")).toBe(98_700_000 + CONTA);
  const um = (await S.lerPerfilDoD1("Nova Valente", "Instagram"))!;
  expect(um.perfil.seguidores).toBe(98_700_000 + CONTA);
  expect(um.contagens.seguidores).toBe(98_700_000 + CONTA);
  await B.definirConfigSeguidoresCharts({ ligado: false });
  expect(await seguidores("Nova Valente")).toBe(CONTA);
});

test("ligada, sem linha na base: piso de 50 mil", async () => {
  await ligar();
  expect(await seguidores("Nova Valente")).toBe(50_000 + CONTA);
});

test("ligada, base acima do teto é presa no teto e os posts somam por cima", async () => {
  base("nova valente", "instagram", 200_000_000);
  await ligar();
  expect(await seguidores("Nova Valente")).toBe(120_000_000 + CONTA);
});

test("ligada, perfil de mídia continua com o número da planilha", async () => {
  base("pitchfork", "twitter", 40_000_000);
  await ligar();
  expect(await seguidores("Pitchfork")).toBe(777);
});

test("ligada, base em rede sem perfil não cria perfil nem vaza para outra rede", async () => {
  base("ted", "twitter", 30_000_000);
  await ligar();
  const ted = await porArtista("Têd");
  expect(ted.map((p) => p.rede)).toEqual(["Instagram"]);
  expect(ted[0].seguidores).toBe(50_000 + CONTA);
  expect(await S.lerPerfilDoD1("Têd", "Twitter")).toBeNull();
});

test("redeCurta e garantirTabelas idempotente", async () => {
  expect(["instagram", "tiktok", "twitter", "youtube", "", "constructor"].map((r) => B.redeCurta(r))).toEqual([
    "ig", "tt", "tw", null, null, null,
  ]);
  const d = (globalThis as any).__CATALOGO_DB__;
  await B.garantirTabelasSeguidoresBase(d);
  await B.garantirTabelasSeguidoresBase(d);
});

test("config torta ou KV fora do ar = desligada, e a falha não fica guardada", async () => {
  kv.set("seguidores-charts-config", "{torto");
  expect(await B.lerConfigSeguidoresCharts()).toEqual({ ligado: false });
  invalidateCache("seguidores-charts-config");
  kv.set("seguidores-charts-config", JSON.stringify({ ligado: "sim" }));
  expect(await B.lerConfigSeguidoresCharts()).toEqual({ ligado: false });
  invalidateCache("seguidores-charts-config");
  const g = globalThis as Record<string, any>;
  const bom = g.__FLAGS_KV__;
  g.__FLAGS_KV__ = { ...bom, get: async () => { throw new Error("KV fora do ar"); } };
  expect(await B.lerConfigSeguidoresCharts()).toEqual({ ligado: false });
  g.__FLAGS_KV__ = bom;
  kv.set("seguidores-charts-config", JSON.stringify({ ligado: true }));
  expect(await B.lerConfigSeguidoresCharts()).toEqual({ ligado: true });
});
