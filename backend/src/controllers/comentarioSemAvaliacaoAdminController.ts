// Admin: comentário publicado "Sem avaliação" por engano → passa a valer como
// "Com avaliação" (caso Junior / Max Gorghan - FOLLIA, 22/12/2026).
//
// Faz o que createCommentController teria feito se a escolha tivesse sido a
// certa: tira a marca (coluna H), grava a linha em REGISTRO (e a linha extra de
// categoria do álbum, quando vale), soma prestígio e entra na nota/média.
// Vale para qualquer comentário das 3 abas — nunca um controller por caso.
//
// GET  /api/admin/comentario-sem-avaliacao → lista os comentários marcados
// POST { aba, linha, topicId, jogadorId, nota } → converte um
import { requestProvesAdmin } from "../services/sessionService";
import { googleSheetsService, normalizeComparison, normalizeText } from "../services/googleSheetsService";
import { registrarLinhaCategoriaAlbum } from "../services/registroAlbumFaixas";
import { somarPrestigio } from "../services/prestigioService";
import { esquecerRespostaDoTopico } from "../services/cacheRespostaTopico";
import { registrarLogSistema } from "../services/logSistemaService";
import { buscarNomeCanonico, registrarAuditLog } from "./registroLogController";
import {
  MARCA_SEM_AVALIACAO,
  calculateAverageFromRatings,
  colIndexToA1Letter,
  idsCandidatosDoTopico,
  invalidarCacheComentariosForum,
  resolverTituloPorCodigoUnico,
} from "./forumController";

// Índices (0-based) iguais aos de createCommentController.
const ABAS = {
  Comentarios_Albuns: { tipo: "album", midia: "Albuns", topico: 1, titulo: 6, notas: 7, media: 8, codigo: 11, data: 4 },
  Comentarios_Musicas: { tipo: "musica", midia: "Musicas", topico: 1, titulo: 7, notas: 21, media: 22, codigo: 25, data: 5 },
  Comentarios_MV: { tipo: "video", midia: "Music Videos", topico: 5, titulo: 1, notas: 13, media: 14, codigo: 20, data: 4 },
} as const;
type Aba = keyof typeof ABAS;

const semAvaliacao = (linha: readonly string[]) =>
  normalizeText(linha[7]) === MARCA_SEM_AVALIACAO && !normalizeText(linha[6]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
const erro = (mensagem: string, status: number) => json({ success: false, error: mensagem }, status);

function acharMidia(linhas: string[][], aba: Aba, topicId: string): number {
  const cfg = ABAS[aba];
  const ids = idsCandidatosDoTopico(topicId, cfg.tipo);
  return linhas.findIndex((l, i) => i > 0 && ids.includes(normalizeComparison(l[cfg.topico] || "")));
}

/** "Ana: 80, Lucas B.: 99" já tem nota desse jogador? */
export function jaTemNota(notas: string, jogador: string): boolean {
  const alvo = normalizeComparison(jogador);
  return notas.split(",").some((n) => normalizeComparison(n.slice(0, n.lastIndexOf(":"))) === alvo);
}

async function listar(): Promise<Response> {
  const listas = await Promise.all(
    (Object.keys(ABAS) as Aba[]).map(async (aba) => {
      const cfg = ABAS[aba];
      const linhas = await googleSheetsService.principal.readValues(aba, "A:H");
      const marcados = linhas.map((l, i) => ({ l, linha: i + 1 })).filter(({ l, linha }) => linha > 1 && semAvaliacao(l));
      if (!marcados.length) return [];
      const midias = await googleSheetsService.principal.readValues(cfg.midia, "A:AA");
      return marcados.map(({ l, linha }) => ({
        aba,
        linha,
        topicId: normalizeText(l[0]),
        jogadorId: normalizeText(l[1]),
        jogador: normalizeText(l[2]),
        trecho: normalizeText(l[3]).slice(0, 140),
        data: normalizeText(l[cfg.data]),
        titulo: normalizeText(midias[acharMidia(midias, aba, l[0] || "")]?.[cfg.titulo]) || "(tópico não encontrado)",
      }));
    }),
  );
  // "dd/mm/aaaa, hh:mm:ss" → "aaaammdd hh:mm:ss", mais novo primeiro.
  const ordem = (d: string) => d.replace(/^(\d{2})\/(\d{2})\/(\d{4}),?/, "$3$2$1");
  return json({
    success: true,
    comentarios: listas.flat().sort((a, b) => ordem(b.data).localeCompare(ordem(a.data))),
  });
}

async function converter(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const aba = String(body?.aba || "") as Aba;
  const linha = Number(body?.linha);
  const nota = Number(body?.nota);
  if (!Object.hasOwn(ABAS, aba) || !Number.isInteger(linha) || linha < 2) return erro("Comentário inválido.", 400);
  if (!Number.isInteger(nota) || nota < 1 || nota > 100) return erro("A nota precisa ser um número inteiro de 1 a 100.", 400);
  const cfg = ABAS[aba];
  const planilha = googleSheetsService.principal;

  // A linha pode ter mudado de lugar desde a listagem: confere tópico, jogador e marca antes de tocar em algo.
  const comentario = (await planilha.readValuesFresh(aba, `A${linha}:H${linha}`))[0] || [];
  if (
    normalizeText(comentario[0]) !== normalizeText(String(body?.topicId || "")) ||
    normalizeText(comentario[1]) !== normalizeText(String(body?.jogadorId || "")) ||
    !semAvaliacao(comentario)
  )
    return erro("Esse comentário mudou ou já foi convertido. Recarregue a lista.", 409);

  const topicId = normalizeText(comentario[0]);
  const jogadorId = normalizeText(comentario[1]);
  const jogador = normalizeText(comentario[2]);
  const midias = await planilha.readValuesFresh(cfg.midia, "A:AA");
  const i = acharMidia(midias, aba, topicId);
  if (i < 0) return erro("Não achei a música, o clipe ou o álbum desse comentário no catálogo.", 409);
  const midia = midias[i];
  const notas = normalizeText(midia[cfg.notas]);
  if (jaTemNota(notas, jogador)) return erro(`${jogador} já tem nota nesse lançamento. Nada foi alterado.`, 409);

  const codigoUnico = normalizeText(midia[cfg.codigo]);
  let titulo = normalizeText(midia[cfg.titulo]);
  if (cfg.tipo !== "album" && codigoUnico) titulo = (await resolverTituloPorCodigoUnico(codigoUnico)) || titulo;

  const isAlbum = cfg.tipo === "album";
  const tipoRegistro = isAlbum ? "COMENTÁRIOS (TODOS OS TIPOS DE ÁLBUM)" : "COMENTÁRIOS (SINGLES, VÍDEOS, MÚSICAS)";
  // Linha que sobrou em REGISTRO de uma tentativa interrompida (o jogador não tem nota no
  // lançamento, então não veio de outro comentário avaliado): reaproveita, não grava outra.
  const canonico = await buscarNomeCanonico({ titulo, isAlbum, codigoUnico });
  const esperado = [jogador, isAlbum ? `(ALBUM) - ${canonico}` : canonico, tipoRegistro].map(normalizeComparison);
  const jaNoRegistro = (await googleSheetsService.registrosCharts.readValuesFresh("REGISTRO", "B:D")).some((l) =>
    esperado.every((v, n) => normalizeComparison(l[n] || "") === v),
  );

  // Tira a marca ANTES do REGISTRO: dois toques seguidos não convertem duas vezes.
  if (!(await planilha.updateValues(aba, `H${linha}`, [[""]]))) return erro("Não consegui atualizar o comentário. Nada foi alterado.", 500);
  const registrou =
    jaNoRegistro ||
    (await registrarAuditLog({ nomeJogador: jogador, titulo, tipo: tipoRegistro, isAlbum, codigoUnico }));
  if (!registrou) {
    const voltou = await planilha.updateValues(aba, `H${linha}`, [[MARCA_SEM_AVALIACAO]]).catch(() => false);
    return erro(
      voltou
        ? "Não consegui gravar no REGISTRO. O comentário continua sem avaliação; tente de novo."
        : "Não consegui gravar no REGISTRO, e a marca do comentário já tinha saído. Confira o REGISTRO à mão.",
      500,
    );
  }

  const novasNotas = notas ? `${notas}, ${jogador}: ${nota}` : `${jogador}: ${nota}`;
  const media = calculateAverageFromRatings(novasNotas);
  const notaGravada = await planilha
    .updateValues(cfg.midia, `${colIndexToA1Letter(cfg.notas)}${i + 1}:${colIndexToA1Letter(cfg.media)}${i + 1}`, [
      [novasNotas, String(media)],
    ])
    .catch(() => false);

  // As duas abaixo nunca lançam (falha da linha extra vira pendência nesta mesma tela).
  if (isAlbum)
    await registrarLinhaCategoriaAlbum({ jogador, album: titulo, codigoUnico, dataLancamento: normalizeText(midia[0]) });
  await somarPrestigio({ telegramId: jogadorId, usuario: jogador }, "comentario");

  invalidarCacheComentariosForum();
  void esquecerRespostaDoTopico(topicId);
  await registrarLogSistema({
    categoria: notaGravada ? "Ação concluída" : "Falha de escrita",
    oQueAconteceu: `Comentário de "${jogador}" em "${titulo}" (${aba}, linha ${linha}) passou a valer como "Com avaliação", nota ${nota}.${notaGravada ? "" : " REGISTRO gravado, mas a nota NÃO entrou."}`,
    onde: "comentarioSemAvaliacaoAdminController",
  }).catch(() => {});
  return json({ success: true, jogador, titulo, nota, media, notaGravada: !!notaGravada });
}

export async function comentarioSemAvaliacaoAdminController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) return erro("Só admin.", 403);
  try {
    if (request.method === "GET") return await listar();
    if (request.method === "POST") return await converter(request);
    return erro("Use GET ou POST.", 405);
  } catch (e) {
    console.error("[comentarioSemAvaliacaoAdmin] Erro:", e);
    return erro("Erro ao falar com a planilha. Recarregue a lista antes de tentar de novo.", 500);
  }
}
