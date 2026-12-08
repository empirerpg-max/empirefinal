import { test, expect, beforeEach, mock } from "bun:test";
// Acervo no cache do KV (fase D, D-II, grupo 4): as listas de revistas e
// entrevistas eram lidas INTEIRAS da planilha a cada abertura da tela, sem cache
// nenhum. O que estes testes travam é a parte perigosa de cachear uma lista em
// que o próprio jogador publica: quem publica tem de ver a sua publicação na
// hora, e o caminho de GRAVAÇÃO não pode usar o cache (precisa da linha de
// verdade, senão escreve na linha errada).
//
// Uso: scripts/rodar-testes-isolados.sh scripts/acervo-cache-kv.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

const Greal = await import(R + "services/googleSheetsService.ts");
const ABA = "ACERVO_REVISTAS";
const CABECALHO = ["ID", "Artista", "Título", "Capa", "Páginas", "Data", "Telegram ID", "Músicas"];
let planilha: string[][] = [];
let leituras: string[] = [];
let escritas: string[] = [];

mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  googleSheetsService: {
    ...Greal.googleSheetsService,
    usuarios: {
      ...Greal.googleSheetsService.usuarios,
      readValues: async (aba: string) => {
        leituras.push(aba);
        return planilha;
      },
      appendRow: async (aba: string, linha: string[]) => {
        escritas.push(`append ${aba}`);
        planilha.push(linha);
      },
      updateValues: async (aba: string, faixa: string, valores: string[][]) => {
        escritas.push(`update ${aba}!${faixa}`);
        const m = /^C(\d+):E\d+$/.exec(faixa);
        if (m) {
          const linha = planilha[Number(m[1]) - 1];
          if (linha) [linha[2], linha[3], linha[4]] = valores[0];
        }
      },
    },
  },
  ensureSheetTab: async () => {},
}));
mock.module(R + "controllers/registroLogController.ts", () => ({ registrarAuditLog: async () => {} }));

const { invalidarNoKv } = await import(R + "services/cacheKv.ts");
const A = await import(R + "controllers/acervoController.ts");

let kvMapa = new Map<string, string>();
function instalarKv() {
  kvMapa = new Map();
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kvMapa.get(k) ?? null,
    put: async (k: string, v: string) => void kvMapa.set(k, v),
    delete: async (k: string) => void kvMapa.delete(k),
  };
}

/** A resposta é um ARRAY puro (jsonResponse(revistas)), não um envelope. */
const listar = async (): Promise<any[]> => {
  const r = await A.getAcervoRevistasController();
  return (await r.json()) as any[];
};
const publicar = (titulo: string) =>
  A.createAcervoRevistaController(
    new Request("https://x/api/acervo/revistas", {
      method: "POST",
      body: JSON.stringify({ artista: "Ana", titulo, paginas: ["p1"], musicas: ["m1"], tgId: "111" }),
    }),
  );

beforeEach(async () => {
  instalarKv();
  await invalidarNoKv("acervo:" + ABA);
  planilha = [CABECALHO, ["REVISTA_1", "Ana", "Primeira", "capa", JSON.stringify(["p1"]), "2026-12-01", "111", "[]"]];
  leituras = [];
  escritas = [];
});

test("lista no KV: isolate novo não lê a planilha e devolve a MESMA lista", async () => {
  const antes = await listar();
  expect(antes.length).toBeGreaterThan(0);
  expect(leituras).toEqual([ABA]);

  // isolate novo: o cache em memória morre, o KV sobrevive
  const { invalidateCache } = await import(R + "services/shortCache.ts");
  invalidateCache("acervo:" + ABA);
  leituras = [];
  const depois = await listar();
  expect(JSON.stringify(depois)).toBe(JSON.stringify(antes));
  expect(leituras).toEqual([]);
});

test("quem publica vê a própria revista na hora (a gravação invalida a chave)", async () => {
  const antes = await listar();
  const r = await publicar("Nova revista");
  expect(r.status).toBe(200);
  const depois = await listar();
  expect(depois.length).toBe(antes.length + 1);
  expect(JSON.stringify(depois)).toContain("Nova revista");
});

test("o caminho de GRAVAÇÃO lê a aba direto, nunca do cache (senão escreve na linha errada)", async () => {
  await listar(); // deixa a chave quente
  leituras = [];
  const r = await A.updateAcervoRevistaController(
    new Request("https://x/api/acervo/revistas", {
      method: "PUT",
      body: JSON.stringify({ id: "REVISTA_1", titulo: "Editada", paginas: ["p1", "p2"], tgId: "111" }),
    }),
  );
  expect(r.status).toBe(200);
  // leu a aba de verdade para achar a linha
  expect(leituras).toEqual([ABA]);
  expect(escritas.some((e) => e.startsWith("update ACERVO_REVISTAS!C2:E2"))).toBe(true);
  // e a edição aparece na leitura seguinte, sem esperar TTL
  const depois = await listar();
  expect(JSON.stringify(depois)).toContain("Editada");
});

test("sem KV nenhum, a tela funciona igual a hoje", async () => {
  delete (globalThis as Record<string, unknown>).__FLAGS_KV__;
  const { invalidateCache } = await import(R + "services/shortCache.ts");
  invalidateCache("acervo:" + ABA);
  leituras = [];
  const d = await listar();
  expect(d.length).toBeGreaterThan(0);
  expect(leituras).toEqual([ABA]);
  instalarKv();
});
