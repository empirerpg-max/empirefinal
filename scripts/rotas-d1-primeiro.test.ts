import { test, expect, mock } from "bun:test";
// As rotas novas precisam passar pela lista de caminhos aceitos do roteador
// (supportedPaths em backend/src/routes/api.ts), senão viram 404.
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");

const chamar = (path: string, method = "POST") =>
  handleEmpireApiRoutes(new Request(`https://w.exemplo${path}`, { method, body: method === "POST" ? "{}" : undefined }));

test("rotas de admin do D1 primeiro existem e exigem admin", async () => {
  for (const [p, m] of [
    ["/api/admin/d1primeiro/status", "GET"],
    ["/api/admin/d1primeiro/carregar", "POST"],
    ["/api/admin/fila-backup/despachar", "POST"],
  ] as const) {
    const res = await chamar(p, m);
    expect(res).not.toBeNull();
    expect(res!.status).toBe(403);
  }
});

test("rotas de upload direto de vídeo existem", async () => {
  const sessao = await chamar("/api/gestao/video-upload-sessao");
  expect(sessao).not.toBeNull();
  expect(sessao!.status).toBe(401); // sem login
  const descartar = await chamar("/api/gestao/video-upload-descartar");
  expect(descartar).not.toBeNull();
  expect(descartar!.status).toBe(401);
});

test("rota POST /api/beta/boas-vindas existe: sem login 401, GET 405", async () => {
  const post = await chamar("/api/beta/boas-vindas");
  expect(post).not.toBeNull();
  expect(post!.status).toBe(401);
  const get = await chamar("/api/beta/boas-vindas", "GET");
  expect(get).not.toBeNull();
  expect(get!.status).toBe(405);
});

// Fase D, Task 2: as rotas da virada do sino existem no roteador e exigem admin.
test("rotas de notificacoes-d1 existem e exigem admin", async () => {
  for (const acao of ["migrar", "ligar", "desligar", "status"]) {
    const r = await chamar(`/api/admin/notificacoes-d1/${acao}`);
    expect(r).not.toBeNull();
    expect(r!.status).toBe(403); // sem sessão de admin
  }
});
