import { test, expect, mock } from "bun:test";
// Roteiro "jogador comum faz a ação": as 4 rotas de admin do Social respondem 403
// para pedido sem prova de admin, inclusive com o tgId do admin no corpo e na
// query (tgId no corpo não prova nada — o furo que a 1d.2 achou).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-rotas-admin.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");
const { ADMIN_TG_ID } = await import(R + "services/sessionService.ts");

const ACOES = ["migrar", "ligar", "desligar", "status"];

test("sem sessão: as 4 rotas existem e respondem 403", async () => {
  for (const acao of ACOES) {
    const r = await handleEmpireApiRoutes(
      new Request(`https://w.exemplo/api/admin/social-d1/${acao}`, { method: acao === "status" ? "GET" : "POST", body: acao === "status" ? undefined : "{}" }),
    );
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403);
  }
});

test("com o tgId do admin no corpo e na query, sem token: continua 403", async () => {
  for (const acao of ACOES) {
    const r = await handleEmpireApiRoutes(
      new Request(`https://w.exemplo/api/admin/social-d1/${acao}?tgId=${ADMIN_TG_ID}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tgId: ADMIN_TG_ID }),
      }),
    );
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403);
  }
});

test("token que não é de ninguém também é 403", async () => {
  const r = await handleEmpireApiRoutes(
    new Request("https://w.exemplo/api/admin/social-d1/migrar", {
      method: "POST",
      headers: { authorization: "Bearer falso", "Content-Type": "application/json" },
      body: JSON.stringify({ tgId: ADMIN_TG_ID }),
    }),
  );
  expect(r!.status).toBe(403);
});
