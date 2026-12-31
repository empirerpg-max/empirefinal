// Quem GERA a foto do catálogo é só o cron de 10 min — nunca um pedido de
// usuário. Se 50 isolates acordassem juntos depois de uma invalidação, 50
// gravações sairiam de uma vez, e gravação de KV é o segundo teto mais
// apertado do plano gratuito (1.000/dia, com ~384 já em uso).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/foto-catalogo-cron.test.ts
import { test, expect, mock, beforeEach } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

let musicasNoD1: Record<string, unknown>[] = [];
let lerD1Falhou = false;
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = {
  prepare: (sql: string) => ({
    bind: () => ({ all: async () => ({ results: [] }), run: async () => ({}) }),
    all: async () => {
      if (lerD1Falhou) throw new Error("D1 fora");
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
let gravacoes = 0;
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvLoja[k] ?? null,
  put: async (k: string, v: string) => {
    gravacoes++;
    kvLoja[k] = v;
  },
};

const { gerarFotoCatalogoMusicas } = await import(R + "services/fotoCatalogoKv.ts");
const { lerFotoMusicas } = await import(R + "services/fotoCatalogoKv.ts");

beforeEach(() => {
  gravacoes = 0;
  lerD1Falhou = false;
  for (const k of Object.keys(kvLoja)) delete kvLoja[k];
  musicasNoD1 = [
    { chave: "a", titulo: "Artista - Música", codigo_unico: "EMP1" },
    { chave: "b", titulo: "Artista - Outra", codigo_unico: "EMP2" },
  ];
});

test("o cron gera a foto a partir do D1 e ela fica legível", async () => {
  const r = await gerarFotoCatalogoMusicas();
  expect(r.gravou).toBe(true);
  expect(r.registros).toBe(2);
  expect(gravacoes).toBe(1);
  const foto = await lerFotoMusicas();
  expect(foto?.length).toBe(2);
});

test("D1 sem música nenhuma: NÃO grava foto vazia (apagaria o catálogo da tela)", async () => {
  musicasNoD1 = [];
  const r = await gerarFotoCatalogoMusicas();
  expect(r.gravou).toBe(false);
  expect(gravacoes).toBe(0);
});

test("D1 fora do ar: não grava nada e não lança (o cron nunca quebra por isso)", async () => {
  lerD1Falhou = true;
  const r = await gerarFotoCatalogoMusicas();
  expect(r.gravou).toBe(false);
  expect(gravacoes).toBe(0);
});

test("uma rodada = UMA gravação de KV (teto de 1.000/dia; 144 rodadas cabem)", async () => {
  await gerarFotoCatalogoMusicas();
  await gerarFotoCatalogoMusicas();
  await gerarFotoCatalogoMusicas();
  expect(gravacoes).toBe(3);
});
