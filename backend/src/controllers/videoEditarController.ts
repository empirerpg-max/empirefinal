// Trocar o arquivo e/ou a música vinculada de um clipe JÁ publicado.
//
// Caso que pediu isto (12/2026, clipe "Obsession"): o clipe foi publicado num formato que não toca e
// vinculado à música errada, e não havia como corrigir nenhum dos dois pelo app. Trocar a música mexe
// em três lugares que precisam andar juntos: Music Videos!P (nome) e !U (Código único) e a caixinha
// VIDEOCLIPE da aba Pontos (sai da música errada, entra na certa).
import { erroVideoDoDrive, desmarcarVideoclipeNaPontos, marcarVideoclipeNaPontos, resolverLinhaEdicaoCharts } from "../services/vinculoVideo";
import { googleSheetsService, normalizeComparison } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { extractBearerToken, requestProvesAdmin, verifySessionToken } from "../services/sessionService";
import { withWriteLock } from "../services/writeLockService";
import { getArtistNamesForOwner, resolveIdByUsuario } from "./artistasController";

const ABA = "Music Videos";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const erro = (mensagem: string, status = 400) => json({ success: false, error: mensagem }, status);

const listaDeMusicas = (celula: string) => celula.split(";").map((m) => m.trim()).filter(Boolean);
const igual = (a: string, b: string) => normalizeComparison(a) === normalizeComparison(b);
const artistaDe = (titulo: string) => titulo.match(/^(.+?)\s[-–—]\s/)?.[1].trim() ?? "";

/** O clipe é de um dos artistas do jogador? (artista do título, inteiro ou como participante, ou da música vinculada) */
export function clipeEhDoJogador(titulo: string, musicas: string[], artistas: string[]): boolean {
  const doClipe = [titulo, ...musicas]
    .map(artistaDe)
    .flatMap((a) => [a, ...a.split(/\s*(?:,|&|\/|\+|\bfeat\.?|\bft\.?|\bx\b)\s*/i)])
    .filter(Boolean)
    .map((a) => normalizeComparison(a));
  return artistas.some((a) => doClipe.includes(normalizeComparison(a)));
}

/** Artistas do jogador; ID de login divergente do cadastro cai para o nome de usuário (como em "meus artistas"). */
async function artistasDaSessao(sessao: { id: string; usuario: string }): Promise<string[]> {
  const porId = await getArtistNamesForOwner(sessao.id);
  if (porId.length > 0) return porId;
  const outroId = await resolveIdByUsuario(sessao.usuario);
  return outroId && outroId !== sessao.id ? getArtistNamesForOwner(outroId) : [];
}

/** PUT /api/editar/video { rowIndex, topicId, videoUrl?, musicasVinculadas? } */
export async function trocarMidiaDoVideoController(request: Request): Promise<Response> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao) return erro("Entre de novo na sua conta para editar o vídeo.", 401);
  try {
    const body = (await request.json().catch(() => ({}))) as {
      rowIndex?: number;
      topicId?: string;
      videoUrl?: string;
      musicasVinculadas?: string[];
    };
    const linha = Number(body.rowIndex);
    const topicId = String(body.topicId ?? "").trim();
    if (!Number.isInteger(linha) || linha < 2 || !topicId) return erro("Vídeo não informado. Feche o editor e abra de novo.");
    const videoUrl = body.videoUrl === undefined ? undefined : String(body.videoUrl).trim();
    const novas = Array.isArray(body.musicasVinculadas)
      ? body.musicasVinculadas.map((m) => String(m).trim()).filter(Boolean)
      : undefined;
    if (videoUrl === undefined && !novas) return erro("Nada para trocar.");

    // Um editor por vez no mesmo clipe: P, U e Pontos precisam terminar contando a mesma história.
    return await withWriteLock(`editar-video:${topicId}`, async () => {
      const linhas = await googleSheetsService.principal.readValues(ABA, "A1:U20000");
      const atual = linhas[linha - 1] ?? [];
      // A linha pode ter mudado de lugar desde que a tela abriu: sem esta conferência gravaria no clipe de outro.
      if ((atual[5] || "").trim() !== topicId) return erro("A lista de vídeos mudou. Feche o editor e abra de novo.", 409);
      const titulo = (atual[1] || "").trim();
      const antigas = listaDeMusicas(atual[15] || "");

      if (!(await requestProvesAdmin(request)) && !clipeEhDoJogador(titulo, antigas, await artistasDaSessao(sessao))) {
        return erro("Só o dono do artista (ou a administração) pode trocar este vídeo.", 403);
      }

      const ehMusicVideo = normalizeComparison(atual[7] || "") === "music video";
      // ---- tudo é conferido ANTES da primeira gravação
      if (videoUrl !== undefined) {
        if (!/^https?:\/\//i.test(videoUrl)) return erro("Envie o arquivo ou cole o link do vídeo.");
        if (/drive\.google\.com\/drive\/(u\/\d+\/)?folders\//i.test(videoUrl)) return erro("Esse é o link de uma PASTA do Drive. Abra o vídeo e copie o link dele.");
        const erroFormato = await erroVideoDoDrive(videoUrl);
        if (erroFormato) return erro(erroFormato);
      }
      let vinculo: { titulo: string; codigoUnico: string } | null = null;
      if (novas) {
        if (novas.length === 0) return erro("Selecione pelo menos uma música vinculada ao vídeo.");
        if (ehMusicVideo && novas.length > 1) return erro("Music Video só pode vincular uma única música.");
        if (novas.length > 3) return erro("No máximo 3 músicas vinculadas por vídeo.");
        vinculo = await resolverLinhaEdicaoCharts(novas[0]);
        if (!vinculo?.codigoUnico) return erro(`Não achei "${novas[0]}" nos charts. Nada foi trocado.`);
      }

      const gravar = async (intervalo: string, valores: string[][]) => {
        if (!(await googleSheetsService.principal.updateValues(ABA, intervalo, valores))) {
          throw new Error("Não foi possível gravar agora. Tente de novo em instantes.");
        }
      };
      // "fonte" (K) vai junto: num clipe da época antiga ela apontava para outro lugar e o link novo seria ignorado.
      if (videoUrl !== undefined) await gravar(`K${linha}:M${linha}`, [["drive", atual[11] || "", videoUrl]]);

      const avisos: string[] = [];
      if (novas && vinculo) {
        await gravar(`P${linha}`, [[novas.join("; ")]]);
        await gravar(`U${linha}`, [[vinculo.codigoUnico]]);
        if (ehMusicVideo) {
          const data = (atual[9] || "").trim();
          for (const antiga of antigas.filter((a) => !novas.some((n) => igual(a, n)))) {
            const outroClipe = linhas.some(
              (l, i) =>
                i > 0 && i !== linha - 1 && normalizeComparison(l[7] || "") === "music video" &&
                listaDeMusicas(l[15] || "").some((m) => igual(m, antiga)),
            );
            if (outroClipe) continue;
            const nosCharts = await resolverLinhaEdicaoCharts(antiga);
            const saiu = await desmarcarVideoclipeNaPontos(nosCharts?.titulo || antiga, data).catch(() => false);
            if (!saiu) avisos.push(`A marca de videoclipe de "${antiga}" não foi mexida em Pontos — confira com a administração.`);
          }
          if (!(await marcarVideoclipeNaPontos(vinculo.titulo, data))) {
            avisos.push(`Não consegui marcar o videoclipe de "${novas[0]}" em Pontos — avise a administração.`);
          }
        }
      }

      registrarLogSistema({
        categoria: "Ação concluída",
        oQueAconteceu: `Vídeo "${titulo}" editado por ${sessao.usuario}:${videoUrl !== undefined ? ` arquivo (antes ${atual[12] || "vazio"})` : ""}${novas ? ` música (antes ${antigas.join("; ") || "vazia"}, agora ${novas.join("; ")})` : ""}.`,
        onde: "trocarMidiaDoVideoController",
      }).catch(() => {});
      return json({ success: true, warning: avisos.length ? avisos.join(" ") : undefined });
    });
  } catch (err) {
    console.error("[trocarMidiaDoVideoController] Erro:", err);
    return erro(err instanceof Error && err.message ? err.message : "Erro ao trocar o vídeo.", 500);
  }
}
