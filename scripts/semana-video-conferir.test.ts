// A CATRACA da semana 1 do clipe: a rota que acha e conserta o que já ficou
// para trás (/api/gestao/admin/conferir-semana-video).
//
// Trava as três garantias que importam:
//   1. só grava onde EDIÇÃO CHARTS!G está VAZIA (semana já contada é verdade
//      mais nova que a estreia — sobrescrever apagaria chart do dono);
//   2. só escreve a coluna G (A:Q é o que o app pode escrever; R+ é fórmula);
//   3. ?retroativo=1 entra com as semanas que o clipe já tem de publicado, em
//      vez de 1, para o clipe que passou semanas fora do chart.
//
// Uso: bash scripts/rodar-testes-isolados.sh scripts/semana-video-conferir.test.ts
import { test, expect, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async (linha: unknown) => {
    logs.push(linha);
  },
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));
mock.module(R + "services/sessionService.ts", () => ({
  requestProvesAdmin: async () => admin,
}));

const Greal = await import(R + "services/googleSheetsService.ts");

/** Music Videos: B=1 título, H=7 tipo, J=9 data, P=15 música vinculada, U=20 código. */
function clipe(titulo: string, tipo: string, musica: string, data: string, codigo = ""): string[] {
  const l = new Array(21).fill("");
  l[1] = titulo;
  l[7] = tipo;
  l[9] = data;
  l[15] = musica;
  l[20] = codigo;
  return l;
}
/** EDIÇÃO CHARTS: B=1 MÚSICA, G=6 WEEKS VIDEO, BD=55 Código único. */
function musica(titulo: string, weeksVideo: string, codigo = ""): string[] {
  const l = new Array(56).fill("");
  l[1] = titulo;
  l[6] = weeksVideo;
  l[55] = codigo;
  return l;
}

let videos: string[][] = [];
let chart: string[][] = [];
let escritas: { aba: string; faixa: string; valores: unknown[][] }[] = [];
let logs: any[] = [];
let admin = true;

mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  googleSheetsService: {
    ...Greal.googleSheetsService,
    principal: {
      ...Greal.googleSheetsService.principal,
      readValues: async () => videos,
    },
    edicaoCharts: {
      ...Greal.googleSheetsService.edicaoCharts,
      readValues: async () => chart,
      updateValues: async (aba: string, faixa: string, valores: unknown[][]) => {
        escritas.push({ aba, faixa, valores });
        return true;
      },
    },
  },
}));

const { adminConferirSemanaVideoController } = await import(
  R + "controllers/adminConferirSemanaVideoController.ts"
);

const CAB_VIDEOS = clipe("Título do tópico", "Tipo de vídeo", "Nome original nos charts", "Data");
const CAB_CHART = musica("MÚSICA", "WEEKS VIDEO", "Código único ");

beforeEach(() => {
  escritas = [];
  logs = [];
  admin = true;
  videos = [
    CAB_VIDEOS,
    clipe("TED - speakers", "Music Video", "TED - speakers", "17/12/2026", "EMP1080"),
    clipe("TED - oliver", "Music Video", "TED - oliver", "10/12/2026", "EMP1050"),
    clipe("Bastidores do clipe", "Behind the Scenes", "TED - told you so", "21/12/2026"),
  ];
  chart = [
    CAB_CHART,
    musica("TED - speakers", "", "EMP1080"), // linha 2: sem semana -> é o caso
    musica("TED - oliver", "3", "EMP1050"), // linha 3: já tem semana -> não encosta
    musica("TED - told you so", "", "EMP1090"), // linha 4: o clipe dela não é Music Video
  ];
});

async function chamar(query = ""): Promise<any> {
  const r = await adminConferirSemanaVideoController(
    new Request(`https://x/api/gestao/admin/conferir-semana-video${query}`),
  );
  return (await r.json()).data;
}

test("conferir só lista (não escreve nada na planilha)", async () => {
  const d = await chamar();
  expect(d.total).toBe(1);
  expect(d.clipes[0].titulo).toBe("TED - speakers");
  expect(d.clipes[0].linhaChart).toBe(2);
  expect(escritas).toEqual([]);
});

test("?alertar=1 grava uma linha didática em LOGS e ainda não escreve no chart", async () => {
  const d = await chamar("?alertar=1");
  expect(d.alertou).toBe(true);
  expect(logs.length).toBe(1);
  expect(logs[0].oQueAconteceu).toContain("TED - speakers");
  expect(logs[0].comoResolver).toContain("reparar=1");
  expect(escritas).toEqual([]);
});

test("?reparar=1 grava a estreia (1) SÓ na coluna G da linha que estava vazia", async () => {
  const d = await chamar("?reparar=1");
  expect(escritas).toEqual([
    { aba: "EDIÇÃO CHARTS", faixa: "G2", valores: [["1"]] },
  ]);
  expect(d.reparos[0].ok).toBe(true);
  // A linha 3 ("TED - oliver", G=3) e a 4 (clipe não é Music Video) ficam intactas.
  expect(escritas.some((e) => e.faixa === "G3" || e.faixa === "G4")).toBe(false);
});

test("?reparar=1&retroativo=1 entra com as semanas que o clipe já tem de publicado", async () => {
  // Clipe de 17/12/2026; "hoje" no teste é a data real de execução, então a conta
  // vem de semanasDesdeOClipe — basta checar que não é a estreia crua.
  videos[1] = clipe("TED - speakers", "Music Video", "TED - speakers", "02/12/2026", "EMP1080");
  const d = await chamar("?reparar=1&retroativo=1");
  expect(escritas.length).toBe(1);
  expect(escritas[0].faixa).toBe("G2");
  const semanas = Number(escritas[0].valores[0][0]);
  expect(semanas).toBeGreaterThan(1);
  expect(semanas).toBe(d.reparos[0].semanas);
});

test("reparar sem ser admin é 403 e não escreve nada", async () => {
  admin = false;
  const r = await adminConferirSemanaVideoController(
    new Request("https://x/api/gestao/admin/conferir-semana-video?reparar=1"),
  );
  expect(r.status).toBe(403);
  expect(escritas).toEqual([]);
});

test("clipe cuja música não existe no chart vira aviso separado, nunca escrita às cegas", async () => {
  videos[1] = clipe("WISDOM", "Music Video", "WISDOM", "17/12/2026");
  const d = await chamar("?alertar=1&reparar=1");
  expect(d.semMusica).toBe(1);
  expect(d.reparaveis).toBe(0);
  expect(escritas).toEqual([]);
  expect(logs.some((l) => String(l.oQueAconteceu).includes("não apontam"))).toBe(true);
});
