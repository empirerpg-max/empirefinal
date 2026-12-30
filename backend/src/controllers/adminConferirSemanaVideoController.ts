// Conferência (e conserto) da SEMANA 1 DO CLIPE — a catraca que faltava no caso
// "Clara Kant / TED - speakers" (pedido do dono em 29/12/2026).
//
// Publicar um "Music Video" faz a música vinculada ESTREAR no chart de vídeo:
// EDIÇÃO CHARTS!G ("WEEKS VIDEO") da linha dela vira 1. Até 29/12/2026 nenhum
// caminho do app escrevia essa coluna — nem o app direto, nem a fila da Empire
// TV, nem a do Wrapped. O app marcava só a caixinha VIDEOCLIPE em Pontos!N:O e
// a estreia dependia de alguém digitar o 1 à mão; quando ninguém digitava, o
// clipe ficava fora do chart sem UM aviso. Conferido na planilha de produção em
// 30/12/2026: "Ashley Spring - Clean" (clipe 02/12), "TED - speakers" (17/12) e
// "TED - told you so" (21/12) — clipe publicado, Pontos marcado, G vazia.
//
// A gravação ao publicar já foi corrigida (marcarSemanaUmDoVideo, em
// services/vinculoVideo.ts, chamado por criarVideoNoCatalogo, que é o caminho
// ÚNICO dos três modos de publicar). Esta rota é a rede de segurança para o que
// já aconteceu e para o que for digitado à mão na planilha — regra do CLAUDE.md:
// "tudo o que uma revisão precisou achar à mão vira checagem automática".
//
// GET /api/gestao/admin/conferir-semana-video               -> JSON com os clipes sem semana
// GET /api/gestao/admin/conferir-semana-video?alertar=1     -> idem + grava em LOGS (o cron usa)
// GET /api/gestao/admin/conferir-semana-video?reparar=1     -> grava 1 (a estreia) em G, só onde está VAZIA
// GET /api/gestao/admin/conferir-semana-video?reparar=1&retroativo=1
//     -> grava as semanas já corridas desde a data do clipe em vez de 1 (clipe
//        antigo que ficou semanas fora do chart). Só admin, nos dois casos.
//
// NUNCA sobrescreve G que já tem número: semana já contada é verdade mais nova
// que a estreia, e sobrescrever seria apagar o chart do dono.
import { googleSheetsService } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { requestProvesAdmin } from "../services/sessionService";
import {
  clipesSemSemanaNoChart,
  semanasDesdeOClipe,
  type ClipeSemSemana,
} from "./semanaVideoIntegridade";

const ABA_VIDEOS = "Music Videos";
const ABA_CHART = "EDIÇÃO CHARTS";

export interface ClipeSemSemanaRelatorio extends ClipeSemSemana {
  /** Semanas já corridas desde a publicação do clipe; null quando a data não bate. */
  semanasSugeridas: number | null;
}

/** Lê as duas abas e acha os clipes publicados que ficaram fora do chart de vídeo. */
export async function conferirSemanaVideo(hojeMs: number = Date.now()): Promise<ClipeSemSemanaRelatorio[]> {
  const [videos, chart] = await Promise.all([
    googleSheetsService.principal.readValues(ABA_VIDEOS, "A1:U20000").catch(() => []),
    googleSheetsService.edicaoCharts.readValues(ABA_CHART, "A1:BD20000").catch(() => []),
  ]);
  return clipesSemSemanaNoChart(videos || [], chart || []).map((c) => ({
    ...c,
    semanasSugeridas: semanasDesdeOClipe(c.dataEnvio, hojeMs),
  }));
}

/**
 * Uma linha de LOGS por caso, separando o que o conserto resolve sozinho (a
 * música existe no chart, só falta a semana) do que precisa de gente (o clipe
 * não aponta pra música nenhuma que exista em EDIÇÃO CHARTS).
 */
export async function alertarClipesSemSemana(clipes: ClipeSemSemanaRelatorio[]): Promise<void> {
  const reparaveis = clipes.filter((c) => c.linhaChart !== null);
  const semMusica = clipes.filter((c) => c.linhaChart === null);
  if (reparaveis.length) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `${reparaveis.length} clipe(s) "Music Video" estão publicados mas a música vinculada está SEM semana no chart de vídeo (EDIÇÃO CHARTS!G vazia): ${reparaveis
        .slice(0, 10)
        .map(
          (c) =>
            `"${c.titulo}" (clipe de ${c.dataEnvio || "data desconhecida"}, música "${c.musicaVinculada}" na linha ${c.linhaChart}${
              c.semanasSugeridas ? `, já são ${c.semanasSugeridas} semana(s)` : ""
            })`,
        )
        .join(", ")}.`,
      onde: "adminConferirSemanaVideoController",
      causaProvavel:
        'Clipe publicado antes de 29/12/2026, quando nenhum caminho do app escrevia a coluna "WEEKS VIDEO" — a estreia no chart só existia se alguém digitasse o 1 à mão. Também cai aqui linha digitada direto na planilha.',
      comoResolver:
        "Rode /api/gestao/admin/conferir-semana-video?reparar=1 pra estrear na semana 1, ou ?reparar=1&retroativo=1 pra entrar já nas semanas que o clipe tem de publicado. Só grava onde a célula está vazia.",
    }).catch(() => {});
  }
  if (semMusica.length) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `${semMusica.length} clipe(s) "Music Video" não apontam pra nenhuma música existente em EDIÇÃO CHARTS, então não há onde contar a semana: ${semMusica
        .slice(0, 10)
        .map((c) => `"${c.titulo}" (linha ${c.linha}, vínculo "${c.musicaVinculada || "vazio"}")`)
        .join(", ")}.`,
      onde: "adminConferirSemanaVideoController",
      causaProvavel:
        'A música vinculada (coluna P de "Music Videos") não bate com nenhum título de EDIÇÃO CHARTS!B e o Código único (coluna U) também não resolve — foi o caso WISDOM x "WISDOM TOOTH".',
      comoResolver:
        "Abra Gestão → Editar Lançamentos no clipe e vincule a música certa; na gravação a semana 1 entra sozinha.",
    }).catch(() => {});
  }
}

export interface ReparoSemana {
  linha: number;
  titulo: string;
  musica: string;
  linhaChart: number;
  semanas: number;
  ok: boolean;
}

/**
 * Grava a semana em EDIÇÃO CHARTS!G, uma célula por vez, só nas linhas achadas
 * (que são, por construção, as que estão VAZIAS).
 *
 * `retroativo` troca o 1 da estreia pelas semanas já corridas desde a data do
 * clipe — para clipe antigo que passou semanas fora do chart. Quando a data não
 * bate no formato DD/MM/AAAA, não há o que supor: fica no 1.
 *
 * Escreve só a coluna G, que está dentro de A:Q (a faixa que o app pode
 * escrever, ver CLAUDE.md) e é valor digitado, não fórmula.
 */
export async function repararSemanaVideo(
  clipes: ClipeSemSemanaRelatorio[],
  retroativo: boolean,
): Promise<ReparoSemana[]> {
  const feitos: ReparoSemana[] = [];
  for (const clipe of clipes) {
    if (clipe.linhaChart === null) continue;
    const semanas = retroativo ? clipe.semanasSugeridas || 1 : 1;
    const ok = await googleSheetsService.edicaoCharts
      .updateValues(ABA_CHART, `G${clipe.linhaChart}`, [[String(semanas)]])
      .catch(() => false);
    feitos.push({
      linha: clipe.linha,
      titulo: clipe.titulo,
      musica: clipe.musicaVinculada,
      linhaChart: clipe.linhaChart,
      semanas,
      ok: ok !== false,
    });
  }
  if (feitos.some((f) => f.ok)) {
    await registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Semana do clipe no chart de vídeo: ${feitos.filter((f) => f.ok).length} música(s) entraram em WEEKS VIDEO (${feitos
        .filter((f) => f.ok)
        .map((f) => `"${f.musica}" (EDIÇÃO CHARTS linha ${f.linhaChart}) = ${f.semanas}`)
        .join("; ")}).`,
      onde: "adminConferirSemanaVideoController",
    }).catch(() => {});
  }
  return feitos;
}

export async function adminConferirSemanaVideoController(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const alertar = params.get("alertar") === "1";
    const reparar = params.get("reparar") === "1";
    const retroativo = params.get("retroativo") === "1";
    // Conferir é leitura (o cron chama sem sessão, igual conferir-videos-artista);
    // reparar ESCREVE no chart, então só admin.
    if (reparar && !(await requestProvesAdmin(request))) {
      return new Response(
        JSON.stringify({ success: false, error: "Só a administração pode gravar semana no chart." }),
        { status: 403, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }
    const clipes = await conferirSemanaVideo();
    if (alertar && clipes.length) await alertarClipesSemSemana(clipes);
    const reparos = reparar ? await repararSemanaVideo(clipes, retroativo) : [];
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          total: clipes.length,
          reparaveis: clipes.filter((c) => c.linhaChart !== null).length,
          semMusica: clipes.filter((c) => c.linhaChart === null).length,
          alertou: alertar && clipes.length > 0,
          retroativo,
          clipes,
          reparos,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    console.error("[adminConferirSemanaVideoController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Erro ao conferir a semana dos clipes." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
