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
// Aba Notificacoes (sino) em memória: conta as chamadas à planilha.
let chamadasAppendSino = 0;
let linhasSino: string[][] = [];
let sinoFalha = false;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  ensureSheetTab: async () => {},
  appendRows: async (_p: string, aba: string, rows: string[][]) => {
    if (aba !== "Notificacoes") throw new Error("aba inesperada " + aba);
    chamadasAppendSino++;
    if (sinoFalha) throw new Error("cota da planilha");
    linhasSino.push(...rows);
  },
  googleSheetsService: {
    ...realG.googleSheetsService,
    principal: {
      readValues: async () => [["ID", "x", "x", "x", "x", "x", "x", "x", "x", "x", "Evento"]],
      updateValues: async () => {},
      appendRow: async () => { throw new Error("o lembrete não pode gravar o sino linha a linha"); },
    },
    agendaTV: {
      readValues: async (aba: string) => {
        if (gradeForaDoAr) throw new Error("Sheets fora do ar");
        return aba === "Agenda_TV" ? agenda : [];
      },
    },
  },
}));

const realW = await import(R + "services/webPushService.ts");
const pushes: { tgId: string; tipo: string; payload: any }[] = [];
mock.module(R + "services/webPushService.ts", () => ({
  ...realW,
  enviarPushParaUsuario: async (tgId: string, tipo: string, payload: any) => void pushes.push({ tgId, tipo, payload }),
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

// Avisador falso: o sino recebe a lista inteira de uma vez; o push, um por um.
function avisador() {
  const sinos: string[][] = [];
  const push: string[] = [];
  const lidos: any[] = [];
  const st = { falhar: false };
  return {
    sinos, push, lidos, st,
    get todosSino() { return sinos.flat(); },
    api: {
      sino: async (ls: any[]) => {
        if (st.falhar) return false;
        sinos.push(ls.map((l) => l.jogadorId));
        lidos.push(...ls);
        return true;
      },
      push: async (l: any) => void push.push(l.jogadorId),
    },
  };
}
const pendentes = () => (sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get() as any).c;

test("enviarLembretesVencidos: só os vencidos, sino e push, e não reenvia", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pa", "A", INI, 30); // aviso 22:30
  await L.gravarLembrete(db, "b", "pa", "A", INI, 0); // aviso 23:00
  const av = avisador();
  expect(await L.enviarLembretesVencidos(db, INI - 31 * MIN, av.api)).toEqual({ sino: 0, push: 0 });
  expect(await L.enviarLembretesVencidos(db, INI - 30 * MIN, av.api)).toEqual({ sino: 1, push: 1 });
  expect(av.lidos).toEqual([{ jogadorId: "a", programaId: "pa", titulo: "A", inicioMs: INI, antecedenciaMin: 30 }]);
  expect(av.push).toEqual(["a"]);
  expect(await L.enviarLembretesVencidos(db, INI - 29 * MIN, av.api)).toEqual({ sino: 0, push: 0 }); // não reenvia
  expect(await L.enviarLembretesVencidos(db, INI + MIN, av.api)).toEqual({ sino: 1, push: 1 });
  expect(av.todosSino).toEqual(["a", "b"]);
  expect(av.push).toEqual(["a", "b"]);
  expect(pendentes()).toBe(0);
});

test("atrasado (começou há mais de 1 h): o sino chega mesmo assim; o push não sai", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pv", "Velho", INI, 10);
  const av = avisador();
  expect(await L.enviarLembretesVencidos(db, INI + 61 * MIN, av.api)).toEqual({ sino: 1, push: 0 });
  expect(av.todosSino).toEqual(["a"]);
  expect(av.push).toEqual([]);
  expect(sqlite.query("SELECT enviado_em, push_pendente FROM tv_lembrete").get()).toEqual({ enviado_em: INI + 61 * MIN, push_pendente: null });
});

test("300 no mesmo horário: sino de todos (LIMITE_SINO por rodada, uma chamada por rodada), push 8 por rodada, nada repetido", async () => {
  limpar();
  for (let i = 0; i < 300; i++) await L.gravarLembrete(db, "j" + i, "pm", "M", INI, 0);
  expect(L.LIMITE_SINO).toBe(200);
  expect(L.LIMITE_PUSH).toBe(8);
  const av = avisador();
  const r1 = await L.enviarLembretesVencidos(db, INI, av.api);
  expect(r1).toEqual({ sino: 200, push: 8 });
  expect(av.sinos.length).toBe(1); // uma chamada só para os 200
  const r2 = await L.enviarLembretesVencidos(db, INI + 10 * MIN, av.api);
  expect(r2).toEqual({ sino: 100, push: 8 });
  expect(av.sinos.length).toBe(2);
  expect(new Set(av.todosSino).size).toBe(300);
  expect(av.todosSino.length).toBe(300);
  expect(pendentes()).toBe(0);
  // rodadas seguintes: só push, 8 por vez, até 1 h depois do início
  const tam: number[] = [];
  for (let k = 2; k <= 7; k++) tam.push((await L.enviarLembretesVencidos(db, INI + k * 10 * MIN, av.api)).push);
  expect(tam).toEqual([8, 8, 8, 8, 8, 0]); // a 7ª (INI+70 min) já passou de 1 h: push descartado
  expect(av.push.length).toBe(56);
  expect(new Set(av.push).size).toBe(56);
  expect(av.sinos.length).toBe(2); // o sino não repete
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE push_pendente IS NOT NULL").get() as any).c).toBe(0);
});

test("sino falhando: nada é marcado (nem fila de push) e tudo sai na rodada seguinte", async () => {
  limpar();
  for (let i = 0; i < 20; i++) await L.gravarLembrete(db, "j" + i, "pf", "F", INI, 0);
  const av = avisador();
  av.st.falhar = true;
  expect(await L.enviarLembretesVencidos(db, INI, av.api)).toEqual({ sino: 0, push: 0 });
  expect(pendentes()).toBe(20);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE push_pendente IS NOT NULL").get() as any).c).toBe(0);
  expect(av.push).toEqual([]);
  av.st.falhar = false;
  expect(await L.enviarLembretesVencidos(db, INI + 10 * MIN, av.api)).toEqual({ sino: 20, push: 8 });
  expect(av.todosSino.length).toBe(20);
  expect(pendentes()).toBe(0);
});

test("sino que lança também não marca nada", async () => {
  limpar();
  await L.gravarLembrete(db, "x", "pf", "F", INI, 0);
  const api = { sino: async () => { throw new Error("planilha fora"); }, push: async () => {} };
  expect(await L.enviarLembretesVencidos(db, INI, api)).toEqual({ sino: 0, push: 0 });
  expect(pendentes()).toBe(1);
});

test("trocar a antecedência depois do sino tira o push pendente antigo", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pt", "T", INI, 0);
  for (let i = 0; i < 10; i++) await L.gravarLembrete(db, "z" + i, "pt", "T", INI, 0);
  const av = avisador();
  await L.enviarLembretesVencidos(db, INI, av.api);
  await L.gravarLembrete(db, "a", "pt2", "T", INI + 86_400_000, 10); // outro programa: nada muda
  // regravar o mesmo programa zera enviado_em e a fila de push
  sqlite.run("UPDATE tv_lembrete SET push_pendente = 1 WHERE jogador_id = 'z9'");
  await L.gravarLembrete(db, "z9", "pt", "T", INI + 86_400_000, 10);
  expect(sqlite.query("SELECT enviado_em, push_pendente FROM tv_lembrete WHERE jogador_id = 'z9' AND programa_id = 'pt'").get()).toEqual({ enviado_em: null, push_pendente: null });
});

test("enviados são apagados depois de 2 dias", async () => {
  limpar();
  for (let i = 0; i < 5; i++) await L.gravarLembrete(db, "j" + i, "pm", "M", INI, 0);
  await L.enviarLembretesVencidos(db, INI, avisador().api);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(5);
  await L.enviarLembretesVencidos(db, INI + 3 * 86_400_000, avisador().api);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete").get() as any).c).toBe(0);
});

test("tabela antiga (sem push_pendente) ganha a coluna sozinha", async () => {
  const { instalarFakeD1: novo } = await import("./helpers/fakeD1");
  const antigo = (globalThis as any).__CATALOGO_DB__;
  const s2 = novo();
  const db2 = (globalThis as any).__CATALOGO_DB__;
  (globalThis as any).__CATALOGO_DB__ = antigo;
  s2.run("CREATE TABLE tv_lembrete (jogador_id TEXT NOT NULL, programa_id TEXT NOT NULL, antecedencia_min INTEGER NOT NULL, aviso_em INTEGER NOT NULL, titulo TEXT NOT NULL, enviado_em INTEGER, PRIMARY KEY (jogador_id, programa_id)) WITHOUT ROWID");
  s2.run("INSERT INTO tv_lembrete VALUES ('v', 'pv', 0, ?, 'V', NULL)", [INI]);
  const av = avisador();
  expect(await L.enviarLembretesVencidos(db2, INI, av.api)).toEqual({ sino: 1, push: 1 });
  // outro isolate (memo vazio) faz o ALTER de novo com a coluna já lá: não quebra
  const db3 = { prepare: db2.prepare, batch: db2.batch };
  await L.garantirTabelaLembretes(db3);
  expect(s2.query("SELECT push_pendente FROM tv_lembrete").get()).toEqual({ push_pendente: null });
});

// ---------------- acompanhar a grade (spec 6.16) ----------------
const grade = (m: Record<string, { titulo: string; inicioMs: number }>) => async () => new Map(Object.entries(m));

test("adiado: não avisa na hora antiga e avisa na nova (com a hora nova)", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pd", "Show", INI, 10); // aviso INI-10min
  const av = avisador();
  const g = grade({ pd: { titulo: "Show", inicioMs: INI + 60 * MIN } }); // adiou 1 h
  expect(await L.enviarLembretesVencidos(db, INI - 10 * MIN, av.api, g)).toEqual({ sino: 0, push: 0 });
  expect(av.lidos).toEqual([]);
  expect((sqlite.query("SELECT aviso_em, enviado_em FROM tv_lembrete").get() as any)).toEqual({ aviso_em: INI + 50 * MIN, enviado_em: null });
  expect(await L.enviarLembretesVencidos(db, INI + 50 * MIN, av.api, g)).toEqual({ sino: 1, push: 1 });
  expect(av.lidos[0].inicioMs).toBe(INI + 60 * MIN);
});

test("cancelado: apaga sem avisar", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pc", "Show", INI, 0);
  const av = avisador();
  expect(await L.enviarLembretesVencidos(db, INI, av.api, grade({}))).toEqual({ sino: 0, push: 0 });
  expect(av.lidos).toEqual([]);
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
  const av = avisador();
  expect(await L.enviarLembretesVencidos(db, INI - 2 * 3_600_000 - 30 * MIN, av.api, g)).toEqual({ sino: 1, push: 1 });
  expect(av.todosSino).toEqual(["a"]);
  // cancelado na passada da hora também some
  expect(await L.conciliarPendentes(db, agora, grade({}))).toBe(1);
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE programa_id='pa2' AND enviado_em IS NULL").get() as any).c).toBe(0);
});

test("grade indisponível: nada é avisado nem perdido (fica para a próxima rodada)", async () => {
  limpar();
  await L.gravarLembrete(db, "a", "pg", "Show", INI, 0);
  const g = async () => { throw new Error("Sheets fora do ar"); };
  expect(await L.enviarLembretesVencidos(db, INI, avisador().api, g as any)).toEqual({ sino: 0, push: 0 });
  expect((sqlite.query("SELECT enviado_em FROM tv_lembrete").get() as any).enviado_em).toBeNull();
  expect(await L.enviarLembretesVencidos(db, INI + MIN, avisador().api, grade({ pg: { titulo: "Show", inicioMs: INI } }))).toEqual({ sino: 1, push: 1 });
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
  const av = avisador();
  for (const caso of ["lanca", "so-cabecalho", "vazia"]) {
    gradeForaDoAr = caso === "lanca";
    agenda = caso === "so-cabecalho" ? [CAB] : [];
    expect(await L.enviarLembretesVencidos(db, Date.now(), av.api, C.gradeParaLembretes)).toEqual({ sino: 0, push: 0 });
    expect(await L.conciliarPendentes(db, Date.now() - 120_000, C.gradeParaLembretes).catch(() => -1)).toBe(-1);
    expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get() as any).c).toBe(2);
  }
  expect(av.lidos).toEqual([]);
  // a planilha volta com o programa: aí sim confere e avisa
  gradeForaDoAr = false;
  agenda = [CAB, prog("Red Carpet", DATA_F, "20:00", "rc")];
  expect(await L.enviarLembretesVencidos(db, Date.now(), av.api, C.gradeParaLembretes)).toEqual({ sino: 0, push: 0 }); // adiado para daqui a 3 dias
  expect((sqlite.query("SELECT COUNT(*) c FROM tv_lembrete WHERE enviado_em IS NULL").get() as any).c).toBe(2);
});

// ---------------- caminho real: sino em lote na planilha + push ----------------
test("caminho real: 300 vencidos → 2 chamadas à planilha (200 + 100 linhas), 8 pushes por rodada, todos lembrete_tv", async () => {
  limpar();
  chamadasAppendSino = 0;
  linhasSino = [];
  pushes.length = 0;
  sinoFalha = false;
  for (let i = 0; i < 300; i++) await L.gravarLembrete(db, "g" + i, "rc", "Red Carpet", INI, 0);
  const avisos = C.avisosLembreteTV(INI);
  expect(await L.enviarLembretesVencidos(db, INI, avisos)).toEqual({ sino: 200, push: 8 });
  expect(chamadasAppendSino).toBe(1);
  expect(linhasSino.length).toBe(200);
  expect(await L.enviarLembretesVencidos(db, INI + 10 * MIN, C.avisosLembreteTV(INI + 10 * MIN))).toEqual({ sino: 100, push: 8 });
  expect(chamadasAppendSino).toBe(2);
  expect(linhasSino.length).toBe(300);
  expect(new Set(linhasSino.map((r) => r[1])).size).toBe(300); // cada pessoa uma linha
  expect(new Set(linhasSino.map((r) => r[0])).size).toBe(300); // ids únicos
  const l0 = linhasSino[0];
  expect([l0[2], l0[3], l0[4], l0[5], l0[6], l0[7], l0[9], l0[10]]).toEqual(["empire-tv", "Empire TV", "tv", "Red Carpet", "rc", "começou", "FALSE", "lembrete_tv"]);
  expect(pushes.length).toBe(16);
  expect(pushes[0].tipo).toBe("lembrete_tv");
  expect(pushes[0].payload.url).toBe("/tv?sala=ao-vivo");
});

test("caminho real: planilha do sino falhando → nada marcado, nenhum push", async () => {
  limpar();
  pushes.length = 0;
  sinoFalha = true;
  for (let i = 0; i < 5; i++) await L.gravarLembrete(db, "h" + i, "rc", "Red Carpet", INI, 0);
  expect(await L.enviarLembretesVencidos(db, INI, C.avisosLembreteTV(INI))).toEqual({ sino: 0, push: 0 });
  expect(pendentes()).toBe(5);
  expect(pushes.length).toBe(0);
  sinoFalha = false;
});
