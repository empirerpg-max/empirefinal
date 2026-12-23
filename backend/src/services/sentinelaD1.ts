// Sentinela de leitura do D1 (caso 22/12: 6,49 M de linhas lidas em 24 h, com um pico de ~1,25 M em 15 min
// sem causa visível). O plano gratuito cobra LINHAS LIDAS, e só o painel mostra o total. Esta sentinela fica
// sempre ligada: soma as linhas lidas de cada pedido de /api e de cada rodada do cron; quem passar de
// `LIMIAR_PEDIDO` fica em `d1_leitura_pesada` (dia, rota, total e as consultas que mais leram) e no log do
// Worker. Pega tanto uma consulta enorme quanto muitas médias. O próximo pico aparece com nome e sobrenome.
//
// Custo: nenhum em pedido leve (só soma `meta.rows_read`, que o D1 já devolve). Em pedido pesado, UMA gravação
// em lote no fim, pelo `waitUntil`. Nada aqui lança: falhar a vigia nunca derruba o pedido.
// `.first()`/`.raw()` não são vigiados (hoje o app não usa nenhum dos dois).
import { AsyncLocalStorage } from "node:async_hooks";

/** Uma consulta que lê isto ou mais aparece no log mesmo fora de um pedido. */
export const LIMIAR_LINHAS = 25_000;
/** Pedido (ou rodada do cron) que somar isto ou mais fica registrado na tabela. */
export const LIMIAR_PEDIDO = 25_000;
/** Consultas abaixo disto não entram no detalhe do registro (o total do pedido conta todas). */
export const PISO_CONSULTA = 2_000;
/** Quantas consultas do pedido vão para o registro, das que mais leram. */
export const MAX_CONSULTAS_REGISTRADAS = 5;
export const TOTAL_DO_PEDIDO = "(total do pedido)";

interface Contexto {
  rota: string;
  total: number;
  porConsulta: Map<string, { vezes: number; linhas: number; maior: number }>;
  waitUntil?: (p: Promise<unknown>) => void;
}

const contextoDoPedido = new AsyncLocalStorage<Contexto>();
let bancoCru: Banco | undefined;

/** Caminho sem os pedaços variáveis (ids, códigos): "/api/playlists/abc123" vira "/api/playlists/:id". */
export function rotaNormalizada(metodo: string, caminho: string): string {
  const partes = caminho.split("/").map((p) => (/\d/.test(p) || p.length > 24 ? ":id" : p));
  return `${metodo} ${partes.join("/")}`;
}

/**
 * Roda `fn` como um pedido (ou uma rodada do cron) com nome: soma as linhas lidas por todas as consultas e, no
 * fim, se o total passar de `LIMIAR_PEDIDO`, grava UMA linha de total e as consultas que mais leram — uma única
 * gravação, em lote, pelo `waitUntil` quando houver (para não se perder quando a resposta já saiu).
 */
export async function comRota<T>(
  rota: string,
  fn: () => Promise<T>,
  waitUntil?: (p: Promise<unknown>) => void,
): Promise<T> {
  const ctx: Contexto = { rota, total: 0, porConsulta: new Map(), waitUntil };
  try {
    return await contextoDoPedido.run(ctx, fn);
  } finally {
    fecharPedido(ctx);
  }
}

export const CREATE_LEITURA_PESADA = `CREATE TABLE IF NOT EXISTS d1_leitura_pesada (
    dia TEXT NOT NULL,
    rota TEXT NOT NULL,
    consulta TEXT NOT NULL,
    vezes INTEGER NOT NULL DEFAULT 0,
    linhas INTEGER NOT NULL DEFAULT 0,
    maior INTEGER NOT NULL DEFAULT 0,
    ultima_ms INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, rota, consulta)
  ) WITHOUT ROWID`;

interface Stmt {
  bind(...v: unknown[]): Stmt;
  all(): Promise<unknown>;
  run(): Promise<unknown>;
}
interface Banco {
  prepare(sql: string): Stmt;
  batch(s: Stmt[]): Promise<unknown>;
}

/** Começo do SQL, sem espaços repetidos: identifica a consulta sem guardar valores (os valores vão no bind). */
export function resumoDaConsulta(sql: string): string {
  return sql.replace(/\s+/g, " ").trim().slice(0, 160);
}

const linhasLidas = (r: unknown): number => {
  const n = (r as { meta?: { rows_read?: unknown } } | null)?.meta?.rows_read;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
};

const UPSERT = `INSERT INTO d1_leitura_pesada (dia, rota, consulta, vezes, linhas, maior, ultima_ms) VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(dia, rota, consulta) DO UPDATE SET vezes = vezes + excluded.vezes, linhas = linhas + excluded.linhas,
    maior = MAX(maior, excluded.maior), ultima_ms = excluded.ultima_ms`;

function fecharPedido(ctx: Contexto, agoraMs = Date.now()): void {
  try {
    if (ctx.total < LIMIAR_PEDIDO || !bancoCru) return;
    const cru = bancoCru;
    const top = [...ctx.porConsulta]
      .sort(([, a], [, b]) => b.linhas - a.linhas)
      .slice(0, MAX_CONSULTAS_REGISTRADAS);
    console.warn(
      `[d1-pesado] ${ctx.total} linhas · ${ctx.rota} · ${top.map(([c, v]) => `${v.linhas}×${c.slice(0, 60)}`).join(" | ")}`,
    );
    const dia = new Date(agoraMs).toISOString().slice(0, 10);
    const lote = [
      cru.prepare(CREATE_LEITURA_PESADA),
      cru.prepare(UPSERT).bind(dia, ctx.rota, TOTAL_DO_PEDIDO, 1, ctx.total, ctx.total, agoraMs),
      ...top.map(([c, v]) => cru.prepare(UPSERT).bind(dia, ctx.rota, c, v.vezes, v.linhas, v.maior, agoraMs)),
    ];
    // Uma gravação só por pedido pesado (o plano gratuito conta consultas por execução).
    const feito = Promise.resolve(cru.batch(lote)).catch((e) =>
      console.warn("[d1-pesado] não gravou o registro:", e instanceof Error ? e.message : e),
    );
    ctx.waitUntil?.(feito);
  } catch {
    // vigia nunca derruba o pedido
  }
}

function conferir(sql: string, r: unknown): void {
  try {
    const n = linhasLidas(r);
    if (!n) return;
    const ctx = contextoDoPedido.getStore();
    if (!ctx) {
      if (n >= LIMIAR_LINHAS) console.warn(`[d1-pesado] ${n} linhas · fora de pedido · ${resumoDaConsulta(sql)}`);
      return;
    }
    ctx.total += n;
    if (n < PISO_CONSULTA) return;
    const chave = resumoDaConsulta(sql);
    const v = ctx.porConsulta.get(chave) ?? { vezes: 0, linhas: 0, maior: 0 };
    v.vezes++;
    v.linhas += n;
    v.maior = Math.max(v.maior, n);
    ctx.porConsulta.set(chave, v);
  } catch {
    // vigia nunca derruba o pedido
  }
}

const crua = new WeakMap<object, Stmt>();
const sqlDe = new WeakMap<object, string>();
const envelopes = new WeakMap<object, unknown>();

function vigiarStmt(cru: Banco, s: Stmt, sql: string): Stmt {
  const p = new Proxy(s as object, {
    get(alvo, chave) {
      const v = Reflect.get(alvo, chave, alvo);
      if (chave === "bind") return (...a: unknown[]) => vigiarStmt(cru, s.bind(...a), sql);
      if (chave === "all" || chave === "run")
        return async () => {
          const r = await (v as () => Promise<unknown>).call(alvo);
          conferir(sql, r);
          return r;
        };
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(alvo) : v;
    },
  }) as Stmt;
  crua.set(p, s);
  sqlDe.set(p, sql);
  return p;
}

/** Envolve o banco (um envelope por banco, para sempre) para vigiar linhas lidas. */
export function vigiarD1<T extends object>(db: T): T {
  const pronto = envelopes.get(db);
  if (pronto) return pronto as T;
  const cru = db as unknown as Banco;
  bancoCru = cru;
  const envelope = new Proxy(db, {
    get(alvo, chave) {
      if (chave === "prepare") return (sql: string) => vigiarStmt(cru, cru.prepare(sql), sql);
      if (chave === "batch")
        return async (lista: Stmt[]) => {
          const reais = lista.map((s) => (typeof s === "object" && s && crua.get(s)) || s);
          const r = await cru.batch(reais);
          if (Array.isArray(r)) r.forEach((x, i) => conferir(sqlDe.get(lista[i] as object) ?? "batch", x));
          return r;
        };
      const v = Reflect.get(alvo, chave, alvo);
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(alvo) : v;
    },
  });
  envelopes.set(db, envelope);
  return envelope;
}
