// Conferência (e conserto) dos clipes que perderam o nome do artista — a catraca que
// faltava no caso "thorns" (Clara Kant, publicado pelo Junior em 17/12/2026).
//
// O clipe foi publicado certo ("Clara Kant - thorns") e, numa edição salva em
// 18/12/2026, a coluna B virou só "thorns": até 21/12 o editController regravava o
// título sem recolocar o "Artista - ". A partir daí o catálogo inteiro mostrava
// "Artista Independente" — e nada no sistema reclamou. Antes dele, cada caso da mesma
// família ("Fuori Rotta (Acustico)", "CURSED BLESSED", "Follia [Short Film]", os 16
// clipes legados da Jessica) virou um controller de conserto próprio, achado à mão.
//
// Regra do CLAUDE.md ("tudo o que uma revisão precisou achar à mão vira checagem
// automática"): agora é uma rota, o cron diário a roda sozinho, e o conserto é o mesmo
// pra qualquer caso novo — nunca mais um controller por clipe.
//
// Olha o ESTADO da aba, não o caminho do código: pega também clipe digitado à mão na
// planilha, que nenhum conserto no controller cobriria.
//
// GET /api/gestao/admin/conferir-videos-artista             -> JSON com os clipes sem artista
// GET /api/gestao/admin/conferir-videos-artista?alertar=1   -> idem + grava em LOGS
// GET /api/gestao/admin/conferir-videos-artista?reparar=1   -> idem + devolve o "Artista - "
//     em "Music Videos"!B de toda linha cuja música vinculada (coluna P) ou Código único
//     (coluna U) sabe o artista. Grava só a coluna B.
import { googleSheetsService } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { requestProvesAdmin } from "../services/sessionService";
import { getCatalogoDb } from "../services/musicasDbService";
import {
  clipesSemArtista,
  codigosUnicosParaResolver,
  type ClipeSemArtista,
} from "./videosArtistaIntegridade";

const ABA = "Music Videos";

/**
 * Código único → artista, lido do catálogo de músicas no D1. Só os códigos que a
 * varredura realmente precisa (uma consulta, nunca a tabela inteira). Falha aqui nunca
 * derruba a conferência: sem o mapa, continua valendo só a coluna P.
 */
async function artistasPorCodigoUnico(codigos: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const db = getCatalogoDb();
  if (!db || codigos.length === 0) return mapa;
  try {
    const { results } = await db
      .prepare(
        `SELECT codigo_unico, artista FROM musicas
          WHERE codigo_unico IN (${codigos.map(() => "?").join(", ")})
            AND trim(coalesce(artista, '')) <> ''`,
      )
      .bind(...codigos)
      .all<{ codigo_unico: string; artista: string }>();
    for (const r of results || []) {
      const codigo = (r.codigo_unico || "").trim();
      const artista = (r.artista || "").trim();
      // Código repetido com artistas diferentes (não deveria existir) não vira palpite.
      if (!codigo || !artista) continue;
      if (mapa.has(codigo) && mapa.get(codigo) !== artista) mapa.set(codigo, "");
      else if (!mapa.has(codigo)) mapa.set(codigo, artista);
    }
  } catch (err) {
    console.warn("[adminConferirVideosArtistaController] Não consegui resolver os códigos:", err);
  }
  for (const [codigo, artista] of mapa) if (!artista) mapa.delete(codigo);
  return mapa;
}

/** Lê a aba (até U, a última coluna que interessa pro artista) e acha os quebrados. */
export async function conferirVideosArtista(): Promise<ClipeSemArtista[]> {
  const linhas = (await googleSheetsService.principal.readValues(ABA, "A1:U20000")) || [];
  const artistaPorCodigo = await artistasPorCodigoUnico(codigosUnicosParaResolver(linhas));
  return clipesSemArtista(linhas, artistaPorCodigo);
}

/**
 * Uma linha de LOGS com os clipes que o app não consegue mais atribuir a ninguém.
 * Separa os dois casos, porque a saída é diferente: "reparável" é conserto de um
 * comando; "sem fonte" é clipe legado sem música vinculada, em que só uma pessoa pode
 * dizer de quem é.
 */
export async function alertarClipesSemArtista(clipes: ClipeSemArtista[]): Promise<void> {
  const reparaveis = clipes.filter((c) => c.tituloReparado);
  const semFonte = clipes.filter((c) => !c.tituloReparado);
  if (reparaveis.length) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `${reparaveis.length} clipe(s) estão sem o "Artista - " no título e aparecem como "Artista Independente" no catálogo: ${reparaveis
        .slice(0, 10)
        .map((c) => `"${c.titulo}" (linha ${c.linha}, deveria ser "${c.tituloReparado}")`)
        .join(", ")}.`,
      onde: "adminConferirVideosArtistaController",
      causaProvavel:
        'A aba "Music Videos" não tem coluna de artista: o nome mora no prefixo do título (coluna B). Alguma gravação salvou o título sem esse prefixo (foi o que a edição de clipe fazia até 21/12/2026), ou a linha foi digitada à mão na planilha.',
      comoResolver:
        "Rode /api/gestao/admin/conferir-videos-artista?reparar=1 — ele devolve o prefixo usando a música vinculada (coluna P) ou o Código único (coluna U) de cada linha, sem mexer em mais nada.",
    }).catch(() => {});
  }
  if (semFonte.length) {
    await registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `${semFonte.length} clipe(s) não têm artista em lugar nenhum da linha (título sem "Artista - ", sem música vinculada e sem Código único que resolva): ${semFonte
        .slice(0, 10)
        .map((c) => `"${c.titulo}" (linha ${c.linha})`)
        .join(", ")}.`,
      onde: "adminConferirVideosArtistaController",
      causaProvavel:
        "Clipe antigo (era do Telegram) cadastrado só com o nome do vídeo, sem vínculo com música nenhuma e sem Código único — nada na linha diz de quem é.",
      comoResolver:
        'Abra Gestão → Editar Lançamentos no clipe, ponha o título como "Artista - Título" e vincule a música; aí o reparo automático passa a cobrir casos parecidos.',
    }).catch(() => {});
  }
}

/**
 * Devolve o "Artista - " em B. Só linhas reparáveis, só a coluna B, uma célula por vez.
 *
 * Passa por googleSheetsService DE PROPÓSITO: "Music Videos" é D1-primeiro
 * (catalogo_estado_aba = "on"), então `updateValues` grava na tabela `planilha_virtual`
 * (a fonte de verdade) e a planilha do Google fica como backup. Consertar editando a
 * planilha direto não tem efeito nenhum — o modelo derivado (`videos`) é regerado de
 * `planilha_virtual` e desfaz a mudança sozinho (erro cometido à mão em 22/12).
 */
export async function repararClipesSemArtista(
  clipes: ClipeSemArtista[],
): Promise<{ linha: number; de: string; para: string; ok: boolean }[]> {
  const feitos: { linha: number; de: string; para: string; ok: boolean }[] = [];
  for (const clipe of clipes.filter((c) => c.tituloReparado)) {
    const ok = await googleSheetsService.principal
      .updateValues(ABA, `B${clipe.linha}`, [[clipe.tituloReparado]])
      .catch(() => false);
    feitos.push({ linha: clipe.linha, de: clipe.titulo, para: clipe.tituloReparado, ok: !!ok });
  }
  if (feitos.some((f) => f.ok)) {
    await registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Reparo de clipes sem artista: ${feitos.filter((f) => f.ok).length} título(s) voltaram a ter o "Artista - " (${feitos
        .filter((f) => f.ok)
        .map((f) => `linha ${f.linha}: "${f.de}" → "${f.para}"`)
        .join("; ")}).`,
      onde: "adminConferirVideosArtistaController",
    }).catch(() => {});
  }
  return feitos;
}

export async function adminConferirVideosArtistaController(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const alertar = params.get("alertar") === "1";
    const reparar = params.get("reparar") === "1";
    // Conferir é leitura (igual conferir-albuns, que o cron chama sem sessão); reparar
    // ESCREVE na planilha, então só admin.
    if (reparar && !(await requestProvesAdmin(request))) {
      return new Response(
        JSON.stringify({ success: false, error: "Só a administração pode reparar os títulos." }),
        { status: 403, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }
    const clipes = await conferirVideosArtista();
    if (alertar && clipes.length) await alertarClipesSemArtista(clipes);
    const reparos = reparar ? await repararClipesSemArtista(clipes) : [];
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          total: clipes.length,
          reparaveis: clipes.filter((c) => c.tituloReparado).length,
          semFonte: clipes.filter((c) => !c.tituloReparado).length,
          alertou: alertar && clipes.length > 0,
          clipes,
          reparos,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    console.error("[adminConferirVideosArtistaController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Erro ao conferir os clipes." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
