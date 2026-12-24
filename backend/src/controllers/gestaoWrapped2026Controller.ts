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
import { withWriteLock, jaFoiLancadaDeVerdade, marcarLancadaDeVerdade } from "../services/writeLockService";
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
      // `readValuesFresh`, não `readValues`: o segundo responde do cache de 15s
      // por isolate, e um envio feito em OUTRO isolate do Worker não apareceria
      // — os dois calculariam a MESMA linha livre e um sobrescreveria o outro
      // (o "bug da Rayna"). A trava serializa a execução, não limpa cache alheio.
      const rows = await googleSheetsService.principal.readValuesFresh(SHEET, "A2:A20000");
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
  // Sem cache: o resultado decide SE publica e em QUAL linha grava.
  const rows = await googleSheetsService.principal.readValuesFresh(SHEET, "A2:H20000");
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

    // DUAS proteções, porque uma só não basta (lição do DERBY: 64 cópias do
    // mesmo álbum em 10h):
    //  1. a trava por id serializa cliques simultâneos — duas abas, ou um
    //     clique repetido porque o primeiro pareceu travado, não passam juntos
    //     pela checagem "ainda está na fila?";
    //  2. o marcador no D1 sobrevive à falha de escrita no Sheets. `updateValues`
    //     tenta 3x e devolve `false` SEM lançar: se a fila não limpar, o card
    //     continua na tela e o dono clica de novo — e é aí que o vídeo nasceria
    //     duas vezes. Com o marcador, a segunda tentativa só tenta limpar a fila.
    return await withWriteLock(`publicar-wrapped:${id}`, async () => {
      if (await jaFoiLancadaDeVerdade(`wrapped2026:${id}`)) {
        const preso = await acharPendente(id);
        if (preso) {
          const limpou = await googleSheetsService.principal.updateValues(SHEET, `A${preso.rowIndex}:H${preso.rowIndex}`, [VAZIA]);
          if (limpou) {
            return jsonResponse({
              success: true,
              data: { titulo: normalizeText(preso.row[5]), mensagem: "Esse vídeo já foi publicado antes; só faltava limpar a fila. Agora saiu." },
            });
          }
        }
        return jsonResponse(
          { success: false, error: "Esse vídeo já foi publicado — não foi cadastrado de novo. A fila não limpou: tente outra vez ou use Descartar." },
          409,
        );
      }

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
      // Antes de qualquer escrita no Sheets: a partir daqui o vídeo EXISTE, e
      // nenhuma falha de planilha pode fazer com que ele seja criado de novo.
      await marcarLancadaDeVerdade(`wrapped2026:${id}`);

      const limpou = await googleSheetsService.principal.updateValues(SHEET, `A${rowIndex}:H${rowIndex}`, [VAZIA]);

      registrarLogSistema({
        categoria: limpou ? "Ação concluída" : "Falha de escrita",
        oQueAconteceu: limpou
          ? `[admin] Vídeo "${resultado.data.titulo}" (${resultado.data.artistaResponsavel}) publicado pela fila do Wrapped 2026.`
          : `[admin] Vídeo "${resultado.data.titulo}" publicado pela fila do Wrapped 2026, mas a linha ${rowIndex} NÃO limpou (updateValues devolveu false). O card segue na fila; publicar de novo não cadastra outra vez.`,
        onde: "publicarVideoWrapped2026Controller",
      }).catch(() => {});

      return jsonResponse({
        success: true,
        data: {
          ...resultado.data,
          mensagem: limpou
            ? resultado.data.mensagem
            : `${resultado.data.mensagem} ATENÇÃO: o vídeo foi publicado, mas não consegui limpar a fila — o card continua aí. Pode clicar em Publicar de novo (não cadastra duas vezes) ou em Descartar.`,
        },
      });
    });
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
    // `updateValues` devolve `false` depois de 3 tentativas, sem lançar. Dizer
    // "saiu da fila" sem conferir é pior que o erro: o dono segue em frente e o
    // vídeo que ele queria jogar fora reaparece — e pode ser publicado sem querer.
    const limpou = await googleSheetsService.principal.updateValues(SHEET, `A${achado.rowIndex}:H${achado.rowIndex}`, [VAZIA]);
    if (!limpou) {
      return jsonResponse(
        { success: false, error: "Não consegui tirar da fila agora (a planilha recusou a escrita). Nada foi cadastrado; tente de novo." },
        502,
      );
    }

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
