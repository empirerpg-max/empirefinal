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
mock.module(R + "services/supabaseCreds.ts", () => ({ getSupabaseCreds: () => ({ url: "", key: "" }) }));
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
}));
const { denunciarMensagemController } = await import(R + "controllers/tvSalaController.ts");

let n = 0;
beforeEach(() => {
  sessao = null;
  linhas = [];
  abas = [];
  avisos = [];
  n++;
});
const post = (corpo: unknown) =>
  denunciarMensagemController(new Request("http://x/api/tv/chat/denunciar", { method: "POST", body: JSON.stringify(corpo) }));
const base = () => ({ mensagemId: `m${n}`, autorNome: "Ana", autorId: "u2", texto: "oi", programaTitulo: "Show" });

test("sem sessão: 401 e nada gravado", async () => {
  expect((await post(base())).status).toBe(401);
  expect(linhas.length).toBe(0);
  expect(avisos.length).toBe(0);
});

test("denunciar a própria mensagem: 400", async () => {
  sessao = { id: "u2", usuario: "Ana" };
  expect((await post(base())).status).toBe(400);
  expect(avisos.length).toBe(0);
});

test("grava a linha (texto cortado em 500) e avisa o admin com denuncia_tv", async () => {
  sessao = { id: "u1", usuario: "Bia" };
  const r = await post({ ...base(), texto: "x".repeat(900) });
  expect(r.status).toBe(200);
  expect(((await r.json()) as any).ok).toBe(true);
  expect(linhas[0][0]).toBe("ID"); // cabeçalho criado uma vez
  const l = linhas[1];
  expect(l[2]).toBe(`m${n}`);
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
  linhas = [["ID", "Data/Hora", "Mensagem_ID", "Autor", "Autor_ID", "Texto", "Programa", "Denunciado_por", "Denunciado_por_ID"],
    ["D1", "", `m${n}`, "Ana", "u2", "oi", "Show", "Caio", "u9"]];
  const r = await post(base());
  expect(((await r.json()) as any).ok).toBe(true);
  expect(linhas.length).toBe(2);
  expect(avisos.length).toBe(0);
});
