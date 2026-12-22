import { test, expect } from "bun:test";
// A catraca precisa MEDIR: uma que devolve sempre a mesma coisa aprovaria
// qualquer leitura nova de aba inteira, calada (foi o aprendizado da Task 1).
import { ARQUIVO_CATRACA, contar, herdadasVivas, motivosSemArquivo, pioras } from "./leituras-sem-faixa.ts";

test("acha leitura sem faixa e ignora leitura com faixa", () => {
  const falso: Record<string, string> = {
    "controllers/aController.ts": `
      await readValues("Musicas");                  // sem faixa: conta
      await readValues("Musicas", "A:G");           // com faixa: não conta
      await googleSheetsService.usuarios.readSheetObjects("Usuários");  // conta
      await readSheetObjects(ABA, "A:B");           // não conta
      await readValuesRaw(PRESAVE_SHEET);           // conta (variável, sem faixa)
    `,
    "controllers/bController.ts": `await readValues("X", "A:Z");`,
  };
  const agora = contar((rel) => falso[rel] ?? "", Object.keys(falso));
  expect(agora["controllers/aController.ts"]).toBe(3);
  expect(agora["controllers/bController.ts"]).toBeUndefined();
});

test("reprova leitura nova e arquivo novo; aprova quando cai", () => {
  const antes = { "controllers/aController.ts": 3, "controllers/bController.ts": 1 };
  expect(pioras({ "controllers/aController.ts": 4, "controllers/bController.ts": 1 }, antes)).toEqual([
    "controllers/aController.ts: 3 -> 4 leitura(s) sem faixa de células",
  ]);
  expect(pioras({ "controllers/cController.ts": 1 }, antes)).toEqual([
    "controllers/cController.ts: arquivo novo com 1 leitura(s) sem faixa de células",
  ]);
  expect(pioras({ "controllers/aController.ts": 1 }, antes)).toEqual([]);
  expect(pioras({}, antes)).toEqual([]);
});

test("a catraca de verdade bate com o arquivo gravado (ninguém mexeu sem regravar)", async () => {
  const { ARQUIVO_CATRACA } = await import("./leituras-sem-faixa.ts");
  const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { porArquivo: Record<string, number> };
  expect(pioras(contar(), antes.porArquivo)).toEqual([]);
});

// 12/12, no merge da fase 4: o main trouxe um arquivo com leitura sem faixa que não dá
// para estreitar sem decisão do dono (pode escrever em cima de dado na planilha). Entrou
// na catraca como dívida HERDADA, com motivo — e o motivo tem de sobreviver à regravação
// e não pode virar lixo depois do conserto.
test("motivo herdado que aponta para arquivo sem leitura sem faixa reprova", () => {
  const herdadas = { "services/a.ts": "motivo", "services/b.ts": "motivo" };
  expect(motivosSemArquivo(herdadas, { "services/a.ts": 1 })).toEqual(["services/b.ts"]);
  expect(motivosSemArquivo(herdadas, { "services/a.ts": 1, "services/b.ts": 2 })).toEqual([]);
  expect(motivosSemArquivo(undefined, {})).toEqual([]);
});

test("regravar preserva o motivo de quem ainda tem a leitura e descarta o de quem foi consertado", () => {
  const herdadas = { "services/a.ts": "motivo a", "services/b.ts": "motivo b" };
  expect(herdadasVivas(herdadas, { "services/a.ts": 1 })).toEqual({ "services/a.ts": "motivo a" });
  expect(herdadasVivas(herdadas, {})).toEqual({});
  expect(herdadasVivas(undefined, { "services/a.ts": 1 })).toEqual({});
});

test("a dívida herdada de hoje está gravada com motivo e com entrada na catraca", async () => {
  const base = (await Bun.file(ARQUIVO_CATRACA).json()) as {
    porArquivo: Record<string, number>;
    herdadas?: Record<string, string>;
  };
  expect(motivosSemArquivo(base.herdadas, base.porArquivo)).toEqual([]);
  for (const motivo of Object.values(base.herdadas ?? {})) expect(motivo.length).toBeGreaterThan(40);
});
