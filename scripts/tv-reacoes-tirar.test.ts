import { test, expect, beforeEach, mock } from "bun:test";
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-reacoes-tirar.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
let sessao: { id: string; usuario: string } | null = null;
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => sessao,
  extractBearerToken: () => "tok",
  requestProvesAdmin: async () => false,
  requestProvesAdminOuFalha: async () => false,
  ADMIN_TG_ID: "ADM",
}));
mock.module(R + "services/supabaseCreds.ts", () => ({
  getSupabaseCreds: () => ({ url: "https://sb.test", key: "svc" }),
}));
const { tirarReacaoController } = await import(R + "controllers/tvSalaController.ts");

const MSG = "11111111-2222-3333-4444-555555555555";
let chamadas: { url: string; init: any }[] = [];
const fetchReal = globalThis.fetch;
beforeEach(() => {
  chamadas = [];
  sessao = null;
  globalThis.fetch = (async (url: any, init: any) => {
    chamadas.push({ url: String(url), init });
    return new Response(null, { status: 204 });
  }) as any;
});
import { afterAll } from "bun:test";
afterAll(() => {
  globalThis.fetch = fetchReal;
});
const post = (corpo: unknown) =>
  tirarReacaoController(new Request("http://x/api/tv/reacoes/tirar", { method: "POST", body: JSON.stringify(corpo) }));

test("sem sessão: 401 e nada apagado", async () => {
  expect((await post({ mensagem_id: MSG, emoji: "🔥" })).status).toBe(401);
  expect(chamadas.length).toBe(0);
});

test("emoji fora da lista: 400", async () => {
  sessao = { id: "u1", usuario: "x" };
  expect((await post({ mensagem_id: MSG, emoji: "💩" })).status).toBe(400);
  expect(chamadas.length).toBe(0);
});

test("DELETE usa o user_id da sessão, nunca o do corpo", async () => {
  sessao = { id: "u1", usuario: "x" };
  const r = await post({ mensagem_id: MSG, emoji: "🔥", user_id: "outro" });
  expect(r.status).toBe(200);
  expect(chamadas.length).toBe(1);
  expect(chamadas[0].init.method).toBe("DELETE");
  expect(chamadas[0].url).toContain("user_id=eq.u1");
  expect(chamadas[0].url).not.toContain("outro");
  expect(chamadas[0].url).toContain(`mensagem_id=eq.${MSG}`);
  expect(chamadas[0].init.headers.Authorization).toBe("Bearer svc");
});
