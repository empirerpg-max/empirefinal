// Conferência de integridade dos álbuns — a catraca que faltava no caso
// "Clara Kant - pré-flourish" (EMPALBM099).
//
// O álbum ficou três semanas dizendo ter 13 faixas com só 4 em "Musicas",
// uma delas ("Clara Kant - Huntress") sem Código único e fora de "EDIÇÃO
// CHARTS" — e nada no sistema olhava pra isso. Regra do CLAUDE.md ("tudo o
// que uma revisão precisou achar à mão vira checagem automática"): agora
// essa comparação é uma rota, e o cron da hora a roda sozinho.
//
// Olha o ESTADO das abas, não o caminho do código: pega também álbum/faixa
// digitado à mão na planilha, que nenhum conserto no controller cobriria.
//
// GET /api/gestao/admin/conferir-albuns            -> JSON com os problemas
// GET /api/gestao/admin/conferir-albuns?alertar=1  -> idem + grava em LOGS
import { googleSheetsService } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { auditarAlbuns, type ProblemaAlbum } from "./faixasDoAlbumIntegridade";

/** Lê as quatro abas (só até a coluna que interessa) e compara. */
export async function conferirAlbuns(): Promise<ProblemaAlbum[]> {
  const [albuns, musicas, edicaoChartsAlbuns, edicaoCharts] = await Promise.all([
    googleSheetsService.principal.readValues("Albuns", "A1:L20000"),
    googleSheetsService.principal.readValues("Musicas", "A1:Z20000"),
    googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "A1:R20000"),
    googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "A1:E20000"),
  ]);
  return auditarAlbuns({ albuns, musicas, edicaoChartsAlbuns, edicaoCharts });
}

/** Uma linha de LOGS por álbum com problema (no máximo 5, pra não inundar). */
export async function alertarProblemasDeAlbum(problemas: ProblemaAlbum[]): Promise<void> {
  for (const p of problemas.slice(0, 5)) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `Álbum "${p.album}" (${p.codigoUnico || "sem código"}) está incompleto: ${p.problemas.join(" ")}`,
      onde: "adminConferirAlbunsController",
      causaProvavel:
        "Faixa perdida no meio do lançamento (quota/timeout do Google Sheets) ou linha digitada à mão na planilha sem Código único / sem entrada em EDIÇÃO CHARTS.",
      comoResolver:
        "Abra Gestão → Editar Lançamentos no álbum e recadastre as faixas que faltam; faixa sem Código único precisa de linha em EDIÇÃO CHARTS antes de ser publicada.",
    }).catch(() => {});
  }
}

export async function adminConferirAlbunsController(request: Request): Promise<Response> {
  try {
    const alertar = new URL(request.url).searchParams.get("alertar") === "1";
    const problemas = await conferirAlbuns();
    if (alertar && problemas.length) await alertarProblemasDeAlbum(problemas);
    return new Response(
      JSON.stringify({
        success: true,
        data: { total: problemas.length, alertou: alertar && problemas.length > 0, problemas },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    console.error("[adminConferirAlbunsController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Erro ao conferir os álbuns." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
