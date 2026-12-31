// Resumo do Fórum (spec 2026-12-05-fase-2-3, §5.3): total de comentários,
// total dos últimos 7 dias e último comentário de cada tópico, numa linha JSON
// só (tabela D1 `forum_resumo`), guardada e COMPARTILHADA por todos os jogadores.
//
// Custo (plano gratuito do Cloudflare): no máximo uma reconstrução a cada
// INTERVALO_MS para todo mundo; só um pedido reconstrói (trava `gerando_ate`,
// mesmo espírito do despachante_lock); falha mantém o JSON anterior; cache em
// memória do isolate por CACHE_MEM_MS em cima. A nota (Metacritic) de
// música/álbum nunca entra: o resumo só lê texto, autor e data do comentário.
import { normalizeComparison } from "./googleSheetsService";
import { getCatalogoDb, type D1DatabaseLike } from "./catalogoDbService";
import { garantirUmaVez, reaproveitar } from "./promessaCompartilhada";

/** Intervalo mínimo entre reconstruções (com poucos comentários de vídeo). */
export const INTERVALO_MS = 10 * 60 * 1000;
/** Teto de linhas lidas do D1 por dia só com o resumo (3% do limite de 5 M). */
export const TETO_LINHAS_DIA = 150_000;

/**
 * Cada reconstrução lê no D1 ~1 linha por comentário de aba que já é "D1
 * primeiro" (o que ainda está na planilha não custa linha de D1). Como os
 * comentários só crescem, o intervalo cresce junto para a conta do dia nunca
 * passar de TETO_LINHAS_DIA: 10 min até ~1.040 comentários, depois o
 * necessário (ex.: 3.000 → 29 min), no máximo 24 h.
 */
export function intervaloPara(comentariosVideo: number): number {
  const linhas = Math.max(0, comentariosVideo) + 5;
  const porDia = Math.floor(TETO_LINHAS_DIA / linhas);
  const ms = porDia > 0 ? Math.ceil((24 * 60 * 60 * 1000) / porDia) : 24 * 60 * 60 * 1000;
  return Math.min(24 * 60 * 60 * 1000, Math.max(INTERVALO_MS, ms));
}

/**
 * Soma dos comentários que a próxima reconstrução vai LER DO D1 — os dos tipos
 * cuja aba já é "D1 primeiro" (hoje `video` sempre; `musica` e `album` conforme
 * a carga de cada uma). Comentário de aba que ainda vem da planilha não entra:
 * não gasta linha de D1 nenhuma.
 */
export function comentariosLidosDoD1(r: ResumoForum, tiposNoD1: readonly string[] = ["video"]): number {
  let n = 0;
  for (const [k, v] of Object.entries(r)) if (tiposNoD1.some((t) => k.startsWith(`${t}:`))) n += v.total || 0;
  return n;
}
const TRAVA_MS = 60 * 1000;
const CACHE_MEM_MS = 60 * 1000;
const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
const TRECHO_MAX = 80;

export type ResumoTopico = {
  total: number;
  total7d: number;
  ultimoEm: string;
  ultimoAutor: string;
  ultimoTrecho: string;
};
export type ResumoForum = Record<string, ResumoTopico>;

/** Só os campos que o resumo lê (nunca nota). */
export type ComentarioParaResumo = {
  tipo: string;
  topicId: string;
  jogador: string;
  comentario: string;
  data: string;
};

/** "05/12/2026 14:30:00" ou "05/12/2026, 14:30:00" (Brasília, -03:00) → ms; inválida → 0. */
export function dataComentarioMs(data: string): number {
  const m = (data || "").match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, d, mo, a, h = "0", mi = "0", s = "0"] = m;
    return Date.UTC(+a, +mo - 1, +d, +h + 3, +mi, +s);
  }
  const t = Date.parse(data || "");
  return Number.isFinite(t) ? t : 0;
}

function trechoLimpo(texto: string): string {
  const puro = (texto || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  const letras = Array.from(puro);
  return letras.length > TRECHO_MAX ? letras.slice(0, TRECHO_MAX).join("") : puro;
}

/** Pura. Chave = `${tipo}:${topicoNormalizado}` (mesma normalização de getCommentsController). */
export function montarResumo(coments: ComentarioParaResumo[], agora: number): ResumoForum {
  const resumo: ResumoForum = {};
  const ultimoMs = new Map<string, number>();
  for (const c of coments) {
    const topico = normalizeComparison(c.topicId);
    if (!topico) continue;
    const chave = `${c.tipo}:${topico}`;
    const ms = dataComentarioMs(c.data);
    let r = resumo[chave];
    if (!r) {
      r = resumo[chave] = { total: 0, total7d: 0, ultimoEm: "", ultimoAutor: "", ultimoTrecho: "" };
      ultimoMs.set(chave, -1);
    }
    r.total += 1;
    if (ms > 0 && ms <= agora + 60_000 && agora - ms <= SETE_DIAS_MS) r.total7d += 1;
    // Mais recente por data; empate (ou data ilegível) fica com o que vem depois na planilha.
    if (ms >= (ultimoMs.get(chave) ?? -1)) {
      ultimoMs.set(chave, ms);
      r.ultimoEm = ms > 0 ? new Date(ms).toISOString() : "";
      r.ultimoAutor = (c.jogador || "").trim();
      r.ultimoTrecho = trechoLimpo(c.comentario);
    }
  }
  return resumo;
}

const SQL_TABELA = `CREATE TABLE IF NOT EXISTS forum_resumo (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL, gerado_em INTEGER NOT NULL, gerando_ate INTEGER NOT NULL DEFAULT 0)`;
const tabelaGarantida = new WeakMap<object, Promise<void>>();
function garantirTabela(db: D1DatabaseLike): Promise<void> {
  return garantirUmaVez(tabelaGarantida, db, () => db.batch([db.prepare(SQL_TABELA)]).then(() => undefined));
}

let cacheMem: { db: object; dados: ResumoForum; geradoEm: number; ate: number } | null = null;
let emAndamento: Promise<{ dados: ResumoForum; geradoEm: number }> | null = null;

/** Só para testes. */
export function limparCacheResumoParaTeste(): void {
  cacheMem = null;
  emAndamento = null;
}

async function lerLinha(db: D1DatabaseLike) {
  const r = await db.prepare("SELECT json, gerado_em FROM forum_resumo WHERE id = 1").all<{ json: string; gerado_em: number }>();
  return r.results?.[0] ?? null;
}

function parseJson(json: string): ResumoForum {
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as ResumoForum) : {};
  } catch {
    return {};
  }
}

async function obterSemCache(
  db: D1DatabaseLike,
  carregar: () => Promise<ComentarioParaResumo[]>,
  agora: number,
  tiposNoD1: readonly string[],
) {
  await garantirTabela(db);
  let linha = await lerLinha(db);
  if (!linha) {
    await db.prepare("INSERT OR IGNORE INTO forum_resumo (id, json, gerado_em, gerando_ate) VALUES (1, '{}', 0, 0)").run();
    linha = { json: "{}", gerado_em: 0 };
  }
  const anterior = { dados: parseJson(linha.json), geradoEm: linha.gerado_em };
  if (agora - linha.gerado_em <= intervaloPara(comentariosLidosDoD1(anterior.dados, tiposNoD1))) return anterior;

  // Só quem conseguir mudar `gerando_ate` reconstrói; os outros recebem o guardado.
  const trava = await db
    .prepare("UPDATE forum_resumo SET gerando_ate = ? WHERE id = 1 AND gerado_em = ? AND gerando_ate < ?")
    .bind(agora + TRAVA_MS, linha.gerado_em, agora)
    .run();
  if (!((trava as { meta?: { changes?: number } }).meta?.changes ?? 0)) return anterior;

  try {
    const coments = await carregar();
    // As leituras da planilha engolem erro e devolvem []: lista vazia com resumo
    // anterior cheio é falha, não "todos os comentários sumiram".
    if (coments.length === 0 && Object.keys(anterior.dados).length > 0) return anterior;
    const dados = montarResumo(coments, agora);
    await db
      .prepare("UPDATE forum_resumo SET json = ?, gerado_em = ?, gerando_ate = 0 WHERE id = 1")
      .bind(JSON.stringify(dados), agora)
      .run();
    return { dados, geradoEm: agora };
  } catch (e) {
    // Mantém o JSON anterior; a trava expira sozinha em TRAVA_MS (sem tempestade de tentativas).
    console.error("[forumResumo] Falha ao reconstruir, mantendo o anterior:", e);
    return anterior;
  }
}

/** Lança se o D1 estiver fora/indisponível (o controller responde 503). */
export async function obterResumoForum(
  carregar: () => Promise<ComentarioParaResumo[]>,
  agora: number = Date.now(),
  /** Tipos cujas abas já são "D1 primeiro" (contam para o teto de linhas lidas). */
  tiposNoD1: readonly string[] = ["video"],
): Promise<{ dados: ResumoForum; geradoEm: number }> {
  const db = getCatalogoDb();
  if (!db) throw new Error("Banco do catálogo (D1) indisponível.");
  if (cacheMem && cacheMem.db === db && cacheMem.ate > agora) return { dados: cacheMem.dados, geradoEm: cacheMem.geradoEm };
  const guardado = emAndamento;
  if (guardado) {
    return reaproveitar(guardado, () => {
      if (emAndamento === guardado) emAndamento = null;
    }, () => obterResumoForum(carregar, agora, tiposNoD1));
  }
  const p = obterSemCache(db, carregar, agora, tiposNoD1)
    .then((r) => {
      cacheMem = { db, dados: r.dados, geradoEm: r.geradoEm, ate: agora + CACHE_MEM_MS };
      return r;
    })
    .finally(() => {
      emAndamento = null;
    });
  emAndamento = p;
  return p;
}
