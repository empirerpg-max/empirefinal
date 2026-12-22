import { test, expect } from "bun:test";
// Medidor de custo por PEDIDO (fase D, Task 1): conta chamadas ao Google Sheets
// e operações no D1 de cada pedido, sem limitar nada.
// Uso: bun test scripts/medidor-custo.test.ts
const M = await import("../backend/src/services/medidorCusto.ts");
const O = await import("../backend/src/services/orcamentoChamadas.ts");

const pausa = () => new Promise((ok) => setTimeout(ok, 1));

test("fora de um medidor, custoAtual() é undefined e registrar não quebra", () => {
  expect(M.custoAtual()).toBeUndefined();
  M.registrarSheets();
  M.registrarD1(5);
  expect(M.custoAtual()).toBeUndefined();
});

test("conta sheets e d1 separados dentro do medidor", async () => {
  const c = await M.comMedidor(async () => {
    M.registrarSheets();
    M.registrarSheets(2);
    M.registrarD1();
    return M.custoAtual()!;
  });
  expect(c.sheets).toBe(3);
  expect(c.d1).toBe(1);
  expect(M.custoAtual()).toBeUndefined();
});

// Armadilha I4 do orçamento: dois pedidos no MESMO isolate não podem se misturar.
test("dois pedidos no mesmo isolate não se misturam", async () => {
  const um = M.comMedidor(async () => {
    M.registrarSheets();
    await pausa();
    M.registrarSheets();
    await pausa();
    return M.custoAtual()!;
  });
  const dois = M.comMedidor(async () => {
    await pausa();
    M.registrarD1(4);
    return M.custoAtual()!;
  });
  const [a, b] = await Promise.all([um, dois]);
  expect([a.sheets, a.d1]).toEqual([2, 0]);
  expect([b.sheets, b.d1]).toEqual([0, 4]);
});

// Step 1 do plano: o orçamento passa a CONTAR mesmo fora de um `comOrcamento`
// (antes devolvia Infinity e não registrava nada em lugar nenhum).
test("registrarChamadaExterna conta como sheets no medidor, mesmo sem orçamento", async () => {
  const c = await M.comMedidor(async () => {
    O.registrarChamadaExterna();
    O.registrarChamadaExterna(2);
    expect(O.chamadasRestantes()).toBe(Infinity); // nada passou a ser limitado
    return M.custoAtual()!;
  });
  expect(c.sheets).toBe(3);
  expect(c.d1).toBe(0);
});

test("registrarChamadaExterna(n, 'd1') conta como d1, e dentro do orçamento ainda limita", async () => {
  const c = await M.comMedidor(async () => {
    const resto = await O.comOrcamento(5, async () => {
      O.registrarChamadaExterna(2, "d1");
      O.registrarChamadaExterna();
      return O.chamadasRestantes();
    });
    expect(resto).toBe(2);
    return M.custoAtual()!;
  });
  expect(c.sheets).toBe(1);
  expect(c.d1).toBe(2);
});

test("cabeçalho x-custo no formato sheets=<n>;d1=<n>;ms=<n>", () => {
  const c = { sheets: 4, d1: 2, inicioMs: 1000 };
  expect(M.cabecalhoCusto(c, 1123)).toBe("sheets=4;d1=2;ms=123");
});

// --- medirD1: conta as operações do D1 sem mudar o que o banco devolve ----
function bancoFalso() {
  const chamadas: string[] = [];
  const stmt = (sql: string) => ({
    bind(...v: unknown[]) {
      chamadas.push(`bind ${sql} ${JSON.stringify(v)}`);
      return stmt(sql);
    },
    async run() {
      chamadas.push(`run ${sql}`);
      return { results: [], success: true };
    },
    async all() {
      chamadas.push(`all ${sql}`);
      return { results: [{ a: 1 }], success: true };
    },
  });
  return {
    chamadas,
    db: {
      prepare: (sql: string) => stmt(sql),
      async batch(sts: unknown[]) {
        chamadas.push(`batch ${sts.length}`);
        return sts.map(() => ({ results: [], success: true }));
      },
    },
  };
}

test("medirD1 conta run, all e batch e devolve o mesmo resultado", async () => {
  const { db, chamadas } = bancoFalso();
  const c = await M.comMedidor(async () => {
    const m = M.medirD1(db);
    await m.prepare("SELECT 1").run();
    const r = await m.prepare("SELECT 2").bind(7).all();
    expect(r.results).toEqual([{ a: 1 }]);
    await m.batch([m.prepare("A"), m.prepare("B")]);
    return M.custoAtual()!;
  });
  expect(c.d1).toBe(3); // run + all + batch (batch = 1 viagem)
  expect(c.sheets).toBe(0);
  expect(chamadas).toEqual(["run SELECT 1", 'bind SELECT 2 [7]', "all SELECT 2", "batch 2"]);
});

// Caches do app são WeakMap chaveados no objeto do banco (porteiroD1 `tabelasProntas`,
// usoService `tabelasGarantidas`): dois envelopes para o mesmo banco furariam esses caches.
// O `batch` real do D1 só aceita as declarações DELE. Um envelope que repassasse
// os próprios embrulhos derrubaria toda gravação em lote do app (porteiro, fila
// de backup, migrações) só por ligar a medição.
test("medirD1 entrega ao batch as declarações CRUAS do banco, não os envelopes", async () => {
  const recebidas: unknown[] = [];
  const cruas: unknown[] = [];
  const crua = () => {
    const s = { bind: () => crua(), run: async () => ({ results: [], success: true }), all: async () => ({ results: [], success: true }) };
    cruas.push(s);
    return s;
  };
  const db = {
    prepare: () => crua(),
    batch: async (sts: unknown[]) => {
      recebidas.push(...sts);
      return sts.map(() => ({ results: [], success: true }));
    },
  };
  await M.comMedidor(async () => {
    const m = M.medirD1(db);
    await m.batch([m.prepare("A"), m.prepare("B").bind(1)]);
  });
  expect(recebidas).toHaveLength(2);
  for (const r of recebidas) expect(cruas).toContain(r);
});

test("medirD1 devolve SEMPRE o mesmo envelope para o mesmo banco", () => {
  const { db } = bancoFalso();
  expect(M.medirD1(db)).toBe(M.medirD1(db));
  const outro = bancoFalso();
  expect(M.medirD1(outro.db)).not.toBe(M.medirD1(db));
});

// O `getCatalogoDb()` é o único portão do D1 no app (302 usos, todos por ele):
// é lá que o envelope entra. Com a medição desligada devolve o banco CRU —
// "desligada = nenhum custo a mais" (plano, Task 1 Step 2).
const DB = await import("../backend/src/services/catalogoDbService.ts");

test("getCatalogoDb: banco cru fora do medidor, envelope que conta dentro dele", async () => {
  const { db } = bancoFalso();
  (globalThis as Record<string, unknown>).__CATALOGO_DB__ = db;
  try {
    expect(DB.getCatalogoDb()).toBe(db);
    const c = await M.comMedidor(async () => {
      const d = DB.getCatalogoDb()!;
      expect(d).not.toBe(db);
      await d.prepare("SELECT 1").run();
      return M.custoAtual()!;
    });
    expect(c.d1).toBe(1);
    expect(DB.getCatalogoDb()).toBe(db);
  } finally {
    delete (globalThis as Record<string, unknown>).__CATALOGO_DB__;
  }
});
