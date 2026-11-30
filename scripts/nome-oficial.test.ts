// Nome oficial do jogador (caso Vicky, 28/11/2026): com a aba Usuários fora
// do ar, o comentário gravava o LOGIN ("vicccky") em vez do nome ("Vicky").
import { test, expect, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

let falhar = false;
let leituras = 0;
const ROWS = [
  ["Nome", "ID", "Usuário"],
  ["Vicky", "411136069", "vicccky"],
  ["Lucas B.", "7278505786", "luli"],
];
const logs: string[] = [];

mock.module(R + "services/googleSheetsService.ts", () => ({
  googleSheetsService: {
    usuarios: {
      readValues: async () => {
        leituras++;
        if (falhar) throw new Error("Google Sheets não respondeu em 20 s");
        return ROWS;
      },
    },
  },
  normalizeComparison: (v: unknown) =>
    String(v ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .trim()
      .toLowerCase(),
  normalizeText: (v: unknown) => String(v ?? "").trim(),
  normalizeHeader: (v: unknown) =>
    String(v ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_"),
  dedupeHeaders: (_s: string, h: string[]) => h,
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async (p: { oQueAconteceu: string }) => {
    logs.push(p.oQueAconteceu);
  },
}));

const kvStore = new Map<string, string>();
let kvPuts = 0;
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvStore.get(k) ?? null,
  put: async (k: string, v: string) => {
    kvPuts++;
    kvStore.set(k, v);
  },
};

const svc = await import(R + "services/nomeOficialService.ts");

beforeEach(() => {
  falhar = false;
  leituras = 0;
  logs.length = 0;
  kvStore.clear();
  kvPuts = 0;
  svc.__limparNomesOficiaisParaTeste();
});

test("planilha ok: nome oficial pelo ID, nunca o login", async () => {
  const r = await svc.buscarNomeOficial("411136069", "vicccky");
  expect(r).toEqual({ status: "ok", nome: "Vicky", fonte: "planilha" });
});

test("sem ID: acha pelo login", async () => {
  const r = await svc.buscarNomeOficial("", "luli");
  expect(r).toEqual({ status: "ok", nome: "Lucas B.", fonte: "planilha" });
});

test("planilha fora do ar depois de uma leitura boa: usa o nome guardado", async () => {
  await svc.buscarNomeOficial("411136069", "vicccky");
  falhar = true;
  const r = await svc.buscarNomeOficial("411136069", "vicccky");
  expect(r).toEqual({ status: "ok", nome: "Vicky", fonte: "guardado" });
});

test("isolate novo (memória vazia): nome guardado vem do KV", async () => {
  await svc.buscarNomeOficial("411136069", "vicccky");
  // simula outro isolate: some a memória, o KV fica
  const guardadoKv = kvStore.get("nomes-oficiais:v1");
  svc.__limparNomesOficiaisParaTeste();
  kvStore.set("nomes-oficiais:v1", guardadoKv!);
  falhar = true;
  const r = await svc.buscarNomeOficial("411136069", "vicccky");
  expect(r).toEqual({ status: "ok", nome: "Vicky", fonte: "guardado" });
});

test("planilha fora do ar e nada guardado: indisponível (não devolve o login)", async () => {
  falhar = true;
  const r = await svc.buscarNomeOficial("411136069", "vicccky");
  expect(r.status).toBe("indisponivel");
});

test("resolveNomeOficial tolerante: cai no fallback só sem nada guardado, e registra em LOGS", async () => {
  falhar = true;
  expect(await svc.resolveNomeOficial("411136069", "vicccky")).toBe("vicccky");
  expect(logs.length).toBe(1);
});

test("KV só é regravado quando o mapa muda (e no máximo 1x a cada 10 min por isolate)", async () => {
  await svc.buscarNomeOficial("411136069");
  await svc.buscarNomeOficial("7278505786");
  expect(kvPuts).toBe(1);
});
