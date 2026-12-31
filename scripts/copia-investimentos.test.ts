// Cópia congelada entre as planilhas (caso "Clara Kant - thorns", 30/12/2026): o IMPORTRANGE parou
// de atualizar e 6 músicas ficaram com 0,20 de investimento nos charts.
// Uso: bun test scripts/copia-investimentos.test.ts
import { test, expect, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
const ID = "1wNbtP78MrtrOc2Jb1ejXcHVjqndR2Vm4-3EIVqa8aOg";

let ecoin: string[][]; // C..K
let registro: string[][]; // H..J
let copiaEcoin: string[][];
let copiaRegistro: string[][];
let formulasEcoin: string[];
let gravacoes: { range: string; valor: string }[];
let leituras: number;
let destravaAoGravar: boolean;
let falhaOrigem: boolean;
const logs: any[] = [];

const paraCopia = (l: string[]) => [l[0], "SPOTIFY", l[2], l[4], "0,2", "APPLE MUSIC", l[6] ?? "", "0,2", l[8] ?? ""];
const f = (r: string, aba = "ECOIN + INVESTIMENTO") => `=IMPORTRANGE("${ID}";"${aba}!${r}")`;

mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async (x: any) => void logs.push(x),
}));
mock.module(R + "services/googleSheetsService.ts", () => ({
  googleSheetsService: {
    registrosCharts: {
      readValuesFresh: async (aba: string) => {
        leituras++;
        if (falhaOrigem) throw new Error("429");
        return aba === "REGISTRO" ? registro : ecoin;
      },
    },
    edicaoCharts: {
      readValuesFresh: async (_: string, range: string) => {
        leituras++;
        return range.startsWith("A2") ? copiaRegistro : copiaEcoin;
      },
      readValuesFormula: async (_: string, range: string) =>
        range.startsWith("A2") ? [[f("H3:J998", "REGISTRO")]] : [formulasEcoin],
    },
  },
  updateValuesBatch: async (_: string, entradas: any[]) => {
    for (const e of entradas) gravacoes.push({ range: `${e.sheetName}!${e.range}`, valor: e.values[0][0] });
    if (destravaAoGravar) {
      copiaEcoin = ecoin.map(paraCopia);
      copiaRegistro = registro;
    }
    return true;
  },
}));

const S = await import(R + "services/copiaInvestimentos.ts");
const rodar = (reparar = true) => S.conferirCopiaInvestimentos({ reparar, esperaMs: 0 });

beforeEach(() => {
  ecoin = [
    ["", "$ BANK", "NOME DA MÚSICA", "", "SPOTIFY", "", "APPLE", "", "YOUTUBE"],
    ["Brida", "R$ 1", "Brida - Al-la-al-larme", "", "THIS IS... (ARTIST)"],
    ["Clara Kant", "R$ 1", "Clara Kant - thorns", "", "TODAY'S TOP HITS", "", "TODAY'S HITS", "", "Ad (Vídeo Completo)"],
    ["", "", "", "", "", ""],
  ];
  registro = [["Clara Kant - shame", "", "COMENTÁRIO"]];
  copiaEcoin = ecoin.map(paraCopia);
  copiaRegistro = registro;
  formulasEcoin = [f("C2:C1001"), "", f("E2:E1001"), f("G2:G1001"), "", "", f("I2:I1001"), "", f("K2:K1001")];
  gravacoes = [];
  leituras = 0;
  destravaAoGravar = true;
  falhaOrigem = false;
  logs.length = 0;
});

test("em dia: 4 leituras, nenhuma gravação e nenhum log", async () => {
  const r = await rodar();
  expect(r.map((x: any) => x.estado)).toEqual(["em dia", "em dia"]);
  expect(leituras).toBe(4);
  expect(gravacoes).toEqual([]);
  await S.avisarCopiaInvestimentos(r);
  expect(logs).toEqual([]);
});

test("caso thorns: cópia parada na Brida é destravada, só nas 5 células de fórmula", async () => {
  copiaEcoin = copiaEcoin.slice(0, 2);
  const r = await rodar();
  expect(r.map((x: any) => x.estado)).toEqual(["destravada", "em dia"]);
  expect(gravacoes.map((g) => g.range)).toEqual(["S1", "U1", "V1", "Y1", "AA1"].map((c) => `COM. EMPIRE GERAL!${c}`));
  expect(gravacoes[0].valor).toBe(f("C2:C900"));
  await S.avisarCopiaInvestimentos(r);
  expect(logs.map((l) => l.categoria)).toEqual(["Ação concluída"]);
});

test("comentários congelados mexem só em A2", async () => {
  copiaRegistro = [];
  expect((await rodar()).map((x: any) => x.estado)).toEqual(["em dia", "destravada"]);
  expect(gravacoes).toEqual([{ range: "COM. EMPIRE GERAL!A2", valor: f("H3:J900", "REGISTRO") }]);
});

test("origem limpa na virada da semana e cópia ainda cheia também é diferença", async () => {
  ecoin = ecoin.slice(0, 1);
  expect((await rodar())[0].estado).toBe("destravada");
});

test("não destravou: avisa como erro", async () => {
  copiaEcoin = [];
  destravaAoGravar = false;
  const r = await rodar();
  expect(r[0].estado).toBe("ainda travada");
  await S.avisarCopiaInvestimentos(r);
  expect(logs[0].categoria).toBe("Erro do app");
});

test("fórmula trocada por outra coisa: não grava por cima", async () => {
  copiaEcoin = [];
  formulasEcoin[3] = "digitado à mão";
  expect((await rodar())[0].estado).toBe("formula mudou");
  expect(gravacoes).toEqual([]);
});

test("leitura da origem falhou: lança e não grava nada", async () => {
  falhaOrigem = true;
  copiaEcoin = [];
  await expect(rodar()).rejects.toThrow();
  expect(gravacoes).toEqual([]);
});

test("sem reparar, só informa", async () => {
  copiaEcoin = [];
  expect((await rodar(false))[0].estado).toBe("atrasada");
  expect(gravacoes).toEqual([]);
});

test("o intervalo novo é sempre outro e nunca sai da grade", () => {
  let fim = 1001;
  for (let i = 0; i < 500; i++) {
    const n = S.proximoFim(fim);
    expect(n).not.toBe(fim);
    expect(n).toBeGreaterThanOrEqual(900);
    expect(n).toBeLessThanOrEqual(998);
    fim = n;
  }
  expect(S.proximoFim(NaN)).toBe(900);
});

test("rota: página sem dado nenhum no GET, e POST sem sessão é recusado sem ler planilha", async () => {
  mock.module(R + "services/sessionService.ts", () => ({ requestProvesAdmin: async () => false }));
  const { adminConferirInvestimentosController: rota } = await import(R + "controllers/adminConferirInvestimentosController.ts");
  const url = "https://x/api/gestao/admin/conferir-investimentos";
  const get = await rota(new Request(url));
  expect(get.headers.get("Content-Type")).toContain("text/html");
  // A página lê a sessão pela mesma chave que o app grava: se mudar lá, este teste avisa.
  const login = await Bun.file(new URL("../src/components/LoginScreen.tsx", import.meta.url)).text();
  const chave = login.match(/const TOKEN_STORAGE_KEY = "([^"]+)"/)![1];
  expect(await get.text()).toContain(`getItem("${chave}")`);
  expect((await rota(new Request(url, { method: "POST" }))).status).toBe(403);
  expect(leituras).toBe(0);
});
