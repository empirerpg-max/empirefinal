// Sentinela de leitura do D1 (caso 22/12: 6,49 M de linhas lidas em 24 h, com um pico de ~1,25 M em 15 min
// sem causa visível). O plano gratuito cobra LINHAS LIDAS, e só o painel mostra o total. Esta sentinela fica
// sempre ligada: toda consulta que ler `LIMIAR_LINHAS` ou mais de uma vez fica registrada em `d1_leitura_pesada`
// (dia, rota, começo do SQL, vezes, linhas) e no log do Worker. O próximo pico aparece com nome e sobrenome.
//
// Custo: nenhum quando a consulta é leve (só lê `meta.rows_read`, que o D1 já devolve). Quando é pesada, uma
// gravação a mais, em segundo plano. Nada aqui lança: falhar a vigia nunca derruba o pedido.
import { AsyncLocalStorage } from "node:async_hooks";

export const LIMIAR_LINHAS = 25_000;

const rotaDoPedido = new AsyncLocalStorage<string>();

/** Roda `fn` com o nome da rota (ex.: "GET /api/charts") para a sentinela saber quem leu. */
export function comRota<T>(rota: string, fn: () => T): T {
  return rotaDoPedido.run(rota, fn);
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

let tabelaPronta = false;

function registrar(cru: Banco, sql: string, linhas: number, agoraMs = Date.now()): void {
  const rota = rotaDoPedido.getStore() ?? "fora de /api (cron ou página)";
  const consulta = resumoDaConsulta(sql);
  console.warn(`[d1-pesado] ${linhas} linhas · ${rota} · ${consulta}`);
  const dia = new Date(agoraMs).toISOString().slice(0, 10);
  const gravar = cru
    .prepare(
      `INSERT INTO d1_leitura_pesada (dia, rota, consulta, vezes, linhas, maior, ultima_ms) VALUES (?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT(dia, rota, consulta) DO UPDATE SET vezes = vezes + 1, linhas = linhas + excluded.linhas,
         maior = MAX(maior, excluded.maior), ultima_ms = excluded.ultima_ms`,
    )
    .bind(dia, rota, consulta, linhas, linhas, agoraMs);
  const feito = tabelaPronta ? cru.batch([gravar]) : cru.batch([cru.prepare(CREATE_LEITURA_PESADA), gravar]);
  void Promise.resolve(feito)
    .then(() => {
      tabelaPronta = true;
    })
    .catch(() => {});
}

function conferir(cru: Banco, sql: string, r: unknown): void {
  try {
    const n = linhasLidas(r);
    if (n >= LIMIAR_LINHAS) registrar(cru, sql, n);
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
          conferir(cru, sql, r);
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
  const envelope = new Proxy(db, {
    get(alvo, chave) {
      if (chave === "prepare") return (sql: string) => vigiarStmt(cru, cru.prepare(sql), sql);
      if (chave === "batch")
        return async (lista: Stmt[]) => {
          const reais = lista.map((s) => (typeof s === "object" && s && crua.get(s)) || s);
          const r = await cru.batch(reais);
          if (Array.isArray(r)) r.forEach((x, i) => conferir(cru, sqlDe.get(lista[i] as object) ?? "batch", x));
          return r;
        };
      const v = Reflect.get(alvo, chave, alvo);
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(alvo) : v;
    },
  });
  envelopes.set(db, envelope);
  return envelope;
}
