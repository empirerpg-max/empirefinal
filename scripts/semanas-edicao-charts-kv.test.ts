// Fase D, D-II (pedido do dono, 08/12): as "semanas no chart" da rota
// GET /api/empire-play/forum/:tipo/:id saem do KV, não de duas leituras de
// 5.000 linhas por isolate a cada 60 s. Comparador: o mapa novo tem de ser
// IDÊNTICO ao que o código antigo montava sobre as mesmas colunas.
import { describe, expect, test, beforeEach } from "bun:test";
import { normalizeComparison } from "../backend/src/services/googleSheetsService";
import { __zerarCacheCurtoParaTeste } from "../backend/src/services/shortCache";

const kvFalso = new Map<string, string>();
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvFalso.get(k) ?? null,
  put: async (k: string, v: string) => void kvFalso.set(k, v),
  delete: async (k: string) => void kvFalso.delete(k),
};

/** O código ANTIGO, copiado literalmente (commit 2c78a27d), como referência. */
function mapaAntigo(colF: string[][], colBD: string[][]): Map<string, number> {
  const mapa = new Map<string, number>();
  const total = Math.max(colF.length, colBD.length);
  for (let i = 0; i < total; i++) {
    const codigo = normalizeComparison(colBD[i]?.[0] || "");
    const semanas = Number(colF[i]?.[0]);
    if (codigo && !Number.isNaN(semanas) && colF[i]?.[0]) mapa.set(codigo, semanas);
  }
  return mapa;
}

const COL_F = [["12"], ["3"], [""], ["naoNumero"], ["7"], ["0"]];
const COL_BD = [["EMP001"], ["EMP002"], ["EMP003"], ["EMP004"], [""], ["EMP006"]];

beforeEach(() => {
  kvFalso.clear();
  __zerarCacheCurtoParaTeste();
});

describe("semanas da EDIÇÃO CHARTS no KV", () => {
  test("mapa novo é idêntico ao antigo, chave por chave", async () => {
    const { semanasPorCodigoDeColunas } = await import("../backend/src/controllers/empirePlayController");
    const novo = semanasPorCodigoDeColunas(COL_F, COL_BD);
    const antigo = mapaAntigo(COL_F, COL_BD);
    expect(Object.keys(novo).sort()).toEqual([...antigo.keys()].sort());
    for (const [k, v] of antigo) expect(novo[k]).toBe(v);
  });

  test("linha sem código, sem semana ou com semana não numérica fica fora", async () => {
    const { semanasPorCodigoDeColunas } = await import("../backend/src/controllers/empirePlayController");
    const novo = semanasPorCodigoDeColunas(COL_F, COL_BD);
    expect(novo["emp001"]).toBe(12);
    expect(novo["emp003"]).toBeUndefined();
    expect(novo["emp004"]).toBeUndefined();
    expect(novo["emp006"]).toBe(0);
  });

  test("semana 0 vale 0, não null (não pode virar 'sem dado')", async () => {
    const { semanasPorCodigoDeColunas } = await import("../backend/src/controllers/empirePlayController");
    expect(semanasPorCodigoDeColunas([["0"]], [["EMP900"]])["emp900"]).toBe(0);
  });

  test("a chave do mapa está no índice de invalidação por aba", async () => {
    const { CHAVE_CACHE_SEMANAS_EDICAO_CHARTS } = await import("../backend/src/controllers/empirePlayController");
    const { derivadosDaAba } = await import("../backend/src/services/cacheKv");
    expect(derivadosDaAba("EDIÇÃO CHARTS")).toContain(CHAVE_CACHE_SEMANAS_EDICAO_CHARTS);
  });

  test("segundo isolate não lê a planilha de novo: o mapa vem do KV", async () => {
    const { lerOuMontar, TTL_CACHE_COMPARTILHADO_S } = await import("../backend/src/services/cacheKv");
    let leituras = 0;
    const montar = async () => {
      leituras += 2; // F2:F5000 + BD2:BD5000
      const { semanasPorCodigoDeColunas } = await import("../backend/src/controllers/empirePlayController");
      return semanasPorCodigoDeColunas(COL_F, COL_BD);
    };
    await lerOuMontar("edicaoCharts:semanas-por-codigo", TTL_CACHE_COMPARTILHADO_S, montar);
    expect(leituras).toBe(2);
    __zerarCacheCurtoParaTeste(); // isolate novo, KV continua cheio
    const doKv = await lerOuMontar("edicaoCharts:semanas-por-codigo", TTL_CACHE_COMPARTILHADO_S, montar);
    expect(leituras).toBe(2);
    expect(doKv["emp001"]).toBe(12);
  });
});
