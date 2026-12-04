import { test, expect, beforeEach, mock } from "bun:test";
// Sininho "Lembrar" da Empire TV (fase 1d, Task 14): serviço (D1) + rotas /api/tv/lembretes.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-lembretes.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;

let sessao: { id: string; usuario: string } | null = null;
const realS = await import(R + "services/sessionService.ts");
mock.module(R + "services/sessionService.ts", () => ({
  ...realS,
  verifySessionToken: async () => sessao,
  extractBearerToken: () => "tok",
}));
const realG = await import(R + "services/googleSheetsService.ts");
let agenda: string[][] = [];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  googleSheetsService: {
    ...realG.googleSheetsService,
    agendaTV: { readValues: async (aba: string) => (aba === "Agenda_TV" ? agenda : []) },
  },
}));

const sqlite = instalarFakeD1();
const db = (globalThis as any).__CATALOGO_DB__;
const L = await import(R + "services/tvLembretes.ts");
const C = await import(R + "controllers/tvSalaController.ts");

const limpar = () => { try { sqlite.run("DELETE FROM tv_lembrete"); } catch { /* tabela ainda não criada */ } };
const MIN = 60_000;
const INI = Date.UTC(2026, 11, 5, 23, 0); // 05/12/2026 20:00 em Brasília

test("calcularAvisoEm e as antecedências", () => {
  expect(L.ANTECEDENCIAS).toEqual([0, 10, 30, 60, 1440]);
  expect(L.calcularAvisoEm(INI, 0)).toBe(INI);
  expect(L.calcularAvisoEm(INI, 30)).toBe(INI - 30 * MIN);
  expect(L.calcularAvisoEm(INI, 1440)).toBe(INI - 86_400_000);
});

test("gravar, trocar e apagar", async () => {
  await L.gravarLembrete(db, "g1", "p1", "Red Carpet", INI, 30);
  expect(await L.lembretesDoJogador(db, "g1")).toEqual([{ programaId: "p1", antecedenciaMin: 30 }]);
  expect(await L.lembretesDoJogador(db, "outro")).toEqual([]);
  // trocar: mesma linha, novo aviso_em e volta a "não enviado"
  sqlite.run("UPDATE tv_lembrete SET enviado_em = 5 WHERE jogador_id = 'g1'");
  await L.gravarLembrete(db, "g1", "p1", "Red Carpet", INI, 10);
  expect(await L.lembretesDoJogador(db, "g1")).toEqual([{ programaId: "p1", antecedenciaMin: 10 }]);
  const linha = sqlite.query("SELECT aviso_em, enviado_em, titulo FROM tv_lembrete WHERE jogador_id='g1'").all() as any[];
  expect(linha).toEqual([{ aviso_em: INI - 10 * MIN, enviado_em: null, titulo: "Red Carpet" }]);
  await L.gravarLembrete(db, "g1", "p1", "Red Carpet", INI, null);
  expect(await L.lembretesDoJogador(db, "g1")).toEqual([]);
});

test("enviarLembretesVencidos: só os vencidos, marca e não reenvia", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pa", "A", INI, 30); // aviso 22:30
  await L.gravarLembrete(db, "b", "pa", "A", INI, 0); // aviso 23:00
  const enviados: any[] = [];
  const enviar = async (l: any) => void enviados.push(l);
  expect(await L.enviarLembretesVencidos(db, INI - 31 * MIN, enviar)).toBe(0);
  expect(await L.enviarLembretesVencidos(db, INI - 30 * MIN, enviar)).toBe(1);
  expect(enviados).toEqual([{ jogadorId: "a", programaId: "pa", titulo: "A", inicioMs: INI, antecedenciaMin: 30 }]);
  expect(await L.enviarLembretesVencidos(db, INI - 29 * MIN, enviar)).toBe(0); // não reenvia
  expect(await L.enviarLembretesVencidos(db, INI + MIN, enviar)).toBe(1);
  expect(enviados[1].jogadorId).toBe("b");
  expect(sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get()).toEqual({ c: 0 });
});

test("programa que começou há mais de 1 h: não envia, mas marca como enviado", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pv", "Velho", INI, 10);
  const enviados: any[] = [];
  expect(await L.enviarLembretesVencidos(db, INI + 61 * MIN, async (l: any) => void enviados.push(l))).toBe(0);
  expect(enviados).toEqual([]);
  expect(sqlite.query("SELECT enviado_em FROM tv_lembrete").get()).toEqual({ enviado_em: INI + 61 * MIN });
});

test("envia no máximo 200 por rodada e apaga os enviados há mais de 2 dias", async () => {
  limpar();
  for (let i = 0; i < 205; i++) await L.gravarLembrete(db, "j" + i, "pm", "M", INI, 0);
  let n = 0;
  expect(await L.enviarLembretesVencidos(db, INI, async () => void n++)).toBe(200);
  expect(await L.enviarLembretesVencidos(db, INI, async () => void n++)).toBe(5);
  expect(n).toBe(205);
  // ainda dentro de 2 dias: ficam; depois: somem
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(205);
  await L.enviarLembretesVencidos(db, INI + 3 * 86_400_000, async () => {});
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("a falha de um envio não derruba os outros", async () => {
  limpar();
  await L.gravarLembrete(db, "x", "pf", "F", INI, 0);
  await L.gravarLembrete(db, "y", "pf", "F", INI, 0);
  let ok = 0;
  const r = await L.enviarLembretesVencidos(db, INI, async (l: any) => {
    if (l.jogadorId === "x") throw new Error("push caiu");
    ok++;
  });
  expect(ok).toBe(1);
  expect(r).toBe(1);
});

// ---------------- rotas ----------------
const CAB = ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL"];
const prog = (titulo: string, data: string, hora: string, salaId: string) => [titulo, "", "", "", data, hora, "", "", salaId, ""];
const post = (corpo: unknown) =>
  C.gravarLembreteController(new Request("http://x/api/tv/lembretes", { method: "POST", body: JSON.stringify(corpo) }));
const get = () => C.listarLembretesController(new Request("http://x/api/tv/lembretes"));

beforeEach(() => {
  sessao = null;
  limpar();
  agenda = [CAB, prog("Red Carpet", "05/12/2026", "20:00", "rc"), prog("Segmento 2", "05/12/2026", "21:00", "rc"), prog("Sem hora", "", "", "sh")];
});

test("POST sem sessão: 401 e nada gravado", async () => {
  expect((await post({ programa_id: "rc", antecedencia_min: 10 })).status).toBe(401);
  expect((await get()).status).toBe(401);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("programa_id inexistente (ou sem início na grade): 400", async () => {
  sessao = { id: "u1", usuario: "x" };
  expect((await post({ programa_id: "nao-existe", antecedencia_min: 10 })).status).toBe(400);
  expect((await post({ programa_id: "sh", antecedencia_min: 10 })).status).toBe(400);
  expect((await post({ antecedencia_min: 10 })).status).toBe(400);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("antecedência fora da lista: 400", async () => {
  sessao = { id: "u1", usuario: "x" };
  expect((await post({ programa_id: "rc", antecedencia_min: 15 })).status).toBe(400);
  expect((await post({ programa_id: "rc" })).status).toBe(400);
});

test("grava com o início e o título da GRADE (nunca os do cliente) e a pessoa da sessão", async () => {
  sessao = { id: "u1", usuario: "x" };
  const r = await post({ programa_id: "rc", antecedencia_min: 30, inicio: 1, titulo: "Falso", jogador_id: "outro" });
  expect(r.status).toBe(200);
  expect(sqlite.query("SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete").all()).toEqual([
    { jogador_id: "u1", programa_id: "rc", antecedencia_min: 30, aviso_em: INI - 30 * MIN, titulo: "Red Carpet" },
  ]);
  const j: any = await (await get()).json();
  expect(j).toEqual({ ok: true, lembretes: [{ programaId: "rc", antecedenciaMin: 30 }] });
});

test("null apaga; apagar o que não existe é ok mesmo com o programa fora da grade", async () => {
  sessao = { id: "u1", usuario: "x" };
  await post({ programa_id: "rc", antecedencia_min: 10 });
  agenda = [CAB];
  expect((await post({ programa_id: "rc", antecedencia_min: null })).status).toBe(200);
  expect(((await (await get()).json()) as any).lembretes).toEqual([]);
});
