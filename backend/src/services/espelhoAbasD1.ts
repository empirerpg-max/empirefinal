// Espelho GENÉRICO de abas da planilha no D1 — migração dos ÁLBUNS
// (2026-11-14): "Albuns", "Extra_Albuns" e "Comentarios_Albuns".
//
// Em vez de uma tabela com uma coluna por campo (como vídeos), cada linha da
// aba é guardada INTEIRA: as células exatamente como a API do Sheets devolve
// (FORMATTED_VALUE, com as vazias do fim cortadas), em JSON, na mesma
// posição (linha) da planilha — inclusive o cabeçalho (linha 1), colunas sem
// título e linhas em branco no meio. Não existe campo que "não coube": a
// cópia é sem perda por construção, e a validação compara linha a linha.
//
// Colunas extraídas (só pra busca rápida, nunca fonte de verdade):
//   chave  — "ID do tópico" (Albuns B / Comentarios_Albuns A) ou o
//            "Código único" (Extra_Albuns A);
//   codigo — "Código único" (Albuns L) — PODE repetir (versões do mesmo
//            álbum), por isso nada aqui é UNIQUE além de (aba, linha);
//   chaves_busca — "|v1|v2|": valores curtos normalizados da linha, pra
//            achar só os comentários de um tópico (mesma regra de vídeos).
//
// Sincronização: as abas são pequenas (centenas de linhas), então qualquer
// escrita relê a aba inteira (sem cache) e troca o conteúdo no D1 de forma
// atômica (rascunho + db.batch). O cron compara planilha x D1 e corrige.
import { getCatalogoDb } from "./catalogoDbService";
import { normalizeComparison, normalizeText, readValuesFresh } from "./googleSheetsService";
import { PLANILHA_PRINCIPAL_ID, abaDoPorteiro, estadoAba } from "./porteiroD1";
import { lerIntervalo, prepararLinhasPorChaveVirtual } from "./planilhaVirtualD1";

/**
 * Esta aba já é "D1 PRIMEIRO"? (fases 2 e 3 da spec 2026-11-18)
 *
 * Nesse caso a verdade da aba é `planilha_virtual` — o app grava lá e a
 * planilha só recebe a cópia de backup. `abas_espelho` (que é o contrário:
 * cópia da planilha) não é mais atualizado nem lido para essa aba: quem
 * perguntar "as linhas do tópico X" tem que perguntar na tabela certa, senão
 * serviria comentário velho, que é o pior defeito possível aqui.
 */
export async function abaEhD1Primeiro(aba: string): Promise<boolean> {
  if (!abaDoPorteiro(PLANILHA_PRINCIPAL_ID, aba)) return false;
  try {
    const e = await estadoAba(PLANILHA_PRINCIPAL_ID, aba);
    // "pausado" = indo embora, mas as leituras continuam no D1 (ver porteiroD1).
    return e === "on" || e === "pausado";
  } catch {
    return false;
  }
}

// As abas de COMENTÁRIO de música e vídeo entraram em 09/12 (dono: "é urgente resolver essa leitura e lentidão"): com
// elas espelhadas, o Fórum lê os comentários de um tópico direto do D1 (`linhasPorChaveD1`), em vez de puxar a aba
// inteira do Google a cada abertura. São as abas mais compridas do app — por isso a sincronização passou a gravar só a
// diferença (planoDeSincronizacao) e a ler só as colunas que existem (FAIXA).
export const ABAS_ALBUM = ["Albuns", "Extra_Albuns", "Comentarios_Albuns", "Comentarios_Musicas", "Comentarios_MV"] as const;
export type AbaEspelhada = (typeof ABAS_ALBUM)[number];

/** Índices (0 = coluna A) usados pra extrair chave/código de cada aba. */
const CONFIG: Record<AbaEspelhada, { chave: number; codigo: number | null; busca: boolean; faixa?: string }> = {
  Albuns: { chave: 1, codigo: 11, busca: false },
  Extra_Albuns: { chave: 0, codigo: 0, busca: false },
  Comentarios_Albuns: { chave: 0, codigo: null, busca: true },
  // A..H é tudo que as rotas de comentário leem (A tópico, B jogador, C nome, D texto, E/F data, G resposta,
  // H "sem avaliação"); ler A:ZZ numa aba de milhares de linhas é desperdício puro.
  Comentarios_Musicas: { chave: 0, codigo: null, busca: true, faixa: "A:H" },
  Comentarios_MV: { chave: 0, codigo: null, busca: true, faixa: "A:H" },
};

export function ehAbaEspelhada(aba: string): aba is AbaEspelhada {
  return (ABAS_ALBUM as readonly string[]).includes(aba);
}

export const ESPELHO_CREATE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS abas_espelho (
    aba TEXT NOT NULL,
    linha INTEGER NOT NULL,
    celulas_json TEXT NOT NULL,
    chave TEXT,
    codigo TEXT,
    chaves_busca TEXT,
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (aba, linha)
  )`,
  "CREATE INDEX IF NOT EXISTS idx_abas_espelho_chave ON abas_espelho(aba, chave)",
  "CREATE INDEX IF NOT EXISTS idx_abas_espelho_codigo ON abas_espelho(aba, codigo)",
];

/** Igual à API do Sheets: células vazias do FIM da linha não vêm. */
export function cortarFim(celulas: string[]): string[] {
  const c = celulas.map((v) => (v == null ? "" : String(v)));
  while (c.length && c[c.length - 1] === "") c.pop();
  return c;
}

export function chavesBuscaDeCelulas(celulas: string[]): string {
  const chaves = new Set<string>();
  for (const b of celulas) {
    const t = normalizeText(b);
    if (t.length > 0 && t.length <= 100) chaves.add(normalizeComparison(t));
  }
  return `|${[...chaves].join("|")}|`;
}

function registroDaLinha(aba: AbaEspelhada, linha: number, celulasBrutas: string[]) {
  const celulas = cortarFim(celulasBrutas);
  const cfg = CONFIG[aba];
  const pegar = (i: number | null) => (i === null ? null : (celulas[i] ?? "").trim() || null);
  return {
    linha,
    celulas_json: JSON.stringify(celulas),
    chave: linha === 1 ? null : pegar(cfg.chave),
    codigo: linha === 1 ? null : pegar(cfg.codigo),
    chaves_busca: cfg.busca && linha > 1 ? chavesBuscaDeCelulas(celulas) : null,
  };
}

const INSERT = `INSERT INTO abas_espelho (aba, linha, celulas_json, chave, codigo, chaves_busca) VALUES (?, ?, ?, ?, ?, ?)`;
const TROCAR = `INSERT INTO abas_espelho (aba, linha, celulas_json, chave, codigo, chaves_busca, atualizado_em)
  VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  ON CONFLICT(aba, linha) DO UPDATE SET
    celulas_json = excluded.celulas_json, chave = excluded.chave, codigo = excluded.codigo,
    chaves_busca = excluded.chaves_busca, atualizado_em = datetime('now')`;
const PREFIXO_RASCUNHO = "__rascunho__";
const TAM_LOTE = 50;

export interface RegistroLinha {
  linha: number;
  celulas_json: string;
  chave: string | null;
  codigo: string | null;
  chaves_busca: string | null;
}

/**
 * O que precisa MESMO ser gravado pra o D1 ficar igual à planilha.
 *
 * POR QUE EXISTE (09/12): o espelho trocava a aba INTEIRA a cada escrita (rascunho + troca). Com as abas de álbum,
 * que têm centenas de linhas, isso passava; com as abas de COMENTÁRIO, que passam de mil, um comentário novo custaria
 * milhares de linhas gravadas no D1 — o mesmo estouro de cota de 08/12. Linha que não mudou não é gravada.
 */
export function planoDeSincronizacao(
  regs: RegistroLinha[],
  noD1: Map<number, string>,
): { gravar: RegistroLinha[]; apagar: number[] } {
  const gravar = regs.filter((r) => noD1.get(r.linha) !== r.celulas_json);
  const daPlanilha = new Set(regs.map((r) => r.linha));
  const apagar = [...noD1.keys()].filter((l) => !daPlanilha.has(l));
  return { gravar, apagar };
}

export interface ResultadoSyncAba {
  ok: boolean;
  aba: string;
  linhas: number;
  /** Linhas realmente gravadas no D1 (o resto já estava igual). */
  gravadas?: number;
  erro?: string;
}

export async function lerAbaDaPlanilha(aba: AbaEspelhada): Promise<string[][]> {
  return readValuesFresh("principal", aba, CONFIG[aba].faixa ?? "A:ZZ");
}

/**
 * Substitui o conteúdo da aba no D1 pelo da planilha, de forma atômica: grava
 * tudo num rascunho (em lotes) e só então, numa transação única (db.batch),
 * apaga a versão antiga e promove o rascunho. Se qualquer passo falhar antes
 * da troca, a versão antiga continua intacta.
 */
/**
 * Sincroniza a aba e, sendo aba de comentário, grava a marca de confiança do espelho.
 *
 * A marca mora AQUI e não em quem chama porque são três caminhos (escrita pelo app, conferência de hora em hora e
 * o endpoint de admin) e esquecer num deles significaria servir uma lista velha — ou, no sentido contrário, deixar
 * a marca desligada e perder o ganho até a virada da hora.
 */
export async function sincronizarAba(aba: AbaEspelhada, planilhaPronta?: string[][]): Promise<ResultadoSyncAba> {
  const r = await sincronizarAbaSemMarca(aba, planilhaPronta);
  const { tipoDaAbaDeComentario, anotarEspelhoDeComentarios } = await import("./espelhoComentariosCompleto");
  const tipo = tipoDaAbaDeComentario(aba);
  if (tipo) await anotarEspelhoDeComentarios(tipo, r.ok);
  return r;
}

async function sincronizarAbaSemMarca(aba: AbaEspelhada, linhasPlanilha?: string[][]): Promise<ResultadoSyncAba> {
  const db = getCatalogoDb();
  if (!db) return { ok: false, aba, linhas: 0, erro: "sem D1" };
  try {
    const rows = linhasPlanilha ?? (await lerAbaDaPlanilha(aba));
    if (!rows.length || !rows[0]?.length) return { ok: false, aba, linhas: 0, erro: "planilha veio vazia — não troquei nada" };
    const regsNovos = rows.map((r, i) => registroDaLinha(aba, i + 1, r || []));

    // Já existe espelho desta aba? Então grava só a diferença (ver planoDeSincronizacao). A carga do zero continua
    // indo pelo caminho de baixo (rascunho + troca atômica), que é o certo quando não há o que comparar.
    const atuais = (
      await db
        .prepare("SELECT linha, celulas_json FROM abas_espelho WHERE aba = ?")
        .bind(aba)
        .all<{ linha: number; celulas_json: string }>()
    ).results || [];
    if (atuais.length) {
      const plano = planoDeSincronizacao(regsNovos, new Map(atuais.map((r) => [Number(r.linha), r.celulas_json])));
      for (let i = 0; i < plano.gravar.length; i += TAM_LOTE) {
        const lote = plano.gravar
          .slice(i, i + TAM_LOTE)
          .map((r) => db.prepare(TROCAR).bind(aba, r.linha, r.celulas_json, r.chave, r.codigo, r.chaves_busca));
        const res = await db.batch(lote);
        if (res.some((x) => (x as { success?: boolean })?.success === false)) throw new Error("falha gravando a diferença");
      }
      for (let i = 0; i < plano.apagar.length; i += TAM_LOTE) {
        const fatia = plano.apagar.slice(i, i + TAM_LOTE);
        await db
          .prepare(`DELETE FROM abas_espelho WHERE aba = ? AND linha IN (${fatia.map(() => "?").join(",")})`)
          .bind(aba, ...fatia)
          .run();
      }
      return { ok: true, aba, linhas: regsNovos.length, gravadas: plano.gravar.length + plano.apagar.length };
    }

    const rascunho = PREFIXO_RASCUNHO + aba;
    await db.prepare("DELETE FROM abas_espelho WHERE aba = ?").bind(rascunho).run();
    const regs = regsNovos;
    for (let i = 0; i < regs.length; i += TAM_LOTE) {
      const lote = regs.slice(i, i + TAM_LOTE).map((r) =>
        db.prepare(INSERT).bind(rascunho, r.linha, r.celulas_json, r.chave, r.codigo, r.chaves_busca),
      );
      const res = await db.batch(lote);
      if (res.some((x) => (x as { success?: boolean })?.success === false)) throw new Error("falha gravando rascunho");
    }
    const conf = await db
      .prepare("SELECT count(*) AS n FROM abas_espelho WHERE aba = ?")
      .bind(rascunho)
      .all<{ n: number }>();
    if (Number(conf.results?.[0]?.n) !== regs.length) throw new Error("rascunho incompleto");
    const troca = await db.batch([
      db.prepare("DELETE FROM abas_espelho WHERE aba = ?").bind(aba),
      db.prepare("UPDATE abas_espelho SET aba = ?, atualizado_em = datetime('now') WHERE aba = ?").bind(aba, rascunho),
    ]);
    if (troca.some((x) => (x as { success?: boolean })?.success === false)) throw new Error("falha na troca");
    return { ok: true, aba, linhas: regs.length, gravadas: regs.length };
  } catch (err) {
    return { ok: false, aba, linhas: 0, erro: (err as Error).message };
  }
}

/** Linhas da aba remontadas do D1, como a API do Sheets devolveria. null = D1 indisponível/vazio. */
export async function linhasDaAbaD1(aba: AbaEspelhada): Promise<string[][] | null> {
  const db = getCatalogoDb();
  if (!db) return null;
  // Aba "D1 primeiro": a aba inteira vem da planilha virtual (a verdade), não
  // do espelho — que para ela já nem é atualizado.
  if (await abaEhD1Primeiro(aba)) {
    const linhas = await lerIntervalo(PLANILHA_PRINCIPAL_ID, aba, CONFIG[aba].faixa ?? "A:ZZ");
    return linhas.length ? linhas : null;
  }
  const r = await db
    .prepare("SELECT linha, celulas_json FROM abas_espelho WHERE aba = ? ORDER BY linha")
    .bind(aba)
    .all<{ linha: number; celulas_json: string }>();
  return montar(r.results || []);
}

function montar(regs: { linha: number; celulas_json: string }[]): string[][] | null {
  if (!regs.length || regs[0].linha !== 1) return null;
  const out: string[][] = [];
  for (const r of regs) {
    while (out.length < r.linha - 1) out.push([]);
    out[r.linha - 1] = JSON.parse(r.celulas_json) as string[];
  }
  return out;
}

/** Cabeçalho + só as linhas cuja chave (ID do tópico) é uma das dadas. */
export type LinhaCruaEspelho = { linha: number; celulas_json: string };

/**
 * A consulta "linhas desta chave (mais o cabeçalho)" já preparada, pra quem quiser mandá-la junto com outras numa
 * ida só ao D1 (`db.batch`). Cada ida custa ~150 ms daqui do Brasil: o que dá pra perguntar junto, pergunta junto.
 */
export function prepararLinhasPorChave(
  db: { prepare: (sql: string) => { bind: (...a: unknown[]) => unknown } },
  aba: AbaEspelhada,
  chaves: string[],
  /** Aba já "D1 primeiro" (ver abaEhD1Primeiro): pergunta na planilha virtual. */
  d1Primeiro = false,
): unknown {
  if (d1Primeiro) return prepararLinhasPorChaveVirtual(db, PLANILHA_PRINCIPAL_ID, aba, chaves);
  const ks = [...new Set(chaves.filter(Boolean))];
  return db
    .prepare(
      `SELECT linha, celulas_json FROM abas_espelho WHERE aba = ? AND (linha = 1 OR chave IN (${ks.map(() => "?").join(",")})) ORDER BY linha`,
    )
    .bind(aba, ...ks);
}

/** As mesmas linhas, cruas (número da linha + JSON das células), numa consulta própria. */
export async function linhasPorChaveD1Cru(aba: AbaEspelhada, chaves: string[]): Promise<LinhaCruaEspelho[] | null> {
  const db = getCatalogoDb();
  const ks = [...new Set(chaves.filter(Boolean))];
  if (!db || !ks.length) return null;
  const r = await (
    prepararLinhasPorChave(db as never, aba, ks, await abaEhD1Primeiro(aba)) as {
      all: <T>() => Promise<{ results?: T[] }>;
    }
  ).all<LinhaCruaEspelho>();
  return r.results || [];
}

export async function linhasPorChaveD1(aba: AbaEspelhada, chaves: string[]): Promise<string[][] | null> {
  const linhas = await linhasPorChaveD1Cru(aba, chaves);
  return linhas ? montar(linhas) : null;
}

/** Cabeçalho + só as linhas candidatas (contêm um dos valores, normalizados) — superconjunto pro filtro do Fórum. */
export async function linhasPorBuscaD1(aba: AbaEspelhada, valoresNormalizados: string[]): Promise<string[][] | null> {
  const db = getCatalogoDb();
  const vs = [...new Set(valoresNormalizados)];
  if (!db || !vs.length || vs.some((v) => !v)) return null;
  // Aba "D1 primeiro": a planilha virtual não guarda `chaves_busca` (a busca
  // por qualquer célula curta). Devolve null de propósito — quem chama lê a
  // aba inteira, que agora vem do D1 mesmo assim (centenas de linhas, barato)
  // e NUNCA deixa de fora um comentário antigo guardado por título.
  if (await abaEhD1Primeiro(aba)) return null;
  const cond = vs.map(() => "instr(chaves_busca, ?) > 0").join(" OR ");
  const r = await db
    .prepare(`SELECT linha, celulas_json FROM abas_espelho WHERE aba = ? AND (linha = 1 OR ${cond}) ORDER BY linha`)
    .bind(aba, ...vs.map((v) => `|${v}|`))
    .all<{ linha: number; celulas_json: string }>();
  return montar(r.results || []);
}

export interface RelatorioAba {
  aba: string;
  ok: boolean;
  linhasPlanilha: number;
  linhasD1: number;
  faltandoNoD1: number[];
  sobrandoNoD1: number[];
  diferentes: number[];
}

/** Compara planilha x D1 linha a linha (todas as células, inclusive cabeçalho). */
export function compararAba(aba: string, planilha: string[][], d1: { linha: number; celulas_json: string }[]): RelatorioAba {
  const p = new Map<number, string>();
  planilha.forEach((r, i) => p.set(i + 1, JSON.stringify(cortarFim(r || []))));
  const d = new Map<number, string>(d1.map((r) => [Number(r.linha), r.celulas_json]));
  const faltandoNoD1: number[] = [];
  const diferentes: number[] = [];
  for (const [linha, json] of p) {
    if (!d.has(linha)) faltandoNoD1.push(linha);
    else if (d.get(linha) !== json) diferentes.push(linha);
  }
  const sobrandoNoD1 = [...d.keys()].filter((l) => !p.has(l));
  return {
    aba,
    ok: !faltandoNoD1.length && !sobrandoNoD1.length && !diferentes.length,
    linhasPlanilha: p.size,
    linhasD1: d.size,
    faltandoNoD1,
    sobrandoNoD1,
    diferentes,
  };
}

export async function validarAba(aba: AbaEspelhada, linhasPlanilha?: string[][]): Promise<RelatorioAba> {
  const db = getCatalogoDb();
  const planilha = linhasPlanilha ?? (await lerAbaDaPlanilha(aba));
  const d1 = db
    ? (
        await db
          .prepare("SELECT linha, celulas_json FROM abas_espelho WHERE aba = ?")
          .bind(aba)
          .all<{ linha: number; celulas_json: string }>()
      ).results || []
    : [];
  return compararAba(aba, planilha, d1);
}

/** Hook de googleSheetsService: depois de QUALQUER escrita numa aba espelhada, ressincroniza ela. */
export async function aposEscritaEmAbaEspelhada(aba: string): Promise<void> {
  if (!ehAbaEspelhada(aba)) return;
  // Aba "D1 primeiro": a gravação ACONTECEU no D1 (planilha virtual) e a
  // planilha é só backup atrasado — copiá-la de volta para cá seria
  // justamente o "a planilha volta a mandar no D1" que a spec proíbe.
  if (await abaEhD1Primeiro(aba)) return;
  const r = await sincronizarAba(aba);
  if (!r.ok) console.warn(`[espelhoAbasD1] espelho de "${aba}" falhou (o cron corrige):`, r.erro);
}

/** Cron: compara cada aba de álbum com o D1 e ressincroniza a que divergir. */
export async function reconciliarAbasEspelho(): Promise<{ aba: string; ok: boolean; corrigiu?: ResultadoSyncAba }[]> {
  const out: { aba: string; ok: boolean; corrigiu?: ResultadoSyncAba; rel?: RelatorioAba }[] = [];
  for (const aba of ABAS_ALBUM) {
    // Aba "D1 primeiro" não tem espelho para reconciliar (mesma razão de
    // aposEscritaEmAbaEspelhada): quem confere o backup dela é
    // verificarIntegridade, que nunca altera o D1.
    if (await abaEhD1Primeiro(aba)) continue;
    const planilha = await lerAbaDaPlanilha(aba);
    const rel = await validarAba(aba, planilha);
    if (rel.ok) {
      out.push({ aba, ok: true });
      continue;
    }
    const corrigiu = await sincronizarAba(aba, planilha);
    out.push({ aba, ok: false, corrigiu, rel });
  }
  const divergentes = out.filter((o) => !o.ok);
  if (divergentes.length) {
    const { registrarLogSistema } = await import("./logSistemaService");
    await registrarLogSistema({
      categoria: divergentes.some((d) => d.corrigiu?.ok === false) ? "Falha de escrita" : "Ação concluída",
      oQueAconteceu: `Reconciliação D1 (álbuns): ${divergentes
        .map((d) => `"${d.aba}" divergia (faltando ${d.rel?.faltandoNoD1.length}, sobrando ${d.rel?.sobrandoNoD1.length}, diferentes ${d.rel?.diferentes.length})`)
        .join("; ")}. Ressincronizado a partir da planilha.`,
      onde: "espelhoAbasD1.reconciliarAbasEspelho (cron)",
      detalheTecnico: JSON.stringify(divergentes).slice(0, 45000),
    }).catch(() => {});
  }
  return out.map(({ aba, ok, corrigiu }) => ({ aba, ok, corrigiu }));
}
