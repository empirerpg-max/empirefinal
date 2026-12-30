// Vínculo clipe -> música: Código único (EDIÇÃO CHARTS) e a caixinha "VIDEOCLIPE" da aba Pontos.
// Usado ao publicar (gestaoController.ts) e ao trocar a música de um clipe já publicado
// (videoEditarController.ts). Da EDIÇÃO CHARTS só lê — a ÚNICA escrita é a semana 1 do clipe
// em G ("WEEKS VIDEO"), e só quando a célula está vazia (ver marcarSemanaUmDoVideo).
import { erroFormatoVideo } from "../../../src/lib/formatoVideo";
import { getDriveOAuthAccessToken } from "../google/service-account";
import { codigoDaFormulaParaLinha } from "./codigoUnicoEdicaoCharts";
import { googleSheetsService, normalizeComparison } from "./googleSheetsService";

/**
 * Formato do arquivo de um link do Drive ("" / YouTube / sem acesso = `null`: não dá para julgar, não barra).
 */
export async function erroVideoDoDrive(url: string): Promise<string | null> {
  if (!/(drive|docs)\.google\.com/i.test(url || "")) return null;
  const id = url.match(/[-\w]{25,}/)?.[0];
  if (!id) return null;
  try {
    const token = await getDriveOAuthAccessToken();
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,mimeType&supportsAllDrives=true`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const { name, mimeType } = (await res.json()) as { name?: string; mimeType?: string };
    return mimeType ? erroFormatoVideo({ name, type: mimeType }) : null;
  } catch (err) {
    console.warn("[erroVideoDoDrive] Não consegui conferir o formato:", err);
    return null;
  }
}

/**
 * Linha da música vinculada em EDIÇÃO CHARTS. `rowIndex` é a linha de verdade
 * na planilha (1 = cabeçalho) e `weeksVideo` é o conteúdo cru de G ("WEEKS
 * VIDEO") — os dois existem para a estreia do clipe no chart de vídeo, ver
 * marcarSemanaUmDoVideo abaixo.
 */
export interface LinhaEdicaoCharts {
  titulo: string;
  codigoUnico: string;
  rowIndex: number;
  weeksVideo: string;
}

// Acha a linha da música vinculada em EDIÇÃO CHARTS pra pegar o Código
// único — primeiro por título exato (caminho normal), e se não achar,
// cai pro Código único já gravado em Musicas!Z (coluna 25) e busca por
// ELE em EDIÇÃO CHARTS!BD (coluna 55) em vez do título. Isso cobre o caso
// confirmado ao vivo (vídeo de "Matthew - Reckoning"): o título gravado em
// Musicas ("Matthew - Reckoning") e o título gravado em EDIÇÃO CHARTS
// ("Matthew - Reckoning (feat. SA5M)") divergiram depois do lançamento —
// o Código único, uma vez gerado, nunca muda, então é a chave confiável
// pra reconectar os dois lados mesmo quando o texto do título já não bate
// mais. O título resolvido aqui (EDIÇÃO CHARTS!B) também é reaproveitado
// pra achar a linha em "Pontos", que espelha o título de lá, não o de
// Musicas.
export async function resolverLinhaEdicaoCharts(
  musicaVinculada: string,
): Promise<LinhaEdicaoCharts | null> {
  const nomeNosCharts = normalizeComparison(musicaVinculada);
  const rows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "A1:BD20000");
  const idxTitulo = rows.findIndex((r, i) => i > 0 && normalizeComparison(r[1] || "") === nomeNosCharts);
  if (idxTitulo > 0) {
    // BD vazio (fórmula que não calculou): o código da linha é o que a fórmula daria.
    const codigo = (rows[idxTitulo][55] || "").trim() || codigoDaFormulaParaLinha(idxTitulo + 1);
    return {
      titulo: (rows[idxTitulo][1] || "").trim(),
      codigoUnico: codigo,
      rowIndex: idxTitulo + 1,
      weeksVideo: (rows[idxTitulo][6] || "").trim(),
    };
  }
  try {
    const musicasRows = await googleSheetsService.principal.readValues("Musicas", "H1:Z20000");
    const porTituloMusicas = musicasRows
      .slice(1)
      .find((r) => normalizeComparison(r[0] || "") === nomeNosCharts);
    const codigoUnicoMusicas = porTituloMusicas ? (porTituloMusicas[18] || "").trim() : "";
    if (!codigoUnicoMusicas) return null;
    const idxCodigo = rows.findIndex((r, i) => i > 0 && (r[55] || "").trim() === codigoUnicoMusicas);
    return idxCodigo > 0
      ? {
          titulo: (rows[idxCodigo][1] || "").trim(),
          codigoUnico: codigoUnicoMusicas,
          rowIndex: idxCodigo + 1,
          weeksVideo: (rows[idxCodigo][6] || "").trim(),
        }
      : null;
  } catch (err) {
    console.warn("[resolverLinhaEdicaoCharts] Erro no fallback por Código único:", err);
    return null;
  }
}

/**
 * SEMANA 1 DO CLIPE (caso "Clara Kant / TED - speakers", 29/12/2026).
 *
 * Publicar um "Music Video" faz a música vinculada ESTREAR no chart de vídeo:
 * EDIÇÃO CHARTS!G ("WEEKS VIDEO") da linha dela vira 1. Antes disto, nenhum
 * caminho do app escrevia essa coluna — só a caixinha VIDEOCLIPE em Pontos!N:O
 * — então o clipe nascia sem semana nenhuma e a estreia só existia se alguém
 * digitasse o 1 à mão. Conferido em produção (30/12/2026): "Ashley Spring -
 * Clean", "TED - speakers" e "TED - told you so" tinham clipe publicado, Pontos
 * marcado e WEEKS VIDEO VAZIO.
 *
 * Regras:
 *  - escreve "1" só quando G está VAZIA. Se já tem número (clipe antigo, ou a
 *    contagem semanal do dono já correndo), não encosta: a semana que está lá é
 *    verdade mais nova que a estreia.
 *  - G está dentro de A:Q, a faixa que o app pode escrever (ver CLAUDE.md,
 *    "EDIÇÃO CHARTS: o app só escreve de A até Q"); é valor digitado, não
 *    fórmula (conferido célula a célula em 30/12/2026).
 *  - devolve false quando não gravou (fora o caso "já tinha número"), pra quem
 *    publica avisar em vez de dizer "sucesso" mudo — foi o silêncio que deixou
 *    três clipes fora do chart sem ninguém notar.
 */
export async function marcarSemanaUmDoVideo(
  linha: Pick<LinhaEdicaoCharts, "rowIndex" | "weeksVideo">,
): Promise<"gravada" | "ja-tinha" | "falhou"> {
  if (linha.weeksVideo) return "ja-tinha";
  try {
    const gravou = await googleSheetsService.edicaoCharts.updateValues(
      "EDIÇÃO CHARTS",
      `G${linha.rowIndex}`,
      [["1"]],
    );
    // updateValues não lança quando a planilha recusa: devolve false.
    return gravou === false ? "falhou" : "gravada";
  } catch (err) {
    console.warn("[marcarSemanaUmDoVideo] Erro ao gravar WEEKS VIDEO:", err);
    return "falhou";
  }
}

// Marca o lançamento de um Music Video na aba "Pontos" da planilha de
// registrosCharts (colunas confirmadas via dump ao vivo: D = "MÚSICA" no
// formato "Artista - Título", N = checkbox "VIDEOCLIPE", O = "DATA DE
// LANÇAMENTO" no formato DD/MM/AAAA). Busca a linha por igualdade exata em D.
// Devolve false quando a caixinha NÃO foi marcada (música não encontrada em
// Pontos, ou erro na escrita) — o chamador usa isso pra avisar quem lançou o
// vídeo em vez de deixar a falha 100% silenciosa (foi assim que WISDOM e
// CURSED BLESSED passaram batido: o tipo selecionado não era "Music Video",
// então essa função nem chegava a rodar, e o formulário dizia "sucesso"
// mesmo assim).
export async function marcarVideoclipeNaPontos(
  musicaVinculada: string,
  dataFormatada: string,
): Promise<boolean> {
  if (!musicaVinculada.trim()) return false;
  try {
    const matches = await googleSheetsService.registrosCharts.findRows(
      "Pontos",
      (row) => (row[3] || "").trim().toLowerCase() === musicaVinculada.trim().toLowerCase(),
    );
    if (matches.length === 0) {
      console.warn(
        `[marcarVideoclipeNaPontos] Música não encontrada na aba Pontos: ${musicaVinculada}`,
      );
      return false;
    }
    for (const { rowIndex } of matches) {
      const gravou = await googleSheetsService.registrosCharts.updateValues(
        "Pontos",
        `N${rowIndex}:O${rowIndex}`,
        [["TRUE", dataFormatada]],
      );
      // updateValues não lança quando a planilha recusa: devolve false.
      if (gravou === false) return false;
    }
    return true;
  } catch (err) {
    console.warn("[marcarVideoclipeNaPontos] Erro ao atualizar aba Pontos:", err);
    return false;
  }
}

/**
 * Tira a marca de videoclipe de uma música que recebeu o clipe por engano. Só mexe se a DATA marcada
 * for a do próprio clipe: marca de outra origem (ADM, outro clipe) fica como está.
 */
export async function desmarcarVideoclipeNaPontos(musica: string, dataDoClipe: string): Promise<boolean> {
  const alvo = musica.trim().toLowerCase();
  if (!alvo || !dataDoClipe.trim()) return false;
  const matches = await googleSheetsService.registrosCharts.findRows(
    "Pontos",
    (row) => (row[3] || "").trim().toLowerCase() === alvo && (row[14] || "").trim() === dataDoClipe.trim(),
  );
  for (const { rowIndex } of matches) {
    const gravou = await googleSheetsService.registrosCharts.updateValues("Pontos", `N${rowIndex}:O${rowIndex}`, [["FALSE", ""]]);
    if (gravou === false) return false;
  }
  return matches.length > 0;
}
