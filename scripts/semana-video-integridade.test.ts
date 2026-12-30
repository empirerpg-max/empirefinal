// Catraca da SEMANA 1 DO CLIPE: acha clipe "Music Video" publicado cuja música
// vinculada ficou sem semana no chart de vídeo (EDIÇÃO CHARTS!G vazia).
//
// Os três casos reais que esta varredura teria pegado sozinha (conferidos na
// planilha de produção em 30/12/2026): "Ashley Spring - Clean", "TED - speakers"
// e "TED - told you so" — clipe publicado, Pontos marcado, WEEKS VIDEO vazio.
//
// Contas puras: não mocka nada. Uso: bun test scripts/semana-video-integridade.test.ts
import { test, expect } from "bun:test";
import {
  acharLinhaDaMusicaNoChart,
  clipesSemSemanaNoChart,
  ehMusicVideo,
  semanasDesdeOClipe,
} from "../backend/src/controllers/semanaVideoIntegridade";

/** Music Videos: B=1 título, H=7 tipo, J=9 data, P=15 música vinculada, U=20 código. */
function clipe(titulo: string, tipo: string, musica: string, codigo = "", data = "17/12/2026"): string[] {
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

const CAB_VIDEOS = clipe("Título do tópico", "Tipo de vídeo", "Nome original nos charts");
const CAB_CHART = musica("MÚSICA", "WEEKS VIDEO", "Código único ");

test("ehMusicVideo ignora caixa e espaço, e só aceita Music Video", () => {
  expect(ehMusicVideo("Music Video")).toBe(true);
  expect(ehMusicVideo("  music video ")).toBe(true);
  expect(ehMusicVideo("Behind the Scenes")).toBe(false);
  expect(ehMusicVideo("Performance")).toBe(false);
  expect(ehMusicVideo("")).toBe(false);
});

test("acha a música pelo título e, quando o título divergiu, pelo Código único", () => {
  const chart = [CAB_CHART, musica("TED - speakers", "", "EMP1080"), musica("Matthew - Reckoning (feat. SA5M)", "3", "EMP777")];
  expect(acharLinhaDaMusicaNoChart(chart, "TED - speakers", "")).toBe(2);
  // Título gravado no clipe ficou velho; o código reconecta os dois lados.
  expect(acharLinhaDaMusicaNoChart(chart, "Matthew - Reckoning", "EMP777")).toBe(3);
  expect(acharLinhaDaMusicaNoChart(chart, "Música que não existe", "")).toBe(null);
});

test("acusa o clipe cuja música está com WEEKS VIDEO vazia (os três casos reais)", () => {
  const videos = [
    CAB_VIDEOS,
    clipe("Ashley Spring - Clean (Making the Cover)", "Music Video", "Ashley Spring - Clean", "EMP1070", "02/12/2026"),
    clipe("TED - speakers", "Music Video", "TED - speakers", "EMP1080", "17/12/2026"),
    clipe("TED - told you so", "Music Video", "TED - told you so", "EMP1084", "21/12/2026"),
    clipe("TED - oliver", "Music Video", "TED - oliver", "EMP1069", "10/12/2026"),
  ];
  const chart = [
    CAB_CHART,
    musica("Ashley Spring - Clean", "", "EMP1070"),
    musica("TED - speakers", "", "EMP1080"),
    musica("TED - told you so", "", "EMP1084"),
    musica("TED - oliver", "3", "EMP1069"), // esse está certo: tem semana
  ];
  const achados = clipesSemSemanaNoChart(videos, chart);
  expect(achados.map((c) => c.titulo)).toEqual([
    "Ashley Spring - Clean (Making the Cover)",
    "TED - speakers",
    "TED - told you so",
  ]);
  expect(achados[0]).toEqual({
    linha: 2,
    titulo: "Ashley Spring - Clean (Making the Cover)",
    musicaVinculada: "Ashley Spring - Clean",
    dataEnvio: "02/12/2026",
    linhaChart: 2,
    codigoUnico: "EMP1070",
  });
});

test("semana já contada nunca entra na lista (não sobrescreve o chart do dono)", () => {
  const videos = [CAB_VIDEOS, clipe("Rayna - Dancing with a Stranger", "Music Video", "Rayna - Dancing with a Stranger", "EMP681")];
  const chart = [CAB_CHART, musica("Rayna - Dancing with a Stranger", "4", "EMP681")];
  expect(clipesSemSemanaNoChart(videos, chart)).toEqual([]);
});

test("vídeo que não é Music Video fica de fora, mesmo sem semana", () => {
  const videos = [
    CAB_VIDEOS,
    clipe("Angela - MAN I NEED TEASER", "Comercial", "Angela - Man I Need"),
    clipe("Max Gorghan - Follia [Short Film]", "Behind the Scenes", "Max Gorghan - Follia"),
    clipe("Filipe - Performance do Wrapped", "Performance", "Angela - Man I Need"),
  ];
  const chart = [CAB_CHART, musica("Angela - Man I Need", ""), musica("Max Gorghan - Follia", "")];
  expect(clipesSemSemanaNoChart(videos, chart)).toEqual([]);
});

test("clipe sem música achada no chart entra como linhaChart null (não dá pra reparar sozinho)", () => {
  const videos = [CAB_VIDEOS, clipe("WISDOM", "Music Video", "WISDOM TOOTH", "")];
  const achados = clipesSemSemanaNoChart(videos, [CAB_CHART]);
  expect(achados.length).toBe(1);
  expect(achados[0].linhaChart).toBe(null);
});

test("só a primeira música vinculada conta e linha sem título é ignorada", () => {
  const videos = [
    CAB_VIDEOS,
    [],
    clipe("Clara Kant - thorns", "Music Video", "Clara Kant - thorns; Clara Kant - shame", "EMP1061"),
  ];
  const chart = [CAB_CHART, musica("Clara Kant - thorns", "", "EMP1061"), musica("Clara Kant - shame", "107")];
  const achados = clipesSemSemanaNoChart(videos, chart);
  expect(achados.length).toBe(1);
  expect(achados[0].musicaVinculada).toBe("Clara Kant - thorns");
  expect(achados[0].linha).toBe(3);
});

test("semanasDesdeOClipe: mesma conta de calcularSemanasRetroativas (cheias + 1, mínimo 1)", () => {
  const hoje = Date.UTC(2026, 11, 30); // 30/12/2026
  expect(semanasDesdeOClipe("30/12/2026", hoje)).toBe(1); // publicado hoje: estreia
  expect(semanasDesdeOClipe("24/12/2026", hoje)).toBe(1);
  expect(semanasDesdeOClipe("23/12/2026", hoje)).toBe(2);
  expect(semanasDesdeOClipe("17/12/2026", hoje)).toBe(2); // "TED - speakers" / "Clara Kant - thorns"
  expect(semanasDesdeOClipe("02/12/2026", hoje)).toBe(5); // "Ashley Spring - Clean"
  // Data futura (planilha digitada errado) nunca vira 0 nem negativo.
  expect(semanasDesdeOClipe("05/01/2027", hoje)).toBe(1);
  // Formato que não é DD/MM/AAAA: ninguém inventa número.
  expect(semanasDesdeOClipe("15/08/2025 01:29:18", hoje)).toBe(null);
  expect(semanasDesdeOClipe("", hoje)).toBe(null);
});
