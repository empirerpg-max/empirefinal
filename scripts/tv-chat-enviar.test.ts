import { test, expect, beforeEach, afterAll, mock } from "bun:test";
// Mensagens do chat da TV pelo servidor (Task 5, fase 1d.2): user_id vem da sessão.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-chat-enviar.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const SESSOES: Record<string, { id: string; usuario: string }> = {
  "tok-jogador": { id: "42", usuario: "Ana" },
  "tok-admin": { id: "7", usuario: "Hugo" },
};
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async (t: string | null) => (t ? SESSOES[t] ?? null : null),
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
  requestProvesAdminOuFalha: async (r: Request) => r.headers.get("authorization") === "Bearer tok-admin",
  ADMIN_TG_ID: "999",
}));
let credsOk = true;
mock.module(R + "services/supabaseCreds.ts", () => ({ getSupabaseCreds: () => (credsOk ? { url: "https://sb.test", key: "svc" } : { url: "", key: "" }) }));

let inseridos: any[] = [];
let supabaseStatus = 201;
const fetchReal = globalThis.fetch;
globalThis.fetch = (async (url: any, init?: any) => {
  if (!String(url).startsWith("https://sb.test/rest/v1/tv_chat_messages")) return fetchReal(url, init);
  if (supabaseStatus >= 400) return new Response("{}", { status: supabaseStatus });
  const corpo = JSON.parse(init.body);
  inseridos.push({ corpo, headers: init.headers });
  return new Response(JSON.stringify([{ id: "00000000-0000-4000-8000-000000000001", created_at: "2026-12-04T20:00:00.000Z" }]), { status: 201 });
}) as any;
afterAll(() => {
  globalThis.fetch = fetchReal;
});

const { enviarMensagemChatController } = await import(R + "controllers/tvChatController.ts");
const { _zerarCacheAdmin } = await import(R + "services/donoDaRequisicao.ts");
const { papelDaMensagem } = await import("../src/lib/tv/chatBeta");

beforeEach(() => {
  inseridos = [];
  supabaseStatus = 201;
  credsOk = true;
  _zerarCacheAdmin();
});
const enviar = (token: string | null, corpo: unknown) =>
  enviarMensagemChatController(
    new Request("http://x/api/tv/chat/enviar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
    }),
  );

test("sem sessão → 401 e nada gravado", async () => {
  const r = await enviar(null, { text: "oi", user_name: "Ana" });
  expect(r.status).toBe(401);
  expect(inseridos).toEqual([]);
});
test("jogador: grava na sala fixa com o id da SESSÃO e devolve id e created_at", async () => {
  const r = await enviar("tok-jogador", { text: "oi gente", user_name: "Ana", user_photo: "https://x/f.png", reply_to: { id: "a", user: "Bia", text: "oi" } });
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ ok: true, id: "00000000-0000-4000-8000-000000000001", created_at: "2026-12-04T20:00:00.000Z" });
  expect(inseridos).toHaveLength(1);
  expect(inseridos[0].corpo).toEqual({
    programa_id: "sala-empire-tv",
    user_name: "Ana",
    user_id: "42",
    user_photo: "https://x/f.png",
    text: "oi gente",
    reply_to: { id: "a", user: "Bia", text: "oi" },
  });
  // chave de serviço, como tvLimpezaChat
  expect(inseridos[0].headers.apikey).toBe("svc");
  expect(inseridos[0].headers.Authorization).toBe("Bearer svc");
});
test("corpo com user_id de admin e sessão de jogador → grava com o id do jogador", async () => {
  await enviar("tok-jogador", { text: "sou o admin", user_name: "Hugo", user_id: "7", programa_id: "outro" });
  expect(inseridos[0].corpo.user_id).toBe("42");
  expect(inseridos[0].corpo.programa_id).toBe("sala-empire-tv");
});
test("texto > 500 → 400; nome > 60 → 400; texto vazio → 400", async () => {
  expect((await enviar("tok-jogador", { text: "a".repeat(501), user_name: "Ana" })).status).toBe(400);
  expect((await enviar("tok-jogador", { text: "oi", user_name: "N".repeat(61) })).status).toBe(400);
  expect((await enviar("tok-jogador", { text: "   ", user_name: "Ana" })).status).toBe(400);
  expect((await enviar("tok-jogador", { text: 5, user_name: "Ana" })).status).toBe(400);
  expect(inseridos).toEqual([]);
});
test("texto com exatamente 500 caracteres passa", async () => {
  expect((await enviar("tok-jogador", { text: "a".repeat(500), user_name: "Ana" })).status).toBe(200);
});
test("sem nome no corpo, usa o usuário da sessão", async () => {
  await enviar("tok-jogador", { text: "oi" });
  expect(inseridos[0].corpo.user_name).toBe("Ana");
});
test("reply_to inválido vira null; foto que não é http(s) vira null", async () => {
  await enviar("tok-jogador", { text: "oi", user_name: "Ana", reply_to: "x", user_photo: "javascript:alert(1)" });
  expect(inseridos[0].corpo.reply_to).toBeNull();
  expect(inseridos[0].corpo.user_photo).toBeNull();
});
test("jogador não imita os avisos do bot nem a chegada do Red Carpet pelo texto", async () => {
  for (const text of ["RC_ARRIVAL::p1::Íris::VMA", "ENQ::e1", "ENQRES::e1"]) {
    expect((await enviar("tok-jogador", { text, user_name: "Ana" })).status).toBe(400);
  }
  expect(inseridos).toEqual([]);
});
test("rc_chegada de jogador → 403, nada gravado", async () => {
  const r = await enviar("tok-jogador", { tipo: "rc_chegada", text: "RC_ARRIVAL::p1::Íris::VMA", user_name: "Íris" });
  expect(r.status).toBe(403);
  expect(inseridos).toEqual([]);
});
test("rc_chegada de admin → gravado com user_id null", async () => {
  const r = await enviar("tok-admin", { tipo: "rc_chegada", text: "RC_ARRIVAL::p1::Íris::VMA", user_name: "Íris", user_photo: "https://x/i.png" });
  expect(r.status).toBe(200);
  expect(inseridos[0].corpo).toMatchObject({ programa_id: "sala-empire-tv", user_id: null, user_name: "Íris", text: "RC_ARRIVAL::p1::Íris::VMA", reply_to: null });
});
test("rc_chegada de admin com texto sem o prefixo → 400", async () => {
  expect((await enviar("tok-admin", { tipo: "rc_chegada", text: "oi", user_name: "Íris" })).status).toBe(400);
  expect(inseridos).toEqual([]);
});
test("admin comum (sem tipo) grava com o id dele, e os avisos de chegada ficam só no tipo certo", async () => {
  await enviar("tok-admin", { text: "bem-vindos", user_name: "Hugo" });
  expect(inseridos[0].corpo.user_id).toBe("7");
});
test("Supabase fora do ar → 502; sem credenciais → 503", async () => {
  supabaseStatus = 500;
  expect((await enviar("tok-jogador", { text: "oi", user_name: "Ana" })).status).toBe(502);
  credsOk = false;
  expect((await enviar("tok-jogador", { text: "oi", user_name: "Ana" })).status).toBe(503);
});
test("papel: mensagem gravada pelo servidor só é 'equipe' quando a sessão é de admin", async () => {
  const admins = new Set(["7"]);
  await enviar("tok-jogador", { text: "oi", user_name: "Hugo", user_id: "7" }); // tenta imitar o admin
  await enviar("tok-admin", { text: "oi", user_name: "Hugo" });
  expect(papelDaMensagem({ user_id: inseridos[0].corpo.user_id }, { admins })).toBe("fa");
  expect(papelDaMensagem({ user_id: inseridos[1].corpo.user_id }, { admins })).toBe("equipe");
});
