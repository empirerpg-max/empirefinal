// O catálogo passa a ler a foto do KV antes de tocar no D1.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/catalogo-le-foto-kv.test.ts
import { test, expect, mock, beforeEach } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

let linhasLidasNoD1 = 0;
const musicasNoD1 = [
  { chave: "a", titulo: "Música do D1", codigo_unico: "EMP1" },
  { chave: "b", titulo: "Outra do D1", codigo_unico: "EMP2" },
];
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = {
  prepare: (sql: string) => ({
    bind: () => ({ all: async () => ({ results: [] }), run: async () => ({}) }),
    all: async () => {
      if (sql.includes("FROM musicas")) linhasLidasNoD1 += musicasNoD1.length;
      return { results: sql.includes("FROM musicas") ? musicasNoD1 : [] };
    },
    run: async () => ({}),
  }),
  batch: async () => [],
};

const Greal = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  readSheetObjects: async () => [],
  googleSheetsService: {
    ...Greal.googleSheetsService,
    principal: { ...Greal.googleSheetsService.principal, readValues: async () => [] },
  },
}));

const kvLoja: Record<string, string> = {};
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvLoja[k] ?? null,
  put: async (k: string, v: string) => {
    kvLoja[k] = v;
  },
};

const { gravarFotoMusicas, CHAVE_FOTO_MUSICAS } = await import(R + "services/fotoCatalogoKv.ts");
const { musicasDoD1OuPlanilha } = await import(R + "controllers/empirePlayController.ts");
const { invalidateCache } = await import(R + "services/shortCache.ts");
const { CHAVE_CACHE_CATALOGO_MUSICAS } = await import(R + "services/musicasDbService.ts");

beforeEach(() => {
  linhasLidasNoD1 = 0;
  for (const k of Object.keys(kvLoja)) delete kvLoja[k];
  invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS);
});

test("com foto no KV: o catálogo responde sem ler NENHUMA linha do D1", async () => {
  await gravarFotoMusicas(undefined, [{ Titulo: "Música da foto" }], Date.now());
  invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS);

  const r = await musicasDoD1OuPlanilha();

  expect(linhasLidasNoD1).toBe(0);
  expect(r).toEqual([{ Titulo: "Música da foto" }]);
});

test("sem foto: lê o D1 como sempre leu (o pior caso é o comportamento de hoje)", async () => {
  const r = await musicasDoD1OuPlanilha();
  expect(linhasLidasNoD1).toBe(musicasNoD1.length);
  expect(r.length).toBe(musicasNoD1.length);
});

test("foto vazia no KV não apaga o catálogo: cai no D1", async () => {
  kvLoja[CHAVE_FOTO_MUSICAS] = JSON.stringify({ geradaEmMs: Date.now(), registros: [] });
  const r = await musicasDoD1OuPlanilha();
  expect(linhasLidasNoD1).toBe(musicasNoD1.length);
  expect(r.length).toBe(musicasNoD1.length);
});

test("ler o catálogo NUNCA grava a foto (50 isolates acordando não viram 50 gravações)", async () => {
  let gravacoes = 0;
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async () => null,
    put: async () => {
      gravacoes++;
    },
  };
  invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS);

  await musicasDoD1OuPlanilha();

  expect(gravacoes).toBe(0);
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kvLoja[k] ?? null,
    put: async (k: string, v: string) => {
      kvLoja[k] = v;
    },
  };
});
