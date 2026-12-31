// Reprocessar transmissão paga no horário errado (caso "Wrapped 2026").
// Trava o que não pode mudar: simulação não escreve NADA, só admin, e a janela
// usada é a da presença real (não a estimativa da grade que errou da primeira
// vez). Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-reprocessar-transmissao.test.ts
import { test, expect, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
const MIN = 60_000;

let admin = true;
let agenda: string[][] = [];
let processados: string[][] = [];
let escritas: { aba: string; faixa: string; valores: unknown[][] }[] = [];

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => null,
  requestProvesAdmin: async () => admin,
  extractBearerToken: () => "tok",
}));
mock.module(R + "services/prestigioService.ts", () => ({ somarPrestigio: async () => {} }));

const Greal = await import(R + "services/googleSheetsService.ts");
const REGRAS = [
  ["TIPO", "ENVIO DO TIPO DE REGISTRO", "PORCENTAGEM"],
  ["Especial", "Faixa baixa", "1 a 30%"],
  ["Especial", "Faixa media", "31 a 70%"],
  ["Especial", "Faixa alta", "71 a 100%"],
];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  googleSheetsService: {
    ...Greal.googleSheetsService,
    agendaTV: {
      ...Greal.googleSheetsService.agendaTV,
      readValues: async (aba: string) => {
        if (aba === "Agenda_TV") return agenda;
        if (aba === "Regras") return REGRAS;
        if (aba === "TV_Participacao_Processada") return processados;
        return [];
      },
      updateValues: async (aba: string, faixa: string, valores: unknown[][]) => {
        escritas.push({ aba, faixa, valores });
        return true;
      },
      appendRow: async () => 2,
    },
  },
}));

const { instalarFakeD1 } = await import("./helpers/fakeD1");
const P = await import(R + "services/tvPresenca.ts");
const { tvReprocessarTransmissaoController } = await import(R + "controllers/tvReprocessarController.ts");

const p2 = (n: number) => String(n).padStart(2, "0");
let inicioAgendado = 0;
function montarAgenda() {
  inicioAgendado = Math.floor(Date.now() / MIN) * MIN - 5 * 60 * MIN; // agendada há 5 h
  const d = new Date(inicioAgendado - 3 * 3600_000);
  agenda = [
    ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL", "TIPO_EVENTO"],
    [
      "Wrapped 2026", "Especial", "", "",
      `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`,
      `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`,
      "", "", "wrapped_202612", "", "Especial",
    ],
  ];
}

async function pedir(query: string, kv?: { get: (k: string) => Promise<string | null>; put: (k: string, v: string) => Promise<void> }): Promise<any> {
  const r = await tvReprocessarTransmissaoController(
    new Request(`https://x/api/tv/admin/reprocessar-transmissao${query}`),
    kv ?? { get: async () => null, put: async () => {} },
  );
  return { status: r.status, corpo: await r.json() };
}

function kvQueLembra() {
  const loja: Record<string, string> = {};
  return {
    loja,
    get: async (k: string) => loja[k] ?? null,
    put: async (k: string, v: string) => {
      loja[k] = v;
    },
  };
}

beforeEach(async () => {
  instalarFakeD1();
  admin = true;
  escritas = [];
  montarAgenda();
  processados = [
    ["Chave", "Programa", "ProcessadoEm"],
    [agenda[1][4] + "|Wrapped 2026", "Wrapped 2026", new Date(inicioAgendado + 10 * MIN).toISOString()],
  ];
  // Presença real: a transmissão só rolou 2 h depois do horário agendado, por
  // 70 min — exatamente o desencontro do caso real.
  const db = (globalThis as any).__CATALOGO_DB__;
  await P.garantirTabelaPresenca(db);
  const base = Math.floor((inicioAgendado + 120 * MIN) / MIN);
  const minutos = (k0: number, n: number) => Array.from({ length: n }, (_, k) => base + k0 + k);
  await P.gravarMinutosPresenca(db, { programaId: "wrapped_202612", jogadorId: "u1", nome: "wes", minutos: minutos(0, 70) }, Date.now());
  await P.gravarMinutosPresenca(db, { programaId: "wrapped_202612", jogadorId: "u2", nome: "luli", minutos: minutos(0, 35) }, Date.now());
});

test("simulação: janela vem da presença real e ninguém é pago (nada escrito)", async () => {
  const { status, corpo } = await pedir("?programa_id=wrapped_202612");
  expect(status).toBe(200);
  expect(corpo.modo).toBe("simulacao");
  expect(corpo.janelaReal.minutos).toBe(70);
  expect(new Date(corpo.janelaReal.inicio).getTime()).toBe(inicioAgendado + 120 * MIN);
  const porNome = new Map(corpo.pessoas.map((p: any) => [p.nome, p]));
  expect(porNome.get("wes").percentual).toBe(100);
  expect(porNome.get("wes").faixa).toBe("Faixa alta");
  expect(porNome.get("luli").percentual).toBe(50);
  expect(porNome.get("luli").faixa).toBe("Faixa media");
  expect(corpo.marcaDeProcessado.linha).toBe(2);
  expect(escritas).toEqual([]);
});

test("sem ser admin: 403 e nada escrito", async () => {
  admin = false;
  const { status } = await pedir("?programa_id=wrapped_202612&confirmar=1");
  expect(status).toBe(403);
  expect(escritas).toEqual([]);
});

test("transmissão que não existe na Agenda_TV: 404", async () => {
  const { status } = await pedir("?programa_id=nao_existe");
  expect(status).toBe(404);
  expect(escritas).toEqual([]);
});

test("sem presença no D1 não inventa janela nenhuma", async () => {
  instalarFakeD1(); // zera a tabela
  await P.garantirTabelaPresenca((globalThis as any).__CATALOGO_DB__);
  const { status, corpo } = await pedir("?programa_id=wrapped_202612");
  expect(status).toBe(400);
  expect(String(corpo.erro)).toContain("Nenhuma presença");
  expect(escritas).toEqual([]);
});

test("confirmar: a janela real é gravada em TODAS as chaves do grupo (senão a conta executada não é a simulada)", async () => {
  // Quem LÊ a janela (eventoRealDoGrupo) junta a chave do grupo com o Topico_ID
  // e pega o menor início e o maior fim. Se o reprocessamento gravasse só na
  // chave do grupo, um início velho sob o Topico_ID (gravado pelo transmissao.py
  // quando o OBS subiu) continuaria valendo: a simulação mostraria 70 min e a
  // execução pagaria por uma janela de ~2 h, com todo mundo numa faixa mais
  // baixa. A rota existe justamente pra conta na mão bater com a executada.
  const kv = kvQueLembra();
  const chaveDoGrupo = agenda[1][4] + "|Wrapped 2026";
  kv.loja["tv-eventos-reais"] = JSON.stringify({
    wrapped_202612: { inicioTs: inicioAgendado, fimTs: 0 },
  });

  const { status, corpo } = await pedir("?programa_id=wrapped_202612&confirmar=1", kv);

  expect(status).toBe(200);
  expect(corpo.modo).toBe("aplicado");
  const mapa = JSON.parse(kv.loja["tv-eventos-reais"]);
  const esperado = { inicioTs: inicioAgendado + 120 * MIN, fimTs: inicioAgendado + 190 * MIN };
  expect(mapa[chaveDoGrupo]).toEqual(esperado);
  expect(mapa["wrapped_202612"]).toEqual(esperado);
});
