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
import { garantirUmaVez } from "./promessaCompartilhada";
import { getCatalogoDb, type D1DatabaseLike, type D1PreparedStatement } from "./catalogoDbService";
import { SPREADSHEETS, normalizeComparison, normalizeText } from "./googleSheetsService";
import { ehConflitoDeLinha, itemFila } from "./planilhaVirtualD1";
import { lerPesos } from "./socialSeguidores";
import { garantirTabelasSeguidoresBase, lerConfigSeguidoresCharts, redeCurta } from "./socialSeguidoresBase";
import { baseExibida } from "../../../src/lib/social/seguidoresCharts";
import { curtidasNpcVisiveis, type ModoNpc } from "../../../src/lib/social/npc/engajamento";
import { elencoEmCache } from "./socialNpcDb";
import { seguidoresDoPerfil, seguindoDoPerfil, type Pesos } from "../../../src/lib/social/seguidores";
import {
  MENSAGEM_MANUTENCAO,
  definirEstadoAba,
  estadoAbaSemCache,
  garantirTabelas,
  limparCacheEstado,
  type EstadoAba,
} from "./porteiroD1";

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
  // Uma ordem por índice (R7): por atividade (repost sobe o post) e por data. O desempate é
  // `linha ASC`, não o id: o `sort` do controller de hoje é estável, então posts com a mesma
  // data ficam na ordem da planilha (crescente).
  `CREATE INDEX IF NOT EXISTS idx_social_post_atividade ON social_post(ultima_atividade_ms DESC, linha ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_social_post_data ON social_post(data_ms DESC, linha ASC)`,
  // Filtro por rede (aba Vídeos, "Redes" do feed, fileira de Stories): `lower(tipo) = lower(?)` casa sem diferenciar caixa
  // (igual ao `COLLATE NOCASE` de antes) e é o que estes índices cobrem, WHERE e ORDER BY juntos (nada de varrer a tabela).
  // Expressão e não coluna nova: o `tipo` fica como a planilha e a escrita o gravam, sem backfill.
  `CREATE INDEX IF NOT EXISTS idx_social_post_rede_data ON social_post(lower(tipo), data_ms DESC, linha ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_social_post_rede_atividade ON social_post(lower(tipo), ultima_atividade_ms DESC, linha ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_social_post_autor ON social_post(autor_norm, data_ms DESC)`,
  // Meta de engajamento de NPC (perfis inventados) por post. Nunca entra em contador/analytics/fila de cópia.
  `CREATE TABLE IF NOT EXISTS social_npc_post (
    post_id TEXT PRIMARY KEY,
    modo TEXT NOT NULL,
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    curtidas_total INTEGER NOT NULL DEFAULT 0,
    comentarios_total INTEGER NOT NULL DEFAULT 0,
    impacto INTEGER NOT NULL DEFAULT 5,
    gerado_em_ms INTEGER NOT NULL DEFAULT 0
  ) WITHOUT ROWID`,
  // Post "Trancado para comentários": a linha existir é a trava (o servidor recusa o comentário).
  `CREATE TABLE IF NOT EXISTS social_post_trava (
    post_id TEXT PRIMARY KEY,
    criado_em_ms INTEGER NOT NULL
  ) WITHOUT ROWID`,
  // Impulso de curtidas de NPC: um por jogador por post (a primeira curtida dele no post dá o impulso;
  // descurtir e curtir de novo não dá outro).
  `CREATE TABLE IF NOT EXISTS social_npc_impulso (
    post_id TEXT NOT NULL,
    jogador_id TEXT NOT NULL,
    PRIMARY KEY (post_id, jogador_id)
  ) WITHOUT ROWID`,
  // Resposta de jogador a outro comentário (de jogador ou de NPC): a lista mostra a resposta dentro do
  // comentário respondido. Tabela à parte porque social_comentario espelha a planilha (A:E).
  // Histórico dos comentários de NPC para a revisão semanal (aba Histórico do admin): cópia que sobrevive
  // ao post apagado. Preenchida por \`copiarParaHistoricoNpc\` (no download e antes de apagar um post).
  `CREATE TABLE IF NOT EXISTS npc_historico (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    data_ms INTEGER NOT NULL,
    npc_id TEXT NOT NULL,
    npc_nome TEXT NOT NULL DEFAULT '',
    npc_handle TEXT NOT NULL DEFAULT '',
    lado TEXT NOT NULL DEFAULT '',
    intensidade INTEGER NOT NULL DEFAULT 0,
    artista TEXT NOT NULL DEFAULT '',
    rede TEXT NOT NULL DEFAULT '',
    modo TEXT NOT NULL DEFAULT '',
    legenda TEXT NOT NULL DEFAULT '',
    texto TEXT NOT NULL DEFAULT '',
    resp_texto TEXT NOT NULL DEFAULT '',
    oculto INTEGER NOT NULL DEFAULT 0,
    denuncias INTEGER NOT NULL DEFAULT 0,
    curtidas INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_npc_historico_data ON npc_historico(data_ms)`,
  // Lições da revisão semanal: comentário que não funcionou + por quê. As mais novas entram no prompt.
  `CREATE TABLE IF NOT EXISTS npc_licao (
    id TEXT PRIMARY KEY,
    ruim TEXT NOT NULL,
    motivo TEXT NOT NULL,
    criado_em_ms INTEGER NOT NULL
  ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS social_comentario_resp (
    comentario_id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    resp_a TEXT NOT NULL
  ) WITHOUT ROWID`,
  // Instantes (ms) dos comentários de NPC visíveis do post, em JSON: o card conta os que já passaram sem
  // consulta a mais (vem junto de `social_npc_post` no feed). Sempre regravada por `gravarAgendaNpc`.
  `CREATE TABLE IF NOT EXISTS social_npc_agenda (
    post_id TEXT PRIMARY KEY,
    liberacoes TEXT NOT NULL
  ) WITHOUT ROWID`,
  // Parte B: elenco, relações, fila da IA e comentários de NPC (nunca entram em contador/analytics/fila de cópia).
  `CREATE TABLE IF NOT EXISTS npc_perfil (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL DEFAULT '',
    handle TEXT NOT NULL DEFAULT '',
    foto_url TEXT NOT NULL DEFAULT '',
    estilo TEXT NOT NULL DEFAULT '',
    escrita INTEGER NOT NULL DEFAULT 3,
    humor TEXT NOT NULL DEFAULT '',
    verbosidade INTEGER NOT NULL DEFAULT 2,
    atividade REAL NOT NULL DEFAULT 1,
    gosto_generos TEXT NOT NULL DEFAULT '[]',
    ativo INTEGER NOT NULL DEFAULT 1,
    bio TEXT NOT NULL DEFAULT ''
  ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS npc_relacao (
    npc_id TEXT NOT NULL,
    artista TEXT NOT NULL,
    lado TEXT NOT NULL,
    intensidade INTEGER NOT NULL DEFAULT 1,
    gancho TEXT NOT NULL DEFAULT '',
    atualizado_em_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (npc_id, artista)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_npc_relacao_artista ON npc_relacao(artista)`,
  // Memória do NPC sobre o artista (até 3 lembranças, JSON, a mais nova primeiro): conexões do fã, argumentos do
  // hater. Aprendida a cada post comentado (campo L: da resposta da IA) e lida junto com as relações.
  `CREATE TABLE IF NOT EXISTS npc_memoria (
    npc_id TEXT NOT NULL,
    artista TEXT NOT NULL,
    memoria TEXT NOT NULL DEFAULT '[]',
    atualizado_em_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (npc_id, artista)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_npc_memoria_atualizado ON npc_memoria(atualizado_em_ms)`,
  `CREATE TABLE IF NOT EXISTS ia_fila (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL CHECK(tipo IN ('post','treplica')),
    ref TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    tentativas INTEGER NOT NULL DEFAULT 0,
    criado_em_ms INTEGER NOT NULL,
    processando_em_ms INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ia_fila_status ON ia_fila(status, criado_em_ms)`,
  `CREATE INDEX IF NOT EXISTS idx_ia_fila_ref ON ia_fila(ref)`,
  `CREATE TABLE IF NOT EXISTS social_comentario_npc (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    npc_id TEXT NOT NULL,
    texto TEXT NOT NULL,
    resp_a TEXT,
    libera_em_ms INTEGER NOT NULL,
    curtidas_npc_total INTEGER NOT NULL DEFAULT 0,
    oculto INTEGER NOT NULL DEFAULT 0,
    denuncias INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_post ON social_comentario_npc(post_id, libera_em_ms)`,
  // Só as linhas denunciadas entram: a aba Denúncias do admin não varre a tabela inteira.
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_denuncias ON social_comentario_npc(denuncias) WHERE denuncias > 0`,
  // Referências do prompt dos NPCs (socialNpcJob, `referenciasDoPrompt`), que roda a cada lote de 25: sem
  // estes, o "já disse" e os ocultos varriam a tabela inteira por lote. Com eles, lê só as linhas pedidas.
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_npc ON social_comentario_npc(npc_id, libera_em_ms)`,
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_oculto ON social_comentario_npc(libera_em_ms) WHERE oculto = 1`,
  // Curtida do dono num comentário de NPC (spec §9): não conta para nada além do próprio comentário.
  `CREATE TABLE IF NOT EXISTS social_npc_curtida (
    comentario_id TEXT PRIMARY KEY,
    data_ms INTEGER NOT NULL DEFAULT 0
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_social_npc_post_artista ON social_npc_post(artista, gerado_em_ms DESC)`,
  // Escrita (Task 5): "próxima linha" = MAX(linha)+1 e a guarda contra duas gravações na mesma linha.
  `CREATE INDEX IF NOT EXISTS idx_social_post_linha ON social_post(linha)`,
  // Story vencido (cron): índice PARCIAL, só tem os stories; a busca não varre a tabela de posts.
  `CREATE INDEX IF NOT EXISTS idx_social_post_story ON social_post(data_ms) WHERE tipo = 'Instagram' AND subtipo = 'Story'`,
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
  `CREATE INDEX IF NOT EXISTS idx_social_perfil_linha ON social_perfil(linha)`,
  `CREATE INDEX IF NOT EXISTS idx_social_perfil_norm ON social_perfil(artista_norm, rede_norm)`,
  // Perfil do jogador numa rede (a curtida resolve artista + rede): cobre WHERE e ORDER BY de `perfilDoJogadorNaRede`.
  `CREATE INDEX IF NOT EXISTS idx_social_perfil_jogador ON social_perfil(telegram_id, rede_norm, linha)`,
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
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_linha ON social_comentario(linha)`,
  // Aba "Respostas" do perfil (Task 13): os comentários que um artista fez, do mais novo para o mais antigo.
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_autor ON social_comentario(autor, data_ms DESC)`,
  // Os 40 comentários de jogador mais novos (exemplos do prompt dos NPCs) sem varrer a tabela.
  `CREATE INDEX IF NOT EXISTS idx_social_comentario_data ON social_comentario(data_ms)`,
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
  // Marca que NUNCA é apagada (nem ao desfazer o repost): é a trava de "o contador do dono só cresce e não
  // se infla repostando/desfazendo" (artista+post) e de "prestígio no máximo 1 por jogador por post".
  `CREATE TABLE IF NOT EXISTS social_repost_marca (
    post_id TEXT NOT NULL,
    artista TEXT NOT NULL,
    rede TEXT NOT NULL,
    jogador_id TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (post_id, artista, rede)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_social_repost_marca_jogador ON social_repost_marca(post_id, jogador_id)`,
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
  `CREATE INDEX IF NOT EXISTS idx_social_news_linha ON social_news(linha)`,
  // Banners do Catálogo (SOCIAL_BANNERS, A:H). `ativo` = coluna D === "1"; `ordem` é o `Number(...) || 0` de hoje.
  // O índice cobre o filtro e a ordem da leitura (`ativo`, `ordem ASC`, `linha ASC`): a planilha ordena de forma
  // estável, então empate de `ordem` fica na ordem da aba.
  `CREATE TABLE IF NOT EXISTS social_banner (
    id TEXT PRIMARY KEY,
    imagem_url TEXT NOT NULL DEFAULT '',
    link_destino TEXT NOT NULL DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 0,
    ordem REAL NOT NULL DEFAULT 0,
    data TEXT NOT NULL DEFAULT '',
    telegram_id TEXT NOT NULL DEFAULT '',
    legenda TEXT NOT NULL DEFAULT '',
    linha INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_social_banner_ordem ON social_banner(ativo, ordem, linha)`,
  `CREATE INDEX IF NOT EXISTS idx_social_banner_linha ON social_banner(linha)`,
];

function db(): D1DatabaseLike {
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

const tabelasProntas = new WeakMap<object, Promise<void>>();

export function garantirTabelasSocial(): Promise<void> {
  const d = db();
  return garantirUmaVez(tabelasProntas, d, () =>
    d
      .batch(SOCIAL_CREATE_STATEMENTS.map((s) => d.prepare(s)))
      .then(() => garantirTabelasSeguidoresBase(d)));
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

// ------------------------------------------------------------ repostar e seguir (Task 11)

export interface PerfilDoAgente {
  artista: string;
  rede: string;
  telegram_id: string;
}

/** O perfil (artista + rede) em nome de quem se age, com o nome como está cadastrado. `null` = não existe. */
export async function perfilParaAgir(artista: string, rede: string): Promise<PerfilDoAgente | null> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare("SELECT artista, rede, telegram_id FROM social_perfil WHERE artista_norm = ? AND rede_norm = ? ORDER BY linha LIMIT 1")
    .bind(normalizeComparison(artista), normalizeComparison(rede))
    .all<PerfilDoAgente>();
  return r.results?.[0] ?? null;
}

/**
 * O perfil do JOGADOR (telegram_id = ele, nunca o de outro e nunca o de mídia) na rede dada, casando o `quem` que o
 * cliente manda (o @ do artista ativo, ou o nome dele quando não há @) com o handle ou o nome do perfil. O corpo só
 * escolhe entre os perfis do próprio jogador: quem o dono do perfil é vem da sessão. `null` = nenhum.
 */
export async function perfilDoJogadorNaRede(jogadorId: string, rede: string, quem: string): Promise<PerfilDoAgente | null> {
  const alvo = normalizeComparison(quem);
  if (!alvo || !jogadorId) return null;
  await garantirTabelasSocial();
  const r = await db()
    .prepare("SELECT artista, rede, handle, telegram_id FROM social_perfil WHERE telegram_id = ? AND rede_norm = ? ORDER BY linha")
    .bind(jogadorId, normalizeComparison(rede))
    .all<PerfilDoAgente & { handle: string }>();
  const achado = (r.results ?? []).find((p) => normalizeComparison(p.handle) === alvo || normalizeComparison(p.artista) === alvo);
  return achado ? { artista: achado.artista, rede: achado.rede, telegram_id: achado.telegram_id } : null;
}

export interface ResultadoRepost {
  reposts: number;
  repostou: boolean;
  post: PostParaAcao;
  /** Primeiro repost deste jogador neste post (a trava do prestígio: nunca volta a ser `true`). */
  primeiroDoJogador: boolean;
  /** Foi um repost novo (não um desfazer). */
  novo: boolean;
}

const ATIVIDADE_DO_POST =
  "UPDATE social_post SET ultima_atividade_ms = MAX(data_ms, COALESCE((SELECT MAX(data_ms) FROM social_repost WHERE post_id = ?), 0)) WHERE id = ?";

async function lerPostParaAcao(postId: string): Promise<PostParaAcao | null> {
  const r = await db()
    .prepare("SELECT id, linha, tipo, autor, texto, telegram_id, analytics_json FROM social_post WHERE id = ?")
    .bind(postId)
    .all<PostParaAcao>();
  return r.results?.[0] ?? null;
}

async function contarReposts(postId: string): Promise<number> {
  const r = await db().prepare("SELECT COUNT(*) AS n FROM social_repost WHERE post_id = ?").bind(postId).all<{ n: number }>();
  return r.results?.[0]?.n ?? 0;
}

/**
 * Repostar: o artista (numa rede) reposta um post UMA vez; o mesmo gesto de novo desfaz. Cada ação é UM
 * `d.batch`: a mudança + a atividade do post (`MAX(data_ms, maior repost restante)`: desfazer devolve a posição)
 * + o contador `reposts` do DONO do post (só na 1ª vez deste artista neste post: só cresce, não se infla repostando
 * e desfazendo). Não há item na fila da planilha: a planilha não tem coluna de repost (a tabela é só do D1).
 * `null` = o post não existe.
 */
export async function repostar(a: { postId: string; artista: string; rede: string; jogadorId: string }): Promise<ResultadoRepost | null> {
  await garantirTabelasSocial();
  const d = db();
  const post = await lerPostParaAcao(a.postId);
  if (!post) return null;
  const ja = await d
    .prepare("SELECT 1 AS x FROM social_repost WHERE post_id = ? AND artista = ? AND rede = ?")
    .bind(a.postId, a.artista, a.rede)
    .all<{ x: number }>();
  if (ja.results?.length) return desfazerRepost(a, post);
  const antes = await d
    .prepare("SELECT 1 AS x FROM social_repost_marca WHERE post_id = ? AND jogador_id = ? LIMIT 1")
    .bind(a.postId, a.jogadorId)
    .all<{ x: number }>();
  const marcaDoArtista = "NOT EXISTS (SELECT 1 FROM social_repost_marca WHERE post_id = ? AND artista = ? AND rede = ?)";
  await executarLote(d, [
    d
      .prepare("INSERT INTO social_repost (post_id, artista, rede, data_ms) VALUES (?, ?, ?, ?) ON CONFLICT(post_id, artista, rede) DO NOTHING")
      .bind(a.postId, a.artista, a.rede, Date.now()),
    d.prepare(ATIVIDADE_DO_POST).bind(a.postId, a.postId),
    // o contador sobe para o DONO do post (autor + rede dele), uma vez por artista+post; depois a marca
    ...subirContador(d, "reposts", { autor: post.autor, tipo: post.tipo }, marcaDoArtista, [a.postId, a.artista, a.rede]),
    d
      .prepare("INSERT INTO social_repost_marca (post_id, artista, rede, jogador_id) VALUES (?, ?, ?, ?) ON CONFLICT(post_id, artista, rede) DO NOTHING")
      .bind(a.postId, a.artista, a.rede, a.jogadorId),
  ]);
  return { reposts: await contarReposts(a.postId), repostou: true, post, primeiroDoJogador: !antes.results?.length, novo: true };
}

/** Tira o repost do artista e devolve o post à posição da atividade anterior. A marca e o contador não voltam atrás. */
export async function desfazerRepost(a: { postId: string; artista: string; rede: string }, postJaLido?: PostParaAcao): Promise<ResultadoRepost | null> {
  await garantirTabelasSocial();
  const d = db();
  const post = postJaLido ?? (await lerPostParaAcao(a.postId));
  if (!post) return null;
  await executarLote(d, [
    d.prepare("DELETE FROM social_repost WHERE post_id = ? AND artista = ? AND rede = ?").bind(a.postId, a.artista, a.rede),
    d.prepare(ATIVIDADE_DO_POST).bind(a.postId, a.postId),
  ]);
  return { reposts: await contarReposts(a.postId), repostou: false, post, primeiroDoJogador: false, novo: false };
}

/** Seguir é salvo (antes era só visual). `social_segue` alimenta o `segue_real` dos perfis. */
export async function seguir(a: { artista: string; rede: string; artistaSeguido: string }): Promise<{ seguindo: boolean }> {
  await garantirTabelasSocial();
  const d = db();
  await d
    .prepare("INSERT INTO social_segue (artista, rede, artista_seguido, data_ms) VALUES (?, ?, ?, ?) ON CONFLICT(artista, rede, artista_seguido) DO NOTHING")
    .bind(a.artista, a.rede, a.artistaSeguido, Date.now())
    .run();
  return { seguindo: true };
}

export async function deixarDeSeguir(a: { artista: string; rede: string; artistaSeguido: string }): Promise<{ seguindo: boolean }> {
  await garantirTabelasSocial();
  await db().prepare("DELETE FROM social_segue WHERE artista = ? AND rede = ? AND artista_seguido = ?").bind(a.artista, a.rede, a.artistaSeguido).run();
  return { seguindo: false };
}

/** Quem este artista segue (em qualquer rede dele): pares `{ rede, seguido }`, nomes já normalizados. Uma consulta pela chave primária. */
export async function listarSeguidos(artista: string): Promise<{ rede: string; seguido: string }[]> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare("SELECT rede, artista_seguido AS seguido FROM social_segue WHERE artista = ? ORDER BY rede, artista_seguido")
    .bind(normalizeComparison(artista))
    .all<{ rede: string; seguido: string }>();
  return r.results ?? [];
}

export async function jaSegue(a: { artista: string; rede: string; artistaSeguido: string }): Promise<boolean> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare("SELECT 1 AS x FROM social_segue WHERE artista = ? AND rede = ? AND artista_seguido = ?")
    .bind(a.artista, a.rede, a.artistaSeguido)
    .all<{ x: number }>();
  return !!r.results?.length;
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

// ----------------------------------------------------------------- banners

export interface BannerSocialD1 {
  id: string;
  imagem_url: string;
  link_destino: string;
  ativo: boolean;
  ordem: number;
  data: string;
  telegram_id: string;
  legenda: string;
  linha: number;
}

/** A:H da aba SOCIAL_BANNERS, lidos como o leitor de hoje (`ativo` só com "1"; `ordem` torta vira 0). */
export function daLinhaDoBanner(r: string[], linha: number): BannerSocialD1 {
  return {
    id: col(r, 0),
    imagem_url: col(r, 1),
    link_destino: col(r, 2),
    ativo: col(r, 3) === "1",
    ordem: Number(col(r, 4)) || 0,
    data: col(r, 5),
    telegram_id: col(r, 6),
    legenda: col(r, 7),
    linha,
  };
}

export function statementGravarBanner(d: D1DatabaseLike, b: BannerSocialD1): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO social_banner (id, imagem_url, link_destino, ativo, ordem, data, telegram_id, legenda, linha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         imagem_url = excluded.imagem_url, link_destino = excluded.link_destino, ativo = excluded.ativo,
         ordem = excluded.ordem, data = excluded.data, telegram_id = excluded.telegram_id,
         legenda = excluded.legenda, linha = excluded.linha`,
    )
    .bind(b.id, b.imagem_url, b.link_destino, b.ativo ? 1 : 0, b.ordem, b.data, b.telegram_id, b.legenda, b.linha);
}

/** As 8 células de A:H, como a planilha as guarda. */
export function celulasDoBanner(b: BannerSocialD1): string[] {
  return [b.id, b.imagem_url, b.link_destino, b.ativo ? "1" : "", String(b.ordem), b.data, b.telegram_id, b.legenda];
}

// ------------------------------------------------------------- migração

export const SOCIAL_ABA = "Social";
/** Marca (na própria tabela de estados) de que a ÚLTIMA migração conferiu: "on" = conferida. */
const SOCIAL_MARCA_MIGRACAO = "Social#migracao";

export interface ContagensSocial {
  posts: number;
  comentarios: number;
  perfis: number;
  news: number;
  banners: number;
  curtidas: number;
  totalLikes: number;
}

export interface ResultadoMigracaoSocial extends ContagensSocial {
  noD1: ContagensSocial;
  /** Número (1-based) da linha de SOCIAL_POSTS que ficou de fora: sem id na coluna A (órfã ou deslocada). */
  ignoradas: number[];
  /** Linhas repetidas (mesma chave) que o D1 guarda uma vez só: fazem a conferência reprovar. */
  duplicadas: { posts: number[]; perfis: number[]; news: number[]; banners: number[] };
  conferido: boolean;
}

export interface AbasSocial {
  posts: string[][];
  comentarios: string[][];
  perfis: string[][];
  news: string[][];
  /** SOCIAL_BANNERS (com o cabeçalho na linha 1). Opcional: quem não passa = aba vazia. */
  banners?: string[][];
}

const temConteudo = (r: string[] | undefined): boolean => !!r && r.some((c) => normalizeText(c));

/** `analytics.likes` como o leitor de hoje (`parseAnalytics`): número ou 0. */
function likesDe(raw: string): number {
  try {
    return Number(JSON.parse(raw || "{}").likes) || 0;
  } catch {
    return 0;
  }
}

interface AbasAnalisadas {
  posts: PostSocialD1[];
  comentarios: ComentarioSocialD1[];
  perfis: PerfilSocialD1[];
  news: NewsSocialD1[];
  banners: BannerSocialD1[];
  curtidas: { post_id: string; jogador_id: string }[];
  ignoradas: number[];
  duplicadas: { posts: number[]; perfis: number[]; news: number[]; banners: number[] };
}

/**
 * Lê as 4 abas (cada uma COM o cabeçalho na linha 1) do jeito que os leitores de
 * hoje leem: só entra o que eles devolvem.
 */
export function analisarAbasSocial(abas: AbasSocial): AbasAnalisadas {
  const posts: PostSocialD1[] = [];
  const ignoradas: number[] = [];
  const duplicadas = { posts: [] as number[], perfis: [] as number[], news: [] as number[], banners: [] as number[] };
  const idsPosts = new Set<string>();
  (abas.posts ?? []).slice(1).forEach((r, i) => {
    if (!temConteudo(r)) return; // linha em branco: o leitor de hoje também a descarta
    const linha = i + 2;
    const p = daLinhaDoPost(r, linha);
    if (!p.id) return void ignoradas.push(linha); // órfã ou deslocada: o leitor de hoje a descarta
    if (idsPosts.has(p.id)) duplicadas.posts.push(linha);
    idsPosts.add(p.id);
    posts.push(p);
  });
  const comentarios: ComentarioSocialD1[] = [];
  (abas.comentarios ?? []).slice(1).forEach((r, i) => {
    const c = daLinhaDoComentario(r ?? [], i + 2);
    if (c.post_id) comentarios.push(c);
  });
  const perfis: PerfilSocialD1[] = [];
  const chavesPerfis = new Set<string>();
  (abas.perfis ?? []).slice(1).forEach((r, i) => {
    if (!temConteudo(r)) return;
    const p = daLinhaDoPerfil(r, i + 2);
    const chave = JSON.stringify([p.artista, p.rede]);
    if (chavesPerfis.has(chave)) duplicadas.perfis.push(p.linha);
    chavesPerfis.add(chave);
    perfis.push(p);
  });
  const news: NewsSocialD1[] = [];
  const idsNews = new Set<string>();
  (abas.news ?? []).slice(1).forEach((r, i) => {
    if (!temConteudo(r)) return;
    const n = daLinhaDaNews(r, i + 2);
    if (!n.id) return;
    if (idsNews.has(n.id)) duplicadas.news.push(n.linha);
    idsNews.add(n.id);
    news.push(n);
  });
  const banners: BannerSocialD1[] = [];
  const idsBanners = new Set<string>();
  (abas.banners ?? []).slice(1).forEach((r, i) => {
    if (!temConteudo(r)) return;
    const b = daLinhaDoBanner(r, i + 2);
    if (!b.id) return void ignoradas.push(b.linha); // sem id (banner apagado): o leitor de hoje também o descarta
    if (idsBanners.has(b.id)) duplicadas.banners.push(b.linha);
    idsBanners.add(b.id);
    banners.push(b);
  });
  const curtidas = posts.flatMap((p) => curtidasAntigas(p.analytics_json, p.id));
  return { posts, comentarios, perfis, news, banners, curtidas, ignoradas, duplicadas };
}

/** As contagens que o D1 tem hoje (a conferência compara com as da aba). */
export async function contagensSocialNoD1(): Promise<ContagensSocial> {
  await garantirTabelasSocial();
  const d = db();
  const um = async (sql: string): Promise<number> => {
    const r = await d.prepare(sql).all<{ n: number | null }>();
    return Number(r.results?.[0]?.n ?? 0);
  };
  const [posts, comentarios, perfis, news, banners, curtidas, totalLikes] = await Promise.all([
    um("SELECT COUNT(*) AS n FROM social_post"),
    um("SELECT COUNT(*) AS n FROM social_comentario"),
    um("SELECT COUNT(*) AS n FROM social_perfil"),
    um("SELECT COUNT(*) AS n FROM social_news"),
    um("SELECT COUNT(*) AS n FROM social_banner"),
    // só as curtidas "antigas" (sem artista): as novas (Task 5) não existem na aba
    um("SELECT COUNT(*) AS n FROM social_curtida WHERE artista = ''"),
    um(
      `SELECT SUM(CASE WHEN json_valid(analytics_json) THEN COALESCE(CAST(json_extract(analytics_json, '$.likes') AS REAL), 0) ELSE 0 END) AS n FROM social_post`,
    ),
  ]);
  return { posts, comentarios, perfis, news, banners, curtidas, totalLikes };
}

/** Totais de `social_contador` (para o `status` do admin). */
export async function contagemContadores(): Promise<{ perfis: number; posts: number; curtidas: number; comentarios: number; reposts: number }> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare(
      "SELECT COUNT(*) AS perfis, COALESCE(SUM(posts),0) AS posts, COALESCE(SUM(curtidas),0) AS curtidas, COALESCE(SUM(comentarios),0) AS comentarios, COALESCE(SUM(reposts),0) AS reposts FROM social_contador",
    )
    .all<{ perfis: number; posts: number; curtidas: number; comentarios: number; reposts: number }>();
  const l = r.results?.[0];
  return {
    perfis: Number(l?.perfis ?? 0), posts: Number(l?.posts ?? 0), curtidas: Number(l?.curtidas ?? 0),
    comentarios: Number(l?.comentarios ?? 0), reposts: Number(l?.reposts ?? 0),
  };
}

/** As contagens que a aba tem (pelo que os leitores de hoje devolvem). */
export function contagensDasAbas(abas: AbasSocial): ContagensSocial {
  const a = analisarAbasSocial(abas);
  return {
    posts: a.posts.length,
    comentarios: a.comentarios.length,
    perfis: a.perfis.length,
    news: a.news.length,
    banners: a.banners.length,
    curtidas: a.curtidas.length,
    totalLikes: a.posts.reduce((t, p) => t + likesDe(p.analytics_json), 0),
  };
}

const iguais = (a: ContagensSocial, b: ContagensSocial): boolean =>
  a.posts === b.posts &&
  a.comentarios === b.comentarios &&
  a.perfis === b.perfis &&
  a.news === b.news &&
  a.banners === b.banners &&
  a.curtidas === b.curtidas &&
  a.totalLikes === b.totalLikes;

async function gravarEmLotes(d: D1DatabaseLike, statements: D1PreparedStatement[]): Promise<void> {
  for (let i = 0; i < statements.length; i += 100) await d.batch(statements.slice(i, i + 100));
}

/**
 * Carga única da história inteira das 4 abas (cada uma com o cabeçalho na linha 1)
 * e conferência de contagem. `conferido: false` significa NÃO LIGUE a leitura pelo D1.
 * Idempotente (upsert). NÃO mexe em `social_contador` (o admin monta pelo `.../contadores`).
 */
export async function migrarSocialDasAbas(abas: AbasSocial): Promise<ResultadoMigracaoSocial> {
  await garantirTabelasSocial();
  const d = db();
  const a = analisarAbasSocial(abas);
  await gravarEmLotes(d, a.posts.map((p) => statementGravarPost(d, p)));
  await gravarEmLotes(d, a.comentarios.map((c) => statementGravarComentario(d, c)));
  await gravarEmLotes(d, a.perfis.map((p) => statementGravarPerfil(d, p)));
  await gravarEmLotes(d, a.news.map((n) => statementGravarNews(d, n)));
  await gravarEmLotes(d, a.banners.map((b) => statementGravarBanner(d, b)));
  await gravarEmLotes(
    d,
    a.curtidas.map((c) =>
      d
        .prepare("INSERT OR IGNORE INTO social_curtida (post_id, jogador_id, artista, rede, data_ms) VALUES (?, ?, '', '', 0)")
        .bind(c.post_id, c.jogador_id),
    ),
  );
  const daAba = contagensDasAbas(abas);
  const noD1 = await contagensSocialNoD1();
  const conferido = iguais(daAba, noD1);
  await definirEstadoAba(SOCIAL_MARCA_MIGRACAO, conferido ? "on" : "off");
  return { ...daAba, noD1, ignoradas: a.ignoradas, duplicadas: a.duplicadas, conferido };
}

// ----------------------------------------------------------- liga/desliga

const CACHE_ESTADO_MS = 30_000;
let estadoCache: { ligada: boolean; ate: number } | null = null;

export function estadoSocial(): Promise<EstadoAba> {
  return estadoAbaSemCache(SOCIAL_ABA);
}

/** A leitura do Social já vem do D1? Cache de 30 s por isolate. */
export async function leituraSocialNoD1(): Promise<boolean> {
  if (estadoCache && estadoCache.ate > Date.now()) return estadoCache.ligada;
  try {
    if (!getCatalogoDb()) return false;
    const ligada = (await estadoSocial()) === "on";
    estadoCache = { ligada, ate: Date.now() + CACHE_ESTADO_MS };
    return ligada;
  } catch (err) {
    console.warn("[socialDbService] Falha ao ler o estado do Social no D1 (segue na planilha):", err);
    return estadoCache?.ligada ?? false;
  }
}

/** Liga só depois de uma migração conferida; desligar vale sempre. */
export async function definirLeituraSocialNoD1(ligada: boolean): Promise<void> {
  await garantirTabelasSocial();
  if (ligada && (await estadoAbaSemCache(SOCIAL_MARCA_MIGRACAO)) !== "on") {
    throw new Error("Recusado: a última migração do Social não ficou conferida. Rode 'migrar' de novo.");
  }
  await definirEstadoAba(SOCIAL_ABA, ligada ? "on" : "off");
  estadoCache = { ligada, ate: Date.now() + CACHE_ESTADO_MS };
}

/** Só para teste: zera os memos por isolate. */
export function _zerarCacheSocialParaTeste(): void {
  estadoCache = null;
  temLinha.clear();
  limparCacheEstado();
}

// ------------------------------------------------- leitores das colunas JSON
// (movidos de socialController.ts: a leitura do D1 e a da planilha usam os mesmos)

export interface AnalyticsJson {
  likes: number;
  comments: number;
  shares: number;
  likedBy?: string[];
}

export function parseAnalytics(raw: string): AnalyticsJson {
  try {
    const parsed = JSON.parse(raw || "{}");
    return {
      likes: Number(parsed.likes) || 0,
      comments: Number(parsed.comments) || 0,
      shares: Number(parsed.shares) || 0,
      likedBy: Array.isArray(parsed.likedBy) ? parsed.likedBy.map((x: unknown) => String(x)) : undefined,
    };
  } catch {
    return { likes: 0, comments: 0, shares: 0 };
  }
}

export interface PostMaterial {
  tipo: "musica" | "album";
  titulo: string;
  artista: string;
  capaUrl?: string;
  topicId: string;
}

export function parseMaterial(raw: string): PostMaterial | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.titulo || !parsed.topicId) return undefined;
    return {
      tipo: parsed.tipo === "album" ? "album" : "musica",
      titulo: String(parsed.titulo),
      artista: String(parsed.artista || ""),
      capaUrl: parsed.capaUrl ? String(parsed.capaUrl) : undefined,
      topicId: String(parsed.topicId),
    };
  } catch {
    return undefined;
  }
}

export interface PostAudio {
  titulo: string;
  artista: string;
  url: string;
  topicId: string;
  startSec: number;
  durationSec: number;
}

export function parseExtraMedia(raw: string): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const urls = parsed.map((x) => String(x)).filter(Boolean);
    return urls.length ? urls : undefined;
  } catch {
    return undefined;
  }
}

export function parseAudio(raw: string): PostAudio | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.url) return undefined;
    return {
      titulo: String(parsed.titulo || ""),
      artista: String(parsed.artista || ""),
      url: String(parsed.url),
      topicId: String(parsed.topicId || ""),
      startSec: Number(parsed.startSec) || 0,
      durationSec: Math.min(10, Number(parsed.durationSec) || 10),
    };
  } catch {
    return undefined;
  }
}


// ----------------------------------------------------------------- leitura

/** O objeto de post que a API devolve hoje (mesmos nomes e MESMA ordem de chaves). */
export interface PostSocialApi {
  id: string;
  tipo: string;
  subtipo: string | undefined;
  autor: string;
  handle: string | undefined;
  avatar: string | undefined;
  texto: string;
  media_url: string | undefined;
  analytics: AnalyticsJson;
  data: string;
  telegram_id: string | undefined;
  media_tipo: string | undefined;
  material: PostMaterial | undefined;
  extra_media: string[] | undefined;
  audio: PostAudio | undefined;
  /** Só existe quando há repost (sem repost o JSON é o mesmo da E1). Mais recente primeiro. */
  reposts?: { artista: string; rede: string; data_ms: number }[];
  /** Meta de curtidas/comentários de NPC (só quando o post pediu). O visível é calculado no cliente. */
  npc?: { modo: ModoNpc; curtidasTotal: number; comentariosTotal: number; geradoEmMs: number; artista?: string; liberacoes?: number[] };
}

export interface ComentarioSocialApi {
  autor: string;
  texto: string;
  data: string;
  telegram_id: string | undefined;
  /** Linha da aba (só comentário de jogador; é por ela que se edita). */
  rowIndex?: number;
  /** Id do comentário (jogador "c-N", NPC "<post>:npc:..."); `respA` aponta para o comentário respondido. */
  id?: string;
  // Só nos comentários de NPC (perfis inventados):
  avatar?: string;
  npc?: { id: string; handle: string; foto: string; bio: string };
  respA?: string;
  /** Curtidas de NPC já visíveis (a curtida do dono vem à parte, em `curtido`). */
  curtidasNpc?: number;
  curtido?: boolean;
  liberaEmMs?: number;
}

export interface PerfilSocialApi {
  artista: string;
  rede: string;
  handle: string;
  bio: string;
  avatar_url: string;
  avatar: string;
  foto: string;
  telegramId: string;
  seguidores: number;
  seguindo: number;
}

export interface NewsSocialApi {
  id: string;
  titulo: string;
  conteudo: string;
  imagem: string;
  autor: string;
  data: string;
  telegramId: string;
  origemTipo: string | undefined;
  origemId: string | undefined;
  origemShow: string | undefined;
}

// Tabela vazia = ninguém migrou ainda (ou a aba está vazia): quem chama volta para a
// planilha em vez de mostrar um Social vazio. Memo por isolate: uma vez com linha,
// nunca volta a ficar vazia (nada apaga linha), então custa 1 consulta por tabela.
const temLinha = new Set<string>();

/** `true` se a tabela ainda não tem NENHUMA linha (=> cair na planilha). */
export async function tabelaSocialVazia(tabela: "social_post" | "social_comentario" | "social_perfil" | "social_news"): Promise<boolean> {
  if (temLinha.has(tabela)) return false;
  const r = await db().prepare(`SELECT 1 AS tem FROM ${tabela} LIMIT 1`).all<{ tem: number }>();
  if (!r.results?.length) return true;
  temLinha.add(tabela);
  return false;
}

interface LinhaPostD1 {
  id: string; tipo: string; subtipo: string; autor: string; autor_norm: string; texto: string;
  media_url: string; analytics_json: string; data: string; telegram_id: string; media_tipo: string;
  material_json: string; extra_media_json: string; audio_json: string; ultima_atividade_ms: number; data_ms: number; linha: number;
  reposts_json?: string | null;
  npc_json?: string | null;
  trancado?: number | null;
}

const COLUNAS_POST =
  "linha, id, tipo, subtipo, autor, autor_norm, texto, media_url, analytics_json, data, telegram_id, media_tipo, material_json, extra_media_json, audio_json, ultima_atividade_ms, data_ms";

/** Os reposts do post como JSON (uma subconsulta pela chave primária: 1 pedido só, sem leitura a mais por post). */
const REPOSTS_DO_POST =
  "(SELECT json_group_array(json_object('artista', r.artista, 'rede', r.rede, 'data_ms', r.data_ms)) FROM (SELECT artista, rede, data_ms FROM social_repost WHERE post_id = social_post.id ORDER BY data_ms DESC) r) AS reposts_json";

/** A meta de NPC do post por subconsulta na chave primária (como os reposts: nenhum pedido a mais). */
const NPC_DO_POST =
  "(SELECT json_object('modo', n.modo, 'curtidasTotal', n.curtidas_total, 'comentariosTotal', n.comentarios_total, 'geradoEmMs', n.gerado_em_ms, 'artista', n.artista, 'liberacoes', json((SELECT a.liberacoes FROM social_npc_agenda a WHERE a.post_id = n.post_id))) FROM social_npc_post n WHERE n.post_id = social_post.id) AS npc_json";

/** 0/1: o post está trancado para comentários (chave primária, como as subconsultas acima). */
const TRANCADO_DO_POST = "EXISTS(SELECT 1 FROM social_post_trava t WHERE t.post_id = social_post.id) AS trancado";

/** Uma consulta pela chave primária, para recusar o comentário antes de gravar. */
export async function postEstaTrancado(postId: string): Promise<boolean> {
  await garantirTabelasSocial();
  const r = await db().prepare("SELECT 1 AS tem FROM social_post_trava WHERE post_id = ?").bind(postId).all<{ tem: number }>();
  return !!r.results?.length;
}

function parseNpc(raw: string | null | undefined): PostSocialApi["npc"] {
  if (!raw) return undefined;
  try {
    const v = JSON.parse(raw);
    if (!v || !["fa", "fa_hater", "nenhum", "trancado"].includes(v.modo)) return undefined;
    return {
      modo: v.modo,
      curtidasTotal: Number(v.curtidasTotal) || 0,
      comentariosTotal: Number(v.comentariosTotal) || 0,
      geradoEmMs: Number(v.geradoEmMs) || 0,
      artista: String(v.artista ?? ""),
      ...(Array.isArray(v.liberacoes) ? { liberacoes: v.liberacoes.filter((t: unknown): t is number => typeof t === "number") } : {}),
    };
  } catch {
    return undefined;
  }
}

function parseReposts(raw: string | null | undefined): { artista: string; rede: string; data_ms: number }[] | undefined {
  if (!raw || raw === "[]") return undefined;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) && v.length ? v : undefined;
  } catch {
    return undefined;
  }
}

const chavePerfil = (artista: string, rede: string): string => `${normalizeComparison(artista)}\u0000${normalizeComparison(rede)}`;

/**
 * As colunas de perfil que um post precisa: só o @ e a fotinha. `linha` entra
 * para desempatar ("o primeiro da aba ganha"), não vai para a resposta.
 */
const SQL_PERFIS_PARA_POSTS = "SELECT artista_norm, rede_norm, handle, avatar_url, linha FROM social_perfil";

interface LinhaPerfilDePost {
  artista_norm: string;
  rede_norm: string;
  handle: string;
  avatar_url: string;
  linha?: number;
}

/**
 * Quantos autores por consulta. O D1 aceita até 100 parâmetros por consulta e
 * uma página traz no máximo 100 posts, então 50 cabe com folga e nunca estoura.
 */
const AUTORES_POR_CONSULTA = 50;

/**
 * Os perfis dos autores DESTA página, em vez da tabela inteira.
 *
 * Por que existe (30/12/2026): o feed já paginava os posts (20 por página), mas
 * cada página relia todos os perfis de todos os artistas só para pôr o @ e a
 * fotinha em uns poucos autores — cinco rolagens, cinco cópias da tabela. No
 * plano gratuito a conta do D1 é por LINHA LIDA, e era aí que o Social pesava.
 *
 * O filtro só economiza de verdade por causa de
 * `idx_social_perfil_norm(artista_norm, rede_norm)`: sem índice, filtrar lê a
 * tabela toda do mesmo jeito e a economia seria imaginária (é o erro que já
 * custou três estouros de teto — ver o CLAUDE.md, "Ler o D1 custa LINHA"). A
 * catraca que prova a busca pelo índice está em
 * `scripts/social-perfis-da-pagina.test.ts`.
 *
 * A resposta não muda em nada: o jogador continua vendo @ e fotinha em todo
 * post, inclusive de artista com um post só e de autor que aparece pela
 * primeira vez numa página lá na frente.
 */
async function lerPerfisDosAutores(d: D1DatabaseLike, linhas: LinhaPostD1[]): Promise<LinhaPerfilDePost[]> {
  const autores = [...new Set(linhas.map((r) => normalizeComparison(r.autor)).filter(Boolean))];
  if (autores.length === 0) return []; // página vazia: nenhuma consulta de perfil
  const paginas: Promise<{ results?: LinhaPerfilDePost[] }>[] = [];
  for (let i = 0; i < autores.length; i += AUTORES_POR_CONSULTA) {
    const lote = autores.slice(i, i + AUTORES_POR_CONSULTA);
    paginas.push(
      d
        .prepare(`${SQL_PERFIS_PARA_POSTS} WHERE artista_norm IN (${lote.map(() => "?").join(",")}) ORDER BY linha`)
        .bind(...lote)
        .all<LinhaPerfilDePost>(),
    );
  }
  const todas = (await Promise.all(paginas)).flatMap((r) => r.results ?? []);
  // Reordena por linha depois de juntar os lotes, para "o primeiro da aba ganha"
  // continuar valendo igual à leitura única de antes.
  return todas.sort((a, b) => (a.linha ?? 0) - (b.linha ?? 0));
}

/** Opções de leitura de posts (as mesmas de `lerPostsDoD1`). */
export interface OpcoesLerPosts {
  limite?: number; cursor?: string | null; autor?: string; rede?: string; ordem?: "atividade" | "data";
  subtipo?: string; id?: string; desde?: number;
  /** Vários posts pela chave primária (aba Curtidas do perfil): até 100 ids. */
  ids?: string[];
  /** Várias redes de uma vez (Explorar). Com 2 ou mais vira um ramo por rede em `UNION ALL`. */
  redes?: string[];
  /** Exclui este subtipo (ex.: "Story"), sem diferenciar caixa. */
  semSubtipo?: string;
  /** Só posts com `media_url` preenchido. */
  comMidia?: boolean;
  /** Não lê `social_perfil`: `handle`/`avatar` saem `undefined` (o cliente preenche). */
  semPerfis?: boolean;
}

const MAX_REDES = 4;
/** Tira repetida sem olhar maiúscula/minúscula, guardando a primeira grafia que veio. */
function semRepetir(lista: string[]): string[] {
  const vistos = new Set<string>();
  return lista.filter((r) => {
    const k = r.toLowerCase();
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/**
 * Monta o SQL de posts. Sem `redes` (ou com uma só) a forma é a de sempre, byte a byte.
 * Com 2+ redes: um ramo por rede com `lower(tipo) = lower(?)`, cada um com seu `ORDER BY ... LIMIT n+1`,
 * unidos por `UNION ALL` e reordenados por fora. NUNCA `lower(tipo) IN (...)`: isso cega
 * `idx_social_post_rede_data` e lê ~10x mais linhas (798 contra 74 por página de 30, medido no D1 real).
 * O filtro de `cursor` entra DENTRO de cada ramo, senão o LIMIT interno corta antes do cursor.
 */
export function montarSqlPosts(opts: OpcoesLerPosts = {}): { sql: string; args: (string | number)[] } {
  const colunaOrdem = opts.ordem === "atividade" ? "ultima_atividade_ms" : "data_ms";
  // Cada rede vira um ramo de UNION ALL, e `redes` chega da querystring pública. Repetida
  // devolveria o mesmo post uma vez por ramo (e o cursor pularia posts que ninguém viu); uma lista
  // longa viraria uma consulta de N ramos na rota cujo projeto inteiro é orçamento de leitura.
  // Achado da revisão de 14/12. O app tem três redes.
  const redes = semRepetir((opts.redes ?? []).map((r) => normalizeText(r)).filter(Boolean)).slice(0, MAX_REDES);
  const ramos = redes.length >= 2;
  const onde: string[] = [];
  const args: (string | number)[] = [];
  if (opts.autor) {
    onde.push("autor_norm = ?");
    args.push(normalizeComparison(opts.autor));
  }
  const redeUnica = opts.rede || (redes.length === 1 ? redes[0] : "");
  if (redeUnica) {
    onde.push("lower(tipo) = lower(?)"); // o que idx_social_post_rede_* cobrem
    args.push(normalizeText(redeUnica));
  }
  if (opts.subtipo) {
    onde.push("lower(subtipo) = lower(?)");
    args.push(normalizeText(opts.subtipo));
  }
  if (opts.semSubtipo) {
    onde.push("lower(coalesce(subtipo,'')) <> lower(?)");
    args.push(normalizeText(opts.semSubtipo));
  }
  if (opts.comMidia) onde.push("coalesce(media_url,'') <> ''");
  if (opts.id) {
    onde.push("id = ?");
    args.push(opts.id);
  }
  if (opts.ids) {
    // Lista vazia quer dizer "nenhum id", não "sem filtro": sem o `1 = 0` a consulta varreria
    // social_post inteira (achado da revisão de 14/12). O `lerPostsDoD1` já atalha antes,
    // mas `montarSqlPosts` é exportado e usado direto pelas catracas.
    if (!opts.ids.length) onde.push("1 = 0");
    else {
      onde.push(`id IN (${opts.ids.map(() => "?").join(", ")})`);
      args.push(...opts.ids);
    }
  }
  if (opts.desde) {
    onde.push("data_ms >= ?");
    args.push(opts.desde);
  }
  if (opts.cursor) {
    const k = opts.cursor.indexOf(":");
    const ms = Number(opts.cursor.slice(0, k));
    const linhaCursor = Number(opts.cursor.slice(k + 1));
    if (k > 0 && Number.isFinite(ms) && Number.isFinite(linhaCursor)) {
      onde.push(`(${colunaOrdem} < ? OR (${colunaOrdem} = ? AND linha > ?))`);
      args.push(ms, ms, linhaCursor);
    }
  }
  const limite = opts.limite && opts.limite > 0 ? Math.floor(opts.limite) : 0;
  // Desempate por `linha ASC` (NÃO por id): o `sort` do controller de hoje é estável (ES2019),
  // então dois posts com a mesma data ficam na ordem da planilha, crescente. Com `id` eles
  // trocariam de lugar e a resposta deixaria de ser idêntica. Não "arrume" isto.
  const ordem = ` ORDER BY ${colunaOrdem} DESC, linha ASC` + (limite ? ` LIMIT ${limite + 1}` : "");
  if (!ramos) {
    const sql =
      `SELECT ${COLUNAS_POST}, ${REPOSTS_DO_POST}, ${NPC_DO_POST}, ${TRANCADO_DO_POST} FROM social_post` +
      (onde.length ? ` WHERE ${onde.join(" AND ")}` : "") +
      ordem;
    return { sql, args };
  }
  const ramo = `SELECT * FROM (SELECT ${COLUNAS_POST}, ${REPOSTS_DO_POST}, ${NPC_DO_POST}, ${TRANCADO_DO_POST} FROM social_post WHERE lower(tipo) = lower(?)${onde.map((c) => ` AND ${c}`).join("")}${ordem})`;
  const argsRamos: (string | number)[] = [];
  for (const r of redes) argsRamos.push(r, ...args);
  return { sql: redes.map(() => ramo).join(" UNION ALL ") + ordem, args: argsRamos };
}

/**
 * Posts na ordem pedida (mais recente primeiro). Sem `limite` devolve todos (é o que a
 * tela de hoje consome). `cursor` é o "<ms>:<linha>" do último item da página anterior.
 * `handle` e `avatar` vêm do PRIMEIRO perfil casado por autor + tipo, como hoje; sem
 * perfil ficam `undefined` (somem do JSON).
 */
export async function lerPostsDoD1(
  opts: OpcoesLerPosts = {},
): Promise<{ itens: PostSocialApi[]; proximoCursor: string | null }> {
  await garantirTabelasSocial();
  if (opts.ids && opts.ids.length === 0) return { itens: [], proximoCursor: null };
  const limite = opts.limite && opts.limite > 0 ? Math.floor(opts.limite) : 0;
  const { sql, args } = montarSqlPosts(opts);
  const d = db();
  // Sem limite (caminho de admin e leituras legadas) a lista inteira de perfis
  // sai em paralelo, como sempre saiu: essa consulta já lê a tabela de posts
  // toda, então nada a economizar, e tirar o paralelismo só a deixaria mais
  // lenta. Com limite (toda página de jogador) os perfis vêm DEPOIS, porque aí
  // só se busca os dos autores que a página devolveu.
  const perfisTodosPromessa =
    opts.semPerfis || limite ? null : d.prepare(SQL_PERFIS_PARA_POSTS + " ORDER BY linha").all<LinhaPerfilDePost>();
  const postsR = await d.prepare(sql).bind(...args).all<LinhaPostD1>();
  let linhas = postsR.results ?? [];
  let proximoCursor: string | null = null;
  if (limite && linhas.length > limite) {
    linhas = linhas.slice(0, limite);
    const u = linhas[linhas.length - 1];
    proximoCursor = `${opts.ordem === "atividade" ? u.ultima_atividade_ms : u.data_ms}:${u.linha}`;
  }
  const perfisR = perfisTodosPromessa
    ? await perfisTodosPromessa
    : { results: opts.semPerfis ? [] : await lerPerfisDosAutores(d, linhas) };
  const perfis = new Map<string, { handle: string; avatar_url: string }>();
  for (const p of perfisR.results ?? []) {
    const k = `${p.artista_norm}\u0000${p.rede_norm}`;
    if (!perfis.has(k)) perfis.set(k, p); // o primeiro da aba ganha, como o `find` de hoje
  }
  const itens = linhas.map((r): PostSocialApi => {
    const perfil = perfis.get(chavePerfil(r.autor, r.tipo));
    return {
      id: r.id,
      tipo: r.tipo,
      subtipo: r.subtipo || undefined,
      autor: r.autor,
      handle: perfil ? perfil.handle : undefined,
      avatar: perfil ? perfil.avatar_url : undefined,
      texto: r.texto,
      media_url: r.media_url || undefined,
      analytics: parseAnalytics(r.analytics_json),
      data: r.data,
      telegram_id: r.telegram_id || undefined,
      media_tipo: r.media_tipo || undefined,
      material: parseMaterial(r.material_json),
      extra_media: parseExtraMedia(r.extra_media_json),
      audio: parseAudio(r.audio_json),
      ...(parseReposts(r.reposts_json) ? { reposts: parseReposts(r.reposts_json) } : {}),
      ...(parseNpc(r.npc_json) ? { npc: parseNpc(r.npc_json) } : {}),
      ...(r.trancado ? { trancado: true } : {}),
    };
  });
  return { itens, proximoCursor };
}

/**
 * Regrava a agenda dos posts de NPC que casam com `onde` (condição sobre `social_npc_post n`) a partir do que
 * a lista mostra: comentários não ocultos de NPC ativo. Vai no mesmo batch de quem muda um dos dois.
 */
export function gravarAgendaNpc(d: D1DatabaseLike, onde: string, ...args: (string | number)[]): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO social_npc_agenda (post_id, liberacoes)
       SELECT n.post_id, (SELECT json_group_array(c.libera_em_ms) FROM social_comentario_npc c
                            JOIN npc_perfil p ON p.id = c.npc_id AND p.ativo = 1
                           WHERE c.post_id = n.post_id AND c.oculto = 0)
         FROM social_npc_post n WHERE ${onde}
       ON CONFLICT(post_id) DO UPDATE SET liberacoes = excluded.liberacoes`,
    )
    .bind(...args);
}

/**
 * Copia (ou atualiza) comentários de NPC em \`npc_historico\`, com o contexto do post e da relação do NPC
 * com o artista. \`onde\` é uma condição sobre \`social_comentario_npc c\`. Um comando só.
 */
export function copiarParaHistoricoNpc(d: D1DatabaseLike, onde: string, ...args: (string | number)[]): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO npc_historico (id, post_id, data_ms, npc_id, npc_nome, npc_handle, lado, intensidade, artista, rede, modo,
                                  legenda, texto, resp_texto, oculto, denuncias, curtidas)
       SELECT c.id, c.post_id, c.libera_em_ms, c.npc_id, COALESCE(p.nome, ''), COALESCE(p.handle, ''), COALESCE(r.lado, ''),
              COALESCE(r.intensidade, 0), COALESCE(n.artista, ''), COALESCE(n.rede, ''), COALESCE(n.modo, ''),
              substr(COALESCE(sp.texto, ''), 1, 600), c.texto,
              COALESCE((SELECT o.texto FROM social_comentario_npc o WHERE o.id = c.resp_a),
                       (SELECT j.autor || ': ' || j.texto FROM social_comentario j WHERE j.id = c.resp_a), ''),
              c.oculto, c.denuncias, c.curtidas_npc_total
         FROM social_comentario_npc c
         LEFT JOIN npc_perfil p ON p.id = c.npc_id
         LEFT JOIN social_npc_post n ON n.post_id = c.post_id
         LEFT JOIN social_post sp ON sp.id = c.post_id
         LEFT JOIN npc_relacao r ON r.npc_id = c.npc_id AND r.artista = n.artista
        WHERE ${onde}
       ON CONFLICT(id) DO UPDATE SET texto = excluded.texto, oculto = excluded.oculto, denuncias = excluded.denuncias,
         curtidas = excluded.curtidas, legenda = CASE WHEN excluded.legenda = '' THEN npc_historico.legenda ELSE excluded.legenda END`,
    )
    .bind(...args);
}

/** Comentários de NPC já liberados e não ocultos do post (uma consulta por índice; os dados do NPC vêm do cache). */
async function lerComentariosNpc(postId: string, agoraMs: number): Promise<ComentarioSocialApi[]> {
  const r = await db()
    .prepare(
      `SELECT c.id, c.npc_id, c.texto, c.resp_a, c.libera_em_ms, c.curtidas_npc_total, k.comentario_id AS curtido
         FROM social_comentario_npc c LEFT JOIN social_npc_curtida k ON k.comentario_id = c.id
        WHERE c.post_id = ? AND c.libera_em_ms <= ? AND c.oculto = 0 ORDER BY c.libera_em_ms`,
    )
    .bind(postId, agoraMs)
    .all<{ id: string; npc_id: string; texto: string; resp_a: string | null; libera_em_ms: number; curtidas_npc_total: number; curtido: string | null }>();
  if (!r.results?.length) return [];
  const elenco = new Map((await elencoEmCache()).map((p) => [p.id, p]));
  return r.results.flatMap((c) => {
    const p = elenco.get(c.npc_id);
    if (!p?.ativo) return []; // NPC desativado pelo admin some da lista (e da agenda do card)
    return [
      {
        id: c.id,
        autor: p.nome,
        avatar: p.foto_url,
        texto: c.texto,
        data: new Date(c.libera_em_ms).toISOString(),
        telegram_id: undefined,
        npc: { id: p.id, handle: p.handle, foto: p.foto_url, bio: p.bio },
        ...(c.resp_a ? { respA: c.resp_a } : {}),
        curtidasNpc: curtidasNpcVisiveis(c.curtidas_npc_total, c.libera_em_ms, agoraMs),
        curtido: !!c.curtido,
        liberaEmMs: c.libera_em_ms,
      },
    ];
  });
}

/**
 * Comentários de um post na ordem da aba; `rowIndex` é a linha da aba (a versão anterior edita por ela).
 * Com `agoraMs` (só o Beta pede) entram também os de NPC liberados, tudo ordenado por data.
 */
export async function lerComentariosDoD1(postId: string, agoraMs?: number): Promise<ComentarioSocialApi[]> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare(
      `SELECT c.id, c.autor, c.texto, c.data, c.telegram_id, c.linha, r.resp_a
         FROM social_comentario c LEFT JOIN social_comentario_resp r ON r.comentario_id = c.id
        WHERE c.post_id = ? ORDER BY c.linha`,
    )
    .bind(postId)
    .all<{ id: string; autor: string; texto: string; data: string; telegram_id: string; linha: number; resp_a: string | null }>();
  const reais: ComentarioSocialApi[] = (r.results ?? []).map((c) => ({
    autor: c.autor,
    texto: c.texto,
    data: c.data,
    telegram_id: c.telegram_id || undefined,
    rowIndex: c.linha,
    ...(c.id ? { id: c.id } : {}),
    ...(c.resp_a ? { respA: c.resp_a } : {}),
  }));
  const npc = agoraMs === undefined ? [] : await lerComentariosNpc(postId, agoraMs);
  if (!npc.length) return reais;
  const quando = (c: ComentarioSocialApi) => Date.parse(c.data) || 0;
  return [...reais, ...npc].sort((a, b) => quando(a) - quando(b));
}

/** Uma linha de perfil + contadores (a leitura de `social_perfil` com o `LEFT JOIN` do contador) → o perfil da API. */
const SELECT_PERFIL_COM_CONTADOR = `SELECT p.artista, p.rede, p.handle, p.bio, p.avatar_url, p.telegram_id, p.seguidores_fixo, p.seguindo_digitado,
                COALESCE(c.posts, 0) AS c_posts, COALESCE(c.curtidas, 0) AS c_curtidas,
                COALESCE(c.comentarios, 0) AS c_comentarios, COALESCE(c.reposts, 0) AS c_reposts,
                (SELECT COUNT(*) FROM social_segue s WHERE s.artista = p.artista_norm AND s.rede = p.rede_norm) AS segue_real,
                p.rede_norm, b.base AS base_charts
           FROM social_perfil p LEFT JOIN social_contador c ON c.artista = p.artista_norm AND c.rede = p.rede_norm
           LEFT JOIN social_seguidores_base b ON b.artista_norm = p.artista_norm AND b.rede_norm = p.rede_norm`;

interface LinhaPerfilComContador {
  artista: string; rede: string; handle: string; bio: string; avatar_url: string; telegram_id: string;
  seguidores_fixo: number; seguindo_digitado: number;
  c_posts: number; c_curtidas: number; c_comentarios: number; c_reposts: number; segue_real: number;
  rede_norm: string; base_charts: number | null;
}

function perfilDaLinha(p: LinhaPerfilComContador, pesos: Pesos, ligado: boolean): PerfilSocialApi {
  // Base dos charts (chave ligada): presa entre o piso e o teto; a conta das postagens soma por cima.
  const rede = ligado ? redeCurta(p.rede_norm) : null;
  const base = rede ? baseExibida(p.base_charts, rede) : 0;
  return {
    artista: p.artista,
    rede: p.rede,
    handle: p.handle,
    bio: p.bio,
    avatar_url: p.avatar_url,
    avatar: p.avatar_url,
    foto: p.avatar_url,
    telegramId: p.telegram_id,
    // Perfil de mídia mantém o número da planilha; artista vem do uso real (spec 5.6.6) mais a base dos charts.
    seguidores:
      p.telegram_id === "Todos"
        ? p.seguidores_fixo
        : base + seguidoresDoPerfil(
            { posts: p.c_posts, curtidas: p.c_curtidas, comentarios: p.c_comentarios, reposts: p.c_reposts },
            pesos,
          ),
    seguindo: seguindoDoPerfil(p.seguindo_digitado, p.segue_real),
  };
}

export async function lerPerfisDoD1(): Promise<PerfilSocialApi[]> {
  await garantirTabelasSocial();
  // Uma leitura só: o perfil, o contador dele e quantos ele segue de verdade (Task 6).
  const [r, pesos, { ligado }] = await Promise.all([
    db().prepare(`${SELECT_PERFIL_COM_CONTADOR}\n          ORDER BY p.linha`).all<LinhaPerfilComContador>(),
    lerPesos(),
    lerConfigSeguidoresCharts(),
  ]);
  return (r.results ?? []).map((p) => perfilDaLinha(p, pesos, ligado));
}

/**
 * Um perfil (artista + rede) com as contagens do cabeçalho da página de perfil (Task 13). Pelo índice
 * `idx_social_perfil_norm` (sem ORDER BY: uma linha só). `posts` é a contagem REAL de publicações (sem Story), não o
 * contador que só cresce; `seguindoDigitado` é o número digitado (a "Configurar meus perfis" edita ele, não a soma).
 */
export async function lerPerfilDoD1(
  artista: string,
  rede: string,
): Promise<{ perfil: PerfilSocialApi; seguindoDigitado: number; contagens: { posts: number; seguidores: number; seguindo: number } } | null> {
  await garantirTabelasSocial();
  const a = normalizeComparison(artista);
  const rd = normalizeComparison(rede);
  const [r, n, pesos, { ligado }] = await Promise.all([
    db().prepare(`${SELECT_PERFIL_COM_CONTADOR}\n          WHERE p.artista_norm = ? AND p.rede_norm = ? LIMIT 1`).bind(a, rd).all<LinhaPerfilComContador>(),
    db()
      .prepare("SELECT COUNT(*) AS n FROM social_post WHERE autor_norm = ? AND tipo = ? COLLATE NOCASE AND subtipo <> 'Story'")
      .bind(a, normalizeText(rede))
      .all<{ n: number }>(),
    lerPesos(),
    lerConfigSeguidoresCharts(),
  ]);
  const linha = r.results?.[0];
  if (!linha) return null;
  const perfil = perfilDaLinha(linha, pesos, ligado);
  return {
    perfil,
    seguindoDigitado: linha.seguindo_digitado,
    contagens: { posts: n.results?.[0]?.n ?? 0, seguidores: perfil.seguidores, seguindo: perfil.seguindo },
  };
}

/**
 * Aba Curtidas/Curtidos do perfil: os posts que o artista curtiu NAQUELA rede, do mais recente para o mais antigo.
 * `social_curtida` tem `artista`/`rede` desde a virada (R13); a curtida antiga, que só guardava o jogador, tem os dois
 * vazios e fica de fora (nunca casa com um artista de verdade). Índice `idx_social_curtida_artista` cobre WHERE e ORDER BY.
 */
export async function listarCurtidasDoPerfil(artista: string, rede: string, limite = 40): Promise<PostSocialApi[]> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare("SELECT post_id FROM social_curtida WHERE artista = ? AND rede = ? ORDER BY data_ms DESC LIMIT ?")
    .bind(artista, rede, limite)
    .all<{ post_id: string }>();
  const ids = (r.results ?? []).map((x) => x.post_id);
  const { itens } = await lerPostsDoD1({ ids });
  const porId = new Map(itens.map((p) => [p.id, p]));
  return ids.map((id) => porId.get(id)).filter((p): p is PostSocialApi => !!p);
}

export interface RespostaDoPerfil {
  postId: string;
  postAutor: string;
  texto: string;
  data: string;
}

/**
 * Aba Respostas (Twitter) do perfil: os comentários que o artista fez em posts do Twitter, do mais novo para o mais
 * antigo. `idx_social_comentario_autor` cobre WHERE (autor) e ORDER BY (data_ms); o post vem pela chave primária.
 */
export async function listarRespostasDoPerfil(artista: string, handle = "", limite = 40): Promise<RespostaDoPerfil[]> {
  await garantirTabelasSocial();
  // O comentário grava `autor = perfil?.handle || nome` (Beta e tela antiga): com perfil no Twitter vem o @handle, sem perfil o
  // nome. Casa os dois formatos (handle com e sem "@", como gravado, em minúsculas e em maiúsculas; sem coluna normalizada a caixa mista fica de fora para manter o índice); `IN` mantém o uso do índice.
  const h = handle.trim().replace(/^@+/, "");
  const nomes = [...new Set([artista, ...(h ? [handle.trim(), h, "@" + h, h.toLowerCase(), "@" + h.toLowerCase(), h.toUpperCase(), "@" + h.toUpperCase()] : [])])];
  const r = await db()
    .prepare(
      `SELECT c.post_id, p.autor AS post_autor, c.texto, c.data
         FROM social_comentario c JOIN social_post p ON p.id = c.post_id
        WHERE c.autor IN (${nomes.map(() => "?").join(",")}) AND p.tipo = 'Twitter' ORDER BY c.data_ms DESC LIMIT ?`,
    )
    .bind(...nomes, limite)
    .all<{ post_id: string; post_autor: string; texto: string; data: string }>();
  return (r.results ?? []).map((c) => ({ postId: c.post_id, postAutor: c.post_autor, texto: c.texto, data: c.data }));
}

export async function lerNewsDoD1(): Promise<NewsSocialApi[]> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare(
      "SELECT id, titulo, conteudo, imagem, autor, data, telegram_id, origem_tipo, origem_id, origem_show FROM social_news ORDER BY data_ms DESC, linha ASC",
    )
    .all<{
      id: string; titulo: string; conteudo: string; imagem: string; autor: string; data: string;
      telegram_id: string; origem_tipo: string; origem_id: string; origem_show: string;
    }>();
  return (r.results ?? []).map((n) => ({
    id: n.id,
    titulo: n.titulo,
    conteudo: n.conteudo,
    imagem: n.imagem,
    autor: n.autor,
    data: n.data,
    telegramId: n.telegram_id,
    origemTipo: n.origem_tipo || undefined,
    origemId: n.origem_id || undefined,
    origemShow: n.origem_show || undefined,
  }));
}

export interface BannerSocialApi {
  id: string;
  imagem_url: string;
  link_destino?: string;
  ativo: boolean;
  ordem: number;
  data: string;
  legenda?: string;
}

/** Banners ativos com imagem, por `ordem` crescente (empate = ordem da aba): a resposta de hoje, campo a campo. */
export async function lerBannersDoD1(): Promise<BannerSocialApi[]> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare(
      `SELECT id, imagem_url, link_destino, ordem, data, legenda FROM social_banner
        WHERE ativo = 1 AND id != '' AND imagem_url != '' ORDER BY ordem ASC, linha ASC`,
    )
    .all<{ id: string; imagem_url: string; link_destino: string; ordem: number; data: string; legenda: string }>();
  return (r.results ?? []).map((b) => ({
    id: b.id,
    imagem_url: b.imagem_url,
    link_destino: b.link_destino || undefined,
    ativo: true,
    ordem: Number(b.ordem) || 0,
    data: b.data,
    legenda: b.legenda || undefined,
  }));
}

// ================================================================ ESCRITAS (Task 5)
// Com o estado `on`, cada ação do jogador é UM `d.batch`: a mudança no D1 + o item da fila de
// backup (`fila_backup_planilha`, despachada pelo cron para a planilha real). Se o batch falha,
// nada aconteceu em nenhum dos dois. A planilha não é lida nem escrita pelo caminho do jogador.
//
// Regras que valem para tudo daqui:
//  - NUNCA `delete` de linha na fila: apagar linha desloca a de todos os outros posts (mesmo motivo
//    da regra de EDIÇÃO CHARTS no CLAUDE.md). "Remover" = `clear` do intervalo A{linha}:M{linha}.
//  - Contador que sobe (Task 6) sobe DENTRO do mesmo batch da ação, nunca fora.
//  - Duas ações ao mesmo tempo não podem dividir a mesma linha da aba: a guarda abaixo reprova o
//    batch (rollback) e a ação tenta de novo com a linha seguinte.

const PLANILHA_USUARIOS = SPREADSHEETS.usuarios;
export type AbaSocial = "SOCIAL_POSTS" | "SOCIAL_COMMENTS" | "SOCIAL_PERFIS" | "SOCIAL_NEWS" | "SOCIAL_BANNERS";
const TABELA_DA_ABA: Record<AbaSocial, string> = {
  SOCIAL_POSTS: "social_post",
  SOCIAL_COMMENTS: "social_comentario",
  SOCIAL_PERFIS: "social_perfil",
  SOCIAL_NEWS: "social_news",
  SOCIAL_BANNERS: "social_banner",
};

/**
 * Os contadores de seguidores (Task 6) sobem junto com cada escrita. Entrou desligado na Task 5
 * (quando `social_contador` ainda não tinha significado); a Task 6 ligou.
 */
export const SUBIR_CONTADORES = true;

/** Resposta 503 de "em manutenção": nada foi gravado. */
function respostaManutencao(): Response {
  return new Response(JSON.stringify({ ok: false, error: MENSAGEM_MANUTENCAO }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Escrita em transição (Review Focus 4): `carregando`/`pausado` recusam com 503 e mensagem, em vez
 * de gravar na planilha por baixo ou perder a ação em silêncio. `null` = pode gravar.
 */
export async function recusaSeEmTransicao(estadoJaLido?: EstadoAba): Promise<Response | null> {
  const estado = estadoJaLido ?? (await estadoSocial());
  return estado === "carregando" || estado === "pausado" ? respostaManutencao() : null;
}

/**
 * Para onde vai a escrita agora. O estado é lido SEM cache (1 leitura por chave primária): com
 * cache, um isolate que ainda acha que está `off` gravaria na planilha depois da virada e o D1
 * ficaria sem a ação. Sem o binding do D1 (ambiente local) a planilha segue como sempre.
 * Também alinha o cache de leitura deste isolate ao que acabou de ver, para a ação do próprio
 * jogador aparecer na leitura seguinte.
 */
export async function destinoDaEscrita(): Promise<{ recusa: Response } | { recusa: null; noD1: boolean }> {
  if (!getCatalogoDb()) return { recusa: null, noD1: false };
  let estado: EstadoAba;
  try {
    estado = await estadoSocial();
  } catch (err) {
    console.warn("[socialDbService] Não deu para ler o estado do Social; escrita recusada:", err);
    return { recusa: respostaManutencao() };
  }
  const recusa = await recusaSeEmTransicao(estado);
  if (recusa) return { recusa };
  estadoCache = { ligada: estado === "on", ate: Date.now() + CACHE_ESTADO_MS };
  return { recusa: null, noD1: estado === "on" };
}

type ResultadoLote = Awaited<ReturnType<D1DatabaseLike["batch"]>>;

/** Executa o batch e trata `success:false` sem exceção como falha (o D1 já o devolveu assim). */
export async function executarLote(d: D1DatabaseLike, statements: D1PreparedStatement[]): Promise<ResultadoLote> {
  const r = await d.batch(statements);
  const i = r.findIndex((x) => x && x.success === false);
  if (i >= 0) throw new Error(`Lote do Social falhou na declaração ${i + 1} (success:false, CHECK constraint failed).`);
  return r;
}

const ehConflitoDeEscrita = (err: unknown): boolean =>
  ehConflitoDeLinha(err) || /UNIQUE constraint failed|success:false/i.test(err instanceof Error ? err.message : String(err));

const MAX_TENTATIVAS_DE_LINHA = 4;

/** `MAX(linha)+1` da aba, como `notificacoesDbService.proximaLinha` (a linha 1 é o cabeçalho). */
export async function proximaLinhaSocial(aba: AbaSocial): Promise<number> {
  await garantirTabelasSocial();
  const r = await db().prepare(`SELECT MAX(linha) AS m FROM ${TABELA_DA_ABA[aba]}`).all<{ m: number | null }>();
  return (r.results?.[0]?.m ?? 1) + 1;
}

/**
 * Primeira declaração do batch: se OUTRA linha do D1 já ocupa esta linha da aba, o CHECK da
 * `planilha_virtual_guarda` falha e o batch inteiro volta atrás (mesma ideia da revisão C1 do porteiro).
 */
function guardaDeLinha(d: D1DatabaseLike, aba: AbaSocial, mesmaLinhaSql: string, binds: unknown[], linha: number): D1PreparedStatement {
  return d
    .prepare(
      `INSERT INTO planilha_virtual_guarda (falhou) SELECT 1 WHERE EXISTS (SELECT 1 FROM ${TABELA_DA_ABA[aba]} WHERE linha = ? AND NOT (${mesmaLinhaSql}))`,
    )
    .bind(linha, ...binds);
}

/** As 13 células de A:M, como a planilha as guardava. */
export function celulasDoPost(p: PostSocialD1): string[] {
  return [
    p.id, p.tipo, p.subtipo, p.autor, p.texto, p.media_url, p.analytics_json, p.data, p.telegram_id,
    p.media_tipo, p.material_json, p.extra_media_json, p.audio_json,
  ];
}

/** Uma linha de `social_contador` sobe 1 (cria se faltar). Só quando `SUBIR_CONTADORES` está ligado. */
function subirContador(
  d: D1DatabaseLike,
  campo: "posts" | "curtidas" | "comentarios" | "reposts",
  dono: { autor: string; tipo: string },
  condicaoSql = "1",
  condicaoBinds: unknown[] = [],
): D1PreparedStatement[] {
  if (!SUBIR_CONTADORES) return [];
  return [
    d
      .prepare(
        `INSERT INTO social_contador (artista, rede, ${campo}) SELECT ?, ?, 1 WHERE ${condicaoSql}
         ON CONFLICT(artista, rede) DO UPDATE SET ${campo} = ${campo} + 1`,
      )
      .bind(normalizeComparison(dono.autor), normalizeComparison(dono.tipo), ...condicaoBinds),
  ];
}

// ---------------------------------------------------------------- posts

/** Um post, do jeito que está no D1 (as colunas da tabela). `null` = não existe. */
export async function lerPostCruDoD1(postId: string): Promise<PostSocialD1 | null> {
  await garantirTabelasSocial();
  const r = await db()
    .prepare(
      "SELECT id, tipo, subtipo, autor, texto, media_url, analytics_json, data, telegram_id, media_tipo, material_json, extra_media_json, audio_json, ultima_atividade_ms, data_ms, linha FROM social_post WHERE id = ?",
    )
    .bind(postId)
    .all<PostSocialD1>();
  return r.results?.[0] ?? null;
}

/**
 * Publica um post novo: grava no D1 e enfileira `update A{linha}:M{linha}` no mesmo batch. `p.linha`
 * é a escolhida por quem chama (`proximaLinhaSocial`); se outra gravação tomou a linha no meio-tempo,
 * escolhe de novo e ATUALIZA `p.linha`. `trancado` grava a trava de comentários no MESMO batch: o post
 * nunca fica publicado destrancado por falha numa segunda escrita.
 */
export async function gravarPostNoD1(p: PostSocialD1, opcoes: { trancado?: boolean } = {}): Promise<void> {
  await garantirTabelasSocial();
  await garantirTabelas();
  const d = db();
  for (let tentativa = 1; ; tentativa++) {
    try {
      await executarLote(d, [
        guardaDeLinha(d, "SOCIAL_POSTS", "id = ?", [p.id], p.linha),
        statementGravarPost(d, p),
        itemFila(PLANILHA_USUARIOS, "SOCIAL_POSTS", "update", `A${p.linha}:M${p.linha}`, [celulasDoPost(p)]),
        ...subirContador(d, "posts", { autor: p.autor, tipo: p.tipo }),
        ...(opcoes.trancado
          ? [d.prepare("INSERT OR IGNORE INTO social_post_trava (post_id, criado_em_ms) VALUES (?, ?)").bind(p.id, Date.now())]
          : []),
      ]);
      return;
    } catch (err) {
      if (tentativa >= MAX_TENTATIVAS_DE_LINHA || !ehConflitoDeEscrita(err)) throw err;
      p.linha = await proximaLinhaSocial("SOCIAL_POSTS");
    }
  }
}

/** Edição de texto/mídia (e do autor, quando muda de modo): as mesmas células que a planilha recebe hoje. */
export async function editarPostNoD1(a: {
  postId: string;
  linha: number;
  autor?: string;
  texto: string;
  media_url: string;
  media_tipo: string;
}): Promise<void> {
  await garantirTabelasSocial();
  const d = db();
  const l = a.linha;
  await executarLote(d, [
    a.autor
      ? d
          .prepare("UPDATE social_post SET autor = ?, autor_norm = ?, texto = ?, media_url = ?, media_tipo = ? WHERE id = ?")
          .bind(a.autor, normalizeComparison(a.autor), a.texto, a.media_url, a.media_tipo, a.postId)
      : d
          .prepare("UPDATE social_post SET texto = ?, media_url = ?, media_tipo = ? WHERE id = ?")
          .bind(a.texto, a.media_url, a.media_tipo, a.postId),
    a.autor
      ? itemFila(PLANILHA_USUARIOS, "SOCIAL_POSTS", "update", `D${l}:F${l}`, [[a.autor, a.texto, a.media_url]])
      : itemFila(PLANILHA_USUARIOS, "SOCIAL_POSTS", "update", `E${l}:F${l}`, [[a.texto, a.media_url]]),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_POSTS", "update", `J${l}`, [[a.media_tipo]]),
  ]);
}

/**
 * Apaga um post: tira a linha do D1 e enfileira `clear` de A{linha}:M{linha} (nunca `delete` de
 * linha). Os comentários, curtidas e contadores ficam: a planilha de hoje também só limpa a linha do post.
 */
export async function excluirPostNoD1(postId: string, linhaConhecida?: number): Promise<void> {
  await garantirTabelasSocial();
  const d = db();
  const linha = linhaConhecida ?? (await lerPostCruDoD1(postId))?.linha;
  if (!linha) return;
  await executarLote(d, [
    // o histórico da revisão semanal guarda os comentários de NPC antes de o post sumir
    copiarParaHistoricoNpc(d, "c.post_id = ?", postId),
    d.prepare("DELETE FROM social_post WHERE id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_post WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_agenda WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_post_trava WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_impulso WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_comentario_resp WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_curtida WHERE comentario_id IN (SELECT id FROM social_comentario_npc WHERE post_id = ?)").bind(postId),
    d.prepare("DELETE FROM social_comentario_npc WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM ia_fila WHERE ref = ?").bind(postId),
    // tréplicas do post (id "treplica:<post>:<npc>"; ";" é o caractere seguinte a ":")
    d.prepare("DELETE FROM ia_fila WHERE id >= ? AND id < ?").bind(`treplica:${postId}:`, `treplica:${postId};`),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_POSTS", "clear", `A${linha}:M${linha}`, undefined),
  ]);
}

/** Stories (Instagram/Story) postados há mais do que o prazo: pelo índice parcial, sem varrer os posts. */
export const SQL_STORIES_EXPIRADOS =
  "SELECT id, linha, media_url FROM social_post WHERE tipo = 'Instagram' AND subtipo = 'Story' AND data_ms > 0 AND data_ms < ? ORDER BY linha";

export async function storiesExpiradosNoD1(limiteMs: number): Promise<{ id: string; linha: number; media_url: string }[]> {
  await garantirTabelasSocial();
  const r = await db().prepare(SQL_STORIES_EXPIRADOS).bind(limiteMs).all<{ id: string; linha: number; media_url: string }>();
  return r.results ?? [];
}

// A atualização do `analytics` no SQL (e não "ler, somar em JS, gravar"): duas curtidas ao mesmo
// tempo, de jogadores diferentes, somam as duas.
const ANALYTICS_BASE = "CASE WHEN json_valid(analytics_json) THEN analytics_json ELSE '{}' END";
const NAO_CURTIU_AINDA = "NOT EXISTS (SELECT 1 FROM social_curtida WHERE post_id = ? AND jogador_id = ?)";

export interface PostParaAcao {
  id: string;
  linha: number;
  tipo: string;
  autor: string;
  texto: string;
  telegram_id: string;
  analytics_json: string;
}

export interface ResultadoCurtida {
  jaCurtiu: boolean;
  likes: number;
  /** O post curtido (dono, texto) — quem chama usa para avisar o dono. */
  post: PostParaAcao;
}

/**
 * 1 curtida por JOGADOR por post: a chave primária de `social_curtida` é a trava, no banco, e vale
 * para qualquer artista com que ele jogue (Review Focus 5). `likes` sobe 1 só quando o insert
 * aconteceu; o `analytics` novo vai para a fila como `update G{linha}`. Não lê aba nenhuma.
 * Devolve `null` se o post não existe.
 */
export async function curtirNoD1(args: { postId: string; jogadorId: string; autor: string }): Promise<ResultadoCurtida | null> {
  await garantirTabelasSocial();
  const d = db();
  const pre = await d
    .prepare(
      `SELECT p.id, p.linha, p.tipo, p.autor, p.texto, p.telegram_id, p.analytics_json,
         (SELECT 1 FROM social_curtida c WHERE c.post_id = p.id AND c.jogador_id = ?) AS ja
       FROM social_post p WHERE p.id = ?`,
    )
    .bind(args.jogadorId, args.postId)
    .all<PostParaAcao & { ja: number | null }>();
  const post = pre.results?.[0];
  if (!post) return null;
  const likesAntes = parseAnalytics(post.analytics_json).likes;
  if (post.ja) return { jaCurtiu: true, likes: likesAntes, post };
  // Artista + rede da curtida: resolvidos aqui, não vindos do corpo. A rede é a do post; o artista é um perfil DESTE
  // jogador nessa rede, achado pelo @ (ou nome) que o cliente manda em `autor`. Sem perfil dele ali: fica vazio (a
  // curtida conta no post, mas não aparece na aba Curtidas de nenhum perfil).
  const agente = await perfilDoJogadorNaRede(args.jogadorId, post.tipo, args.autor);
  const naoCurtiu: [string, unknown[]] = [NAO_CURTIU_AINDA, [args.postId, args.jogadorId]];
  const lote = await executarLote(d, [
    d
      .prepare(
        `UPDATE social_post SET analytics_json = json_set(${ANALYTICS_BASE},
           '$.likes', COALESCE(CAST(json_extract(${ANALYTICS_BASE}, '$.likes') AS INTEGER), 0) + 1,
           '$.likedBy', json_insert(CASE WHEN json_type(${ANALYTICS_BASE}, '$.likedBy') = 'array'
                                         THEN json_extract(${ANALYTICS_BASE}, '$.likedBy') ELSE json('[]') END, '$[#]', ?))
         WHERE id = ? AND ${naoCurtiu[0]}`,
      )
      .bind(args.jogadorId, args.postId, ...naoCurtiu[1]),
    d
      .prepare(
        `INSERT INTO fila_backup_planilha (planilha, aba, operacao, intervalo, valores_json)
         SELECT ?, 'SOCIAL_POSTS', 'update', ?, json_array(json_array(analytics_json)) FROM social_post
         WHERE id = ? AND ${naoCurtiu[0]}`,
      )
      .bind(PLANILHA_USUARIOS, `G${post.linha}`, args.postId, ...naoCurtiu[1]),
    // o contador sobe para o DONO do post (autor + rede dele), não para quem curtiu
    ...subirContador(d, "curtidas", { autor: post.autor, tipo: post.tipo }, naoCurtiu[0], naoCurtiu[1]),
    // Curtida de jogador espalha o post: as curtidas de NPC ganham 2% do total no 1º jogador e cada
    // seguinte um pouco menos (2/(100+40n): 2%, 1,4%, 1,1%...). Uma vez por jogador por post; entra na
    // mesma curva de tempo das outras. Sem linha em social_npc_post (post sem NPC), nada muda.
    d
      .prepare(
        `UPDATE social_npc_post SET curtidas_total = curtidas_total
           + (curtidas_total * 2) / (100 + 40 * (SELECT COUNT(*) FROM social_npc_impulso WHERE post_id = ?))
         WHERE post_id = ? AND ${naoCurtiu[0]}
           AND NOT EXISTS (SELECT 1 FROM social_npc_impulso WHERE post_id = ? AND jogador_id = ?)`,
      )
      .bind(args.postId, args.postId, ...naoCurtiu[1], args.postId, args.jogadorId),
    d
      .prepare(`INSERT INTO social_npc_impulso (post_id, jogador_id) VALUES (?, ?) ON CONFLICT DO NOTHING`)
      .bind(args.postId, args.jogadorId),
    d
      .prepare(
        `INSERT INTO social_curtida (post_id, jogador_id, artista, rede, data_ms) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(post_id, jogador_id) DO NOTHING`,
      )
      .bind(args.postId, args.jogadorId, agente?.artista ?? "", agente?.rede ?? "", Date.now()),
  ]);
  const meta = (lote[lote.length - 1] as { meta?: { changes?: number } }).meta;
  // `changes` 0 = outra curtida do mesmo jogador entrou entre a leitura e o batch (e o UPDATE e a fila não rodaram)
  if (meta && meta.changes === 0) return { jaCurtiu: true, likes: likesAntes, post };
  return { jaCurtiu: false, likes: likesAntes + 1, post };
}

// ------------------------------------------------------------ comentários

/** Comentário novo: grava, soma `analytics.comments` do post e enfileira as duas cópias (A:E da aba de comentários e G do post). */
export async function comentarNoD1(args: {
  postId: string;
  autor: string;
  texto: string;
  jogadorId: string;
  /** Id do comentário respondido (de jogador "c-N" ou de NPC); a resposta aparece dentro dele. */
  respA?: string;
}): Promise<{ id: string; linha: number; comments: number; post: PostParaAcao | null }> {
  await garantirTabelasSocial();
  await garantirTabelas();
  const d = db();
  const pre = await d
    .prepare("SELECT id, linha, tipo, autor, texto, telegram_id, analytics_json FROM social_post WHERE id = ?")
    .bind(args.postId)
    .all<PostParaAcao>();
  const post = pre.results?.[0] ?? null;
  const data = new Date().toISOString();
  for (let tentativa = 1; ; tentativa++) {
    const linha = await proximaLinhaSocial("SOCIAL_COMMENTS");
    const id = `c-${linha}`;
    try {
      await executarLote(d, [
        // INSERT puro (não upsert): se a linha já foi tomada, a chave primária reprova o batch
        d
          .prepare("INSERT INTO social_comentario (id, post_id, autor, texto, data, data_ms, telegram_id, linha) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(id, args.postId, args.autor, args.texto, data, Date.parse(data), args.jogadorId, linha),
        ...(args.respA
          ? [d.prepare("INSERT INTO social_comentario_resp (comentario_id, post_id, resp_a) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(id, args.postId, args.respA)]
          : []),
        itemFila(PLANILHA_USUARIOS, "SOCIAL_COMMENTS", "append", `A${linha}:E${linha}`, [
          [args.postId, args.autor, args.texto, data, args.jogadorId],
        ]),
        ...(post
          ? [
              d
                .prepare(
                  `UPDATE social_post SET analytics_json = json_set(${ANALYTICS_BASE},
                     '$.comments', COALESCE(CAST(json_extract(${ANALYTICS_BASE}, '$.comments') AS INTEGER), 0) + 1)
                   WHERE id = ?`,
                )
                .bind(args.postId),
              d
                .prepare(
                  `INSERT INTO fila_backup_planilha (planilha, aba, operacao, intervalo, valores_json)
                   SELECT ?, 'SOCIAL_POSTS', 'update', ?, json_array(json_array(analytics_json)) FROM social_post WHERE id = ?`,
                )
                .bind(PLANILHA_USUARIOS, `G${post.linha}`, args.postId),
              ...subirContador(d, "comentarios", { autor: post.autor, tipo: post.tipo }),
            ]
          : []),
      ]);
      return { id, linha, comments: post ? parseAnalytics(post.analytics_json).comments + 1 : 0, post };
    } catch (err) {
      if (tentativa >= MAX_TENTATIVAS_DE_LINHA || !ehConflitoDeEscrita(err)) throw err;
    }
  }
}

/** Comentário pela linha da aba (é o `rowIndex` que a tela devolve). */
export async function lerComentarioPorLinhaDoD1(linha: number): Promise<{ id: string; telegram_id: string } | null> {
  await garantirTabelasSocial();
  const r = await db().prepare("SELECT id, telegram_id FROM social_comentario WHERE linha = ? LIMIT 1").bind(linha).all<{ id: string; telegram_id: string }>();
  return r.results?.[0] ?? null;
}

export async function editarComentarioNoD1(id: string, linha: number, texto: string): Promise<void> {
  const d = db();
  await executarLote(d, [
    d.prepare("UPDATE social_comentario SET texto = ? WHERE id = ?").bind(texto, id),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_COMMENTS", "update", `C${linha}`, [[texto]]),
  ]);
}

// ----------------------------------------------------------------- perfis

/**
 * Salva um perfil: existente (casado por artista + rede, sem maiúscula nem acento) atualiza handle,
 * bio, avatar e "seguindo" digitado; novo entra no fim. As mesmas células que a planilha recebe hoje.
 */
export async function salvarPerfilNoD1(a: {
  artista: string;
  rede: string;
  handle: string;
  bio: string;
  avatar_url: string;
  /** Opcional: na edição, sem o número o digitado (e a coluna H da cópia) ficam como estão; na criação vale 0. */
  seguindo?: number;
  jogadorId: string;
}): Promise<void> {
  await garantirTabelasSocial();
  await garantirTabelas();
  const d = db();
  const seguindoNovo = a.seguindo ?? 0;
  const achado = await d
    .prepare("SELECT artista, rede, linha FROM social_perfil WHERE artista_norm = ? AND rede_norm = ? ORDER BY linha LIMIT 1")
    .bind(normalizeComparison(a.artista), normalizeComparison(a.rede))
    .all<{ artista: string; rede: string; linha: number }>();
  const atual = achado.results?.[0];
  if (atual) {
    const l = atual.linha;
    await executarLote(d, [
      d
        .prepare("UPDATE social_perfil SET handle = ?, bio = ?, avatar_url = ?, seguindo_digitado = COALESCE(?, seguindo_digitado) WHERE artista = ? AND rede = ?")
        .bind(a.handle, a.bio, a.avatar_url, a.seguindo ?? null, atual.artista, atual.rede),
      itemFila(PLANILHA_USUARIOS, "SOCIAL_PERFIS", "update", `C${l}:E${l}`, [[a.handle, a.bio, a.avatar_url]]),
      ...(a.seguindo === undefined ? [] : [itemFila(PLANILHA_USUARIOS, "SOCIAL_PERFIS", "update", `H${l}`, [[String(a.seguindo)]])]),
    ]);
    return;
  }
  for (let tentativa = 1; ; tentativa++) {
    const linha = await proximaLinhaSocial("SOCIAL_PERFIS");
    const perfil: PerfilSocialD1 = {
      artista: a.artista, rede: a.rede, handle: a.handle, bio: a.bio, avatar_url: a.avatar_url,
      telegram_id: a.jogadorId, seguidores_fixo: 0, seguindo_digitado: seguindoNovo, linha,
    };
    try {
      await executarLote(d, [
        guardaDeLinha(d, "SOCIAL_PERFIS", "artista = ? AND rede = ?", [a.artista, a.rede], linha),
        statementGravarPerfil(d, perfil),
        itemFila(PLANILHA_USUARIOS, "SOCIAL_PERFIS", "append", `A${linha}:H${linha}`, [
          [a.artista, a.rede, a.handle, a.bio, a.avatar_url, a.jogadorId, "0", String(seguindoNovo)],
        ]),
      ]);
      return;
    } catch (err) {
      if (tentativa >= MAX_TENTATIVAS_DE_LINHA || !ehConflitoDeEscrita(err)) throw err;
    }
  }
}

// ------------------------------------------------------------------- news

/** Publica uma matéria nova (cópia: `update A{linha}:J{linha}`). `n.linha` é atualizada se a escolhida foi tomada. */
export async function gravarNewsNoD1(n: NewsSocialD1): Promise<void> {
  await garantirTabelasSocial();
  await garantirTabelas();
  const d = db();
  for (let tentativa = 1; ; tentativa++) {
    try {
      await executarLote(d, [
        guardaDeLinha(d, "SOCIAL_NEWS", "id = ?", [n.id], n.linha),
        statementGravarNews(d, n),
        itemFila(PLANILHA_USUARIOS, "SOCIAL_NEWS", "update", `A${n.linha}:J${n.linha}`, [
          [n.id, n.titulo, n.conteudo, n.imagem, n.autor, n.data, n.telegram_id, n.origem_tipo, n.origem_id, n.origem_show],
        ]),
      ]);
      return;
    } catch (err) {
      if (tentativa >= MAX_TENTATIVAS_DE_LINHA || !ehConflitoDeEscrita(err)) throw err;
      n.linha = await proximaLinhaSocial("SOCIAL_NEWS");
    }
  }
}

export async function lerNewsCruaDoD1(id: string): Promise<{ id: string; linha: number; telegram_id: string } | null> {
  await garantirTabelasSocial();
  const r = await db().prepare("SELECT id, linha, telegram_id FROM social_news WHERE id = ?").bind(id).all<{ id: string; linha: number; telegram_id: string }>();
  return r.results?.[0] ?? null;
}

export async function editarNewsNoD1(a: { id: string; linha: number; titulo: string; conteudo: string; imagem: string }): Promise<void> {
  const d = db();
  await executarLote(d, [
    d.prepare("UPDATE social_news SET titulo = ?, conteudo = ?, imagem = ? WHERE id = ?").bind(a.titulo, a.conteudo, a.imagem, a.id),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_NEWS", "update", `B${a.linha}:D${a.linha}`, [[a.titulo, a.conteudo, a.imagem]]),
  ]);
}

export async function excluirNewsNoD1(id: string, linha: number): Promise<void> {
  const d = db();
  await executarLote(d, [
    d.prepare("DELETE FROM social_news WHERE id = ?").bind(id),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_NEWS", "clear", `A${linha}:J${linha}`, undefined),
  ]);
}

// ----------------------------------------------------------------- banners

/** Um banner do jeito que está no D1 (qualquer `ativo`); `null` = não existe. */
export async function lerBannerCruDoD1(id: string): Promise<{ id: string; linha: number } | null> {
  await garantirTabelasSocial();
  const r = await db().prepare("SELECT id, linha FROM social_banner WHERE id = ?").bind(id).all<{ id: string; linha: number }>();
  return r.results?.[0] ?? null;
}

/** Banner novo (cópia: `update A{linha}:H{linha}`). `b.linha` é atualizada se a escolhida foi tomada. */
export async function gravarBannerNoD1(b: BannerSocialD1): Promise<void> {
  await garantirTabelasSocial();
  await garantirTabelas();
  const d = db();
  for (let tentativa = 1; ; tentativa++) {
    try {
      await executarLote(d, [
        guardaDeLinha(d, "SOCIAL_BANNERS", "id = ?", [b.id], b.linha),
        statementGravarBanner(d, b),
        itemFila(PLANILHA_USUARIOS, "SOCIAL_BANNERS", "update", `A${b.linha}:H${b.linha}`, [celulasDoBanner(b)]),
      ]);
      return;
    } catch (err) {
      if (tentativa >= MAX_TENTATIVAS_DE_LINHA || !ehConflitoDeEscrita(err)) throw err;
      b.linha = await proximaLinhaSocial("SOCIAL_BANNERS");
    }
  }
}

/** Edita um banner existente: a mesma gravação de hoje (`B:E` e `H`), no mesmo batch do D1. */
export async function editarBannerNoD1(a: {
  id: string; linha: number; imagem_url: string; link_destino: string; ativo: boolean; ordem: number; legenda: string;
}): Promise<void> {
  const d = db();
  await executarLote(d, [
    d
      .prepare("UPDATE social_banner SET imagem_url = ?, link_destino = ?, ativo = ?, ordem = ?, legenda = ? WHERE id = ?")
      .bind(a.imagem_url, a.link_destino, a.ativo ? 1 : 0, a.ordem, a.legenda, a.id),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_BANNERS", "update", `B${a.linha}:E${a.linha}`, [
      [a.imagem_url, a.link_destino, a.ativo ? "1" : "", String(a.ordem)],
    ]),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_BANNERS", "update", `H${a.linha}`, [[a.legenda]]),
  ]);
}

/** Remove (a planilha só limpa A:H da linha, nunca apaga a linha). */
export async function excluirBannerNoD1(id: string, linha: number): Promise<void> {
  const d = db();
  await executarLote(d, [
    d.prepare("DELETE FROM social_banner WHERE id = ?").bind(id),
    itemFila(PLANILHA_USUARIOS, "SOCIAL_BANNERS", "clear", `A${linha}:H${linha}`, undefined),
  ]);
}
