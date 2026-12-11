// "Planilha virtual" no D1 — fonte de verdade das abas do catálogo que estão
// "D1 primeiro" (ver docs/superpowers/specs/2026-11-18-catalogo-d1-primeiro-design.md).
//
// Guarda cada linha da aba INTEIRA, posicional: (planilha, aba, linha) ->
// células em JSON, exatamente como o texto foi gravado (sem reformatar —
// número/booleano viram texto com String()). A leitura imita a resposta da
// API do Sheets: células vazias no fim da linha e linhas vazias no fim do
// resultado são aparadas; linha vazia no meio vira [].
//
// As funções que gravam DEVOLVEM statements (não executam), pra entrarem no
// mesmo db.batch do item da fila de backup — a gravação no D1 e o item da
// fila acontecem juntos ou nenhum dos dois.
import { getCatalogoDb, type D1PreparedStatement } from "./catalogoDbService";

export const PLANILHA_VIRTUAL_CREATE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS planilha_virtual (
    planilha TEXT NOT NULL,
    aba TEXT NOT NULL,
    linha INTEGER NOT NULL,
    celulas_json TEXT NOT NULL,
    chave TEXT,
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (planilha, aba, linha)
  )`,
  `CREATE TABLE IF NOT EXISTS fila_backup_planilha (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    planilha TEXT NOT NULL,
    aba TEXT NOT NULL,
    operacao TEXT NOT NULL CHECK (operacao IN ('update','append','delete','clear')),
    intervalo TEXT,
    valores_json TEXT,
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    tentativas INTEGER NOT NULL DEFAULT 0,
    ultimo_erro TEXT
  )`,
  "CREATE INDEX IF NOT EXISTS idx_fila_backup_aba ON fila_backup_planilha(planilha, aba, id)",
  // Conferência otimista (revisão C1): uma gravação que leu a linha e só
  // depois grava a linha INTEIRA inclui um INSERT aqui que só acontece se a
  // linha mudou nesse meio-tempo — e o CHECK faz o lote inteiro falhar
  // (rollback). Nunca guarda nada.
  `CREATE TABLE IF NOT EXISTS planilha_virtual_guarda (
    falhou INTEGER NOT NULL CHECK (falhou = 0)
  )`,
];

/** Mensagem de erro do D1/SQLite quando a conferência otimista recusa o lote. */
/**
 * Mudanças de schema para um banco que JÁ tem `planilha_virtual` de antes
 * (CREATE TABLE IF NOT EXISTS não acrescenta coluna). Cada uma roda sozinha,
 * com o erro de "coluna já existe" ignorado por quem chama (porteiroD1).
 */
export const PLANILHA_VIRTUAL_ALTERS: string[] = ["ALTER TABLE planilha_virtual ADD COLUMN chave TEXT"];

/**
 * Índices que dependem de uma coluna de PLANILHA_VIRTUAL_ALTERS: só podem ser
 * criados DEPOIS dos ALTERs. Num banco que já tinha `planilha_virtual` sem a
 * coluna `chave` (produção, 11/12), criar este índice junto dos CREATE TABLE
 * falhava com "no such column: chave" e derrubava o lote inteiro — e com ele
 * todo o painel de admin.
 *
 * Índice da coluna-chave de cada aba (ver CHAVE_POR_ABA): é o que deixa o
 * Fórum pegar SÓ as linhas de comentário de um tópico, em vez da aba inteira.
 * Sem ele, abrir um tópico leria as ~1.400 linhas de "Comentarios_Musicas" a
 * cada vez (orçamento de linhas lidas do D1).
 */
export const PLANILHA_VIRTUAL_INDICES_APOS_ALTER: string[] = [
  "CREATE INDEX IF NOT EXISTS idx_planilha_virtual_chave ON planilha_virtual(planilha, aba, chave)",
];

/** Erro do SQLite quando a coluna do ALTER já existe (o ALTER já rodou antes). */
export const ehColunaJaExiste = (err: unknown) => /duplicate column name/i.test(err instanceof Error ? err.message : String(err));

/** Erro do SQLite quando o banco ainda não tem a coluna de um ALTER (banco antigo). */
export const ehColunaInexistente = (err: unknown) => /no such column/i.test(err instanceof Error ? err.message : String(err));

export const ehConflitoDeLinha = (err: unknown) => /CHECK constraint failed/i.test(err instanceof Error ? err.message : String(err));

const MAX_COL = 701; // ZZ

export interface IntervaloA1 {
  c1: number;
  r1: number;
  c2: number | null;
  r2: number | null;
}

function colunaParaIndice(letras: string): number {
  let n = 0;
  for (const ch of letras.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function indiceParaColuna(i: number): string {
  let n = i + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function parseCelula(ref: string): { c: number | null; r: number | null } {
  const m = ref.trim().match(/^([A-Za-z]*)(\d*)$/);
  if (!m) throw new Error(`Intervalo A1 inválido: "${ref}"`);
  return { c: m[1] ? colunaParaIndice(m[1]) : null, r: m[2] ? Number(m[2]) : null };
}

/** Colunas 0-based, linhas 1-based; null = aberto. Aceita "Aba!A1:B2" (ignora a aba). */
export function parseA1(range: string): IntervaloA1 {
  const semAba = range.includes("!") ? range.slice(range.lastIndexOf("!") + 1) : range;
  const [a, b] = semAba.split(":");
  const ini = parseCelula(a);
  const fim = b === undefined ? ini : parseCelula(b);
  return {
    c1: ini.c ?? 0,
    r1: ini.r ?? 1,
    c2: fim.c ?? (b === undefined ? ini.c : MAX_COL),
    r2: fim.r ?? (b === undefined ? ini.r : null),
  };
}

function db() {
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

function aparar(celulas: string[]): string[] {
  const c = [...celulas];
  while (c.length && (c[c.length - 1] === "" || c[c.length - 1] == null)) c.pop();
  return c;
}

function celulaTexto(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

/**
 * Coluna (0 = A) que identifica a linha em cada aba "D1 primeiro" — a chave
 * indexada da planilha virtual. É o mesmo valor que `abas_espelho` guarda em
 * `chave` (mesma normalização), então o Fórum faz a MESMA consulta nas duas
 * tabelas, só trocando o nome.
 *
 * Aba que não está aqui simplesmente não tem chave (grava NULL): nada quebra,
 * só não dá para pedir "as linhas de X" sem ler a aba toda.
 */
export const CHAVE_POR_ABA: Record<string, number> = {
  // Comentário: coluna A = ID do tópico comentado.
  Comentarios_Musicas: 0,
  Comentarios_Albuns: 0,
  Comentarios_MV: 0,
  // Catálogo: coluna B = "ID do tópico" (em "Music Videos" o ID real é F,
  // "message_thread_id" — B lá é o título do tópico).
  Musicas: 1,
  Albuns: 1,
  "Music Videos": 5,
  // Material extra (Shop/Info/Visual): coluna A = Código único.
  Extra_Musicas: 0,
  Extra_Albuns: 0,
};

/**
 * Mesma normalização de `normalizeComparison` (googleSheetsService), copiada
 * aqui de propósito: googleSheetsService importa o porteiro, que importa este
 * arquivo — importar de volta fecharia o ciclo. Tem que continuar igual: é o
 * que faz a chave gravada bater com a chave procurada (e com `abas_espelho`).
 */
export function chaveDeBusca(valor: unknown): string {
  return String(valor ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\s+/g, " ");
}

/** A chave desta linha nesta aba (null = aba sem chave, ou célula vazia). */
export function chaveDaLinha(aba: string, celulas: string[]): string | null {
  const col = CHAVE_POR_ABA[aba];
  if (col === undefined) return null;
  const k = chaveDeBusca(celulas[col]);
  return k || null;
}

/**
 * "Cabeçalho + só as linhas destas chaves", já preparada para ir junto com
 * outras consultas numa ida só ao D1 (`db.batch`). Mesma forma do que
 * `prepararLinhasPorChave` (abas_espelho) devolve, para o Fórum tratar as
 * duas fontes com o mesmo código.
 */
export function prepararLinhasPorChaveVirtual(
  db: { prepare: (sql: string) => { bind: (...a: unknown[]) => unknown } },
  planilha: string,
  aba: string,
  chaves: string[],
): unknown {
  const ks = [...new Set(chaves.map(chaveDeBusca).filter(Boolean))];
  return db
    .prepare(
      `SELECT linha, celulas_json FROM planilha_virtual
       WHERE planilha = ? AND aba = ? AND (linha = 1 OR chave IN (${ks.map(() => "?").join(",")})) ORDER BY linha`,
    )
    .bind(planilha, aba, ...ks);
}

/** As mesmas linhas, numa consulta própria. null = sem D1 ou sem chave pedida. */
export async function linhasPorChaveVirtual(
  planilha: string,
  aba: string,
  chaves: string[],
): Promise<{ linha: number; celulas_json: string }[] | null> {
  const d = getCatalogoDb();
  const ks = [...new Set(chaves.map(chaveDeBusca).filter(Boolean))];
  if (!d || !ks.length) return null;
  const r = await (
    prepararLinhasPorChaveVirtual(d as never, planilha, aba, ks) as {
      all: <T>() => Promise<{ results?: T[] }>;
    }
  ).all<{ linha: number; celulas_json: string }>();
  return r.results || [];
}

async function linhasExistentes(
  planilha: string,
  aba: string,
  r1: number,
  r2: number | null,
): Promise<Map<number, string[]>> {
  const res = await db()
    .prepare(
      `SELECT linha, celulas_json FROM planilha_virtual
       WHERE planilha = ? AND aba = ? AND linha >= ? AND linha <= ? ORDER BY linha`,
    )
    .bind(planilha, aba, r1, r2 ?? 2_147_483_647)
    .all<{ linha: number; celulas_json: string }>();
  const mapa = new Map<number, string[]>();
  for (const row of res.results || []) mapa.set(row.linha, JSON.parse(row.celulas_json));
  return mapa;
}

/** Falha o lote (CHECK) se a linha não estiver mais como foi lida. */
function stmtConferirLinha(planilha: string, aba: string, linha: number, lida: string[] | undefined): D1PreparedStatement {
  return db()
    .prepare(
      `INSERT INTO planilha_virtual_guarda (falhou)
       SELECT 1 WHERE (SELECT celulas_json FROM planilha_virtual WHERE planilha = ? AND aba = ? AND linha = ?) IS NOT ?`,
    )
    .bind(planilha, aba, linha, lida === undefined ? null : JSON.stringify(lida));
}

function stmtGravarLinha(planilha: string, aba: string, linha: number, celulas: string[]): D1PreparedStatement {
  const c = aparar(celulas);
  if (c.length === 0) {
    return db()
      .prepare("DELETE FROM planilha_virtual WHERE planilha = ? AND aba = ? AND linha = ?")
      .bind(planilha, aba, linha);
  }
  return db()
    .prepare(
      `INSERT INTO planilha_virtual (planilha, aba, linha, celulas_json, chave, atualizado_em)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(planilha, aba, linha) DO UPDATE SET
         celulas_json = excluded.celulas_json, chave = excluded.chave, atualizado_em = excluded.atualizado_em`,
    )
    .bind(planilha, aba, linha, JSON.stringify(c), chaveDaLinha(aba, c));
}

export async function lerIntervalo(planilha: string, aba: string, range: string): Promise<string[][]> {
  const { c1, r1, c2, r2 } = parseA1(range);
  const mapa = await linhasExistentes(planilha, aba, r1, r2);
  if (mapa.size === 0) return [];
  const ultima = Math.max(...mapa.keys());
  const out: string[][] = [];
  for (let l = r1; l <= ultima; l++) {
    const celulas = mapa.get(l) || [];
    out.push(aparar(celulas.slice(c1, (c2 ?? MAX_COL) + 1)));
  }
  while (out.length && out[out.length - 1].length === 0) out.pop();
  return out;
}

export async function gravarIntervalo(
  planilha: string,
  aba: string,
  range: string,
  valores: unknown[][],
): Promise<D1PreparedStatement[]> {
  const { c1, r1 } = parseA1(range);
  if (valores.length === 0) return [];
  const mapa = await linhasExistentes(planilha, aba, r1, r1 + valores.length - 1);
  const conferir: D1PreparedStatement[] = [];
  const gravar = valores.map((linhaValores, i) => {
    const linha = r1 + i;
    conferir.push(stmtConferirLinha(planilha, aba, linha, mapa.get(linha)));
    const celulas = [...(mapa.get(linha) || [])];
    linhaValores.forEach((v, j) => {
      while (celulas.length < c1 + j) celulas.push("");
      celulas[c1 + j] = celulaTexto(v);
    });
    return stmtGravarLinha(planilha, aba, linha, celulas);
  });
  return [...conferir, ...gravar];
}

export async function limparIntervalo(planilha: string, aba: string, range: string): Promise<D1PreparedStatement[]> {
  const { c1, r1, c2, r2 } = parseA1(range);
  const mapa = await linhasExistentes(planilha, aba, r1, r2);
  const conferir: D1PreparedStatement[] = [];
  const gravar: D1PreparedStatement[] = [];
  for (const [linha, celulas] of mapa) {
    conferir.push(stmtConferirLinha(planilha, aba, linha, celulas));
    const novo = [...celulas];
    for (let c = c1; c <= Math.min(c2 ?? MAX_COL, novo.length - 1); c++) novo[c] = "";
    gravar.push(stmtGravarLinha(planilha, aba, linha, novo));
  }
  return [...conferir, ...gravar];
}

/** Número da última linha gravada da aba (0 = vazia). MAX pela PK: lê 1 linha. */
export async function ultimaLinha(planilha: string, aba: string): Promise<number> {
  const r = await db()
    .prepare("SELECT max(linha) AS m FROM planilha_virtual WHERE planilha = ? AND aba = ?")
    .bind(planilha, aba)
    .all<{ m: number | null }>();
  return r.results?.[0]?.m ?? 0;
}

export async function proximaLinhaAppend(planilha: string, aba: string): Promise<number> {
  return (await ultimaLinha(planilha, aba)) + 1;
}

/** Remove as linhas e desloca as de baixo (mesma semântica do deleteDimension do Sheets). */
export async function removerLinhas(planilha: string, aba: string, linhas1: number[]): Promise<D1PreparedStatement[]> {
  const ordenadas = [...new Set(linhas1)].sort((a, b) => b - a);
  const out: D1PreparedStatement[] = [];
  for (const r of ordenadas) {
    out.push(
      db().prepare("DELETE FROM planilha_virtual WHERE planilha = ? AND aba = ? AND linha = ?").bind(planilha, aba, r),
    );
    // Dois passos pra não colidir com a chave primária no meio do UPDATE.
    out.push(
      db()
        .prepare("UPDATE planilha_virtual SET linha = -(linha - 1) WHERE planilha = ? AND aba = ? AND linha > ?")
        .bind(planilha, aba, r),
    );
    out.push(
      db()
        .prepare("UPDATE planilha_virtual SET linha = -linha WHERE planilha = ? AND aba = ? AND linha < 0")
        .bind(planilha, aba),
    );
  }
  return out;
}

/** Troca o conteúdo inteiro da aba (carga inicial). */
export async function substituirAba(planilha: string, aba: string, linhas: string[][]): Promise<D1PreparedStatement[]> {
  const out: D1PreparedStatement[] = [
    db().prepare("DELETE FROM planilha_virtual WHERE planilha = ? AND aba = ?").bind(planilha, aba),
  ];
  linhas.forEach((celulas, i) => {
    if (aparar(celulas.map(celulaTexto)).length) out.push(stmtGravarLinha(planilha, aba, i + 1, celulas.map(celulaTexto)));
  });
  return out;
}

export function itemFila(
  planilha: string,
  aba: string,
  operacao: "update" | "append" | "delete" | "clear",
  intervalo: string | null,
  valores: unknown,
): D1PreparedStatement {
  return db()
    .prepare("INSERT INTO fila_backup_planilha (planilha, aba, operacao, intervalo, valores_json) VALUES (?, ?, ?, ?, ?)")
    .bind(planilha, aba, operacao, intervalo, valores === undefined ? null : JSON.stringify(valores));
}
