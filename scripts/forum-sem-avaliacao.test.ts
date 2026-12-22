import { test, expect, mock } from "bun:test";
// Comentário sem avaliação (decisão do dono, 06/12): só comentário raiz COM avaliação marca o tópico como
// "comentado" em /api/forum/meus-comentarios. Resposta (coluna G) e sem avaliação (coluna H = "Sim") não contam.
// Uso: bun test scripts/forum-sem-avaliacao.test.ts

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

const { contaComoComentado, MARCA_SEM_AVALIACAO } = await import(R + "controllers/forumController.ts");

test("comentário com avaliação (7 colunas, como sempre) conta", () => {
  expect(contaComoComentado(["t1", "123", "Ana", "oi", "", "06/12/2026", ""])).toBe(true);
  expect(contaComoComentado(["t1", "123", "Ana", "oi"])).toBe(true);
});
test("resposta não conta", () => {
  expect(contaComoComentado(["t1", "123", "Ana", "oi", "", "06/12/2026", "musica_5"])).toBe(false);
});
test("sem avaliação (H = Sim) não conta", () => {
  expect(MARCA_SEM_AVALIACAO).toBe("Sim");
  expect(contaComoComentado(["t1", "123", "Ana", "oi", "", "06/12/2026", "", "Sim"])).toBe(false);
});
