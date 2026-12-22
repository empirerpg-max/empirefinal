import {
  googleSheetsService,
  ensureSheetTab,
  normalizeComparison,
  normalizeText,
} from "../services/googleSheetsService";
import { readProgramas } from "./tvController";
import { inserirMensagemChatTv } from "../services/chatTvInsert";
import { CHAVE_CHAT_SALA } from "../services/tvSalaFixa";
import { RC_ARRIVAL_PREFIX } from "../../../src/lib/tv/chatTexto";

// Aba "RED_CARPET_POSTS" na planilha "Empire TV Oficial" (mesma spreadsheet
// de Agenda_TV/Presenca_TV) — criada sob demanda (self-healing, mesmo padrão
// de Notificacoes em notificacoesController.ts). Colunas:
// A=ID, B=Programa/Sala ID, C=Nome do artista, D=Foto do artista,
// E=Fotos (JSON, até 4 URLs), F=Legenda, G=Telegram ID de quem postou,
// H=Data (ISO), I=Curtidas (JSON {likes, likedBy[]} — mesmo formato de
// "analytics" usado em SOCIAL_POSTS, base do ranking do prêmio Gary Lake
// Fashion Carpet).
const SHEET = "RED_CARPET_POSTS";
const HEADER = [
  "ID",
  "Programa ID",
  "Artista",
  "Foto do Artista",
  "Fotos",
  "Legenda",
  "Telegram ID",
  "Data",
  "Curtidas",
];
const MAX_FOTOS = 4;

interface CurtidasJson {
  likes: number;
  likedBy: string[];
}

function parseCurtidas(raw: string | undefined): CurtidasJson {
  try {
    const parsed = JSON.parse(raw || "{}");
    return {
      likes: typeof parsed.likes === "number" ? parsed.likes : 0,
      likedBy: Array.isArray(parsed.likedBy) ? parsed.likedBy : [],
    };
  } catch {
    return { likes: 0, likedBy: [] };
  }
}

let sheetReady = false;
async function ensureRedCarpetSheet(): Promise<void> {
  if (sheetReady) return;
  await ensureSheetTab("agendaTV", SHEET);
  const first = await googleSheetsService.agendaTV.readValues(SHEET, "A1:A1");
  if (!first?.[0]?.[0]?.trim()) {
    await googleSheetsService.agendaTV.updateValues(SHEET, "A1:I1", [HEADER]);
  }
  sheetReady = true;
}

interface RedCarpetPost {
  id: string;
  programaId: string;
  artista: string;
  artistaFoto: string;
  fotos: string[];
  legenda: string;
  telegramId: string;
  data: string;
  likes: number;
}

function rowToPost(row: string[]): RedCarpetPost | null {
  const id = (row[0] || "").trim();
  if (!id) return null;
  let fotos: string[] = [];
  try {
    const parsed = JSON.parse(row[4] || "[]");
    if (Array.isArray(parsed)) fotos = parsed.filter((f) => typeof f === "string" && f.trim());
  } catch {
    fotos = [];
  }
  return {
    id,
    programaId: row[1] || "",
    artista: normalizeText(row[2]),
    artistaFoto: row[3] || "",
    fotos,
    legenda: normalizeText(row[5]),
    telegramId: row[6] || "",
    data: row[7] || "",
    likes: parseCurtidas(row[8]).likes,
  };
}

/**
 * GET /api/tv/red-carpet?programaId=...
 * Feed de fotos do Red Carpet de uma sala específica, mais recentes primeiro.
 */
export async function getRedCarpetFeedController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const programaId = (url.searchParams.get("programaId") || "").trim();
    if (!programaId) {
      return new Response(JSON.stringify({ success: false, error: "programaId é obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Sem ensureRedCarpetSheet() aqui de propósito — GET é o caminho mais
    // usado (feed recarrega toda vez que a aba abre) e conferir/criar a aba
    // a cada leitura soma 2 chamadas extras à API do Sheets (listSheetTabs +
    // readValues(A1:A1)) só pra confirmar algo que só muda uma vez (na
    // primeira publicação). Se a aba ainda não existe, o catch abaixo trata
    // como feed vazio — igual ao Social, que nunca precisa desse "ensure".
    const rows = await googleSheetsService.agendaTV.readValues(SHEET).catch(() => []);
    const normPrograma = normalizeComparison(programaId);
    const posts = (rows.length > 1 ? rows.slice(1) : [])
      .map(rowToPost)
      .filter((p): p is RedCarpetPost => !!p && normalizeComparison(p.programaId) === normPrograma)
      .reverse();

    return new Response(JSON.stringify({ success: true, data: posts }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getRedCarpetFeedController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar o feed do Red Carpet." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// ---- Galeria (aba Empire TV do Beta, fase 1d G6) ----

export interface GrupoGaleriaRedCarpet {
  programaId: string;
  titulo: string;
  /** "DD/MM/AAAA": a data do programa na Agenda_TV (ou a do post mais novo, se o programa saiu da Agenda). */
  data: string;
  posts: RedCarpetPost[];
}

/** Memória do isolate: a galeria muda só quando alguém publica/apaga (e o navegador já guarda 5 min). */
const GALERIA_TTL_MS = 60_000;
let cacheGaleria: { corpo: string; expira: number } | null = null;

/** Esvazia a memória da galeria (publicar/apagar neste isolate; testes). */
export function limparCacheGaleriaRedCarpet(): void {
  cacheGaleria = null;
}

function dataDoIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

const tempo = (p: RedCarpetPost) => {
  const t = Date.parse(p.data);
  return Number.isNaN(t) ? 0 : t;
};

/**
 * Agrupa os posts por `programaId` (posts apagados — linha limpa — e sem foto
 * ficam de fora). Grupos e posts do mais novo ao mais antigo (pela data do
 * post; empate, a linha de baixo da planilha primeiro). Título e data vêm do
 * programa na Agenda_TV; sem ele, "Red Carpet" e a data do post mais novo.
 */
export function agruparGaleriaRedCarpet(
  linhas: string[][],
  programas: { id: string; titulo: string; data: string }[],
): GrupoGaleriaRedCarpet[] {
  const posts = (linhas.length > 1 ? linhas.slice(1) : [])
    .map(rowToPost)
    .filter((p): p is RedCarpetPost => !!p && !!p.programaId.trim() && p.fotos.length > 0)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => tempo(b.p) - tempo(a.p) || b.i - a.i)
    .map((x) => x.p);
  const grupos = new Map<string, RedCarpetPost[]>();
  for (const p of posts) {
    const chave = normalizeComparison(p.programaId);
    const lista = grupos.get(chave) ?? [];
    lista.push(p);
    grupos.set(chave, lista);
  }
  // Map guarda a ordem de inserção: o grupo do post mais novo vem primeiro.
  return [...grupos.entries()].map(([chave, lista]) => {
    const prog = programas.find((x) => normalizeComparison(x.id) === chave);
    return {
      programaId: lista[0].programaId,
      titulo: prog?.titulo || "Red Carpet",
      data: prog?.data || dataDoIso(lista[0].data),
      posts: lista,
    };
  });
}

/**
 * GET /api/tv/red-carpet/galeria
 * Todos os Red Carpet guardados, por programa (aba Empire TV do Beta).
 * `Cache-Control: max-age=300` (o relogio.ts ignora respostas com max-age) +
 * memória do isolate de 60 s: a planilha é lida no máximo 1×/min por isolate.
 */
export async function listarGaleriaRedCarpetController(_request: Request): Promise<Response> {
  const ok = (corpo: string) =>
    new Response(corpo, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  try {
    if (cacheGaleria && cacheGaleria.expira > Date.now()) return ok(cacheGaleria.corpo);
    const [linhas, programas] = await Promise.all([
      // Aba ainda não criada (ninguém publicou) = galeria vazia; outro erro vira 500.
      googleSheetsService.agendaTV.readValues(SHEET).catch((e: unknown) => {
        if (/não encontrada/i.test(String((e as Error)?.message ?? e))) return [] as string[][];
        throw e;
      }),
      readProgramas().catch(() => []),
    ]);
    const corpo = JSON.stringify({ success: true, grupos: agruparGaleriaRedCarpet(linhas, programas) });
    cacheGaleria = { corpo, expira: Date.now() + GALERIA_TTL_MS };
    return ok(corpo);
  } catch (error: any) {
    console.error("[listarGaleriaRedCarpetController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Erro ao buscar a galeria do Red Carpet." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }
}

const semMarcador = (t: string) => t.replace(/::/g, ":").replace(/\s+/g, " ").trim();

async function avisarChegadaNoChat(post: { id: string; programaId: string; artista: string; artistaFoto: string }, tituloDoApp: string): Promise<void> {
  try {
    const programas = await readProgramas().catch(() => []);
    const alvo = normalizeComparison(post.programaId);
    const titulo = programas.find((p) => normalizeComparison(p.id) === alvo)?.titulo || tituloDoApp || "Red Carpet";
    const artista = semMarcador(post.artista);
    const r = await inserirMensagemChatTv({
      programa_id: CHAVE_CHAT_SALA,
      user_id: null,
      user_name: post.artista.slice(0, 60),
      user_photo: /^https?:\/\//i.test(post.artistaFoto) ? post.artistaFoto.slice(0, 500) : null,
      text: `${RC_ARRIVAL_PREFIX}${post.id}::${artista}::${semMarcador(titulo)}`.slice(0, 500),
    });
    if (!r.ok) console.warn("[redCarpet] Aviso de chegada não gravado:", post.id, r.status);
  } catch (err) {
    console.warn("[redCarpet] Falha ao avisar a chegada no chat:", err);
  }
}

/**
 * POST /api/tv/red-carpet
 * body: { programaId, artista, artistaFoto, fotos: string[], legenda, telegramId }
 * Publica uma entrada no Red Carpet da sala. O aviso no Chat ("Artista
 * chegou ao Programa", `RC_ARRIVAL::id::artista::programa`, `user_id` nulo)
 * é gravado AQUI, pelo servidor, com a chave de serviço, depois de salvar o
 * look (qualquer jogador publica; o app não envia mais o aviso). Falha ao
 * gravar o aviso só é registrada: o look já está salvo.
 * Corpo aceita `programaTitulo` (só usado se a grade não achar o programa).
 */
export async function createRedCarpetPostController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      programaId?: string;
      artista?: string;
      artistaFoto?: string;
      fotos?: string[];
      legenda?: string;
      telegramId?: string;
      programaTitulo?: string;
    };

    const programaId = (body.programaId || "").trim();
    const artista = (body.artista || "").trim();
    const telegramId = (body.telegramId || "").trim();
    const fotos = Array.isArray(body.fotos)
      ? body.fotos.filter((f) => typeof f === "string" && f.trim()).slice(0, MAX_FOTOS)
      : [];

    if (!programaId || !artista || !telegramId) {
      return new Response(
        JSON.stringify({ success: false, error: "programaId, artista e telegramId são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
    if (fotos.length === 0) {
      return new Response(JSON.stringify({ success: false, error: "Envie ao menos 1 foto." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    await ensureRedCarpetSheet();
    const id = `RC-${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const nowIso = new Date().toISOString();

    const linhaGravada = await googleSheetsService.agendaTV.appendRow(
      SHEET,
      [
        id,
        programaId,
        artista,
        body.artistaFoto || "",
        JSON.stringify(fotos),
        (body.legenda || "").trim(),
        telegramId,
        nowIso,
        JSON.stringify({ likes: 0, likedBy: [] }),
      ],
      "A:I",
    );
    if (linhaGravada === null) {
      return new Response(
        JSON.stringify({ success: false, error: "Não deu pra salvar a publicação. Tente de novo." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    limparCacheGaleriaRedCarpet();
    const post: RedCarpetPost = {
      id,
      programaId,
      artista,
      artistaFoto: body.artistaFoto || "",
      fotos,
      legenda: (body.legenda || "").trim(),
      telegramId,
      data: nowIso,
      likes: 0,
    };

    await avisarChegadaNoChat(post, typeof body.programaTitulo === "string" ? body.programaTitulo : "");

    return new Response(JSON.stringify({ success: true, data: post }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[createRedCarpetPostController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao publicar no Red Carpet." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * POST /api/tv/red-carpet/curtir { postId, tgId }
 * Mesmo padrão de curtirSocialPostController: 1 curtida por jogador por
 * post, controlada dentro do próprio JSON de curtidas (sem aba auxiliar).
 * Quem publicou o look não pode curtir o próprio post (o ranking do prêmio
 * Gary Lake Fashion Carpet fica inválido se o dono conseguir se autovotar).
 */
export async function curtirRedCarpetPostController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as { postId?: string; tgId?: string };
    const postId = (body.postId || "").trim();
    if (!postId) {
      return new Response(JSON.stringify({ success: false, error: "postId é obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Sem ensureRedCarpetSheet(): só dá pra curtir/excluir um post que já
    // existe, e se ele existe a aba já existe — a checagem só somaria
    // leitura à toa.
    const rows = await googleSheetsService.agendaTV.readValues(SHEET);
    const rowIndex = rows.findIndex((row, i) => i > 0 && (row[0] || "").trim() === postId);
    if (rowIndex === -1) {
      return new Response(JSON.stringify({ success: false, error: "Post não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const tgId = normalizeComparison(body.tgId || "");
    const donoDoPost = normalizeComparison(rows[rowIndex][6]);
    if (tgId && donoDoPost && tgId === donoDoPost) {
      return new Response(
        JSON.stringify({ success: false, error: "Você não pode curtir seu próprio look." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    const curtidas = parseCurtidas(rows[rowIndex][8]);
    const jaCurtiu = !!tgId && curtidas.likedBy.some((id) => normalizeComparison(id) === tgId);
    if (!jaCurtiu) {
      curtidas.likes += 1;
      if (tgId) curtidas.likedBy = [...curtidas.likedBy, body.tgId!.trim()];
    }

    await googleSheetsService.agendaTV.updateValues(SHEET, `I${rowIndex + 1}`, [[JSON.stringify(curtidas)]]);

    return new Response(JSON.stringify({ success: true, likes: curtidas.likes }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[curtirRedCarpetPostController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao curtir o look." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * GET /api/tv/red-carpet/ranking?programaId=...&limit=20
 * Ranking dos looks mais curtidos — base do prêmio "Gary Lake Fashion
 * Carpet". Sem programaId, ranqueia entre TODOS os programas já registrados
 * (ranking geral da temporada); com programaId, ranqueia só aquela sala.
 */
export async function getRedCarpetRankingController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const programaId = (url.searchParams.get("programaId") || "").trim();
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 20, 1), 100);

    // Sem ensureRedCarpetSheet() aqui — mesmo motivo do feed (GET não deve
    // pagar o custo de conferir/criar a aba a cada leitura).
    const rows = await googleSheetsService.agendaTV.readValues(SHEET).catch(() => []);
    const normPrograma = normalizeComparison(programaId);

    const posts = (rows.length > 1 ? rows.slice(1) : [])
      .map(rowToPost)
      .filter((p): p is RedCarpetPost => !!p && (!programaId || normalizeComparison(p.programaId) === normPrograma))
      .sort((a, b) => b.likes - a.likes)
      .slice(0, limit);

    return new Response(JSON.stringify({ success: true, data: posts }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getRedCarpetRankingController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar o ranking do Red Carpet." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * POST /api/tv/red-carpet/deletar { postId, tgId }
 * Mesmo padrão de soft-delete de deleteSocialPostController: só o dono do
 * post pode apagar, e a linha inteira (A:I) é limpa. Sem prazo de 24h aqui
 * (diferente do Social) — a sala do evento pode continuar ativa por mais
 * tempo que isso e não faz sentido travar quem quer corrigir o próprio look.
 */
export async function deleteRedCarpetPostController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as { postId?: string; tgId?: string };
    const postId = (body.postId || "").trim();
    const tgId = (body.tgId || "").trim();
    if (!postId || !tgId) {
      return new Response(
        JSON.stringify({ success: false, error: "postId e tgId são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Sem ensureRedCarpetSheet(): só dá pra curtir/excluir um post que já
    // existe, e se ele existe a aba já existe — a checagem só somaria
    // leitura à toa.
    const rows = await googleSheetsService.agendaTV.readValues(SHEET);
    const rowIndex = rows.findIndex((row, i) => i > 0 && (row[0] || "").trim() === postId);
    if (rowIndex === -1) {
      return new Response(JSON.stringify({ success: false, error: "Post não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const donoDoPost = normalizeComparison(rows[rowIndex][6]);
    if (!donoDoPost || donoDoPost !== normalizeComparison(tgId)) {
      return new Response(
        JSON.stringify({ success: false, error: "Você só pode excluir seus próprios posts." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    await googleSheetsService.agendaTV.updateValues(SHEET, `A${rowIndex + 1}:I${rowIndex + 1}`, [
      ["", "", "", "", "", "", "", "", ""],
    ]);
    limparCacheGaleriaRedCarpet();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[deleteRedCarpetPostController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao excluir o post do Red Carpet." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
