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
const { ADMIN_TG_ID, issueSessionToken } = await import(R + "services/sessionService.ts");
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");

const ACOES = ["migrar", "ligar", "desligar", "status", "contadores"];

test("sem sessão: as 5 rotas existem e respondem 403", async () => {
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

// O caso que a restrição 9 nomeia: "jogador comum faz a ação". Token VÁLIDO, de quem existe na
// aba Usuários com perfil de jogador (não Admin), nas quatro rotas.
test("token válido de jogador que NÃO é admin: 403 nas 5 rotas (a prova de admin chegou a olhar a aba)", async () => {
  let leituras = 0;
  googleSheetsService.usuarios.readValues = (async () => {
    leituras++;
    return [
      ["ID", "Usuário", "Tipo de Perfil"],
      ["55555", "Jogadora", "Jogador"],
    ];
  }) as typeof googleSheetsService.usuarios.readValues;
  const token = await issueSessionToken("Jogadora", "55555");
  for (const acao of ACOES) {
    const antes = leituras;
    const r = await handleEmpireApiRoutes(
      new Request(`https://w.exemplo/api/admin/social-d1/${acao}`, {
        method: acao === "status" ? "GET" : "POST",
        headers: { authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: acao === "status" ? undefined : JSON.stringify({ tgId: ADMIN_TG_ID }),
      }),
    );
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403);
    expect(leituras).toBeGreaterThan(antes); // o token foi aceito como sessão e a aba decidiu: não é admin
  }
});

// Task 6: a rota dos pesos dos seguidores (GET para ler, POST para salvar) tem a mesma prova de admin.
test("social-pesos: sem sessão e jogador comum com token válido recebem 403 (GET e POST)", async () => {
  googleSheetsService.usuarios.readValues = (async () => [
    ["ID", "Usuário", "Tipo de Perfil"],
    ["55555", "Jogadora", "Jogador"],
  ]) as typeof googleSheetsService.usuarios.readValues;
  const token = await issueSessionToken("Jogadora", "55555");
  for (const metodo of ["GET", "POST"]) {
    const corpo = metodo === "POST" ? JSON.stringify({ tgId: ADMIN_TG_ID, P: 1, C: 1, M: 1, R: 1 }) : undefined;
    const sem = await handleEmpireApiRoutes(new Request("https://w.exemplo/api/admin/social-pesos", { method: metodo, body: corpo }));
    expect(sem!.status).toBe(403);
    const comToken = await handleEmpireApiRoutes(
      new Request(`https://w.exemplo/api/admin/social-pesos?tgId=${ADMIN_TG_ID}`, {
        method: metodo,
        headers: { authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: corpo,
      }),
    );
    expect(comToken).not.toBeNull();
    expect(comToken!.status).toBe(403);
  }
});

// Task 7b: cadastro e remoção de banner (só admin) seguem com a mesma prova depois de gravar no D1.
test("banners: sem sessão e jogador comum com token válido recebem 403 (cadastrar e remover)", async () => {
  googleSheetsService.usuarios.readValues = (async () => [
    ["ID", "Usuário", "Tipo de Perfil"],
    ["55555", "Jogadora", "Jogador"],
  ]) as typeof googleSheetsService.usuarios.readValues;
  const token = await issueSessionToken("Jogadora", "55555");
  for (const caminho of ["/api/social/banners", "/api/social/banners/deletar"]) {
    const corpo = JSON.stringify({ tgId: ADMIN_TG_ID, id: "B-1", imagem_url: "x.jpg" });
    const sem = await handleEmpireApiRoutes(new Request(`https://w.exemplo${caminho}`, { method: "POST", body: corpo }));
    expect(sem!.status).toBe(403);
    const comToken = await handleEmpireApiRoutes(
      new Request(`https://w.exemplo${caminho}?tgId=${ADMIN_TG_ID}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: corpo,
      }),
    );
    expect(comToken).not.toBeNull();
    expect(comToken!.status).toBe(403);
  }
});
