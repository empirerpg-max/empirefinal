// Acesso à tabela D1 dedicada `musicas` — parte da reestruturação pedida
// pelo usuário em 2026-10-14: uma tabela por tipo (musicas/videos/albuns),
// em vez da tabela genérica `midia` compartilhada da Fase 1 (schema antigo,
// ver d1/schema.sql). Mesmo binding CATALOGO_DB (getCatalogoDb,
// catalogoDbService.ts) — só o schema/SQL é próprio daqui.
//
// Como cada tipo agora tem sua própria tabela, o "ID do tópico" pode ser
// usado como PK direto, SEM o namespace musica_legado_X/video_legado_X que
// a tabela `midia` compartilhada precisava (colisão só acontecia entre
// tipos diferentes competindo pela mesma PK global — não existe mais isso
// aqui).
import { getCatalogoDb, type D1DatabaseLike, type D1PreparedStatement } from "./catalogoDbService";
import { invalidarFotoMusicas } from "./fotoCatalogoKv";
import { chaveDeBusca } from "./planilhaVirtualD1";
import { invalidateCache } from "./shortCache";

export { getCatalogoDb };

// CHAVE (2026-11-17): o Código único NÃO identifica uma música — versões
// da mesma música (original, live, remix, acústico…) repetem o código, de
// propósito (é ele que agrupa os comentários). Com o código como chave, cada
// gravação de uma versão apagava a outra (Bad Friend x Bad Friend (Live at
// Grammys), RELIC e seus remixes…). A chave agora é a identidade da própria
// música: o ID do tópico; faixa ainda sem tópico (pendente de álbum) usa
// código + título até ganhar o tópico.
export function chaveMusica(idTopico: string | null | undefined, codigoUnico: string | null | undefined, titulo: string): string {
  const t = (idTopico || "").trim();
  return t ? `t:${t}` : `c:${(codigoUnico || "").trim()}|${(titulo || "").trim()}`;
}

// Faixa pendente (chave "c:código|título") que ganha tópico: a gravação nova
// chega com chave "t:…" — este gatilho promove a linha antiga pra chave nova
// ANTES do insert, que então cai no ON CONFLICT e atualiza (sem duplicar).
export const MUSICAS_TRIGGER_PROMOVE_TOPICO = `CREATE TRIGGER IF NOT EXISTS musicas_promove_topico
  BEFORE INSERT ON musicas
  WHEN NEW.id_topico IS NOT NULL AND trim(NEW.id_topico) <> ''
  BEGIN
    UPDATE musicas SET chave = NEW.chave, id_topico = NEW.id_topico
    WHERE chave = 'c:' || trim(coalesce(NEW.codigo_unico, '')) || '|' || trim(NEW.titulo)
      AND NOT EXISTS (SELECT 1 FROM musicas WHERE chave = NEW.chave);
  END`;

export const MUSICAS_CREATE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS musicas (
    chave TEXT PRIMARY KEY,
    codigo_unico TEXT,
    id_topico TEXT,
    titulo TEXT NOT NULL,
    artista TEXT NOT NULL,
    artista_2 TEXT,
    artista_3 TEXT,
    artista_4 TEXT,
    artista_5 TEXT,
    artista_6 TEXT,
    album TEXT,
    album_2 TEXT,
    album_3 TEXT,
    album_4 TEXT,
    album_5 TEXT,
    capa_url TEXT,
    audio_url TEXT,
    letra TEXT,
    letra_sincronizada TEXT,
    genero TEXT,
    tipo_single TEXT,
    tipo_musica TEXT,
    data_lancamento TEXT,
    data_lancamento_iso TEXT,
    weeks INTEGER,
    weeks_video INTEGER,
    ordem INTEGER,
    id_criador TEXT,
    comentarios_para TEXT,
    metacritic_por_jogador TEXT,
    metacritic_media REAL,
    pendente INTEGER NOT NULL DEFAULT 0,
    reportado_incorreto INTEGER NOT NULL DEFAULT 0,
    shop_json TEXT,
    loja_info TEXT,
    arte_extra_json TEXT,
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  "CREATE INDEX IF NOT EXISTS idx_musicas_id_topico ON musicas(id_topico)",
  "CREATE INDEX IF NOT EXISTS idx_musicas_artista ON musicas(artista)",
  "CREATE INDEX IF NOT EXISTS idx_musicas_data ON musicas(data_lancamento_iso)",
  "CREATE INDEX IF NOT EXISTS idx_musicas_codigo ON musicas(codigo_unico)",
  MUSICAS_TRIGGER_PROMOVE_TOPICO,
];

/**
 * Colunas que o upsert grava, NA ORDEM em que `valoresMusicaUpsert` devolve os valores.
 * `criado_em` e `atualizado_em` ficam DE FORA de propósito: são carimbos de tempo, não dado —
 * se entrassem, a reconciliação acharia toda linha diferente a cada rodada e regravaria o
 * catálogo inteiro (foi exatamente assim que o limite diário de escrita do D1 estourou em
 * 09/12: ~1.000 músicas x 5 linhas gravadas x 144 rodadas por dia).
 *
 * A lista é a fonte única: o SQL abaixo é montado dela, e a reconciliação lê do D1 por ela.
 * Coluna nova entra AQUI e nos dois lados de uma vez.
 */
export const MUSICAS_UPSERT_COLUNAS = [
  "chave", "codigo_unico", "id_topico", "titulo", "artista",
  "artista_2", "artista_3", "artista_4", "artista_5", "artista_6",
  "album", "album_2", "album_3", "album_4", "album_5",
  "capa_url", "audio_url", "letra", "letra_sincronizada", "genero",
  "tipo_single", "tipo_musica", "data_lancamento", "data_lancamento_iso",
  "weeks", "weeks_video", "ordem", "id_criador", "comentarios_para",
  "metacritic_por_jogador", "metacritic_media", "pendente", "reportado_incorreto",
  "shop_json", "loja_info", "arte_extra_json",
] as const;

const COLUNAS_ATUALIZADAS = MUSICAS_UPSERT_COLUNAS.filter((c) => c !== "chave");

const MUSICAS_UPSERT_SQL = `INSERT INTO musicas (${MUSICAS_UPSERT_COLUNAS.join(", ")}, atualizado_em)
  VALUES (${MUSICAS_UPSERT_COLUNAS.map(() => "?").join(", ")}, datetime('now'))
  ON CONFLICT(chave) DO UPDATE SET
    ${COLUNAS_ATUALIZADAS.map((c) => `${c} = excluded.${c}`).join(", ")},
    atualizado_em = datetime('now')`;

export interface MusicaUpsert {
  codigoUnico: string;
  idTopico?: string | null;
  titulo: string;
  artista: string;
  artista2?: string | null;
  artista3?: string | null;
  artista4?: string | null;
  artista5?: string | null;
  artista6?: string | null;
  album?: string | null;
  album2?: string | null;
  album3?: string | null;
  album4?: string | null;
  album5?: string | null;
  capaUrl?: string | null;
  audioUrl?: string | null;
  letra?: string | null;
  letraSincronizada?: string | null;
  genero?: string | null;
  tipoSingle?: string | null;
  tipoMusica?: string | null;
  dataLancamento?: string | null;
  dataLancamentoIso?: string | null;
  weeks?: number | null;
  weeksVideo?: number | null;
  ordem?: number | null;
  idCriador?: string | null;
  comentariosPara?: string | null;
  metacriticPorJogador?: string | null;
  metacriticMedia?: number | null;
  pendente?: boolean;
  reportadoIncorreto?: boolean;
  shopJson?: string | null;
  lojaInfo?: string | null;
  arteExtraJson?: string | null;
}

/**
 * Chave do cache curto do catálogo de músicas (fase D). Mora aqui, e não no
 * controller, para que TODO caminho que grava música possa esquecê-la sem
 * importar o controller (e sem risco de importação circular).
 */
export const CHAVE_CACHE_CATALOGO_MUSICAS = "catalogo:musicas";

export function buildMusicaUpsertStatement(db: D1DatabaseLike, m: MusicaUpsert): D1PreparedStatement {
  // Fase D: quem monta um upsert vai gravar música — então o catálogo em cache
  // (60 s, por isolate) é esquecido já aqui. É o único ponto por onde TODOS os
  // caminhos de gravação passam (editor, gestão, pre-save, migração, correções
  // de admin), então nenhum fica de fora. Esquecer no momento de MONTAR, e não
  // depois de gravar, deixa uma janela mínima em que uma leitura simultânea
  // pode recachear o dado velho — e aí ele vive os 60 s do TTL, que é o mesmo
  // atraso que existiria sem invalidação nenhuma.
  invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS);
  // E a foto do catálogo no KV, que é compartilhada por todos os isolates
  // (services/fotoCatalogoKv.ts): sem isto, uma música editada só apareceria
  // na próxima rodada do cron. Sem `await`: quem grava música não pode ficar
  // mais lento por causa de uma otimização de leitura, e a função nunca lança.
  void invalidarFotoMusicas();
  return db.prepare(MUSICAS_UPSERT_SQL).bind(...valoresMusicaUpsert(m));
}

/**
 * Os valores do upsert, na ordem de `MUSICAS_UPSERT_COLUNAS`.
 *
 * Mora fora de `buildMusicaUpsertStatement` para que a reconciliação planilha -> D1
 * (musicasReconciliacaoD1.ts) possa comparar com o que está no banco usando EXATAMENTE
 * os mesmos valores que seriam gravados. Se um dia a conversão mudar (um `?? null` virar
 * `|| null`, por exemplo), a comparação muda junto e continua certa — duas cópias da
 * conversão divergiriam em silêncio, e o efeito seria regravar linha que não mudou
 * (caro) ou não regravar linha que mudou (errado).
 */
export function valoresMusicaUpsert(m: MusicaUpsert): (string | number | null)[] {
  return [
    chaveMusica(m.idTopico, m.codigoUnico, m.titulo),
    m.codigoUnico || null,
    m.idTopico ?? null,
    m.titulo,
    m.artista,
    m.artista2 ?? null,
    m.artista3 ?? null,
    m.artista4 ?? null,
    m.artista5 ?? null,
    m.artista6 ?? null,
    m.album ?? null,
    m.album2 ?? null,
    m.album3 ?? null,
    m.album4 ?? null,
    m.album5 ?? null,
    m.capaUrl ?? null,
    m.audioUrl ?? null,
    m.letra ?? null,
    m.letraSincronizada ?? null,
    m.genero ?? null,
    m.tipoSingle ?? null,
    m.tipoMusica ?? null,
    m.dataLancamento ?? null,
    m.dataLancamentoIso ?? null,
    m.weeks ?? null,
    m.weeksVideo ?? null,
    m.ordem ?? null,
    m.idCriador ?? null,
    m.comentariosPara ?? null,
    m.metacriticPorJogador ?? null,
    m.metacriticMedia ?? null,
    m.pendente ? 1 : 0,
    m.reportadoIncorreto ? 1 : 0,
    m.shopJson ?? null,
    m.lojaInfo ?? null,
    m.arteExtraJson ?? null,
  ];
}

/**
 * topicId → título, lendo SÓ os tópicos pedidos pela PK/índice de `musicas`.
 * Espelha titulosVideosPorTopico (videosD1Leitura): existe para o ticker de
 * atividade recente não precisar da aba "Musicas" inteira — 917 linhas e
 * ~1,35 MB a cada 60 s por tela aberta, com um JSON.parse por linha, depois
 * que a aba virou "D1 primeiro" (11/12).
 *
 * `null` = não deu para responder pelo D1 (sem banco ou erro): quem chama
 * volta ao caminho antigo, nunca mostra a tela sem título.
 */
export async function titulosMusicasPorTopico(ids: string[]): Promise<Map<string, string> | null> {
  const db = getCatalogoDb();
  if (!db) return null;
  const unicos = [...new Set(ids.map((i) => String(i ?? "").trim()).filter(Boolean))];
  const mapa = new Map<string, string>();
  if (!unicos.length) return mapa;
  try {
    const rows =
      (
        await db
          .prepare(`SELECT id_topico, titulo FROM musicas WHERE id_topico IN (${unicos.map(() => "?").join(", ")})`)
          .bind(...unicos)
          .all<{ id_topico: string; titulo: string | null }>()
      ).results || [];
    for (const r of rows) {
      const titulo = (r.titulo ?? "").trim();
      if (titulo) mapa.set(chaveDeBusca(r.id_topico), titulo);
    }
    return mapa;
  } catch (err) {
    console.warn("[musicasDbService] títulos por tópico falharam, caindo pra planilha:", err);
    return null;
  }
}
