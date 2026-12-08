// Fase D, D-II: toda escrita numa aba esquece o cache de valor pronto que
// deriva dela — de UM ponto só (invalidateReadCache do googleSheetsService).
import { describe, expect, test, beforeEach } from "bun:test";
import {
  derivadosDaAba,
  invalidarDerivadosDaAba,
  lerOuMontar,
  TTL_CACHE_COMPARTILHADO_S,
} from "../backend/src/services/cacheKv";
import { __zerarCacheCurtoParaTeste } from "../backend/src/services/shortCache";

const kvFalso = new Map<string, string>();
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvFalso.get(k) ?? null,
  put: async (k: string, v: string) => void kvFalso.set(k, v),
  delete: async (k: string) => void kvFalso.delete(k),
};

beforeEach(() => {
  kvFalso.clear();
  __zerarCacheCurtoParaTeste();
});

describe("cache derivado de aba", () => {
  test("EDIÇÃO CHARTS tem a chave das semanas no índice", () => {
    expect(derivadosDaAba("EDIÇÃO CHARTS")).toContain("edicaoCharts:semanas-por-codigo");
  });

  test("as três abas legadas do fórum estão no índice", () => {
    expect(derivadosDaAba("Comentarios")).toContain("forum:comentarios-legado");
    expect(derivadosDaAba("Comentarios_EmpirePlay")).toContain("forum:comentarios-empireplay-legado");
    expect(derivadosDaAba("Topicos_EmpirePlay")).toContain("forum:topicos-empireplay-legado");
  });

  test("aba sem derivado não quebra nem invalida nada", async () => {
    expect(derivadosDaAba("Musicas")).toEqual([]);
    kvFalso.set("solta", JSON.stringify({ v: 1, dados: 1 }));
    await invalidarDerivadosDaAba("Musicas");
    expect(kvFalso.has("solta")).toBe(true);
  });

  test("escrita na aba esquece a chave derivada no KV e no isolate", async () => {
    let montagens = 0;
    const ler = () =>
      lerOuMontar("edicaoCharts:semanas-por-codigo", TTL_CACHE_COMPARTILHADO_S, async () => {
        montagens++;
        return { EMP001: montagens };
      });

    expect(await ler()).toEqual({ EMP001: 1 });
    expect(await ler()).toEqual({ EMP001: 1 });
    expect(montagens).toBe(1);

    await invalidarDerivadosDaAba("EDIÇÃO CHARTS");
    expect(kvFalso.has("edicaoCharts:semanas-por-codigo")).toBe(false);

    expect(await ler()).toEqual({ EMP001: 2 });
    expect(montagens).toBe(2);
  });
});

// Checagem estática (regra de melhoria contínua da fase D): a invalidação por
// aba tem de continuar saindo de DENTRO do googleSheetsService, que é o único
// ponto por onde toda escrita passa. Se alguém tirar essa linha, todo cache
// derivado volta a depender só do TTL e ninguém percebe em teste de unidade.
describe("o gancho fica no ponto único de escrita", () => {
  test("invalidateReadCache chama invalidarDerivadosDaAba", async () => {
    const fonte = await Bun.file("backend/src/services/googleSheetsService.ts").text();
    const corpo = fonte.slice(fonte.indexOf("function invalidateReadCache"));
    const fim = corpo.indexOf("\n}\n");
    expect(corpo.slice(0, fim)).toContain("invalidarDerivadosDaAba(sheetName)");
  });
});
