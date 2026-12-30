import { expect, test } from "bun:test";
import {
  comRota,
  LIMIAR_PEDIDO,
  PISO_CONSULTA,
  resumoDaConsulta,
  rotaNormalizada,
  TOTAL_DO_PEDIDO,
  vigiarD1,
} from "../backend/src/services/sentinelaD1";

function bancoFalso(linhasPor: (sql: string) => number, falharGravacao = false) {
  const lotes: { sql: string; args: unknown[] }[][] = [];
  const stmt = (sql: string, args: unknown[] = []) => ({
    sql,
    args,
    bind: (...a: unknown[]) => stmt(sql, a),
    all: async () => ({ results: [{ ok: 1 }], meta: { rows_read: linhasPor(sql) } }),
    run: async () => ({ meta: { rows_read: linhasPor(sql) } }),
    first: async () => ({ ok: 1 }),
  });
  const db = {
    prepare: (sql: string) => stmt(sql),
    batch: async (l: ReturnType<typeof stmt>[]) => {
      if (falharGravacao && l.some((s) => s.sql.includes("d1_leitura_pesada"))) throw new Error("caiu");
      lotes.push(l.map((s) => ({ sql: s.sql, args: s.args })));
      return l.map(() => ({ meta: { rows_read: 1 } }));
    },
  };
  return { db, lotes };
}
const registros = (lotes: { sql: string; args: unknown[] }[][]) =>
  lotes.flat().filter((g) => g.sql.includes("INSERT INTO d1_leitura_pesada"));

test("pedido pesado por MUITAS consultas médias vira UMA gravação: total + as consultas que mais leram, pelo waitUntil", async () => {
  const b = bancoFalso((sql) => (sql.includes("chart") ? 5_000 : 100));
  const v = vigiarD1(b.db);
  const fila: Promise<unknown>[] = [];
  await comRota(
    "GET /api/charts",
    async () => {
      for (let i = 0; i < 6; i++) await v.prepare("SELECT * FROM chart_semana WHERE x = ?").bind(i).all();
      await v.prepare("SELECT 1").all();
    },
    (p) => fila.push(p),
  );
  expect(fila).toHaveLength(1);
  await Promise.all(fila);
  expect(b.lotes).toHaveLength(1); // uma gravação só, em lote
  const r = registros(b.lotes);
  expect(r.map((x) => x.args.slice(1, 5))).toEqual([
    ["GET /api/charts", TOTAL_DO_PEDIDO, 1, 30_100],
    ["GET /api/charts", "SELECT * FROM chart_semana WHERE x = ?", 6, 30_000],
  ]);
});

test("pedido leve não grava nada; consulta abaixo do piso só entra no total", async () => {
  const b = bancoFalso(() => PISO_CONSULTA - 1);
  const v = vigiarD1(b.db);
  await comRota("GET /api/x", async () => {
    await v.prepare("SELECT 1").all();
  });
  expect(b.lotes).toEqual([]);
  expect(LIMIAR_PEDIDO).toBeGreaterThan(PISO_CONSULTA);
});

test("gravação que falha e erro dentro do pedido não derrubam nada; o erro do pedido sobe igual", async () => {
  const b = bancoFalso(() => LIMIAR_PEDIDO, true);
  const v = vigiarD1(b.db);
  const aviso = console.warn;
  console.warn = () => {};
  try {
    const fila: Promise<unknown>[] = [];
    const r = await comRota("GET /api/y", async () => (await v.prepare("SELECT 2").all()) as unknown, (p) => fila.push(p));
    expect(r).toMatchObject({ meta: { rows_read: LIMIAR_PEDIDO } });
    await Promise.all(fila);
    await expect(
      comRota("GET /api/z", async () => {
        await v.prepare("SELECT 3").all();
        throw new Error("do pedido");
      }),
    ).rejects.toThrow("do pedido");
  } finally {
    console.warn = aviso;
  }
});

test("first e batch continuam funcionando pelo envelope; o batch recebe as declarações cruas", async () => {
  const b = bancoFalso(() => 5);
  const v = vigiarD1(b.db);
  expect(await v.prepare("SELECT 1").first()).toEqual({ ok: 1 });
  const r = await v.batch([v.prepare("UPDATE t SET a = ?").bind(2)]);
  expect(r).toEqual([{ meta: { rows_read: 1 } }]);
  expect(b.lotes[0]![0]).toEqual({ sql: "UPDATE t SET a = ?", args: [2] });
  expect(vigiarD1(b.db)).toBe(v);
});

test("rota sem pedaço variável; resumo sem espaços repetidos e cortado em 160", () => {
  expect(rotaNormalizada("GET", "/api/playlists/abc123")).toBe("GET /api/playlists/:id");
  expect(rotaNormalizada("POST", "/api/editar/musica/POST-c6aa94fb")).toBe("POST /api/editar/musica/:id");
  expect(rotaNormalizada("GET", "/api/social/posts")).toBe("GET /api/social/posts");
  expect(resumoDaConsulta("SELECT  a\n\n FROM b")).toBe("SELECT a FROM b");
  expect(resumoDaConsulta("x".repeat(300))).toHaveLength(160);
});

// ---------------------------------------------------------------------------
// Caso 30/12/2026: o teto estourou (6,75 M de linhas em 24 h) e a sentinela não
// registrou NADA. Causa: o consumo real não é feito de pedidos gigantes, e sim
// de muitos pedidos de ~1.000 linhas (o `SELECT * FROM musicas` do catálogo) —
// 25 vezes ABAIXO do LIMIAR_PEDIDO. A sentinela procurava a forma errada de
// pico. Agora ela soma TODO pedido numa conta por rota e descarrega de vez em
// quando, numa gravação só: leitura é o teto apertado (5 M/dia), gravação é o
// folgado (100 mil/dia).

test("pedidos LEVES somam na conta do dia por rota (o que o limiar não via)", async () => {
  const { contaDoDiaParaTeste, zerarContaDoDia } = await import("../backend/src/services/sentinelaD1");
  zerarContaDoDia();
  const b = bancoFalso(() => 1_000);
  const v = vigiarD1(b.db);

  for (let i = 0; i < 3; i++) {
    await comRota("GET /api/empire-play/musicas", async () => {
      await v.prepare("SELECT * FROM musicas").all();
    });
  }

  // Nenhum pedido chegou perto de LIMIAR_PEDIDO, então o registro antigo não
  // gravou nada — e eram 3.000 linhas.
  expect(registros(b.lotes).length).toBe(0);
  expect(contaDoDiaParaTeste().get("GET /api/empire-play/musicas")).toEqual({ pedidos: 3, linhas: 3_000 });
});

test("descarregar grava a conta e esvazia (não conta duas vezes)", async () => {
  const { contaDoDiaParaTeste, zerarContaDoDia, descarregarContaDoDia } = await import(
    "../backend/src/services/sentinelaD1"
  );
  zerarContaDoDia();
  const b = bancoFalso(() => 500);
  const v = vigiarD1(b.db);
  await comRota("GET /api/x", async () => {
    await v.prepare("SELECT 1 FROM t").all();
  });

  await descarregarContaDoDia();

  expect(contaDoDiaParaTeste().size).toBe(0);
  const gravados = registros(b.lotes);
  expect(gravados.length).toBe(1);
  expect(gravados[0].args).toContain("GET /api/x");
});

test("sem nada para descarregar, não gasta gravação", async () => {
  const { zerarContaDoDia, descarregarContaDoDia } = await import("../backend/src/services/sentinelaD1");
  zerarContaDoDia();
  const b = bancoFalso(() => 0);
  vigiarD1(b.db);

  await descarregarContaDoDia();

  expect(b.lotes.length).toBe(0);
});
