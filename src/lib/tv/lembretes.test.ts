import { expect, test } from "bun:test";
import { OPCOES_LEMBRETE_TV, inicioDoPrograma, linhaDoLembrete, podeLembrar, programaLembravel, quandoPrograma, rotuloLembrete, textoToastLembrete } from "./lembretes";

test("opções na ordem do protótipo", () => {
  expect(OPCOES_LEMBRETE_TV.map((o) => o.min)).toEqual([0, 10, 30, 60, 1440]);
  expect(OPCOES_LEMBRETE_TV.map((o) => o.rotulo)).toEqual([
    "Quando começar",
    "10 minutos antes",
    "30 minutos antes",
    "1 hora antes",
    "1 dia antes",
  ]);
  expect(rotuloLembrete(60)).toBe("1 hora antes");
  expect(rotuloLembrete(7)).toBe("");
});

test("toast", () => {
  expect(textoToastLembrete(30)).toBe("Combinado: aviso 30 minutos antes");
  expect(textoToastLembrete(0)).toBe("Combinado: aviso quando começar");
  expect(textoToastLembrete(null)).toBe("Lembrete removido");
});

test("quandoPrograma: hoje pelo dia de Brasília", () => {
  const agora = Date.UTC(2026, 11, 1, 2, 0); // 30/11 23:00 em Brasília
  expect(quandoPrograma("30/11/2026", "20:00", agora)).toBe("Empire TV · hoje 20:00");
  expect(quandoPrograma("01/12/2026", "20:00", agora)).toBe("Empire TV · 01/12 20:00");
  expect(quandoPrograma("1/2/2027", undefined, agora)).toBe("Empire TV · 01/02");
  expect(quandoPrograma(undefined, undefined, agora)).toBe("Empire TV");
});

test("início na grade e quando dá para lembrar", () => {
  expect(inicioDoPrograma("05/12/2026", "20:00")).toBe(Date.UTC(2026, 11, 5, 23, 0));
  expect(inicioDoPrograma("5/12/2026", "9:30")).toBe(Date.UTC(2026, 11, 5, 12, 30));
  expect(inicioDoPrograma("", "20:00")).toBeNull();
  expect(inicioDoPrograma("05/12/2026", undefined)).toBeNull();
  const ini = Date.UTC(2026, 11, 5, 23, 0);
  expect(podeLembrar("05/12/2026", "20:00", ini - 1)).toBe(true);
  expect(podeLembrar("05/12/2026", "20:00", ini)).toBe(false);
  expect(podeLembrar("quebrada", "20:00", 0)).toBe(false);
});

test("segmentos do mesmo id: vale o mais cedo (mesma regra do servidor)", () => {
  const ps = [
    { id: "a", titulo: "A seg 2", data: "05/12/2026", horario: "21:00" },
    { id: "a", titulo: "A seg 1", data: "05/12/2026", horario: "20:00" },
    { id: "b", titulo: "B", data: "quebrada", horario: "20:00" },
  ];
  expect(linhaDoLembrete(ps, "a")?.titulo).toBe("A seg 1");
  expect(linhaDoLembrete(ps, "b")).toBeNull();
  expect(linhaDoLembrete(ps, "x")).toBeNull();
  const ini = Date.UTC(2026, 11, 5, 23, 0);
  // o 1º segmento já começou: o programa já começou, mesmo que o 2º ainda não
  expect(programaLembravel(ps, "a", ini + 1)).toBeNull();
  expect(programaLembravel(ps, "a", ini - 1)?.titulo).toBe("A seg 1");
});
