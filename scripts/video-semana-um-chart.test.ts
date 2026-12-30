// SEMANA 1 DO CLIPE — caso "Clara Kant / TED - speakers / Ashley Spring - Clean"
// (29/12/2026, pedido do dono).
//
// Quando um "Music Video" é publicado, a música vinculada precisa ENTRAR no
// chart de vídeo: EDIÇÃO CHARTS!G ("WEEKS VIDEO") da linha dela vira 1 — é a
// "semana 1". Até aqui NINGUÉM no app escrevia essa coluna: o app só marcava a
// caixinha VIDEOCLIPE em Pontos!N:O e torcia pra alguém transformar isso em
// semana à mão. Resultado conferido na planilha de produção em 30/12/2026
// (clipe publicado, Pontos marcado, WEEKS VIDEO vazio):
//   "Ashley Spring - Clean"  (clipe 02/12) -> G vazio
//   "TED - speakers"         (clipe 17/12) -> G vazio
//   "TED - told you so"      (clipe 21/12) -> G vazio
//   "Clara Kant - thorns"    (clipe 17/12) -> G = 1 quando já devia ser 2
// Pela fila (Empire TV / Wrapped) é o MESMO caminho (criarVideoNoCatalogo), e é
// esse caminho que estes testes travam — publicar pela fila tem que gravar a
// semana 1 igualzinho a publicar direto no app.
//
// Uso: bash scripts/rodar-testes-isolados.sh scripts/video-semana-um-chart.test.ts
import { test, expect, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));
mock.module(R + "services/prestigioService.ts", () => ({ somarPrestigio: async () => {} }));
mock.module(R + "services/catalogoDbService.ts", () => ({
  upsertMidiaD1: async () => {},
  getCatalogoDb: () => null,
}));
mock.module(R + "services/musicasDbService.ts", () => ({
  getCatalogoDb: () => null,
  buildMusicaUpsertStatement: () => ({ run: async () => {} }),
}));
mock.module(R + "services/writeLockService.ts", () => ({
  withWriteLock: async (_chave: string, fn: () => Promise<unknown>) => fn(),
  jaFoiLancadaDeVerdade: async () => false,
  marcarLancadaDeVerdade: async () => {},
}));

const Greal = await import(R + "services/googleSheetsService.ts");

/** EDIÇÃO CHARTS: A=Data, B=MÚSICA, F=WEEKS, G=WEEKS VIDEO, BD(55)=Código único. */
function linhaEdicaoCharts(titulo: string, weeks: string, weeksVideo: string, codigo: string): string[] {
  const l = new Array(56).fill("");
  l[1] = titulo;
  l[5] = weeks;
  l[6] = weeksVideo;
  l[55] = codigo;
  return l;
}

let edicaoCharts: string[][] = [];
let pontos: string[][] = [];
export type Escrita = { planilha: string; aba: string; faixa: string; valores: unknown[][] };
let escritas: Escrita[] = [];

const registrador = (planilha: string) => ({
  updateValues: async (aba: string, faixa: string, valores: unknown[][]) => {
    escritas.push({ planilha, aba, faixa, valores });
    return true;
  },
});

mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  googleSheetsService: {
    ...Greal.googleSheetsService,
    principal: {
      ...Greal.googleSheetsService.principal,
      // Primeira linha livre de "Music Videos" (coluna B vazia) = linha 2.
      readValues: async () => [],
      readValuesFresh: async () => [],
      ...registrador("principal"),
    },
    edicaoCharts: {
      ...Greal.googleSheetsService.edicaoCharts,
      readValues: async () => edicaoCharts,
      readValuesFresh: async () => edicaoCharts,
      ...registrador("edicaoCharts"),
    },
    registrosCharts: {
      ...Greal.googleSheetsService.registrosCharts,
      readValues: async () => pontos,
      readValuesFresh: async () => pontos,
      findRows: async (_aba: string, filtro: (linha: string[]) => boolean) =>
        pontos
          .map((linha, i) => ({ rowIndex: i + 1, row: linha }))
          .filter(({ row }) => filtro(row)),
      ...registrador("registrosCharts"),
    },
  },
  ensureSheetTab: async () => {},
}));

const G = await import(R + "controllers/gestaoController.ts");

const CABECALHO = linhaEdicaoCharts("MÚSICA", "WEEKS", "WEEKS VIDEO", "Código único");

/** Pontos: D(3)=MÚSICA, N(13)=VIDEOCLIPE, O(14)=DATA. Cabeçalho na linha 3. */
function linhaPontos(titulo: string): string[] {
  const l = new Array(15).fill("");
  l[3] = titulo;
  return l;
}

beforeEach(() => {
  escritas = [];
  edicaoCharts = [CABECALHO, linhaEdicaoCharts("TED - speakers", "2", "", "EMP1080")];
  pontos = [[], [], linhaPontos("MÚSICA"), linhaPontos("TED - speakers")];
});

function payload(extra: Record<string, unknown> = {}) {
  return {
    tituloVideo: "TED - speakers",
    artistaResponsavel: "TED",
    tipoVideo: "Music Video",
    musicasVinculadas: ["TED - speakers"],
    capaUrl: "",
    mediaUrl: "https://www.youtube.com/watch?v=abc",
    nomeJogador: "Weuller",
    ...extra,
  };
}

const semanasVideoGravadas = () =>
  escritas.filter((e) => e.aba === "EDIÇÃO CHARTS" && /^G\d+$/.test(e.faixa));

test("Music Video publicado grava a semana 1 em EDIÇÃO CHARTS!G da música vinculada", async () => {
  const r = await G.criarVideoNoCatalogo(payload() as never);
  expect(r.success).toBe(true);

  // A linha da música é a 2 (cabeçalho na 1) -> G2.
  expect(semanasVideoGravadas()).toEqual([
    { planilha: "edicaoCharts", aba: "EDIÇÃO CHARTS", faixa: "G2", valores: [["1"]] },
  ]);
});

test("não sobrescreve WEEKS VIDEO que já tem número (clipe antigo / conta do dono)", async () => {
  edicaoCharts[1] = linhaEdicaoCharts("TED - speakers", "2", "7", "EMP1080");
  const r = await G.criarVideoNoCatalogo(payload() as never);
  expect(r.success).toBe(true);
  expect(semanasVideoGravadas()).toEqual([]);
});

test("vídeo que não é Music Video não entra no chart de vídeo", async () => {
  const r = await G.criarVideoNoCatalogo(payload({ tipoVideo: "Behind the Scenes" }) as never);
  expect(r.success).toBe(true);
  expect(semanasVideoGravadas()).toEqual([]);
});

test("música vinculada sem linha em EDIÇÃO CHARTS: avisa quem publicou, não finge sucesso mudo", async () => {
  edicaoCharts = [CABECALHO];
  const r = await G.criarVideoNoCatalogo(payload() as never);
  expect(r.success).toBe(true);
  expect(semanasVideoGravadas()).toEqual([]);
  expect((r as { data: { warning?: string } }).data.warning || "").toContain("EDIÇÃO CHARTS");
});

test("a semana 1 é gravada junto da caixinha VIDEOCLIPE, nunca uma sem a outra", async () => {
  await G.criarVideoNoCatalogo(payload() as never);
  const caixinha = escritas.filter((e) => e.aba === "Pontos");
  expect(caixinha.length).toBe(1);
  expect(caixinha[0].valores[0][1]).toBe(new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }));
  expect(semanasVideoGravadas().length).toBe(1);
});
