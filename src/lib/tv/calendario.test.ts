import { describe, expect, test } from "bun:test";
import { montarMes, nomeDoMes, mudarMes, chaveDoDia } from "./calendario";
import type { ProgramaTV } from "@/lib/api";
import type { SalaAtual } from "./salaFixa";

const prog = (id: string, titulo: string, data: string, horario: string, extra: Partial<ProgramaTV> = {}): ProgramaTV => ({
  id, titulo, subtitulo: "", categoria: "", ao_vivo: false, finalizado: false, espectadores: 0, cover: "", stream_url: "", data, horario, ...extra,
});
const sala = (programaId: string | null, aoVivo = true): SalaAtual => ({ programaId, grupoChave: null, aoVivo, proximo: null });
// 03/12/2026 15:00 (hora do aparelho).
const AGORA = new Date(2026, 11, 3, 15, 0);

describe("montarMes", () => {
  test("dezembro de 2026 começa na terça: 2 dias de novembro antes, semana no domingo", () => {
    const dias = montarMes(2026, 11, [], null, AGORA);
    expect(dias.length % 7).toBe(0);
    expect([35, 42]).toContain(dias.length);
    expect(dias[0]).toMatchObject({ data: "2026-11-29", doMes: false });
    expect(dias[1]).toMatchObject({ data: "2026-11-30", doMes: false });
    expect(dias[2]).toMatchObject({ data: "2026-12-01", doMes: true });
    expect(dias.filter((d) => d.doMes).length).toBe(31);
    expect(dias.at(-1)!.data).toBe("2027-01-02");
    expect(new Date(2026, 10, 29).getDay()).toBe(0); // o 1º quadrado é um domingo
  });

  test("hoje marcado só no dia de hoje", () => {
    const dias = montarMes(2026, 11, [], null, AGORA);
    expect(dias.filter((d) => d.hoje).map((d) => d.data)).toEqual(["2026-12-03"]);
    expect(montarMes(2027, 0, [], null, AGORA).some((d) => d.hoje)).toBe(false);
  });

  test("mês que pede 6 semanas tem 42 dias (agosto de 2026 começa no sábado)", () => {
    const dias = montarMes(2026, 7, [], null, AGORA);
    expect(dias.length).toBe(42);
    expect(dias[6]).toMatchObject({ data: "2026-08-01", doMes: true });
  });

  test("programa de 02/12 às 20:00 visto em 03/12 → passou; o de 05/12 → vem", () => {
    const dias = montarMes(2026, 11, [prog("a", "Show A", "02/12/2026", "20:00"), prog("b", "Show B", "05/12/2026", "21:30")], null, AGORA);
    const d2 = dias.find((d) => d.data === "2026-12-02")!;
    expect(d2.programas).toEqual([{ id: "a", titulo: "Show A", horario: "20:00", estado: "passou" }]);
    expect(dias.find((d) => d.data === "2026-12-05")!.programas[0].estado).toBe("vem");
  });

  test("o programa de sala.programaId com aoVivo → ao-vivo (mesmo que o horário já tenha passado)", () => {
    const ps = [prog("x", "Red Carpet", "03/12/2026", "12:00"), prog("y", "Outro", "03/12/2026", "11:00")];
    const hoje = montarMes(2026, 11, ps, sala("x"), AGORA).find((d) => d.hoje)!;
    expect(hoje.programas.map((p) => [p.id, p.estado])).toEqual([["y", "passou"], ["x", "ao-vivo"]]);
    // Sem aoVivo (é só o próximo): não fica ao vivo.
    const semNoAr = montarMes(2026, 11, ps, sala("x", false), AGORA).find((d) => d.hoje)!;
    expect(semNoAr.programas.find((p) => p.id === "x")!.estado).toBe("passou");
  });

  test("programas do dia em ordem de horário", () => {
    const ps = [prog("2", "Tarde", "05/12/2026", "18:00"), prog("1", "Manhã", "05/12/2026", "9:30"), prog("3", "Noite", "05/12/2026", "23:00")];
    const d = montarMes(2026, 11, ps, null, AGORA).find((x) => x.data === "2026-12-05")!;
    expect(d.programas.map((p) => p.horario)).toEqual(["09:30", "18:00", "23:00"]);
  });

  test("data inválida na Agenda é ignorada, sem erro", () => {
    const ps = [
      prog("1", "Sem data", "", ""),
      prog("2", "Texto", "amanhã", "20:00"),
      prog("3", "31 de fevereiro", "31/02/2026", "20:00"),
      prog("4", "Hora quebrada", "05/12/2026", "25:99"),
      prog("5", "Bom", "05/12/2026", "20:00"),
    ];
    expect(() => montarMes(2026, 11, ps, null, AGORA)).not.toThrow();
    const todos = montarMes(2026, 11, ps, null, AGORA).flatMap((d) => d.programas.map((p) => p.id));
    expect(todos).toEqual(["5"]);
    expect(montarMes(2026, 1, ps, null, AGORA).flatMap((d) => d.programas)).toEqual([]);
  });

  test("programa sem horário entra no dia, com horário vazio, depois dos que têm hora", () => {
    const ps = [prog("1", "Sem hora", "05/12/2026", ""), prog("2", "Com hora", "05/12/2026", "20:00")];
    const d = montarMes(2026, 11, ps, null, AGORA).find((x) => x.data === "2026-12-05")!;
    expect(d.programas.map((p) => [p.id, p.horario])).toEqual([["2", "20:00"], ["1", ""]]);
  });

  test("programas dos dias de fora do mês também aparecem (no quadrado deles)", () => {
    const d = montarMes(2026, 11, [prog("n", "Novembro", "30/11/2026", "20:00")], null, AGORA).find((x) => x.data === "2026-11-30")!;
    expect(d.programas.length).toBe(1);
  });
});

describe("apoio do calendário", () => {
  test("nome do mês em português", () => {
    expect(nomeDoMes(2026, 11)).toBe("Dezembro de 2026");
    expect(nomeDoMes(2027, 2)).toBe("Março de 2027");
  });
  test("mudarMes atravessa o ano", () => {
    expect(mudarMes(2026, 11, 1)).toEqual({ ano: 2027, mes0: 0 });
    expect(mudarMes(2027, 0, -1)).toEqual({ ano: 2026, mes0: 11 });
  });
  test("chaveDoDia no formato AAAA-MM-DD (hora do aparelho)", () => {
    expect(chaveDoDia(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
