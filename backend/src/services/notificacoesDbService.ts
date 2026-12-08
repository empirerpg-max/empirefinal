// Notificações (sino) no D1 — fase D, Task 2, achado A1 do plano
// docs/superpowers/plans/2026-12-08-fase-d-desempenho.md.
//
// O problema: `getNotificacoesController` lia a aba `Notificacoes` INTEIRA
// (`A:ZZ`), sem cache nenhum do controller, para devolver as 50 últimas de UM
// jogador — e o sino está na casca do app, então toda tela que o jogador abre
// pagava uma leitura de aba inteira. Medido em
// `scripts/navegador/custo-servidor.json`.
//
// A troca: a mesma lista sai de um `SELECT ... WHERE dono_norm = ? ORDER BY
// data_ms DESC, linha DESC LIMIT 50`. A aba continua recebendo cópia pela fila
// de backup que já existe (`fila_backup_planilha`, despachada pelo cron) — P4
// do plano: a planilha deixa de ser a fonte lida, mas continua cheia e
// conferível, e nada é apagado dela.
//
// A virada é por ESTADO, não por deploy: a leitura só passa para o D1 quando o
// admin roda a migração e ela confere a contagem dos dois lados
// (`/api/admin/notificacoes-d1/migrar`). Enquanto isso, tudo segue na planilha,
// idêntico a hoje. Para voltar atrás basta desligar o estado.
import { getCatalogoDb, type D1DatabaseLike, type D1PreparedStatement } from "./catalogoDbService";
import { normalizeComparison, normalizeText } from "./googleSheetsService";
import { definirEstadoAba, estadoAbaSemCache, limparCacheEstado } from "./porteiroD1";
import { itemFila } from "./planilhaVirtualD1";

export const NOTIF_ABA = "Notificacoes";

/** A coluna J da aba guarda "Lida": é a única célula que o sino reescreve. */
const COLUNA_LIDA = "J";

export const NOTIFICACAO_CREATE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS notificacao (
    id TEXT PRIMARY KEY,
    dono_id TEXT NOT NULL,
    dono_norm TEXT NOT NULL,
    autor_id TEXT NOT NULL DEFAULT '',
    autor_nome TEXT NOT NULL DEFAULT '',
    tipo_media TEXT NOT NULL DEFAULT '',
    titulo_media TEXT NOT NULL DEFAULT '',
    topico_id TEXT NOT NULL DEFAULT '',
    comentario TEXT NOT NULL DEFAULT '',
    data_br TEXT NOT NULL DEFAULT '',
    data_ms INTEGER NOT NULL DEFAULT 0,
    lida INTEGER NOT NULL DEFAULT 0,
    evento TEXT NOT NULL DEFAULT '',
    linha INTEGER NOT NULL
  )`,
  // A ordem do sino é por DATA (não pela posição na aba: a notificação
  // retroativa do backfill entra no fim da aba com data antiga) e empate de
  // data desempata pela posição na aba, de baixo para cima — exatamente o
  // `sort` que o controller fazia em memória. O índice cobre o WHERE e as
  // duas colunas da ordenação, então a consulta nunca varre a tabela.
  `CREATE INDEX IF NOT EXISTS idx_notificacao_dono ON notificacao(dono_norm, data_ms DESC, linha DESC)`,
];

function db(): D1DatabaseLike {
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

const tabelasProntas = new WeakMap<object, Promise<void>>();

export function garantirTabelaNotificacao(): Promise<void> {
  const d = db();
  let p = tabelasProntas.get(d);
  if (!p) {
    p = d
      .batch(NOTIFICACAO_CREATE_STATEMENTS.map((s) => d.prepare(s)))
      .then(() => undefined)
      .catch((err) => {
        tabelasProntas.delete(d);
        throw err;
      });
    tabelasProntas.set(d, p);
  }
  return p;
}

// ------------------------------------------------------- a linha da aba

export interface Notificacao {
  id: string;
  ownerId: string;
  autorId: string;
  autorNome: string;
  tipoMedia: string;
  tituloMedia: string;
  topicId: string;
  comentario: string;
  data: string;
  lida: boolean;
  evento: string;
}

/**
 * Data "dd/mm/aaaa hh:mm:ss" em milissegundos. Igual ao `parseDataBR` que o
 * controller usa: o que não dá para ler vale 0 (vai para o fim da lista).
 * Duplicado de propósito — este serviço é a fonte da ordenação agora, e os
 * dois têm de concordar; o comparador em `scripts/notificacoes-d1.test.ts`
 * reprova se divergirem.
 */
export function dataBRemMs(data: string): number {
  const m = (data || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return 0;
  const [, d, mo, y, h = "0", mi = "0", se = "0"] = m;
  return Date.UTC(+y, +mo - 1, +d, +h, +mi, +se);
}

/** Lê uma linha da aba exatamente como o controller lia (colunas A..K). */
export function daLinhaDaAba(r: string[]): Notificacao {
  return {
    id: r[0] || "",
    ownerId: r[1] || "",
    autorId: r[2] || "",
    autorNome: normalizeText(r[3]),
    tipoMedia: r[4] || "",
    tituloMedia: normalizeText(r[5]),
    topicId: r[6] || "",
    comentario: normalizeText(r[7]),
    data: r[8] || "",
    lida: (r[9] || "").trim().toUpperCase() === "TRUE",
    evento: (r[10] || "").trim() || "comentario_forum",
  };
}

const SQL_UPSERT = `INSERT INTO notificacao
  (id, dono_id, dono_norm, autor_id, autor_nome, tipo_media, titulo_media, topico_id, comentario, data_br, data_ms, lida, evento, linha)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    dono_id = excluded.dono_id, dono_norm = excluded.dono_norm, autor_id = excluded.autor_id,
    autor_nome = excluded.autor_nome, tipo_media = excluded.tipo_media, titulo_media = excluded.titulo_media,
    topico_id = excluded.topico_id, comentario = excluded.comentario, data_br = excluded.data_br,
    data_ms = excluded.data_ms, lida = excluded.lida, evento = excluded.evento, linha = excluded.linha`;

/** Declaração (não executada) que grava uma notificação, para entrar num `db.batch`. */
export function statementGravar(d: D1DatabaseLike, n: Notificacao, linha: number): D1PreparedStatement {
  return d
    .prepare(SQL_UPSERT)
    .bind(
      n.id,
      n.ownerId,
      normalizeComparison(n.ownerId),
      n.autorId,
      n.autorNome,
      n.tipoMedia,
      n.tituloMedia,
      n.topicId,
      n.comentario,
      n.data,
      dataBRemMs(n.data),
      n.lida ? 1 : 0,
      n.evento,
      linha,
    );
}

// ------------------------------------------------------------- leitura

interface LinhaD1 {
  id: string;
  dono_id: string;
  autor_id: string;
  autor_nome: string;
  tipo_media: string;
  titulo_media: string;
  topico_id: string;
  comentario: string;
  data_br: string;
  lida: number;
  evento: string;
}

const daLinhaD1 = (r: LinhaD1): Notificacao => ({
  id: r.id,
  ownerId: r.dono_id,
  autorId: r.autor_id,
  autorNome: r.autor_nome,
  tipoMedia: r.tipo_media,
  tituloMedia: r.titulo_media,
  topicId: r.topico_id,
  comentario: r.comentario,
  data: r.data_br,
  lida: r.lida === 1,
  evento: r.evento,
});

// Tabela vazia = ninguém migrou ainda. Memo por isolate: uma vez com linha,
// nunca volta a ficar vazia (nada apaga notificação), então a confirmação
// custa uma consulta por isolate, não uma por pedido.
let temLinha = false;

/**
 * As 50 últimas do dono, já na ordem do sino, e quantas delas não foram lidas.
 * Devolve `null` quando a tabela está VAZIA — aí quem chama volta para a
 * planilha, em vez de mostrar um sino vazio a todo mundo.
 */
export async function listarDoDono(
  donoId: string,
  limite = 50,
): Promise<{ items: Notificacao[]; naoLidas: number } | null> {
  await garantirTabelaNotificacao();
  const r = await db()
    .prepare(
      `SELECT id, dono_id, autor_id, autor_nome, tipo_media, titulo_media, topico_id, comentario, data_br, lida, evento
       FROM notificacao WHERE dono_norm = ? AND id <> '' ORDER BY data_ms DESC, linha DESC LIMIT ?`,
    )
    .bind(normalizeComparison(donoId), limite)
    .all<LinhaD1>();
  const items = (r.results ?? []).map(daLinhaD1);
  if (!items.length && !temLinha) {
    const c = await db().prepare("SELECT 1 AS tem FROM notificacao LIMIT 1").all<{ tem: number }>();
    if (!c.results?.length) return null;
    temLinha = true;
  }
  // Como antes: "não lidas" é contado DENTRO das 50 devolvidas, não na tabela
  // inteira (mudar isso mudaria o número no sino do jogador).
  return { items, naoLidas: items.filter((n) => !n.lida).length };
}

// ------------------------------------------------------------- gravação

/** Linha da aba de uma notificação do dono, ou `null` se não for dele/não existir. */
async function linhaDoDono(donoId: string, id: string): Promise<{ linha: number; lida: boolean } | null> {
  const r = await db()
    .prepare("SELECT linha, lida FROM notificacao WHERE id = ? AND dono_norm = ?")
    .bind(id, normalizeComparison(donoId))
    .all<{ linha: number; lida: number }>();
  const row = r.results?.[0];
  return row ? { linha: row.linha, lida: row.lida === 1 } : null;
}

/**
 * Marca UMA como lida: grava no D1 e enfileira a célula J da aba, no MESMO
 * `db.batch` (ou a planilha ficaria para trás se o segundo passo falhasse).
 * Devolve `false` se a notificação não é do dono ou não existe — quem chama
 * responde 404, igual a hoje, sem dizer qual dos dois casos é.
 */
export async function marcarLida(donoId: string, id: string): Promise<boolean> {
  await garantirTabelaNotificacao();
  const alvo = await linhaDoDono(donoId, id);
  if (!alvo) return false;
  if (alvo.lida) return true; // já lida: sucesso sem gravar, igual a hoje
  const d = db();
  await d.batch([
    d.prepare("UPDATE notificacao SET lida = 1 WHERE id = ?").bind(id),
    itemFila("principal", NOTIF_ABA, "update", `${COLUNA_LIDA}${alvo.linha}`, [["TRUE"]]),
  ]);
  return true;
}

/** Marca TODAS as não lidas do dono: um UPDATE e uma célula na fila por linha. */
export async function marcarTodasLidas(donoId: string): Promise<number> {
  await garantirTabelaNotificacao();
  const norm = normalizeComparison(donoId);
  const r = await db()
    .prepare("SELECT linha FROM notificacao WHERE dono_norm = ? AND lida = 0 ORDER BY linha")
    .bind(norm)
    .all<{ linha: number }>();
  const linhas = (r.results ?? []).map((x) => x.linha);
  if (!linhas.length) return 0;
  const d = db();
  await d.batch([
    d.prepare("UPDATE notificacao SET lida = 1 WHERE dono_norm = ? AND lida = 0").bind(norm),
    ...linhas.map((l) => itemFila("principal", NOTIF_ABA, "update", `${COLUNA_LIDA}${l}`, [["TRUE"]])),
  ]);
  return linhas.length;
}

/**
 * Espelha uma notificação recém-gravada na aba (caminho de hoje, com a leitura
 * ainda na planilha): melhor esforço, nunca lança, nunca atrasa a ação que a
 * originou. É o que mantém o D1 pronto para a virada.
 */
export async function espelharNotificacao(n: Notificacao, linha: number): Promise<void> {
  try {
    const d = getCatalogoDb();
    if (!d || !linha) return;
    await garantirTabelaNotificacao();
    await statementGravar(d, n, linha).run();
  } catch (err) {
    console.warn("[notificacoesDbService] Falha ao espelhar notificação no D1 (ignorado):", err);
  }
}

/** A próxima linha livre da aba, pelo que o D1 conhece. */
export async function proximaLinha(): Promise<number> {
  await garantirTabelaNotificacao();
  const r = await db().prepare("SELECT MAX(linha) AS m FROM notificacao").all<{ m: number | null }>();
  return (r.results?.[0]?.m ?? 1) + 1;
}

// ------------------------------------------------------------- migração

export interface ResultadoMigracao {
  total: number;
  naoLidas: number;
  totalNoD1: number;
  naoLidasNoD1: number;
  conferido: boolean;
}

/**
 * Carga única da aba inteira para o D1 (P5 do plano: tudo, nada é apagado da
 * aba) e conferência de contagem — nº de linhas e nº de não lidas iguais nos
 * dois lados. `conferido: false` significa NÃO LIGUE a leitura pelo D1.
 */
export async function migrarDaAba(linhas: string[][]): Promise<ResultadoMigracao> {
  await garantirTabelaNotificacao();
  const d = db();
  const corpo = linhas.length > 1 ? linhas.slice(1) : [];
  const itens: { n: Notificacao; linha: number }[] = [];
  corpo.forEach((r, i) => {
    const n = daLinhaDaAba(r);
    if (n.id) itens.push({ n, linha: i + 2 }); // +2: linha 1 é o cabeçalho
  });
  for (let i = 0; i < itens.length; i += 100) {
    const pedaco = itens.slice(i, i + 100);
    await d.batch(pedaco.map(({ n, linha }) => statementGravar(d, n, linha)));
  }
  const c = await d
    .prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN lida = 0 THEN 1 ELSE 0 END) AS nao FROM notificacao")
    .all<{ total: number; nao: number | null }>();
  const totalNoD1 = c.results?.[0]?.total ?? 0;
  const naoLidasNoD1 = c.results?.[0]?.nao ?? 0;
  const total = itens.length;
  const naoLidas = itens.filter(({ n }) => !n.lida).length;
  if (total > 0) temLinha = true;
  return { total, naoLidas, totalNoD1, naoLidasNoD1, conferido: total === totalNoD1 && naoLidas === naoLidasNoD1 };
}

// ----------------------------------------------------------- liga/desliga

const CACHE_ESTADO_MS = 30_000;
let estadoCache: { ligada: boolean; ate: number } | null = null;

/** A leitura do sino já vem do D1? Cache de 30 s por isolate. */
export async function leituraNoD1(): Promise<boolean> {
  if (estadoCache && estadoCache.ate > Date.now()) return estadoCache.ligada;
  try {
    if (!getCatalogoDb()) return false;
    const ligada = (await estadoAbaSemCache(NOTIF_ABA)) === "on";
    estadoCache = { ligada, ate: Date.now() + CACHE_ESTADO_MS };
    return ligada;
  } catch (err) {
    console.warn("[notificacoesDbService] Falha ao ler o estado do sino no D1 (segue na planilha):", err);
    return estadoCache?.ligada ?? false;
  }
}

export async function definirLeituraNoD1(ligada: boolean): Promise<void> {
  await garantirTabelaNotificacao();
  await definirEstadoAba(NOTIF_ABA, ligada ? "on" : "off");
  estadoCache = { ligada, ate: Date.now() + CACHE_ESTADO_MS };
}

/** Só para teste: zera os memos por isolate. */
export function _zerarCacheEstadoParaTeste(): void {
  estadoCache = null;
  temLinha = false;
  limparCacheEstado();
}
