import { test, expect, beforeEach, mock } from "bun:test";
import { erroDeLinhaChatTv } from "../backend/src/services/chatTvInsert";
// Aviso de chegada ao Red Carpet gravado pelo SERVIDOR (fase 1d.2, correção C1): qualquer
// jogador publica o look e o aviso vai ao chat; falha no aviso não derruba a publicação.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-red-carpet-aviso.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const realG = await import(R + "services/googleSheetsService.ts");
let agenda: string[][] = [];
let appendResultado: number | null = 5;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  ensureSheetTab: async () => {},
  googleSheetsService: {
    ...realG.googleSheetsService,
    agendaTV: {
      readValues: async (aba: string) => (aba === "Agenda_TV" ? agenda : [["ID"]]),
      updateValues: async () => {},
      appendRow: async () => appendResultado,
    },
  },
}));

process.env.SUPABASE_URL = "http://supa";
process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
let inserts: Array<{ url: string; headers: any; body: any }> = [];
let supaModo: "ok" | "recusa" | "cai" = "ok";
globalThis.fetch = (async (url: string, init?: any) => {
  const body = JSON.parse(init.body);
  // O simulador do Supabase recusa coluna que não existe ou sem user_name, como o PostgREST.
  const erro = erroDeLinhaChatTv(body);
  if (erro) return new Response(JSON.stringify({ message: erro }), { status: 400 });
  if (supaModo === "cai") throw new Error("supabase fora");
  if (supaModo === "recusa") return new Response("{}", { status: 500 });
  inserts.push({ url, headers: init.headers, body });
  return new Response("", { status: 201 });
}) as unknown as typeof fetch;

const C = await import(R + "controllers/redCarpetController.ts");
const CAB_AGENDA = ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL"];

beforeEach(() => {
  inserts = [];
  supaModo = "ok";
  appendResultado = 5;
  agenda = [CAB_AGENDA, ["VMA 2026", "", "", "", "01/12/2026", "20:00", "", "", "vma", ""]];
});

const publicar = (extra: Record<string, unknown> = {}) =>
  C.createRedCarpetPostController(
    new Request("http://x/api/tv/red-carpet", {
      method: "POST",
      body: JSON.stringify({ programaId: "vma", artista: "Íris Sol", artistaFoto: "https://x/i.png", fotos: ["https://f/1"], legenda: "", telegramId: "42", ...extra }),
    }),
  );

test("jogador comum (id 42, não admin) publica o look → aviso RC_ARRIVAL gravado sem user_id", async () => {
  const r = await publicar();
  expect(r.status).toBe(200);
  const j: any = await r.json();
  expect(j.success).toBe(true);
  expect(inserts.length).toBe(1);
  expect(inserts[0].url).toBe("http://supa/rest/v1/tv_chat_messages");
  expect(inserts[0].headers.apikey).toBe("svc");
  expect(inserts[0].body).toEqual({
    programa_id: "sala-empire-tv",
    user_id: null,
    user_name: "Íris Sol",
    user_photo: "https://x/i.png",
    text: `RC_ARRIVAL::${j.data.id}::Íris Sol::VMA 2026`,
  });
});

test("título vem da grade; sem ela usa o do app; sem nenhum, 'Red Carpet'; '::' não quebra o formato", async () => {
  agenda = [CAB_AGENDA];
  await publicar({ programaTitulo: "Show :: Ao Vivo" });
  expect(inserts[0].body.text.endsWith("::Show : Ao Vivo")).toBe(true);
  await publicar();
  expect(inserts[1].body.text.endsWith("::Red Carpet")).toBe(true);
});

test("Supabase recusa ou cai: o look continua publicado (200)", async () => {
  for (const modo of ["recusa", "cai"] as const) {
    supaModo = modo;
    const r = await publicar();
    expect(r.status).toBe(200);
    expect(((await r.json()) as any).success).toBe(true);
  }
  expect(inserts).toEqual([]);
});

test("look não salvo na planilha → 500 e nenhum aviso", async () => {
  appendResultado = null;
  expect((await publicar()).status).toBe(500);
  expect(inserts).toEqual([]);
});
