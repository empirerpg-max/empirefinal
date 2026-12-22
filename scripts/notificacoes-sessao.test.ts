import { test, expect, beforeEach, mock } from "bun:test";
// Notificações só do dono da sessão (Task 4, fase 1d.2).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/notificacoes-sessao.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

// Tokens de teste: "tok-<id>" é a sessão do id; "tok-admin" é admin de planilha (id 7).
const SESSOES: Record<string, { id: string; usuario: string }> = {
  "tok-42": { id: "42", usuario: "Ana" },
  "tok-77": { id: "77", usuario: "Bia" },
  "tok-admin": { id: "7", usuario: "Hugo" },
};
let provasAdmin = 0;
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async (t: string | null) => (t ? SESSOES[t] ?? null : null),
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
  requestProvesAdminOuFalha: async (r: Request) => {
    provasAdmin++;
    return r.headers.get("authorization") === "Bearer tok-admin";
  },
  ADMIN_TG_ID: "999",
}));
let linhas: string[][] = [];
let leituras = 0;
let gravacoes: { faixa: string; valor: string[][] }[] = [];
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
const push = { prefsLidas: [] as string[], prefsGravadas: [] as string[], inscritos: [] as string[], removidos: [] as string[] };
mock.module(R + "services/webPushService.ts", () => ({
  enviarPushParaUsuario: async () => {},
  adicionarInscricao: async (id: string) => void push.inscritos.push(id),
  removerInscricao: async (id: string) => void push.removidos.push(id),
  temInscricao: async () => false,
  lerPreferencias: async (id: string) => (push.prefsLidas.push(id), {}),
  gravarPreferencias: async (id: string) => (push.prefsGravadas.push(id), {}),
  getVapidPublicKey: async () => "",
  pushConfigurado: async () => true,
}));
const C = await import(R + "controllers/notificacoesController.ts");
const { _zerarCacheAdmin } = await import(R + "services/donoDaRequisicao.ts");

const CAB = ["ID", "Dono", "Autor", "Nome", "Tipo", "Título", "Tópico", "Trecho", "Data", "Lida", "Evento"];
const lin = (id: string, dono: string) => [id, dono, "9", "Bia", "musica", "Faixa", "T", "oi", "01/12/2026", "FALSE", "comentario_forum"];
beforeEach(() => {
  linhas = [CAB, lin("n1", "42"), lin("n3", "77")];
  leituras = 0;
  gravacoes = [];
  provasAdmin = 0;
  push.prefsLidas = []; push.prefsGravadas = []; push.inscritos = []; push.removidos = [];
  _zerarCacheAdmin();
});

const SUB = { endpoint: "https://push.example/abc", keys: { p256dh: "a", auth: "b" } };
type Rota = { nome: string; chamar: (token: string | null, tgId: string) => Promise<Response>; leGravaPlanilha: boolean; registrou: () => boolean };
const hdr = (token: string | null) => ({ "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const get = (path: string, token: string | null, tgId: string) =>
  new Request(`http://x/api/notificacoes${path}${path.includes("?") ? "&" : "?"}tgId=${tgId}`, { headers: hdr(token) });
const post = (path: string, token: string | null, corpo: unknown) =>
  new Request(`http://x/api/notificacoes${path}`, { method: "POST", headers: hdr(token), body: JSON.stringify(corpo) });

const ROTAS: Rota[] = [
  { nome: "GET /", chamar: (t, id) => C.getNotificacoesController(get("", t, id)), leGravaPlanilha: true, registrou: () => false },
  { nome: "marcar-lidas", chamar: (t, id) => C.marcarNotificacoesLidasController(post("/marcar-lidas", t, { tgId: id })), leGravaPlanilha: true, registrou: () => false },
  { nome: "marcar-lida", chamar: (t, id) => C.marcarNotificacaoLidaController(post("/marcar-lida", t, { tgId: id, id: id === "42" ? "n1" : "n3" })), leGravaPlanilha: true, registrou: () => false },
  { nome: "GET preferencias", chamar: (t, id) => C.getPreferenciasNotificacaoController(get("/preferencias", t, id)), leGravaPlanilha: false, registrou: () => push.prefsLidas.length > 0 },
  { nome: "POST preferencias", chamar: (t, id) => C.salvarPreferenciasNotificacaoController(post("/preferencias", t, { tgId: id, prefs: {} })), leGravaPlanilha: false, registrou: () => push.prefsGravadas.length > 0 },
  { nome: "push/inscrever", chamar: (t, id) => C.inscreverPushController(post("/push/inscrever", t, { tgId: id, subscription: SUB })), leGravaPlanilha: false, registrou: () => push.inscritos.length > 0 },
  { nome: "push/desinscrever", chamar: (t, id) => C.desinscreverPushController(post("/push/desinscrever", t, { tgId: id, endpoint: SUB.endpoint })), leGravaPlanilha: false, registrou: () => push.removidos.length > 0 },
];

for (const r of ROTAS) {
  test(`${r.nome}: sem sessão → 401, sem ler nem gravar nada`, async () => {
    const res = await r.chamar(null, "42");
    expect(res.status).toBe(401);
    expect(leituras).toBe(0);
    expect(gravacoes).toEqual([]);
    expect(r.registrou()).toBe(false);
  });
  test(`${r.nome}: token inválido → 401`, async () => {
    expect((await r.chamar("lixo", "42")).status).toBe(401);
    expect(leituras).toBe(0);
  });
  test(`${r.nome}: sessão do próprio → 200`, async () => {
    expect((await r.chamar("tok-42", "42")).status).toBe(200);
  });
  test(`${r.nome}: jogador com o tgId de outro → 403, sem ler nem gravar a planilha`, async () => {
    const res = await r.chamar("tok-42", "77");
    expect(res.status).toBe(403);
    expect(leituras).toBe(0);
    expect(gravacoes).toEqual([]);
    expect(r.registrou()).toBe(false);
  });
  test(`${r.nome}: admin com o tgId de outro → 200`, async () => {
    const res = await r.chamar("tok-admin", "42");
    expect(res.status).toBe(200);
  });
}

test("GET /: sem tgId usa o da sessão", async () => {
  const res = await C.getNotificacoesController(new Request("http://x/api/notificacoes", { headers: hdr("tok-42") }));
  expect(res.status).toBe(200);
  const j = await res.json();
  expect(j.data.items.map((i: { id: string }) => i.id)).toEqual(["n1"]);
});
test("marcar-lida: só marca a do dono da sessão (tgId ignorado se for o dela)", async () => {
  const res = await C.marcarNotificacaoLidaController(post("/marcar-lida", "tok-42", { tgId: "42", id: "n1" }));
  expect(res.status).toBe(200);
  expect(gravacoes).toEqual([{ faixa: "J2", valor: [["TRUE"]] }]);
});
test("admin com o tgId de outro lê as notificações DAQUELE id", async () => {
  const res = await C.getNotificacoesController(get("", "tok-admin", "77"));
  expect((await res.json()).data.items.map((i: { id: string }) => i.id)).toEqual(["n3"]);
});
test("custo: a confirmação de admin na planilha é lida 1 vez por isolate (cache)", async () => {
  await C.getNotificacoesController(get("", "tok-admin", "42"));
  await C.getNotificacoesController(get("", "tok-admin", "77"));
  await C.getNotificacoesController(get("", "tok-admin", "42"));
  expect(provasAdmin).toBe(1);
});
test("jogador comum nunca lê a planilha de admin mais de 1 vez", async () => {
  await C.getNotificacoesController(get("", "tok-42", "77"));
  await C.getNotificacoesController(get("", "tok-42", "77"));
  expect(provasAdmin).toBe(1);
});
