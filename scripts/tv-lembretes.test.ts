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
let gradeForaDoAr = false;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  googleSheetsService: {
    ...realG.googleSheetsService,
    agendaTV: {
      readValues: async (aba: string) => {
        if (gradeForaDoAr) throw new Error("Sheets fora do ar");
        return aba === "Agenda_TV" ? agenda : [];
      },
    },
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

test("lotes de LIMITE_ENVIOS (8) por rodada: 50 vencidos saem em rodadas seguidas, sem repetir nem perder", async () => {
  limpar();
  for (let i = 0; i < 50; i++) await L.gravarLembrete(db, "j" + i, "pm", "M", INI, 0);
  const vistos: string[] = [];
  const tam: number[] = [];
  for (let rodada = 0; rodada < 8; rodada++) {
    const n = await L.enviarLembretesVencidos(db, INI + MIN, async (l: any) => void vistos.push(l.jogadorId));
    tam.push(n);
  }
  expect(L.LIMITE_ENVIOS).toBe(8);
  expect(tam).toEqual([8, 8, 8, 8, 8, 8, 2, 0]);
  expect(vistos.length).toBe(50);
  expect(new Set(vistos).size).toBe(50);
});

test("enviados são apagados depois de 2 dias", async () => {
  limpar();
  for (let i = 0; i < 5; i++) await L.gravarLembrete(db, "j" + i, "pm", "M", INI, 0);
  await L.enviarLembretesVencidos(db, INI, async () => {});
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(5);
  await L.enviarLembretesVencidos(db, INI + 3 * 86_400_000, async () => {});
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("envio que falha devolve o lembrete para a próxima rodada (nada se perde)", async () => {
  limpar();
  await L.gravarLembrete(db, "x", "pf", "F", INI, 0);
  await L.gravarLembrete(db, "y", "pf", "F", INI, 0);
  let falhar = true;
  const enviados: string[] = [];
  const enviar = async (l: any) => {
    if (l.jogadorId === "x" && falhar) throw new Error("sino não gravou");
    enviados.push(l.jogadorId);
  };
  expect(await L.enviarLembretesVencidos(db, INI, enviar)).toBe(1);
  expect(enviados).toEqual(["y"]);
  falhar = false;
  expect(await L.enviarLembretesVencidos(db, INI + 10 * MIN, enviar)).toBe(1);
  expect(enviados).toEqual(["y", "x"]);
  expect(await L.enviarLembretesVencidos(db, INI + 20 * MIN, enviar)).toBe(0);
});

// ---------------- acompanhar a grade (spec 6.16) ----------------
const grade = (m: Record<string, { titulo: string; inicioMs: number }>) => async () => new Map(Object.entries(m));

test("adiado: não avisa na hora antiga e avisa na nova (com a hora nova)", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pd", "Show", INI, 10); // aviso INI-10min
  const enviados: any[] = [];
  const enviar = async (l: any) => void enviados.push(l);
  const g = grade({ pd: { titulo: "Show", inicioMs: INI + 60 * MIN } }); // adiou 1 h
  expect(await L.enviarLembretesVencidos(db, INI - 10 * MIN, enviar, g)).toBe(0);
  expect(enviados).toEqual([]);
  expect((sqlite.query("SELECT aviso_em, enviado_em FROM tv_lembrete").get() as any)).toEqual({ aviso_em: INI + 50 * MIN, enviado_em: null });
  expect(await L.enviarLembretesVencidos(db, INI + 50 * MIN, enviar, g)).toBe(1);
  expect(enviados[0].inicioMs).toBe(INI + 60 * MIN);
});

test("cancelado: apaga sem avisar", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pc", "Show", INI, 0);
  const enviados: any[] = [];
  expect(await L.enviarLembretesVencidos(db, INI, async (l: any) => void enviados.push(l), grade({}))).toBe(0);
  expect(enviados).toEqual([]);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("adiantado: a passada da hora recalcula os pendentes e o aviso sai na hora nova", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pa2", "Show", INI, 30); // aviso 22:30
  await L.gravarLembrete(db, "b", "pa2", "Show", INI, 0);
  await L.gravarLembrete(db, "c", "longe", "Longe", INI + 10 * 86_400_000, 0); // fora da janela de 2 dias
  const agora = INI - 3 * 3_600_000;
  const g = grade({ pa2: { titulo: "Show", inicioMs: INI - 2 * 3_600_000 }, longe: { titulo: "Longe", inicioMs: INI + 11 * 86_400_000 } });
  expect(await L.conciliarPendentes(db, agora, g)).toBe(2);
  expect((sqlite.query("SELECT jogador_id, aviso_em FROM tv_lembrete WHERE programa_id='pa2' ORDER BY jogador_id").all() as any[])).toEqual([
    { jogador_id: "a", aviso_em: INI - 2 * 3_600_000 - 30 * MIN },
    { jogador_id: "b", aviso_em: INI - 2 * 3_600_000 },
  ]);
  const enviados: string[] = [];
  expect(await L.enviarLembretesVencidos(db, INI - 2 * 3_600_000 - 30 * MIN, async (l: any) => void enviados.push(l.jogadorId), g)).toBe(1);
  expect(enviados).toEqual(["a"]);
  // cancelado na passada da hora também some
  expect(await L.conciliarPendentes(db, agora, grade({}))).toBe(1);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE programa_id='pa2' AND enviado_em IS NULL").get() as any).c).toBe(0);
});

test("grade indisponível: nada é avisado nem perdido (fica para a próxima rodada)", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pg", "Show", INI, 0);
  const g = async () => { throw new Error("Sheets fora do ar"); };
  expect(await L.enviarLembretesVencidos(db, INI, async () => {}, g as any)).toBe(0);
  expect((sqlite.query("SELECT enviado_em FROM tv_lembrete").get() as any).enviado_em).toBeNull();
  expect(await L.enviarLembretesVencidos(db, INI + MIN, async () => {}, grade({ pg: { titulo: "Show", inicioMs: INI } }))).toBe(1);
});

// ---------------- rotas ----------------
// Datas relativas a agora (o POST recusa programa que já começou): daqui a 3 dias, 20:00 em Brasília.
const brt = new Date(Date.now() + 3 * 86_400_000 - 3 * 3_600_000);
const p2 = (n: number) => String(n).padStart(2, "0");
const DATA_F = `${p2(brt.getUTCDate())}/${p2(brt.getUTCMonth() + 1)}/${brt.getUTCFullYear()}`;
const INI_F = Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate(), 23, 0);
const ONTEM = new Date(Date.now() - 86_400_000 - 3 * 3_600_000);
const DATA_P = `${p2(ONTEM.getUTCDate())}/${p2(ONTEM.getUTCMonth() + 1)}/${ONTEM.getUTCFullYear()}`;
const CAB = ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL"];
const prog = (titulo: string, data: string, hora: string, salaId: string) => [titulo, "", "", "", data, hora, "", "", salaId, ""];
const post = (corpo: unknown) =>
  C.gravarLembreteController(new Request("http://x/api/tv/lembretes", { method: "POST", body: JSON.stringify(corpo) }));
const get = () => C.listarLembretesController(new Request("http://x/api/tv/lembretes"));

beforeEach(() => {
  sessao = null;
  gradeForaDoAr = false;
  limpar();
  agenda = [CAB, prog("Red Carpet", DATA_F, "20:00", "rc"), prog("Segmento 2", DATA_F, "21:00", "rc"), prog("Sem hora", "", "", "sh"), prog("Ontem", DATA_P, "20:00", "velho"), prog("Seg B", DATA_F, "22:00", "mix"), prog("Seg A", DATA_P, "22:00", "mix")];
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
    { jogador_id: "u1", programa_id: "rc", antecedencia_min: 30, aviso_em: INI_F - 30 * MIN, titulo: "Red Carpet" },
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

test("programa que já começou: 400 (e nada gravado)", async () => {
  sessao = { id: "u1", usuario: "x" };
  const r = await post({ programa_id: "velho", antecedencia_min: 10 });
  expect(r.status).toBe(400);
  expect(((await r.json()) as any).erro).toBe("O programa já começou.");
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("vários segmentos: vale o mais cedo (um já começou = o programa já começou)", async () => {
  sessao = { id: "u1", usuario: "x" };
  expect((await post({ programa_id: "mix", antecedencia_min: 10 })).status).toBe(400);
  const G = await import(R + "services/tvGrade.ts");
  const m = G.inicioDosProgramas([
    { id: "a", titulo: "A2", data: "05/12/2026", horario: "21:00" },
    { id: "a", titulo: "A1", data: "05/12/2026", horario: "20:00" },
    { id: "b", titulo: "B", data: "x", horario: "20:00" },
  ] as any);
  expect(m.get("a")).toEqual({ titulo: "A1", inicioMs: Date.UTC(2026, 11, 5, 23, 0) });
  expect(m.has("b")).toBe(false);
});

test("planilha fora do ar ou grade vazia NUNCA apaga nem avisa lembretes (caminho real da grade)", async () => {
  limpar();
  const futuro = Date.now() + 3 * 86_400_000;
  await L.gravarLembrete(db, "a", "rc", "Red Carpet", futuro, 0);
  await L.gravarLembrete(db, "b", "rc", "Red Carpet", Date.now() - 60_000 + 60_000, 10); // vence já
  sqlite.run("UPDATE tv_lembrete SET aviso_em = ?", [Date.now() - 60_000]);
  const enviados: string[] = [];
  const enviar = async (l: any) => void enviados.push(l.jogadorId);
  for (const caso of ["lanca", "so-cabecalho", "vazia"]) {
    gradeForaDoAr = caso === "lanca";
    agenda = caso === "so-cabecalho" ? [CAB] : [];
    expect(await L.enviarLembretesVencidos(db, Date.now(), enviar, C.gradeParaLembretes)).toBe(0);
    expect(await L.conciliarPendentes(db, Date.now() - 120_000, C.gradeParaLembretes).catch(() => -1)).toBe(-1);
    expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get() as any).c).toBe(2);
  }
  expect(enviados).toEqual([]);
  // a planilha volta com o programa: aí sim confere e avisa
  gradeForaDoAr = false;
  agenda = [CAB, prog("Red Carpet", DATA_F, "20:00", "rc")];
  expect(await L.enviarLembretesVencidos(db, Date.now(), enviar, C.gradeParaLembretes)).toBe(0); // adiado para daqui a 3 dias
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get() as any).c).toBe(2);
});
