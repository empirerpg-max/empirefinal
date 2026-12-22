import { test, expect, beforeEach } from "bun:test";
import { mock } from "bun:test";
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-chat-denunciar.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
let sessao: { id: string; usuario: string } | null = null;
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => sessao,
  extractBearerToken: () => "tok",
  requestProvesAdmin: async () => false,
  ADMIN_TG_ID: "ADM",
}));
mock.module(R + "services/supabaseCreds.ts", () => ({ getSupabaseCredsPublicas: () => ({ url: "", key: "" }), escolherCredsChat: (s: any, p: any) => (s.url && s.key ? { ...s, modo: "servico" } : { url: s.url || p.url, key: p.key, modo: "publica" }), getSupabaseCreds: () => ({ url: "https://sb.test", key: "svc" }) }));
// Mensagens "no Supabase": id -> linha do banco.
let banco: Record<string, any> = {};
const fetchReal = globalThis.fetch;
globalThis.fetch = (async (url: any) => {
  const id = decodeURIComponent(String(url).match(/id=eq\.([^&]+)/)?.[1] || "");
  return new Response(JSON.stringify(banco[id] ? [banco[id]] : []), { status: 200 });
}) as any;
import { afterAll } from "bun:test";
afterAll(() => {
  globalThis.fetch = fetchReal;
});
let linhas: string[][] = [];
let abas: string[] = [];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ensureSheetTab: async (_p: string, nome: string) => void abas.push(nome),
  googleSheetsService: {
    principal: {
      readValues: async () => linhas,
      updateValues: async (_a: string, _r: string, v: string[][]) => void (linhas = [v[0], ...linhas.slice(1)]),
      appendRow: async (_a: string, v: string[]) => void linhas.push(v),
    },
  },
}));
let avisos: any[] = [];
mock.module(R + "controllers/notificacoesController.ts", () => ({
  registrarNotificacao: async (p: any) => void avisos.push(p),
  // Usados pelos lembretes (mesmo controller); a denúncia não passa por eles.
  registrarNotificacoesEmLote: async () => true,
  enviarPushDeNotificacao: async () => {},
}));
const { denunciarMensagemController } = await import(R + "controllers/tvSalaController.ts");

let n = 0;
const uid = () => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
beforeEach(() => {
  banco = {};
  sessao = null;
  linhas = [];
  abas = [];
  avisos = [];
  n++;
});
const post = (corpo: unknown) =>
  denunciarMensagemController(new Request("http://x/api/tv/chat/denunciar", { method: "POST", body: JSON.stringify(corpo) }));
const dbMsg = (o: any = {}) => {
  banco[uid()] = { id: uid(), user_id: "u2", user_name: "Ana", text: "oi", created_at: "x", ...o };
};
const base = () => {
  if (!banco[uid()]) dbMsg();
  return { mensagemId: uid(), autorNome: "FALSO", autorId: "FALSO", texto: "FALSO", programaTitulo: "Show" };
};

test("sem sessão: 401 e nada gravado", async () => {
  expect((await post(base())).status).toBe(401);
  expect(linhas.length).toBe(0);
  expect(avisos.length).toBe(0);
});

test("denunciar a própria mensagem: 400", async () => {
  sessao = { id: "u2", usuario: "Ana" };
  expect((await post({ ...base(), autorId: "outro" })).status).toBe(400); // autorId falso do cliente é ignorado
  expect(avisos.length).toBe(0);
});

test("grava a linha (texto cortado em 500) e avisa o admin com denuncia_tv", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  dbMsg({ text: "x".repeat(900) });
  const r = await post(base());
  expect(r.status).toBe(200);
  expect(((await r.json()) as any).ok).toBe(true);
  expect(linhas[0][0]).toBe("ID"); // cabeçalho criado uma vez
  const l = linhas[1];
  expect(l[2]).toBe(uid());
  expect(l[3]).toBe("Ana");
  expect(l[4]).toBe("u2");
  expect(l[5].length).toBe(500);
  expect(l[6]).toBe("Show");
  expect(l[7]).toBe("Bia");
  expect(l[8]).toBe("u1");
  expect(avisos.length).toBe(1);
  expect(avisos[0].evento).toBe("denuncia_tv");
  expect(avisos[0].ownerId).toBe("ADM");
  expect(avisos[0].autorId).toBe("u1");
});

test("denúncia repetida da mesma pessoa não grava de novo", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  await post(base());
  const antes = linhas.length;
  const r = await post(base());
  expect(((await r.json()) as any).ok).toBe(true);
  expect(linhas.length).toBe(antes);
  expect(avisos.length).toBe(1);
});

test("repetida já na aba (isolate novo): não grava", async () => {
  sessao = { id: "u9", usuario: "Caio" };
  dbMsg();
  linhas = [["ID", "Data/Hora", "Mensagem_ID", "Autor", "Autor_ID", "Texto", "Programa", "Denunciado_por", "Denunciado_por_ID"],
    ["D1", "", uid(), "Ana", "u2", "oi", "Show", "Caio", "u9"]];
  const r = await post(base());
  expect(((await r.json()) as any).ok).toBe(true);
  expect(linhas.length).toBe(2);
  expect(avisos.length).toBe(0);
});

test("texto/nome do banco que começa com = vira texto (prefixo ') na aba e no aviso", async () => {
  sessao = { id: "u1", usuario: "=HYPERLINK(1)" };
  dbMsg({ text: "=1+1", user_name: "@x" });
  await post(base());
  expect(linhas[linhas.length - 1][5]).toBe("'=1+1");
  expect(linhas[linhas.length - 1][3]).toBe("'@x");
  expect(linhas[linhas.length - 1][7]).toBe("'=HYPERLINK(1)");
  expect(avisos[0].comentario).toBe("'=1+1");
  expect(avisos[0].autorNome).toBe("'=HYPERLINK(1)");
});

test("dados do cliente são ignorados: grava o que está no banco", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  await post(base());
  expect(linhas[linhas.length - 1][3]).toBe("Ana");
  expect(linhas[linhas.length - 1][4]).toBe("u2");
  expect(linhas[linhas.length - 1][5]).toBe("oi");
});

test("mensagem inexistente: 404", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  const r = await post({ mensagemId: uid(), programaTitulo: "Show" });
  expect(r.status).toBe(404);
  expect(linhas.length).toBe(0);
});

test("mensagemId ausente ou não UUID: 400", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  expect((await post({ programaTitulo: "Show" })).status).toBe(400);
  expect((await post({ mensagemId: "abc" })).status).toBe(400);
});
