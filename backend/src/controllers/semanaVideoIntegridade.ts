// SEMANA 1 DO CLIPE — contas puras da catraca (sem planilha, sem rede), pra
// serem testadas sozinhas (ver scripts/video-semana-um-chart.test.ts e
// scripts/semana-video-integridade.test.ts).
//
// Publicar um "Music Video" faz a música vinculada estrear no chart de vídeo:
// EDIÇÃO CHARTS!G ("WEEKS VIDEO") vira 1. Até 29/12/2026 nenhum caminho do app
// escrevia essa coluna — nem o app direto, nem a fila da Empire TV, nem a do
// Wrapped — e a estreia só existia se alguém digitasse o 1 à mão. Conferido na
// planilha de produção em 30/12/2026: "Ashley Spring - Clean" (clipe 02/12),
// "TED - speakers" (17/12) e "TED - told you so" (21/12) tinham clipe
// publicado, caixinha VIDEOCLIPE marcada em Pontos e WEEKS VIDEO VAZIO.
//
// Esta varredura olha o ESTADO das duas abas, não o caminho do código: pega
// também clipe digitado à mão na planilha, que nenhuma correção no controller
// cobriria.
import { normalizeComparison, normalizeText, type GoogleSheetRow } from "../services/googleSheetsService";

/** Music Videos: B=título, H=tipo de vídeo, J=data do envio, P=música vinculada, U=Código único. */
const COL_TITULO = 1;
const COL_TIPO = 7;
const COL_DATA = 9;
const COL_MUSICA_VINCULADA = 15;
const COL_CODIGO_UNICO = 20;

/** EDIÇÃO CHARTS: B=MÚSICA, G=WEEKS VIDEO, BD=Código único. */
const CHART_COL_TITULO = 1;
const CHART_COL_WEEKS_VIDEO = 6;
const CHART_COL_CODIGO = 55;

/**
 * Semanas de chart já corridas desde a publicação do clipe ("DD/MM/AAAA", o
 * formato da coluna J de "Music Videos"), na MESMA conta de
 * calcularSemanasRetroativas (gestaoController.ts): semanas cheias + 1, nunca
 * menos que 1. Devolve null quando a data não bate no formato — aí ninguém
 * inventa número.
 *
 * Serve só pra SUGERIR o valor retroativo de um clipe antigo que ficou sem
 * semana nenhuma; quem decide é o dono (ver ?retroativo=1 no controller). A
 * contagem semanal do chart não é feita pelo app.
 */
export function semanasDesdeOClipe(dataBR: string, hojeMs: number = Date.now()): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalizeText(dataBR));
  if (!m) return null;
  const [, dia, mes, ano] = m;
  const data = Date.UTC(Number(ano), Number(mes) - 1, Number(dia));
  if (Number.isNaN(data)) return null;
  const hoje = new Date(hojeMs);
  const hojeUTC = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate());
  const semanas = Math.floor((hojeUTC - data) / (7 * 24 * 60 * 60 * 1000)) + 1;
  return Math.max(1, semanas);
}

export interface ClipeSemSemana {
  /** Linha em "Music Videos" (1 = cabeçalho). */
  linha: number;
  titulo: string;
  musicaVinculada: string;
  dataEnvio: string;
  /** Linha da música em EDIÇÃO CHARTS, ou null quando nem a música foi achada. */
  linhaChart: number | null;
  codigoUnico: string;
}

/** É "Music Video" de verdade? Só esse tipo estreia no chart de vídeo. */
export function ehMusicVideo(tipo: string): boolean {
  return normalizeComparison(tipo) === normalizeComparison("Music Video");
}

/**
 * Linha da música em EDIÇÃO CHARTS, na MESMA ordem que resolverLinhaEdicaoCharts
 * usa ao publicar: título exato primeiro, Código único depois. Devolve o índice
 * da linha na planilha (1 = cabeçalho) ou null.
 *
 * O Código único conta porque existe clipe com U preenchido e P divergente — o
 * título da música mudou depois do lançamento (caso "Matthew - Reckoning"), e o
 * código, uma vez gerado, nunca muda.
 */
export function acharLinhaDaMusicaNoChart(
  chartRows: GoogleSheetRow[],
  musicaVinculada: string,
  codigoUnico: string,
): number | null {
  const alvoTitulo = normalizeComparison(musicaVinculada);
  if (alvoTitulo) {
    for (let i = 1; i < chartRows.length; i++) {
      if (normalizeComparison(chartRows[i]?.[CHART_COL_TITULO] || "") === alvoTitulo) return i + 1;
    }
  }
  const alvoCodigo = normalizeComparison(codigoUnico);
  if (alvoCodigo) {
    for (let i = 1; i < chartRows.length; i++) {
      if (normalizeComparison(chartRows[i]?.[CHART_COL_CODIGO] || "") === alvoCodigo) return i + 1;
    }
  }
  return null;
}

/**
 * Clipes "Music Video" publicados cuja música vinculada está SEM semana no chart
 * de vídeo (EDIÇÃO CHARTS!G vazia) — ou cuja música nem foi achada lá.
 *
 * Só a PRIMEIRA música vinculada conta: "Music Video" aceita uma só (validado em
 * criarVideoNoCatalogo); os tipos que aceitam até três não estreiam chart nenhum.
 *
 * Linha com G já preenchida fica de fora de propósito: semana já contada é
 * verdade mais nova que a estreia, e sobrescrever seria apagar o chart do dono.
 */
export function clipesSemSemanaNoChart(
  videosRows: GoogleSheetRow[],
  chartRows: GoogleSheetRow[],
): ClipeSemSemana[] {
  const achados: ClipeSemSemana[] = [];
  for (let i = 1; i < videosRows.length; i++) {
    const linha = videosRows[i] || [];
    const titulo = normalizeText(linha[COL_TITULO]);
    if (!titulo) continue;
    if (!ehMusicVideo(normalizeText(linha[COL_TIPO]))) continue;

    const musicaVinculada = normalizeText(linha[COL_MUSICA_VINCULADA]).split(";")[0]?.trim() || "";
    const codigoUnico = normalizeText(linha[COL_CODIGO_UNICO]);
    const linhaChart = acharLinhaDaMusicaNoChart(chartRows, musicaVinculada, codigoUnico);
    if (linhaChart !== null) {
      const weeksVideo = normalizeText(chartRows[linhaChart - 1]?.[CHART_COL_WEEKS_VIDEO]);
      if (weeksVideo) continue; // já tem semana: nada a fazer
    }
    achados.push({
      linha: i + 1,
      titulo,
      musicaVinculada,
      dataEnvio: normalizeText(linha[COL_DATA]),
      linhaChart,
      codigoUnico,
    });
  }
  return achados;
}
