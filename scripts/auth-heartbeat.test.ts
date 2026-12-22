import { test, expect, beforeEach, afterEach, mock } from "bun:test";
// POST /api/auth/heartbeat só renova token com prova (Bearer assinado do MESMO jogador) — correção C2.
// Usa o sessionService de verdade (assinatura HMAC real); o tempo é deslocado com Date.now.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/auth-heartbeat.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const realG = await import(R + "services/googleSheetsService.ts");
const CAB = ["Nome", "ID", "Usuário", "Senha", "Foto do perfil", "Tipo de perfil", "Prestígio", "Último login prestígio"];
const USUARIOS = [CAB, ["Ana", "42", "ana", "x", "", "Usuário", "5", ""], ["Hugo", "810141686", "hugo", "x", "", "Admin", "9", ""]];
let gravacoes = 0;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  googleSheetsService: {
    ...realG.googleSheetsService,
    usuarios: { readValues: async () => USUARIOS, updateValues: async () => void gravacoes++ },
  },
}));
let prestigios = 0;
mock.module(R + "services/prestigioService.ts", () => ({ somarPrestigio: async () => void prestigios++ }));

const A = await import(R + "controllers/authController.ts");
const S = await import(R + "services/sessionService.ts");
const DIA = 24 * 60 * 60 * 1000;
const agoraReal = Date.now;

beforeEach(() => {
  gravacoes = 0;
  prestigios = 0;
});
afterEach(() => {
  Date.now = agoraReal;
});

const heartbeat = (corpo: unknown, bearer?: string | null) =>
  A.authHeartbeatController(
    new Request("http://x/api/auth/heartbeat", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
      body: JSON.stringify(corpo),
    }),
  );
const ANA = { telegramId: "42", usuario: "ana" };
/** Token emitido hoje e lido `dias` depois da emissão (o tempo corre para a frente). */
async function comIdade(usuario: string, id: string, diasDepoisDeVencer: number) {
  const t = await S.issueSessionToken(usuario, id);
  Date.now = () => agoraReal() + S.TOKEN_TTL_MS + diasDepoisDeVencer * DIA;
  return t;
}

test("sem Bearer → 200 sem token e sem data; nada creditado", async () => {
  const r = await heartbeat(ANA);
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ success: true });
  expect(prestigios + gravacoes).toBe(0);
});
test("sem Bearer e com o id do ADMIN → também sem token (o ataque da revisão)", async () => {
  const j: any = await (await heartbeat({ telegramId: "810141686" })).json();
  expect(j.token).toBeUndefined();
  expect(j.data).toBeUndefined();
});
test("Bearer de outro id → sem token, sem data, sem prestígio", async () => {
  const tokenBia = await S.issueSessionToken("bia", "77");
  const j: any = await (await heartbeat(ANA, tokenBia)).json();
  expect(j).toEqual({ success: true });
  const admin: any = await (await heartbeat({ telegramId: "810141686" }, tokenBia)).json();
  expect(admin.token).toBeUndefined();
  expect(prestigios + gravacoes).toBe(0);
});
test("Bearer válido do mesmo id → token novo do mesmo jogador, perfil e prestígio do dia", async () => {
  const t = await S.issueSessionToken("ana", "42");
  const j: any = await (await heartbeat(ANA, t)).json();
  expect(j.success).toBe(true);
  expect(await S.verifySessionToken(j.token)).toMatchObject({ id: "42", usuario: "ana" });
  expect(j.data).toMatchObject({ id: "42", usuario: "ana", tipoPerfil: "Usuário" });
  expect(prestigios).toBe(1);
});
test("vencido há 10 dias → renova; vencido há 90 dias → sem token", async () => {
  const velho = await comIdade("ana", "42", 10);
  expect(await S.verifySessionToken(velho)).toBeNull(); // estrita continua recusando
  const j: any = await (await heartbeat(ANA, velho)).json();
  expect(await S.verifySessionToken(j.token)).toMatchObject({ id: "42" });
  Date.now = agoraReal;
  const muito = await comIdade("ana", "42", 90);
  const k: any = await (await heartbeat(ANA, muito)).json();
  expect(k).toEqual({ success: true });
});
test("assinatura falsa ou token adulterado → sem token", async () => {
  const t = await S.issueSessionToken("ana", "42");
  const [carga, assin] = t.split(".");
  const falsa = `${carga}.${assin.slice(0, -2)}AA`;
  expect(((await (await heartbeat(ANA, falsa)).json()) as any).token).toBeUndefined();
  // carga trocada pelo id do admin, com a assinatura da carga original
  const cargaAdmin = btoa(JSON.stringify({ usuario: "hugo", id: "810141686", exp: Date.now() + DIA })).replace(/=+$/, "");
  expect(((await (await heartbeat({ telegramId: "810141686" }, `${cargaAdmin}.${assin}`)).json()) as any).token).toBeUndefined();
  expect(((await (await heartbeat(ANA, "lixo")).json()) as any).token).toBeUndefined();
});
test("corpo sem telegramId nem usuario → 400 (como antes)", async () => {
  expect((await heartbeat({})).status).toBe(400);
});
test("a verificação estrita (outras rotas) segue recusando token vencido; só a de renovar tolera", async () => {
  const velho = await comIdade("ana", "42", 5);
  expect(await S.verifySessionToken(velho)).toBeNull();
  expect(await S.verifySessionTokenParaRenovar(velho)).toMatchObject({ id: "42" });
});
