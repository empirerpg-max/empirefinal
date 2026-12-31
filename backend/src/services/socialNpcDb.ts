// Engajamento de NPC (perfis inventados) do Empire Social, parte A: a meta de curtidas/comentários
// é gravada UMA vez por post em `social_npc_post`; o número visível o cliente calcula pela curva de tempo.
// NPC nunca conta para seguidores, prestígio, ranking ou notificação, e nunca entra em social_contador,
// analytics_json nem na fila de cópia para a planilha.
import { getCatalogoDb, type D1DatabaseLike } from "./catalogoDbService";
import { normalizeComparison } from "./googleSheetsService";
import { executarLote, garantirTabelasSocial, gravarAgendaNpc, lerPerfilDoD1, lerPerfisDoD1 } from "./socialDbService";
import {
  taxaDeCurtidas,
  CONFIG_NPC_PADRAO,
  metaEngajamento,
  type ConfigNpc,
  type ModoNpc,
} from "../../../src/lib/social/npc/engajamento";
import type { NpcPerfil, Relacao } from "../../../src/lib/social/npc/geracao";

export const CHAVE_CONFIG = "ia-social-config";

type KvLike = { get(k: string): Promise<string | null> };
function kv(): KvLike | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;
}

export const MAX_COMENTARIOS_CURVA = 500;

const numPositivo = (v: unknown, padrao: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : padrao;

/** Curva de pontos [x, y] com y em (0, yMax]: taxa de curtidas (fração, yMax 1) ou comentários (yMax 500). */
export function curvaValida(v: unknown, yMax = 1): [number, number][] | null {
  if (!Array.isArray(v) || v.length < 2) return null;
  const pontos: [number, number][] = [];
  for (const p of v) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [x, y] = p;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y <= 0 || y > yMax) return null;
    pontos.push([x, y]);
  }
  return pontos.sort((a, b) => a[0] - b[0]);
}

/** Config viva (KV `ia-social-config`) mesclada sobre o padrão; campo inválido cai no padrão. Nunca lança. */
export async function lerConfigNpc(): Promise<ConfigNpc> {
  const copia = (c: [number, number][]) => c.map((p) => [...p] as [number, number]);
  const padrao: ConfigNpc = {
    ...CONFIG_NPC_PADRAO,
    curvaTaxaCurtidas: copia(CONFIG_NPC_PADRAO.curvaTaxaCurtidas),
    curvaComentarios: copia(CONFIG_NPC_PADRAO.curvaComentarios),
  };
  try {
    const cru = await kv()?.get(CHAVE_CONFIG);
    const o = cru ? JSON.parse(cru) : null;
    if (!o || typeof o !== "object" || Array.isArray(o)) return padrao;
    const c = o as Record<string, unknown>;
    return {
      ligado: typeof c.ligado === "boolean" ? c.ligado : padrao.ligado,
      curtidasLigado: typeof c.curtidasLigado === "boolean" ? c.curtidasLigado : padrao.curtidasLigado,
      curvaTaxaCurtidas: curvaValida(c.curvaTaxaCurtidas) ?? padrao.curvaTaxaCurtidas,
      curvaComentarios: curvaValida(c.curvaComentarios, MAX_COMENTARIOS_CURVA) ?? padrao.curvaComentarios,
      chamadasDiaMax: numPositivo(c.chamadasDiaMax, padrao.chamadasDiaMax),
      postsPorRodada: numPositivo(c.postsPorRodada, padrao.postsPorRodada),
      probTreplica: typeof c.probTreplica === "number" && c.probTreplica >= 0 && c.probTreplica <= 1 ? c.probTreplica : padrao.probTreplica,
      modelo: typeof c.modelo === "string" && c.modelo.trim() ? c.modelo.trim() : padrao.modelo,
    };
  } catch {
    return padrao;
  }
}

/**
 * Grava a meta de engajamento de NPC do post (uma linha). A linha nasce com as curtidas automáticas ligadas
 * (qualquer modo) ou com comentários ligados num modo de fãs; o pedido à fila da IA, só no segundo caso.
 * Tudo desligado não lê o perfil. `seguidores` (se quem chama já leu o perfil) evita ler de novo; `cfg`
 * (config já lida) evita reler o KV. `rnd` (padrão Math.random) existe para o teste ser determinístico.
 */
export async function registrarNpcDoPost(
  a: { postId: string; modo: ModoNpc; artista: string; rede: string; agoraMs: number; seguidores?: number; cfg?: ConfigNpc },
  rnd: () => number = Math.random,
): Promise<void> {
  const cfg = a.cfg ?? (await lerConfigNpc());
  const comentarios = cfg.ligado && (a.modo === "fa" || a.modo === "fa_hater");
  if (!comentarios && !cfg.curtidasLigado) return;
  await garantirTabelasSocial();
  const seguidores = a.seguidores ?? (await lerPerfilDoD1(a.artista, a.rede))?.contagens.seguidores ?? 0;
  const impacto = 5;
  const meta = metaEngajamento({
    seguidores,
    taxa: taxaDeCurtidas(seguidores, cfg.curvaTaxaCurtidas),
    impacto,
    sorte: 0.7 + rnd() * 0.6,
    razaoComentarios: 8 + rnd() * 17,
  });
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  // A meta de curtidas e o pedido de comentários (fila da IA), quando há, entram juntos. comentarios_total nasce 0:
  // ele conta só comentários já gravados pelo cron, para o card nunca mostrar mais do que a lista.
  await d.batch([
    d
      .prepare(
        `INSERT INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, comentarios_total, impacto, gerado_em_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(post_id) DO NOTHING`,
      )
      .bind(a.postId, a.modo, a.artista, a.rede, meta.curtidas, 0, impacto, a.agoraMs),
    ...(comentarios
      ? [
          d
            .prepare("INSERT INTO ia_fila (id, tipo, ref, criado_em_ms) VALUES (?, 'post', ?, ?) ON CONFLICT(id) DO NOTHING")
            .bind(`post:${a.postId}`, a.postId, a.agoraMs),
        ]
      : []),
  ]);
}

/** Idade das metas retroativas: passada a curva de 24 h, as curtidas aparecem inteiras na hora. */
const IDADE_RETROATIVA_MS = 2 * 86_400_000;

/**
 * Curtidas nos posts antigos (chamada quando as curtidas automáticas são ligadas): todo post de artista ainda sem
 * meta ganha uma, só de curtidas (`modo` "nenhum", nada vai para a fila da IA). Fica de fora Story, mídia e autor
 * sem perfil na rede (inclui o Blackout antigo, que usa pseudônimo). Poucas consultas e um INSERT só; quem já tem
 * meta não muda, então repetir não dobra curtidas.
 */
export async function aplicarCurtidasRetroativas(agoraMs: number, rnd: () => number = Math.random): Promise<{ posts: number }> {
  const cfg = await lerConfigNpc();
  await garantirTabelasSocial();
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  const chave = (artista: string, rede: string) => `${normalizeComparison(artista)}|${normalizeComparison(rede)}`;
  const seguidoresDe = new Map<string, number | null>(); // null = perfil de mídia
  for (const p of await lerPerfisDoD1()) {
    const k = chave(p.artista, p.rede);
    if (!seguidoresDe.has(k)) seguidoresDe.set(k, p.telegramId.trim().toLowerCase() === "todos" ? null : p.seguidores);
  }
  const semMeta = await d
    .prepare(
      `SELECT p.id, p.tipo, p.autor FROM social_post p LEFT JOIN social_npc_post n ON n.post_id = p.id
        WHERE n.post_id IS NULL AND p.subtipo <> 'Story'`,
    )
    .all<{ id: string; tipo: string; autor: string }>();
  const linhas = (semMeta.results ?? []).flatMap((p) => {
    const seguidores = seguidoresDe.get(chave(p.autor, p.tipo));
    if (seguidores == null) return [];
    const { curtidas } = metaEngajamento({
      seguidores,
      taxa: taxaDeCurtidas(seguidores, cfg.curvaTaxaCurtidas),
      impacto: 5,
      sorte: 0.7 + rnd() * 0.6,
      razaoComentarios: 0, // comentários não entram no retroativo
    });
    return [[p.id, p.autor, p.tipo, curtidas]];
  });
  if (!linhas.length) return { posts: 0 };
  // `WHERE true`: o SQLite exige um WHERE para aceitar ON CONFLICT depois de um SELECT.
  await d
    .prepare(
      `INSERT INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, comentarios_total, impacto, gerado_em_ms)
       SELECT json_extract(value, '$[0]'), 'nenhum', json_extract(value, '$[1]'), json_extract(value, '$[2]'),
              json_extract(value, '$[3]'), 0, 5, ?
         FROM json_each(?) WHERE true
       ON CONFLICT(post_id) DO NOTHING`,
    )
    .bind(agoraMs - IDADE_RETROATIVA_MS, JSON.stringify(linhas))
    .run();
  return { posts: linhas.length };
}

/** Chave KV do elenco inteiro (muda raramente); quem editar um NPC apaga a chave. */
export const CHAVE_ELENCO = "npc-elenco";
const VALIDADE_ELENCO_S = 86_400;

type LinhaNpcPerfil = Omit<NpcPerfil, "gosto_generos" | "ativo"> & { gosto_generos: string; ativo: number };

/** Apaga o cache do elenco (toda escrita em `npc_perfil`). Sem `delete`, grava lista vazia, que conta como sem cache. */
export async function invalidarElenco(): Promise<void> {
  const cache = (globalThis as Record<string, unknown>).__FLAGS_KV__ as
    | { delete?(k: string): Promise<void>; put?(k: string, v: string): Promise<void> }
    | undefined;
  if (cache?.delete) await cache.delete(CHAVE_ELENCO);
  else await cache?.put?.(CHAVE_ELENCO, "[]");
}

export function generos(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((g): g is string => typeof g === "string") : [];
  } catch {
    return [];
  }
}

/** Elenco de NPCs: do KV; sem ele, do D1 (e guarda no KV). Elenco vazio não é guardado. */
export async function elencoEmCache(): Promise<NpcPerfil[]> {
  const cache = (globalThis as Record<string, unknown>).__FLAGS_KV__ as
    | (KvLike & { put?(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> })
    | undefined;
  try {
    const cru = await cache?.get(CHAVE_ELENCO);
    const lista = cru ? JSON.parse(cru) : null;
    if (Array.isArray(lista) && lista.length) return lista as NpcPerfil[];
  } catch {
    // cache ilegível: lê do banco
  }
  await garantirTabelasSocial();
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  const r = await d
    .prepare("SELECT id, nome, handle, foto_url, estilo, escrita, humor, verbosidade, atividade, gosto_generos, ativo, bio FROM npc_perfil")
    .all<LinhaNpcPerfil>();
  const elenco = (r.results ?? []).map((p) => ({ ...p, gosto_generos: generos(p.gosto_generos), ativo: p.ativo === 1 }));
  if (elenco.length) await cache?.put?.(CHAVE_ELENCO, JSON.stringify(elenco), { expirationTtl: VALIDADE_ELENCO_S }).catch(() => {});
  return elenco;
}

// ------------------------------------------------------------ ações sobre comentário de NPC (spec §9 e §14)

async function banco() {
  await garantirTabelasSocial();
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

export interface ComentarioNpcComDono {
  id: string;
  post_id: string;
  npc_id: string;
  /** Artista do post (o marcado, no post de imprensa). */
  artista: string;
  /** Quem publicou o post. */
  donoDoPost: string;
}

/** Comentário ainda não liberado (`libera_em_ms` no futuro) conta como inexistente. */
export async function lerComentarioNpc(comentarioId: string, agoraMs = Date.now()): Promise<ComentarioNpcComDono | null> {
  const d = await banco();
  const r = await d
    .prepare(
      `SELECT c.id, c.post_id, c.npc_id, n.artista, p.telegram_id AS donoDoPost
         FROM social_comentario_npc c
         JOIN social_npc_post n ON n.post_id = c.post_id
         JOIN social_post p ON p.id = c.post_id
        WHERE c.id = ? AND c.libera_em_ms <= ?`,
    )
    .bind(comentarioId, agoraMs)
    .all<ComentarioNpcComDono>();
  return r.results?.[0] ?? null;
}

/** O jogador tem um perfil (em qualquer rede) desse artista? Perfil de mídia ("Todos") não conta. */
export async function ehDonoDoArtista(artista: string, jogadorId: string): Promise<boolean> {
  const id = jogadorId.trim();
  if (!id || id.toLowerCase() === "todos") return false;
  const d = await banco();
  const r = await d
    .prepare("SELECT 1 AS um FROM social_perfil WHERE artista_norm = ? AND telegram_id = ? LIMIT 1")
    .bind(normalizeComparison(artista), id)
    .all();
  return !!r.results?.length;
}

export async function ocultarComentarioNpc(comentarioId: string): Promise<void> {
  const d = await banco();
  await executarLote(d, [
    d.prepare("UPDATE social_comentario_npc SET oculto = 1 WHERE id = ?").bind(comentarioId),
    gravarAgendaNpc(d, "n.post_id = (SELECT post_id FROM social_comentario_npc WHERE id = ?)", comentarioId),
  ]);
}

export async function denunciarComentarioNpc(comentarioId: string): Promise<void> {
  await (await banco()).prepare("UPDATE social_comentario_npc SET denuncias = denuncias + 1 WHERE id = ?").bind(comentarioId).run();
}

export async function curtirComentarioNpc(comentarioId: string, curtir: boolean): Promise<void> {
  const d = await banco();
  await (curtir
    ? d.prepare("INSERT INTO social_npc_curtida (comentario_id, data_ms) VALUES (?, ?) ON CONFLICT(comentario_id) DO NOTHING").bind(comentarioId, Date.now())
    : d.prepare("DELETE FROM social_npc_curtida WHERE comentario_id = ?").bind(comentarioId)
  ).run();
}

/**
 * Resposta a um comentário de NPC: com `probTreplica`, o NPC ganha uma tréplica na fila. Só quando quem
 * responde é o dono do artista, o alvo é um comentário visível que não é ele mesmo uma tréplica, e o
 * NPC ainda não teve tréplica naquele post (o id da fila é a trava: os itens feitos continuam lá).
 * `ref` = "<comentário do NPC>|<resposta do artista>".
 */
export async function enfileirarTreplica(
  a: { respondeA: string; postId: string; respostaId: string; jogadorId: string; agoraMs: number },
  rnd: () => number = Math.random,
): Promise<boolean> {
  if (!a.respondeA.startsWith(`${a.postId}:npc:`)) return false; // tréplica (":tre:") e comentário de jogador ficam de fora
  const cfg = await lerConfigNpc();
  if (!cfg.ligado) return false;
  const d = await banco();
  const alvo = (
    await d
      .prepare(
        `SELECT c.npc_id, n.artista FROM social_comentario_npc c JOIN social_npc_post n ON n.post_id = c.post_id
         WHERE c.id = ? AND c.post_id = ? AND c.oculto = 0 AND c.libera_em_ms <= ?`,
      )
      .bind(a.respondeA, a.postId, a.agoraMs)
      .all<{ npc_id: string; artista: string }>()
  ).results?.[0];
  if (!alvo || !(await ehDonoDoArtista(alvo.artista, a.jogadorId))) return false;
  if (rnd() >= cfg.probTreplica) return false;
  await d
    .prepare("INSERT INTO ia_fila (id, tipo, ref, criado_em_ms) VALUES (?, 'treplica', ?, ?) ON CONFLICT(id) DO NOTHING")
    .bind(`treplica:${a.postId}:${alvo.npc_id}`, `${a.respondeA}|${a.respostaId}`, a.agoraMs)
    .run();
  return true;
}

// ------------------------------------------------------------ régua do mapa de torcidas

/** Lê ou devolve vazio quando a tabela (ou a coluna) ainda não existe neste banco. */
async function lerSeExistir<T>(d: D1DatabaseLike, sql: string): Promise<T[]> {
  try {
    return (await d.prepare(sql).all<T>()).results ?? [];
  } catch (err) {
    if (/no such (table|column)/i.test(err instanceof Error ? err.message : String(err))) return [];
    throw err;
  }
}

/**
 * O que o mapa de torcidas usa de cada artista, pela chave `normalizeComparison`: os seguidores do
 * Instagram (`social_seguidores_base`) e o gênero (`artista_info`). Duas consultas.
 */
export async function reguaDosArtistas(d: D1DatabaseLike): Promise<{ seguidores: Map<string, number>; generos: Map<string, string> }> {
  const base = await lerSeExistir<{ artista_norm: string; base: number }>(
    d,
    "SELECT artista_norm, base FROM social_seguidores_base WHERE rede_norm = 'instagram'",
  );
  const info = await lerSeExistir<{ nome_upper: string; genero: string | null }>(d, "SELECT nome_upper, genero FROM artista_info");
  return {
    seguidores: new Map(base.map((b) => [normalizeComparison(b.artista_norm), Number(b.base) || 0])),
    generos: new Map(info.map((i) => [normalizeComparison(i.nome_upper), i.genero ?? ""])),
  };
}

/**
 * Grava linhas do mapa de torcidas num statement só (qualquer tamanho). `reaplicar` = linha que já
 * existe recebe o lado e a intensidade novos; sem ele, fica como está.
 */
export const inserirRelacoes = (d: D1DatabaseLike, relacoes: Relacao[], agoraMs: number, reaplicar: boolean) =>
  d
    .prepare(
      // `WHERE true`: o SQLite exige um WHERE para aceitar ON CONFLICT depois de um SELECT.
      `INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms)
       SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
              json_extract(value, '$[3]'), json_extract(value, '$[4]'), ?
         FROM json_each(?) WHERE true
       ON CONFLICT(npc_id, artista) DO ${
         reaplicar ? "UPDATE SET lado = excluded.lado, intensidade = excluded.intensidade, atualizado_em_ms = excluded.atualizado_em_ms" : "NOTHING"
       }`,
    )
    .bind(agoraMs, JSON.stringify(relacoes.map((r) => [r.npc_id, r.artista, r.lado, r.intensidade, r.gancho])));
