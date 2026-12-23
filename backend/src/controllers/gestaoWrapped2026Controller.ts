// Fila do WRAPPED 2026 — pedido do dono em 23/12/2026, com prazo: de 23/12 até
// segunda, 28/12, às 21:00 de Brasília, quem escolher a categoria "Performance"
// no formulário de vídeo pode marcar "Guardar para o Wrapped 2026" em vez de
// publicar na hora. Nas palavras dele: "é como se o arquivo ficasse à espreita
// pra ser lançado, esperando meu ok com o clique (...) a única mudança é essa".
//
// REGRA DURA (a razão de este arquivo existir): enquanto o vídeo está guardado,
// NADA é cadastrado. Nem linha em "Music Videos", nem D1, nem prestígio, nem a
// caixinha da aba "Pontos", nem Código único, nem bônus de chart. "os bônus só
// são cadastrados após a publicação efetiva do tópico" — então tudo isso
// acontece UMA vez só, no publicar, e por reaproveitamento de
// criarVideoNoCatalogo (gestaoController.ts), nunca por uma cópia paralela.
// `scripts/wrapped-2026-servidor.test.ts` reprova se este arquivo passar a citar
// qualquer um desses caminhos no trecho do envio.
//
// É o espelho de gestaoEmpireTvController.ts (fila do programa da Empire TV),
// com três diferenças, todas pedidas: sem data de programa (o Wrapped é um
// evento só), com janela de tempo no ENVIO (publicar continua valendo depois do
// prazo — o prazo fecha só a entrada) e com DESCARTAR, pra duplicado, arquivo
// errado ou teste não ficarem presos na fila. Descartar nunca toca no arquivo do
// Drive: só tira o vídeo da fila.
//
// Planilha: "VIDEOS_PENDENTES_WRAPPED_2026" (googleSheetsService.principal).
// Colunas A..H:
//  A ID           — "WRAPPED26-xxxxxxxx"
//  B JogadorId
//  C JogadorNome
//  D Artista
//  E Categoria    — sempre "Performance"
//  F Titulo       — SEMPRE "Artista - Título" (o nome do artista mora no título)
//  G CriadoEmISO
//  H PayloadJson  — CreateVideoPayload completo, reaproveitado ao publicar
//
// NUNCA usa appendRow (histórico de corrupção de linha em abas esparsas desta
// planilha): sempre linha calculada dentro da trava + updateValues com range
// explícito.

import { googleSheetsService, normalizeText, normalizeComparison, ensureSheetTab } from "../services/googleSheetsService";
import { requestProvesAdmin } from "../services/sessionService";
import { registrarLogSistema } from "../services/logSistemaService";
import { criarVideoNoCatalogo, type CreateVideoPayload } from "./gestaoController";
import { withWriteLock } from "../services/writeLockService";
import {
  CATEGORIA_WRAPPED_2026,
  ERRO_JANELA_WRAPPED_2026,
  janelaWrapped2026Aberta,
} from "../../../src/lib/gestao/wrapped2026";

const SHEET = "VIDEOS_PENDENTES_WRAPPED_2026";
const HEADER = ["ID", "JogadorId", "JogadorNome", "Artista", "Categoria", "Titulo", "CriadoEmISO", "PayloadJson"];
const VAZIA = ["", "", "", "", "", "", "", ""];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function genId(): string {
  return `WRAPPED26-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
}

async function ensureHeader(): Promise<void> {
  await ensureSheetTab("principal", SHEET);
  const existing = await googleSheetsService.principal.readValues(SHEET, "A1:H1").catch(() => []);
  if (!existing || existing.length === 0 || !normalizeText(existing[0]?.[0])) {
    await googleSheetsService.principal.updateValues(SHEET, "A1:H1", [HEADER]);
  }
}

/**
 * Título com o nome do artista na frente. Confere o PREFIXO de verdade
 * (`"Artista - "`), não só a presença de um " - " no meio: um título como
 * "Song - Ao Vivo" tem hífen e mesmo assim não diz quem é o artista — é o bug
 * que já voltou cinco vezes (thorns, Fuori Rotta, FOLLIA...). Quem apaga o
 * prefixo apaga o artista.
 */
export function tituloComArtista(titulo: string, artista: string): string {
  const t = titulo.trim();
  const a = artista.trim();
  if (!a) return t;
  if (normalizeComparison(t).startsWith(normalizeComparison(`${a} - `))) return t;
  return `${a} - ${t}`;
}

export async function criarVideoPendenteWrapped2026Controller(
  request: Request,
  agoraMs?: number,
): Promise<Response> {
  try {
    // Falha fechada: fora da janela o servidor recusa mesmo que a tela ainda
    // mostre o interruptor (aba aberta desde antes do prazo, cache, relógio do
    // celular). A mensagem diz que o vídeo NÃO foi publicado e o que fazer.
    if (!janelaWrapped2026Aberta(agoraMs)) {
      return jsonResponse({ success: false, error: ERRO_JANELA_WRAPPED_2026 }, 403);
    }

    const body = (await request.json().catch(() => ({}))) as CreateVideoPayload;
    const { tituloVideo, artistaResponsavel, nomeJogador } = body;

    if (!tituloVideo?.trim() || !artistaResponsavel?.trim() || !nomeJogador?.trim()) {
      return jsonResponse(
        { success: false, error: "Campos obrigatórios ausentes: tituloVideo, artistaResponsavel, nomeJogador." },
        400,
      );
    }

    const tipo = body.tipoVideo || body.categoriaVideo || "";
    if (normalizeComparison(tipo) !== normalizeComparison(CATEGORIA_WRAPPED_2026)) {
      return jsonResponse(
        { success: false, error: `O Wrapped 2026 só aceita vídeos da categoria ${CATEGORIA_WRAPPED_2026}.` },
        400,
      );
    }

    // Música vinculada é OPCIONAL aqui, igual à fila da Empire TV: se o jogador
    // não escolheu, o Admin escolhe antes de publicar. criarVideoNoCatalogo
    // continua exigindo pelo menos uma na hora de publicar de verdade — isto só
    // adia QUEM preenche, nunca deixa passar sem música nenhuma.
    const musicasVinculadas = (
      body.musicasVinculadas && body.musicasVinculadas.length > 0
        ? body.musicasVinculadas
        : body.musicaVinculada
          ? [body.musicaVinculada]
          : []
    )
      .map((m) => m.trim())
      .filter(Boolean);

    await ensureHeader();
    const id = genId();
    const fullTitle = tituloComArtista(tituloVideo, artistaResponsavel);

    // Trava: sem ela, dois envios simultâneos leem a mesma "próxima linha" e um
    // sobrescreve o outro (o "bug da Rayna", revisão I7).
    await withWriteLock(`linha-livre:${SHEET}`, async () => {
      const rows = await googleSheetsService.principal.readValues(SHEET, "A2:A20000");
      const linha = rows.length + 2;
      const gravou = await googleSheetsService.principal.updateValues(SHEET, `A${linha}:H${linha}`, [
        [
          id,
          normalizeText((body as any).jogadorId || ""),
          nomeJogador,
          artistaResponsavel,
          CATEGORIA_WRAPPED_2026,
          fullTitle,
          new Date().toISOString(),
          JSON.stringify({ ...body, tituloVideo: fullTitle, musicasVinculadas }),
        ],
      ]);
      if (!gravou) throw new Error("Não foi possível guardar o vídeo. Tente de novo.");
    });

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Vídeo "${fullTitle}" (${artistaResponsavel}) guardado na fila do Wrapped 2026 — nada cadastrado ainda, aguarda publicação do Admin.`,
      onde: "criarVideoPendenteWrapped2026Controller",
    }).catch(() => {});

    return jsonResponse({
      success: true,
      data: {
        id,
        titulo: fullTitle,
        mensagem: "Vídeo guardado! Fica pendente até o Admin publicar no Wrapped 2026.",
      },
    });
  } catch (error: any) {
    console.error("[criarVideoPendenteWrapped2026Controller] Erro:", error);
    return jsonResponse({ success: false, error: error.message || "Erro ao guardar o vídeo." }, 500);
  }
}

/** Linha da fila por id, já com o payload lido. */
async function acharPendente(id: string): Promise<{ rowIndex: number; payload: CreateVideoPayload; row: string[] } | null> {
  const rows = await googleSheetsService.principal.readValues(SHEET, "A2:H20000");
  const idx = rows.findIndex((row) => normalizeText(row[0]) === id);
  if (idx === -1) return null;
  return {
    rowIndex: idx + 2,
    payload: JSON.parse(normalizeText(rows[idx][7]) || "{}") as CreateVideoPayload,
    row: rows[idx],
  };
}

export async function getWrapped2026PendentesController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return jsonResponse({ success: false, error: "Acesso restrito ao admin." }, 403);
  }
  try {
    await ensureHeader();
    const rows = await googleSheetsService.principal.readValues(SHEET, "A2:H20000");
    const pendentes = rows
      .map((row, i) => ({ rowIndex: i + 2, row }))
      .filter(({ row }) => normalizeText(row[0]))
      .map(({ rowIndex, row }) => {
        const payload = JSON.parse(normalizeText(row[7]) || "{}") as CreateVideoPayload;
        return {
          id: normalizeText(row[0]),
          jogadorId: normalizeText(row[1]),
          jogadorNome: normalizeText(row[2]),
          artista: normalizeText(row[3]),
          categoria: normalizeText(row[4]),
          titulo: normalizeText(row[5]),
          criadoEmISO: normalizeText(row[6]),
          mediaUrl: payload.mediaUrl || "",
          capaUrl: payload.capaUrl || "",
          musicasVinculadas:
            payload.musicasVinculadas && payload.musicasVinculadas.length > 0
              ? payload.musicasVinculadas
              : payload.musicaVinculada
                ? [payload.musicaVinculada]
                : [],
          rowIndex,
        };
      })
      // Mais antigo primeiro: a fila é ordem de chegada.
      .sort((a, b) => a.criadoEmISO.localeCompare(b.criadoEmISO));

    return jsonResponse({ success: true, data: pendentes });
  } catch (error: any) {
    console.error("[getWrapped2026PendentesController] Erro:", error);
    return jsonResponse({ success: false, error: error.message || "Erro ao listar a fila do Wrapped 2026." }, 500);
  }
}

export async function publicarVideoWrapped2026Controller(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return jsonResponse({ success: false, error: "Acesso restrito ao admin." }, 403);
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { id?: string; musicasVinculadas?: string[] };
    const id = normalizeText(body.id || "");
    if (!id) return jsonResponse({ success: false, error: "Informe o id do pendente." }, 400);

    await ensureHeader();
    const achado = await acharPendente(id);
    // Já publicado ou descartado (clique duplo, duas abas): não cadastra de novo.
    if (!achado) return jsonResponse({ success: false, error: "Pendente não encontrado." }, 404);

    const { rowIndex, payload } = achado;

    // O Admin só preenche a música quando o jogador não escolheu nenhuma —
    // nunca sobrescreve uma escolha que o jogador já tinha feito.
    const musicasDoAdmin = (body.musicasVinculadas || []).map((m) => m.trim()).filter(Boolean);
    const jaTinhaMusica = (payload.musicasVinculadas && payload.musicasVinculadas.length > 0) || !!payload.musicaVinculada;
    if (!jaTinhaMusica && musicasDoAdmin.length > 0) {
      payload.musicasVinculadas = musicasDoAdmin;
    }

    // Aqui, e só aqui, o vídeo passa a existir: catálogo, prestígio, pontos e
    // bônus nascem deste clique. Sempre em nome do jogador/artista guardado no
    // payload, nunca do Admin.
    const resultado = await criarVideoNoCatalogo(payload);
    if (!resultado.success) {
      return jsonResponse({ success: false, error: resultado.error }, 400);
    }

    await googleSheetsService.principal.updateValues(SHEET, `A${rowIndex}:H${rowIndex}`, [VAZIA]);

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `[admin] Vídeo "${resultado.data.titulo}" (${resultado.data.artistaResponsavel}) publicado pela fila do Wrapped 2026.`,
      onde: "publicarVideoWrapped2026Controller",
    }).catch(() => {});

    return jsonResponse({ success: true, data: resultado.data });
  } catch (error: any) {
    console.error("[publicarVideoWrapped2026Controller] Erro:", error);
    return jsonResponse({ success: false, error: error.message || "Erro ao publicar vídeo." }, 500);
  }
}

export async function descartarVideoWrapped2026Controller(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return jsonResponse({ success: false, error: "Acesso restrito ao admin." }, 403);
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    const id = normalizeText(body.id || "");
    if (!id) return jsonResponse({ success: false, error: "Informe o id do pendente." }, 400);

    await ensureHeader();
    const achado = await acharPendente(id);
    if (!achado) return jsonResponse({ success: false, error: "Pendente não encontrado." }, 404);

    // Só tira da fila: nada foi cadastrado, então não há nada a desfazer. O
    // arquivo enviado continua onde está (o jogador pode reenviar) — um clique
    // de admin não destrói arquivo de ninguém.
    await googleSheetsService.principal.updateValues(SHEET, `A${achado.rowIndex}:H${achado.rowIndex}`, [VAZIA]);

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `[admin] Vídeo "${normalizeText(achado.row[5])}" descartado da fila do Wrapped 2026 — nada foi cadastrado.`,
      onde: "descartarVideoWrapped2026Controller",
    }).catch(() => {});

    return jsonResponse({ success: true, data: { id, titulo: normalizeText(achado.row[5]) } });
  } catch (error: any) {
    console.error("[descartarVideoWrapped2026Controller] Erro:", error);
    return jsonResponse({ success: false, error: error.message || "Erro ao descartar vídeo." }, 500);
  }
}
