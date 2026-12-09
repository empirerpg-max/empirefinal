// Social no D1 — fase 4, E1 (tabelas e conversão linha <-> registro).
//
// O problema: a tela /social lê 5 abas INTEIRAS da planilha `usuarios` e cada
// curtida lê SOCIAL_POSTS inteira para reescrever uma célula. As tabelas daqui
// guardam a mesma informação no D1 (mesmo molde do sino:
// `notificacoesDbService.ts`); a planilha segue como cópia de segurança e a
// leitura só vira para o D1 por ESTADO (admin roda migrar + ligar).
//
// Colunas das abas (contrato, copiado do socialController):
//   SOCIAL_POSTS    A id | B tipo | C subtipo | D autor | E texto | F media_url | G analytics |
//                   H data | I telegram_id | J media_tipo | K material | L extra_media | M audio
//   SOCIAL_COMMENTS A postId | B autor | C texto | D data | E telegram_id
//   SOCIAL_PERFIS   A artista | B rede | C handle | D bio | E avatar_url | F telegram_id | G seguidores | H seguindo
//   SOCIAL_NEWS     A id | B título | C conteúdo | D imagem | E autor | F data | G telegram_id |
//                   H origem_tipo | I origem_id | J origem_show
import { getCatalogoDb, type D1DatabaseLike, type D1PreparedStatement } from "./catalogoDbService";
import { normalizeComparison, normalizeText } from "./googleSheetsService";

export const SOCIAL_CREATE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS social_post (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL DEFAULT '',
    subtipo TEXT NOT NULL DEFAULT '',
    autor TEXT NOT NULL DEFAULT '',
    autor_norm TEXT NOT NULL DEFAULT '',
    texto TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL DEFAULT '',
    analytics_json TEXT NOT NULL DEFAULT '',
    data TEXT NOT NULL DEFAULT '',
    telegram_id TEXT NOT NULL DEFAULT '',
    media_tipo TEXT NOT NULL DEFAULT '',
    material_json TEXT NOT NULL DEFAULT '',
    extra_media_json TEXT NOT NULL DEFAULT '',
    audio_json TEXT NOT NULL DEFAULT '',
    ultima_atividade_ms INTEGER NOT NULL DEFAULT 0,
    data_ms INTEGER NOT NULL DEFAULT 0,
    linha INTEGER NOT NULL
  )`,
  // Uma ordem por índice (R7): por atividade (repost sobe o post) e por data.
  `CREATE INDEX IF NOT EXISTS idx_social_post_atividade ON social_post(ultima_atividade_ms DESC, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_social_post_data ON social_post(data_ms DESC, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_social_post_autor ON social_post(autor_norm, data_ms DESC)`,
  `CREATE TABLE IF NOT EXISTS social_perfil (
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    artista_norm TEXT NOT NULL DEFAULT '',
    rede_norm TEXT NOT NULL DEFAULT '',
    handle TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    telegram_id TEXT NOT NULL DEFAULT '',
    seguidores_fixo INTEGER NOT NULL DEFAULT 0,
    seguindo_digitado INTEGER NOT NULL DEFAULT 0,
    linha INTEGER NOT NULL,
    PRIMARY KEY (artista, rede)
  ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS social_comentario (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    autor TEXT NOT NULL DEFAULT '',
    texto TEXT NOT NULL DEFAULT '',
    data TEXT NOT NULL DEFAULT '',
    data_ms INTEGER NOT NULL DEFAULT 0,
    telegram_id TEXT NOT NULL DEFAULT '',
    linha INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_post ON social_comentario(post_id, data_ms, linha)`,
  // A chave primária É a trava de 1 curtida por jogador por post (no banco, não no código).
  // `artista` e `rede` aceitam '' (curtida antiga, que só guardava o id do jogador).
  `CREATE TABLE IF NOT EXISTS social_curtida (
    post_id TEXT NOT NULL,
    jogador_id TEXT NOT NULL,
    artista TEXT NOT NULL DEFAULT '',
    rede TEXT NOT NULL DEFAULT '',
    data_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (post_id, jogador_id)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_social_curtida_artista ON social_curtida(artista, rede, data_ms DESC)`,
  `CREATE TABLE IF NOT EXISTS social_repost (
    post_id TEXT NOT NULL,
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    data_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (post_id, artista, rede)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_social_repost_post ON social_repost(post_id, data_ms DESC)`,
  `CREATE TABLE IF NOT EXISTS social_segue (
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    artista_seguido TEXT NOT NULL,
    data_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (artista, rede, artista_seguido)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_social_segue_seguido ON social_segue(artista_seguido, rede)`,
  // Só cresce (R13, spec 5.6.6): nada decrementa.
  `CREATE TABLE IF NOT EXISTS social_contador (
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    posts INTEGER NOT NULL DEFAULT 0,
    curtidas INTEGER NOT NULL DEFAULT 0,
    comentarios INTEGER NOT NULL DEFAULT 0,
    reposts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (artista, rede)
  ) WITHOUT ROWID`,
  // Matérias (SOCIAL_NEWS). O brief lista 7 tabelas, mas a Task 2/3 também carregam e
  // leem as news — sem tabela própria não há de onde ler.
  `CREATE TABLE IF NOT EXISTS social_news (
    id TEXT PRIMARY KEY,
    titulo TEXT NOT NULL DEFAULT '',
    conteudo TEXT NOT NULL DEFAULT '',
    autor TEXT NOT NULL DEFAULT '',
    imagem TEXT NOT NULL DEFAULT '',
    data TEXT NOT NULL DEFAULT '',
    data_ms INTEGER NOT NULL DEFAULT 0,
    telegram_id TEXT NOT NULL DEFAULT '',
    origem_tipo TEXT NOT NULL DEFAULT '',
    origem_id TEXT NOT NULL DEFAULT '',
    origem_show TEXT NOT NULL DEFAULT '',
    linha INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_social_news_data ON social_news(data_ms DESC, linha)`,
];

function db(): D1DatabaseLike {
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

const tabelasProntas = new WeakMap<object, Promise<void>>();

export function garantirTabelasSocial(): Promise<void> {
  const d = db();
  let p = tabelasProntas.get(d);
  if (!p) {
    p = d
      .batch(SOCIAL_CREATE_STATEMENTS.map((s) => d.prepare(s)))
      .then(() => undefined)
      .catch((err) => {
        tabelasProntas.delete(d);
        throw err;
      });
    tabelasProntas.set(d, p);
  }
  return p;
}

// ------------------------------------------------------------ utilitários

// Planilha usa "10.000.000" (ponto como separador de milhar): Number() puro
// devolve NaN para qualquer valor de 4+ dígitos com ponto. Foi o motivo dos
// perfis públicos (Pitchfork, TMZ, MTV...) mostrarem "0 seguidores".
// (Movida de socialController.ts: um mapa por informação.)
export function parseNumeroBR(v: string): number {
  const cleaned = normalizeText(v).replace(/\./g, "").replace(",", ".");
  return parseFloat(cleaned) || 0;
}

/** Data ISO (ou qualquer coisa que `Date.parse` leia) em ms; vazio/ilegível vale 0. */
function dataEmMs(s: string): number {
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : 0;
}

const col = (r: string[], i: number): string => normalizeText(r[i]);
/** Coluna que guarda JSON: fica como está na aba (só vazio quando não existe). */
const colBruta = (r: string[], i: number): string => r[i] ?? "";

// ------------------------------------------------------------------ posts

export interface PostSocialD1 {
  id: string;
  tipo: string;
  subtipo: string;
  autor: string;
  texto: string;
  media_url: string;
  analytics_json: string;
  data: string;
  telegram_id: string;
  media_tipo: string;
  material_json: string;
  extra_media_json: string;
  audio_json: string;
  ultima_atividade_ms: number;
  data_ms: number;
  linha: number;
}

/** Uma linha de SOCIAL_POSTS (A..M) em registro; `linha` é a linha 1-based da aba. */
export function daLinhaDoPost(r: string[], linha: number): PostSocialD1 {
  const data = col(r, 7);
  const data_ms = dataEmMs(data);
  return {
    id: col(r, 0),
    tipo: col(r, 1),
    subtipo: col(r, 2),
    autor: col(r, 3),
    texto: col(r, 4),
    media_url: col(r, 5),
    analytics_json: colBruta(r, 6),
    data,
    telegram_id: col(r, 8),
    media_tipo: col(r, 9),
    material_json: colBruta(r, 10),
    extra_media_json: colBruta(r, 11),
    audio_json: colBruta(r, 12),
    ultima_atividade_ms: data_ms, // sem repost ainda, a atividade é a data do post
    data_ms,
    linha,
  };
}

const SQL_POST = `INSERT INTO social_post
  (id, tipo, subtipo, autor, autor_norm, texto, media_url, analytics_json, data, telegram_id, media_tipo,
   material_json, extra_media_json, audio_json, ultima_atividade_ms, data_ms, linha)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    tipo = excluded.tipo, subtipo = excluded.subtipo, autor = excluded.autor, autor_norm = excluded.autor_norm,
    texto = excluded.texto, media_url = excluded.media_url, analytics_json = excluded.analytics_json,
    data = excluded.data, telegram_id = excluded.telegram_id, media_tipo = excluded.media_tipo,
    material_json = excluded.material_json, extra_media_json = excluded.extra_media_json,
    audio_json = excluded.audio_json, ultima_atividade_ms = excluded.ultima_atividade_ms,
    data_ms = excluded.data_ms, linha = excluded.linha`;

/** Declaração (não executada) que grava um post, para entrar num `db.batch`. */
export function statementGravarPost(d: D1DatabaseLike, p: PostSocialD1): D1PreparedStatement {
  return d
    .prepare(SQL_POST)
    .bind(
      p.id, p.tipo, p.subtipo, p.autor, normalizeComparison(p.autor), p.texto, p.media_url, p.analytics_json,
      p.data, p.telegram_id, p.media_tipo, p.material_json, p.extra_media_json, p.audio_json,
      p.ultima_atividade_ms, p.data_ms, p.linha,
    );
}

/**
 * Curtidas "antigas": a versão anterior guardava só os ids dos jogadores em
 * `analytics.likedBy` (sem artista nem rede, R13). Uma linha por jogador,
 * sem duplicata, na ordem de aparição.
 */
export function curtidasAntigas(analyticsJson: string, postId: string): { post_id: string; jogador_id: string }[] {
  let likedBy: unknown;
  try {
    likedBy = JSON.parse(analyticsJson || "{}")?.likedBy;
  } catch {
    return [];
  }
  if (!Array.isArray(likedBy)) return [];
  const vistos = new Set<string>();
  const out: { post_id: string; jogador_id: string }[] = [];
  for (const x of likedBy) {
    const j = String(x);
    if (vistos.has(j)) continue;
    vistos.add(j);
    out.push({ post_id: postId, jogador_id: j });
  }
  return out;
}

// ------------------------------------------------------------ comentários

export interface ComentarioSocialD1 {
  id: string;
  post_id: string;
  autor: string;
  texto: string;
  data: string;
  data_ms: number;
  telegram_id: string;
  linha: number;
}

/** A aba não tem id de comentário: o id é derivado da linha (estável, a carga é idempotente). */
export function daLinhaDoComentario(r: string[], linha: number): ComentarioSocialD1 {
  const data = col(r, 3);
  return {
    id: `c-${linha}`,
    post_id: col(r, 0),
    autor: col(r, 1),
    texto: col(r, 2),
    data,
    data_ms: dataEmMs(data),
    telegram_id: col(r, 4),
    linha,
  };
}

export function statementGravarComentario(d: D1DatabaseLike, c: ComentarioSocialD1): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO social_comentario (id, post_id, autor, texto, data, data_ms, telegram_id, linha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET post_id = excluded.post_id, autor = excluded.autor, texto = excluded.texto,
         data = excluded.data, data_ms = excluded.data_ms, telegram_id = excluded.telegram_id, linha = excluded.linha`,
    )
    .bind(c.id, c.post_id, c.autor, c.texto, c.data, c.data_ms, c.telegram_id, c.linha);
}

// ----------------------------------------------------------------- perfis

export interface PerfilSocialD1 {
  artista: string;
  rede: string;
  handle: string;
  bio: string;
  avatar_url: string;
  telegram_id: string;
  seguidores_fixo: number;
  seguindo_digitado: number;
  linha: number;
}

export function daLinhaDoPerfil(r: string[], linha: number): PerfilSocialD1 {
  return {
    artista: col(r, 0),
    rede: col(r, 1),
    handle: col(r, 2),
    bio: col(r, 3),
    avatar_url: col(r, 4),
    telegram_id: col(r, 5),
    seguidores_fixo: parseNumeroBR(r[6]),
    seguindo_digitado: parseNumeroBR(r[7]),
    linha,
  };
}

/** "Todos" no lugar do telegram_id marca perfil de mídia (uso compartilhado, seguidores fixos). */
export function ehPerfilDeMidia(p: PerfilSocialD1): boolean {
  return p.telegram_id === "Todos";
}

export function statementGravarPerfil(d: D1DatabaseLike, p: PerfilSocialD1): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO social_perfil
        (artista, rede, artista_norm, rede_norm, handle, bio, avatar_url, telegram_id, seguidores_fixo, seguindo_digitado, linha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(artista, rede) DO UPDATE SET
         artista_norm = excluded.artista_norm, rede_norm = excluded.rede_norm, handle = excluded.handle,
         bio = excluded.bio, avatar_url = excluded.avatar_url, telegram_id = excluded.telegram_id,
         seguidores_fixo = excluded.seguidores_fixo, seguindo_digitado = excluded.seguindo_digitado,
         linha = excluded.linha`,
    )
    .bind(
      p.artista, p.rede, normalizeComparison(p.artista), normalizeComparison(p.rede), p.handle, p.bio,
      p.avatar_url, p.telegram_id, p.seguidores_fixo, p.seguindo_digitado, p.linha,
    );
}

// ------------------------------------------------------------------- news

export interface NewsSocialD1 {
  id: string;
  titulo: string;
  conteudo: string;
  autor: string;
  imagem: string;
  data: string;
  data_ms: number;
  // A resposta de hoje também devolve estes (G..J da aba):
  telegram_id: string;
  origem_tipo: string;
  origem_id: string;
  origem_show: string;
  linha: number;
}

export function daLinhaDaNews(r: string[], linha: number): NewsSocialD1 {
  const data = col(r, 5);
  return {
    id: col(r, 0),
    titulo: col(r, 1),
    conteudo: col(r, 2),
    imagem: col(r, 3),
    autor: col(r, 4),
    data,
    data_ms: dataEmMs(data),
    telegram_id: col(r, 6),
    origem_tipo: col(r, 7),
    origem_id: col(r, 8),
    origem_show: col(r, 9),
    linha,
  };
}

export function statementGravarNews(d: D1DatabaseLike, n: NewsSocialD1): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO social_news
        (id, titulo, conteudo, autor, imagem, data, data_ms, telegram_id, origem_tipo, origem_id, origem_show, linha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         titulo = excluded.titulo, conteudo = excluded.conteudo, autor = excluded.autor, imagem = excluded.imagem,
         data = excluded.data, data_ms = excluded.data_ms, telegram_id = excluded.telegram_id,
         origem_tipo = excluded.origem_tipo, origem_id = excluded.origem_id, origem_show = excluded.origem_show,
         linha = excluded.linha`,
    )
    .bind(
      n.id, n.titulo, n.conteudo, n.autor, n.imagem, n.data, n.data_ms, n.telegram_id, n.origem_tipo,
      n.origem_id, n.origem_show, n.linha,
    );
}
