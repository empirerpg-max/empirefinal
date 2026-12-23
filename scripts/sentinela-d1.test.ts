import { expect, test } from "bun:test";
import { comRota, LIMIAR_LINHAS, resumoDaConsulta, vigiarD1 } from "../backend/src/services/sentinelaD1";

function bancoFalso(linhas: number) {
  const gravados: { sql: string; args: unknown[] }[] = [];
  const stmt = (sql: string, args: unknown[] = []) => ({
    sql,
    args,
    bind: (...a: unknown[]) => stmt(sql, a),
    all: async () => ({ results: [{ ok: 1 }], meta: { rows_read: linhas } }),
    run: async () => ({ meta: { rows_read: linhas } }),
    first: async () => ({ ok: 1 }),
  });
  const db = {
    prepare: (sql: string) => stmt(sql),
    batch: async (l: ReturnType<typeof stmt>[]) => {
      l.forEach((s) => gravados.push({ sql: s.sql, args: s.args }));
      return l.map(() => ({ meta: { rows_read: 1 } }));
    },
  };
  return { db, gravados };
}

test("consulta pesada fica registrada com a rota e o começo do SQL; leve não", async () => {
  const pesado = bancoFalso(LIMIAR_LINHAS + 10);
  const v = vigiarD1(pesado.db);
  const r = await comRota("GET /api/charts", () => v.prepare("SELECT *\n  FROM chart_semana WHERE x = ?").bind(1).all());
  expect(r).toEqual({ results: [{ ok: 1 }], meta: { rows_read: LIMIAR_LINHAS + 10 } });
  await new Promise((ok) => setTimeout(ok, 0));
  const insert = pesado.gravados.find((g) => g.sql.includes("INSERT INTO d1_leitura_pesada"));
  expect(insert?.args.slice(1, 4)).toEqual(["GET /api/charts", "SELECT * FROM chart_semana WHERE x = ?", LIMIAR_LINHAS + 10]);

  const leve = bancoFalso(100);
  await vigiarD1(leve.db).prepare("SELECT 1").all();
  await new Promise((ok) => setTimeout(ok, 0));
  expect(leve.gravados).toEqual([]);
});

test("first e batch continuam funcionando pelo envelope; o batch recebe as declarações cruas", async () => {
  const b = bancoFalso(5);
  const v = vigiarD1(b.db);
  expect(await v.prepare("SELECT 1").first()).toEqual({ ok: 1 });
  const r = await v.batch([v.prepare("UPDATE t SET a = ?").bind(2)]);
  expect(r).toEqual([{ meta: { rows_read: 1 } }]);
  expect(b.gravados[0]).toEqual({ sql: "UPDATE t SET a = ?", args: [2] });
  expect(vigiarD1(b.db)).toBe(v);
});

test("resumo tira espaços repetidos e corta em 160", () => {
  expect(resumoDaConsulta("SELECT  a\n\n FROM b")).toBe("SELECT a FROM b");
  expect(resumoDaConsulta("x".repeat(300))).toHaveLength(160);
});
