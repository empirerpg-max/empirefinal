// A sentinela grava em `d1_leitura_pesada` desde 22/12 — e NADA no app lia essa
// tabela. No caso de 30/12 (teto estourado às 17h30) a prova do culpado podia
// estar lá e a única forma de alcançá-la era consultar o D1 na mão, o que gasta
// mais leitura justamente quando a leitura acabou. Esta rota é o olho que
// faltava. Uso: bash scripts/rodar-testes-isolados.sh scripts/d1-leitura-rota.test.ts
import { test, expect, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
let admin = true;

mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => null,
  requestProvesAdmin: async () => admin,
  extractBearerToken: () => "tok",
}));

let linhas: Record<string, unknown>[] = [];
const db = {
  prepare: (sql: string) => ({
    sql,
    bind: (...a: unknown[]) => ({ sql, args: a, all: async () => ({ results: linhas }) }),
    all: async () => ({ results: linhas }),
    run: async () => ({}),
  }),
};
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = db;

const { adminD1LeituraController } = await import(R + "controllers/adminD1LeituraController.ts");

const pedir = async (q = "") => {
  const r = await adminD1LeituraController(new Request(`https://x/api/gestao/admin/d1-leitura${q}`));
  return { status: r.status, corpo: await r.json() };
};

test("sem ser admin: 403", async () => {
  admin = false;
  const { status } = await pedir();
  expect(status).toBe(403);
  admin = true;
});

test("devolve as rotas que mais leram no dia, da maior para a menor", async () => {
  linhas = [
    { dia: "2026-12-30", rota: "GET /api/empire-play/musicas", consulta: "(conta do dia)", vezes: 4200, linhas: 4_200_000, maior: 0, ultima_ms: 1 },
    { dia: "2026-12-30", rota: "GET /api/busca", consulta: "(conta do dia)", vezes: 300, linhas: 900_000, maior: 0, ultima_ms: 2 },
    { dia: "2026-12-30", rota: "GET /api/busca", consulta: "SELECT * FROM musicas", consultaDetalhe: true, vezes: 300, linhas: 300_000, maior: 1000, ultima_ms: 2 },
  ];
  const { status, corpo } = await pedir("?dia=2026-12-30");
  expect(status).toBe(200);
  expect(corpo.dia).toBe("2026-12-30");
  expect(corpo.totalLinhas).toBe(5_100_000);
  expect(corpo.rotas[0].rota).toBe("GET /api/empire-play/musicas");
  expect(corpo.rotas[0].linhas).toBe(4_200_000);
  expect(corpo.rotas[1].rota).toBe("GET /api/busca");
  // O teto do plano gratuito, para a pessoa ver de longe onde está.
  expect(corpo.tetoDiario).toBe(5_000_000);
  expect(corpo.percentualDoTeto).toBe(102);
});

test("dia sem registro nenhum não quebra", async () => {
  linhas = [];
  const { status, corpo } = await pedir();
  expect(status).toBe(200);
  expect(corpo.rotas).toEqual([]);
  expect(corpo.totalLinhas).toBe(0);
});
