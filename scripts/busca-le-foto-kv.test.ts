// A busca montava o índice com `readMusicasFromD1()` chamado DIRETO — fora do
// cache do catálogo. Eram ~1.000 linhas do D1 a cada isolate frio que recebesse
// uma busca, somadas às do catálogo. Agora passa pelo mesmo caminho, que olha a
// foto do KV antes do D1.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/busca-le-foto-kv.test.ts
import { test, expect, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

let linhasLidasNoD1 = 0;
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = {
  prepare: (sql: string) => ({
    bind: () => ({ all: async () => ({ results: [] }), run: async () => ({}) }),
    all: async () => {
      if (sql.includes("FROM musicas")) linhasLidasNoD1 += 2;
      return { results: sql.includes("FROM musicas") ? [{ chave: "a", titulo: "A - B" }, { chave: "c", titulo: "C - D" }] : [] };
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

const { gravarFotoMusicas } = await import(R + "services/fotoCatalogoKv.ts");
const { obterIndiceBusca, esquecerIndiceBusca } = await import(R + "controllers/buscaController.ts");

test("com foto no KV, montar o índice da busca não lê linha nenhuma de `musicas`", async () => {
  await gravarFotoMusicas(undefined, [{ "Título": "A - B", Titulo: "A - B" }], Date.now());
  esquecerIndiceBusca();
  linhasLidasNoD1 = 0;

  await obterIndiceBusca();

  expect(linhasLidasNoD1).toBe(0);
});
