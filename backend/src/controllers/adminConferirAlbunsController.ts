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
import {
  auditarAlbuns,
  faixasSemCodigoUnico,
  problemasGraves,
  type MusicaSemCodigo,
  type ProblemaAlbum,
} from "./faixasDoAlbumIntegridade";

export interface Conferencia {
  problemas: ProblemaAlbum[];
  /** Músicas sem álbum nenhum e sem Código único (a varredura por álbum não as vê). */
  avulsasSemCodigo: MusicaSemCodigo[];
}

/** Lê as quatro abas (só até a coluna que interessa) e compara. */
export async function conferirAlbuns(): Promise<Conferencia> {
  const [albuns, musicas, edicaoChartsAlbuns, edicaoCharts] = await Promise.all([
    googleSheetsService.principal.readValues("Albuns", "A1:M20000"),
    googleSheetsService.principal.readValues("Musicas", "A1:AD20000"),
    googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "A1:R20000"),
    googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "A1:E20000"),
  ]);
  return {
    problemas: auditarAlbuns({ albuns, musicas, edicaoChartsAlbuns, edicaoCharts }),
    avulsasSemCodigo: faixasSemCodigoUnico(musicas).filter((m) => !m.album),
  };
}

/**
 * Uma linha de LOGS por álbum com FALHA (no máximo 5, pra não inundar).
 * Só "falha" (faixa sem Código único / fora dos charts) vira alerta — o
 * desencontro de contagem é comum no catálogo antigo e viraria ruído diário
 * (medido: 40 dos 61 álbuns que declaram número). Ele continua aparecendo na
 * rota, pra conferência à mão.
 */
export async function alertarProblemasDeAlbum(conferencia: Conferencia): Promise<void> {
  for (const p of problemasGraves(conferencia.problemas).slice(0, 5)) {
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
  const avulsas = conferencia.avulsasSemCodigo;
  if (avulsas.length) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `${avulsas.length} música(s) sem álbum estão em Musicas sem Código único: ${avulsas
        .slice(0, 10)
        .map((m) => `"${m.titulo}" (linha ${m.linha})`)
        .join(", ")}.`,
      onde: "adminConferirAlbunsController",
      causaProvavel:
        "A linha de EDIÇÃO CHARTS não foi criada (quota/timeout) ou a fórmula de BD não calculou naquela faixa (caso Sparks).",
      comoResolver:
        "Rode /api/gestao/admin/reparar-musicas-sem-codigo; se a música for pendente, confira a linha dela em EDIÇÃO CHARTS antes.",
    }).catch(() => {});
  }
}

export async function adminConferirAlbunsController(request: Request): Promise<Response> {
  try {
    const alertar = new URL(request.url).searchParams.get("alertar") === "1";
    const conferencia = await conferirAlbuns();
    const graves = problemasGraves(conferencia.problemas);
    const precisaAlertar = graves.length > 0 || conferencia.avulsasSemCodigo.length > 0;
    if (alertar && precisaAlertar) await alertarProblemasDeAlbum(conferencia);
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          total: conferencia.problemas.length,
          falhas: graves.length,
          alertou: alertar && precisaAlertar,
          problemas: conferencia.problemas,
          avulsasSemCodigo: conferencia.avulsasSemCodigo,
        },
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
