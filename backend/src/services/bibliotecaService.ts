// Biblioteca do Catálogo (Beta, P2 da fase 2+3): o que o jogador guardou com o ♡ (álbum, vídeo, playlist da
// comunidade, artista). Uma linha por item em `biblioteca_item` (D1), identidade SEMPRE pela sessão.
//
// Custo (plano gratuito do Cloudflare):
//  - leitura: `WHERE jogador_id = ?` pela chave primária (jogador_id, tipo, ref): só as linhas do próprio jogador
//    (no máximo 500), 1 consulta por abertura da tela (o app guarda 5 min e não repete sozinho);
//  - escrita: 1 gravação por toque no ♡ (salvar/remover). Nunca escrita automática. Teto de MAX_GRAVACOES_DIA por
//    jogador por dia (UTC), contado no próprio D1 numa linha por jogador (`biblioteca_gravacao_dia`): +1 escrita por
//    gravação, nenhum KV. Salvar o que já está igual não grava nem conta; o "Biblioteca cheia" também não conta.
import type { D1DatabaseLike } from "./catalogoDbService";

export const TIPOS_BIBLIOTECA = ["album", "video", "playlist", "artista"] as const;
export type TipoBiblioteca = (typeof TIPOS_BIBLIOTECA)[number];
export const MAX_ITENS_BIBLIOTECA = 500;
export const MAX_GRAVACOES_DIA = 200;
const MAX_REF = 200;
const MAX_TITULO = 200;
const MAX_CAPA = 1000;

export type ItemBiblioteca = { tipo: TipoBiblioteca; ref: string; titulo: string; capa: string | null; em: number };

// Igual ao de d1/schema.sql (também criada sob demanda: o D1 de produção pode ainda não ter rodado o schema).
const SQL_TABELA = `CREATE TABLE IF NOT EXISTS biblioteca_item (jogador_id TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('album','video','playlist','artista')), ref TEXT NOT NULL, titulo TEXT NOT NULL, capa TEXT, em INTEGER NOT NULL, PRIMARY KEY (jogador_id, tipo, ref)) WITHOUT ROWID`;
const SQL_TABELA_DIA = `CREATE TABLE IF NOT EXISTS biblioteca_gravacao_dia (jogador_id TEXT PRIMARY KEY, dia INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID`;
const tabelaGarantida = new WeakMap<object, Promise<void>>();
export function garantirTabelaBiblioteca(db: D1DatabaseLike): Promise<void> {
  let p = tabelaGarantida.get(db);
  if (!p) {
    p = db.batch([db.prepare(SQL_TABELA), db.prepare(SQL_TABELA_DIA)]).then(() => undefined);
    p.catch(() => tabelaGarantida.delete(db));
    tabelaGarantida.set(db, p);
  }
  return p;
}

const ehTipo = (v: unknown): v is TipoBiblioteca => (TIPOS_BIBLIOTECA as readonly unknown[]).includes(v);

export type EntradaSalvar = { tipo: TipoBiblioteca; ref: string; titulo: string; capa: string | null };

/** Valida o corpo de `salvar`. Qualquer campo extra (como `jogador_id`) é descartado de propósito. */
export function validarSalvar(corpo: unknown): EntradaSalvar | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  if (!ehTipo(c.tipo)) return null;
  if (typeof c.ref !== "string" || typeof c.titulo !== "string") return null;
  const ref = c.ref.trim();
  const titulo = c.titulo.trim();
  if (!ref || ref.length > MAX_REF || !titulo || titulo.length > MAX_TITULO) return null;
  let capa: string | null = null;
  if (c.capa !== undefined && c.capa !== null) {
    if (typeof c.capa !== "string" || c.capa.length > MAX_CAPA) return null;
    capa = c.capa.trim() || null;
  }
  return { tipo: c.tipo, ref, titulo, capa };
}

export function validarRemover(corpo: unknown): { tipo: TipoBiblioteca; ref: string } | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  if (!ehTipo(c.tipo) || typeof c.ref !== "string") return null;
  const ref = c.ref.trim();
  return ref && ref.length <= MAX_REF ? { tipo: c.tipo, ref } : null;
}

export async function listarBiblioteca(db: D1DatabaseLike, jogadorId: string): Promise<ItemBiblioteca[]> {
  await garantirTabelaBiblioteca(db);
  const r = await db
    .prepare("SELECT tipo, ref, titulo, capa, em FROM biblioteca_item WHERE jogador_id = ? ORDER BY em DESC LIMIT ?")
    .bind(jogadorId, MAX_ITENS_BIBLIOTECA)
    .all<ItemBiblioteca>();
  return r.results ?? [];
}

/**
 * Gasta 1 do teto do dia do jogador (uma linha por jogador, um único UPSERT): `false` = já gravou MAX_GRAVACOES_DIA hoje
 * (nada é alterado). O dia vira à meia-noite UTC, igual aos reportes do Beta.
 */
async function gastarGravacao(db: D1DatabaseLike, jogadorId: string, agora: number): Promise<boolean> {
  const dia = Math.floor(agora / 86_400_000);
  const r = await db
    .prepare(
      "INSERT INTO biblioteca_gravacao_dia (jogador_id, dia, n) VALUES (?, ?, 1) ON CONFLICT(jogador_id) DO UPDATE SET n = CASE WHEN dia = excluded.dia THEN n + 1 ELSE 1 END, dia = excluded.dia WHERE dia <> excluded.dia OR n < ? RETURNING n",
    )
    .bind(jogadorId, dia, MAX_GRAVACOES_DIA)
    .all<{ n: number }>();
  return (r.results?.length ?? 0) > 0;
}

/** `"cheia"` = o 501º item (não grava); `"limite"` = já gravou o teto de hoje (não grava). */
export async function salvarItem(
  db: D1DatabaseLike,
  jogadorId: string,
  e: EntradaSalvar,
  agora: number,
): Promise<"ok" | "cheia" | "limite"> {
  await garantirTabelaBiblioteca(db);
  const existe = await db
    .prepare("SELECT titulo, capa FROM biblioteca_item WHERE jogador_id = ? AND tipo = ? AND ref = ?")
    .bind(jogadorId, e.tipo, e.ref)
    .all<{ titulo: string; capa: string | null }>();
  const atual = existe.results?.[0];
  if (atual) {
    // Já salvo e igual: nada a gravar (não gasta escrita nem teto).
    if (atual.titulo === e.titulo && (atual.capa ?? null) === e.capa) return "ok";
    if (!(await gastarGravacao(db, jogadorId, agora))) return "limite";
    // Já salvo: só atualiza o texto e a capa (a data de quando foi salvo fica).
    await db
      .prepare("UPDATE biblioteca_item SET titulo = ?, capa = ? WHERE jogador_id = ? AND tipo = ? AND ref = ?")
      .bind(e.titulo, e.capa, jogadorId, e.tipo, e.ref)
      .run();
    return "ok";
  }
  const n = await db
    .prepare("SELECT COUNT(*) AS n FROM biblioteca_item WHERE jogador_id = ?")
    .bind(jogadorId)
    .all<{ n: number }>();
  if ((n.results?.[0]?.n ?? 0) >= MAX_ITENS_BIBLIOTECA) return "cheia";
  if (!(await gastarGravacao(db, jogadorId, agora))) return "limite";
  await db
    .prepare("INSERT OR REPLACE INTO biblioteca_item (jogador_id, tipo, ref, titulo, capa, em) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(jogadorId, e.tipo, e.ref, e.titulo, e.capa, agora)
    .run();
  return "ok";
}

export async function removerItem(
  db: D1DatabaseLike,
  jogadorId: string,
  tipo: TipoBiblioteca,
  ref: string,
  agora: number = Date.now(),
): Promise<"ok" | "limite"> {
  await garantirTabelaBiblioteca(db);
  if (!(await gastarGravacao(db, jogadorId, agora))) return "limite";
  await db
    .prepare("DELETE FROM biblioteca_item WHERE jogador_id = ? AND tipo = ? AND ref = ?")
    .bind(jogadorId, tipo, ref)
    .run();
  return "ok";
}
