import { test, expect, mock } from "bun:test";
// GET /api/festivais/inscricao devolve o nome do festival (FESTIVAL_NOME).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/festival-nome.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const norm = (v: unknown) => String(v ?? "").trim();
mock.module(R + "services/googleSheetsService.ts", () => ({
  readValues: async () => [["Nova Valente", "Pop", "12/11/2026"], ["Outro", "Rock", "12/11/2026"]],
  updateValues: async () => {},
  ensureSheetTab: async () => {},
  normalizeText: norm,
  normalizeComparison: (v: unknown) => norm(v).toLowerCase(),
}));
mock.module(R + "controllers/artistasController.ts", () => ({
  getArtistNamesForOwner: async () => ["Nova Valente"],
}));

const C = await import(R + "controllers/festivaisController.ts");

test("GET da inscrição traz nome: FESTIVAL_NOME", async () => {
  expect(C.FESTIVAL_NOME).toBe("Festivais");
  const res = await C.getFestivalInscricaoController(new Request("http://x/api/festivais/inscricao?telegramId=j1"));
  const j = await res.json();
  expect(j.success).toBe(true);
  expect(j.data.nome).toBe("Festivais");
  expect(j.data.inscricoes).toEqual([{ artista: "Nova Valente", genero: "Pop", data: "12/11/2026" }]);
});
