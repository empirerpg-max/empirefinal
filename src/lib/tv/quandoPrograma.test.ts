import { describe, expect, test } from "bun:test";
import { quandoPrograma } from "./quandoPrograma";

const agora = new Date(2026, 11, 3, 15, 0); // 03/12/2026 15:00 (hora local)

describe("quandoPrograma (subtítulo do Sobre, protótipo 'Hoje · 20:00 às 22:00')", () => {
  test("hoje, sem duração", () => {
    expect(quandoPrograma({ data: "03/12/2026", horario: "20:00" }, agora)).toBe("Hoje · 20:00");
  });
  test("hoje com duração: 'às' o fim", () => {
    expect(quandoPrograma({ data: "03/12/2026", horario: "20:00", duracao_min: 120 }, agora)).toBe("Hoje · 20:00 às 22:00");
  });
  test("amanhã e ontem não viram 'Hoje'", () => {
    expect(quandoPrograma({ data: "04/12/2026", horario: "21:30" }, agora)).toBe("Amanhã · 21:30");
    expect(quandoPrograma({ data: "02/12/2026", horario: "21:30" }, agora)).toBe("02/12 · 21:30");
  });
  test("outro dia: dd/mm · hh:mm; fim passando da meia-noite", () => {
    expect(quandoPrograma({ data: "10/12/2026", horario: "23:30", duracao_min: 60 }, agora)).toBe("10/12 · 23:30 às 00:30");
  });
  test("data_inicio no lugar de data + horario", () => {
    expect(quandoPrograma({ data_inicio: "03/12/2026 20:00" }, agora)).toBe("Hoje · 20:00");
  });
  test("sem data reconhecível: vazio", () => {
    expect(quandoPrograma({}, agora)).toBe("");
    expect(quandoPrograma({ data: "em breve" }, agora)).toBe("");
  });
});
