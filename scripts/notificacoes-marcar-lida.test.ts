import { test, expect, beforeEach, mock } from "bun:test";
// Uso: bash scripts/rodar-testes-isolados.sh scripts/notificacoes-marcar-lida.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async (t: string | null) => (t === "tok-42" ? { id: "42", usuario: "Ana" } : null),
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
  requestProvesAdminOuFalha: async () => false,
  ADMIN_TG_ID: "999",
}));
let linhas: string[][] = [];
let gravacoes: { faixa: string; valor: string[][] }[] = [];
let leituras = 0;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ensureSheetTab: async () => {},
  appendRows: async () => {},
  normalizeComparison: (s: string) => String(s ?? "").trim().toLowerCase(),
  normalizeText: (s: string) => String(s ?? ""),
  googleSheetsService: {
    principal: {
      readValues: async () => (leituras++, linhas),
      updateValues: async (_a: string, faixa: string, valor: string[][]) => void gravacoes.push({ faixa, valor }),
      appendRow: async () => null,
    },
  },
}));
mock.module(R + "controllers/artistasController.ts", () => ({ getOwnerIdForArtist: async () => null }));
mock.module(R + "services/catalogoDbService.ts", () => ({ getCatalogoDb: () => null }));
mock.module(R + "services/webPushService.ts", () => ({
  enviarPushParaUsuario: async () => {}, adicionarInscricao: async () => {}, removerInscricao: async () => {}, temInscricao: async () => false,
  lerPreferencias: async () => ({}), gravarPreferencias: async () => ({}), getVapidPublicKey: () => "", pushConfigurado: () => false,
}));
const { marcarNotificacaoLidaController } = await import(R + "controllers/notificacoesController.ts");

const CAB = ["ID", "Dono", "Autor", "Nome", "Tipo", "Título", "Tópico", "Trecho", "Data", "Lida", "Evento"];
const lin = (id: string, dono: string, lida = "FALSE") => [id, dono, "9", "Bia", "musica", "Faixa", "T", "oi", "01/12/2026", lida, "comentario_forum"];
beforeEach(() => {
  linhas = [CAB, lin("n1", "42"), lin("n2", "42"), lin("n3", "77"), lin("n4", "42", "TRUE")];
  gravacoes = [];
  leituras = 0;
});
const post = (corpo: unknown) =>
  marcarNotificacaoLidaController(new Request("http://x/api/notificacoes/marcar-lida", { method: "POST", headers: { authorization: "Bearer tok-42" }, body: JSON.stringify(corpo) }));

test("própria: marca só a linha dela (coluna J) e nenhuma outra", async () => {
  const r = await post({ tgId: "42", id: "n2" });
  expect(r.status).toBe(200);
  expect((await r.json()).success).toBe(true);
  expect(gravacoes).toEqual([{ faixa: "J3", valor: [["TRUE"]] }]);
});
test("alheia: 404 e nada gravado (ninguém marca a de outro)", async () => {
  const r = await post({ tgId: "42", id: "n3" });
  expect(r.status).toBe(404);
  expect(gravacoes).toEqual([]);
});
test("inexistente: 404 e nada gravado", async () => {
  const r = await post({ tgId: "42", id: "nada" });
  expect(r.status).toBe(404);
  expect(gravacoes).toEqual([]);
});
test("sem id: 400 e nem lê a planilha (sem tgId vale o da sessão)", async () => {
  expect((await post({ tgId: "42" })).status).toBe(400);
  expect((await post({})).status).toBe(400);
  expect((await post({ tgId: " " })).status).toBe(400);
  expect(leituras).toBe(0);
  expect(gravacoes).toEqual([]);
});
test("já lida: sucesso sem gravar de novo", async () => {
  const r = await post({ tgId: "42", id: "n4" });
  expect(r.status).toBe(200);
  expect(gravacoes).toEqual([]);
});
test("custo: 1 leitura da planilha e no máximo 1 gravação", async () => {
  await post({ tgId: "42", id: "n1" });
  expect(leituras).toBe(1);
  expect(gravacoes.length).toBe(1);
});
