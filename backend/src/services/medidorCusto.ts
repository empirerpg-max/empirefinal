// Medidor de custo por PEDIDO (fase D, Task 1 — plano
// docs/superpowers/plans/2026-12-08-fase-d-desempenho.md).
//
// Para onde isso serve: a fase D só fecha uma correção com número antes e
// número depois (Global Constraint 1 do plano). Este módulo é de onde o
// número vem: quantas chamadas ao Google Sheets e quantas operações no D1
// UM pedido fez, e quanto tempo levou.
//
// Diferença do `orcamentoChamadas.ts`: lá o objetivo é LIMITAR (o motor do
// pre-save para antes de estourar); aqui é só CONTAR, nunca limitar, e em
// todo pedido — não só dentro de um `comOrcamento`.
//
// Estado por PEDIDO (AsyncLocalStorage), não por isolate: dois pedidos no
// mesmo isolate do Worker não se misturam (é a armadilha I4 que a revisão do
// orçamento achou, e o teste `scripts/medidor-custo.test.ts` a cobre).
//
// Custo quando a medição está DESLIGADA: nenhum. Sem `comMedidor` não existe
// contexto, então `registrarSheets`/`registrarD1` saem numa linha e o
// `getCatalogoDb()` devolve o banco cru, sem envelope.
import { AsyncLocalStorage } from "node:async_hooks";

export interface Custo {
  sheets: number;
  d1: number;
  inicioMs: number;
}

const contexto = new AsyncLocalStorage<Custo>();

/** Roda `fn` medindo o custo do pedido. O `Custo` também vai como argumento. */
export function comMedidor<T>(fn: (custo: Custo) => Promise<T>): Promise<T> {
  const custo: Custo = { sheets: 0, d1: 0, inicioMs: Date.now() };
  return contexto.run(custo, () => fn(custo));
}

/** O custo do pedido em andamento, ou `undefined` fora de um `comMedidor`. */
export function custoAtual(): Custo | undefined {
  return contexto.getStore();
}

/** Uma chamada ao Google (leitura, gravação ou pedido de token). */
export function registrarSheets(n = 1): void {
  const c = contexto.getStore();
  if (c) c.sheets += n;
}

/** Uma operação no D1 (uma viagem de rede: `run`, `all` ou um `batch` inteiro). */
export function registrarD1(n = 1): void {
  const c = contexto.getStore();
  if (c) c.d1 += n;
}

/** Valor do cabeçalho `x-custo`: `sheets=<n>;d1=<n>;ms=<n>`. */
export function cabecalhoCusto(custo: Custo, agoraMs = Date.now()): string {
  return `sheets=${custo.sheets};d1=${custo.d1};ms=${agoraMs - custo.inicioMs}`;
}

// --- envelope do D1 ------------------------------------------------------
// Conta VIAGENS de rede ao D1: cada `run()`, cada `all()` e cada `batch()`
// (o batch é uma viagem só, por isso conta 1, não o nº de declarações — é
// justamente para isso que a migração em lote usa batch). Linhas lidas, que
// é o que o D1 cobra, são conta separada: ver
// docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md.

interface StatementLike {
  bind(...valores: unknown[]): StatementLike;
  run(): Promise<unknown>;
  all<T = unknown>(): Promise<unknown>;
}
interface BancoLike {
  prepare(sql: string): StatementLike;
  batch(declaracoes: StatementLike[]): Promise<unknown>;
}

// UM envelope por banco, para sempre: os caches do app são WeakMap chaveados
// no objeto do banco (`tabelasProntas` em porteiroD1.ts, `tabelasGarantidas`
// em usoService.ts). Dois envelopes para o mesmo banco furariam esses caches
// e a medição passaria a contar leituras que o app real não faz.
const envelopes = new WeakMap<object, unknown>();

// Cada envelope guarda a declaração CRUA do banco: o `batch` real do D1 só
// aceita as declarações dele, então o envelope do `batch` desembrulha antes de
// repassar. Sem isso, ligar a medição derrubaria toda gravação em lote do app.
const cruaDoEnvelope = new WeakMap<object, StatementLike>();

function envelopeStatement(s: StatementLike): StatementLike {
  const envelope: StatementLike = {
    bind: (...valores: unknown[]) => envelopeStatement(s.bind(...valores)),
    run: () => {
      registrarD1();
      return s.run();
    },
    all: <T,>() => {
      registrarD1();
      return s.all<T>();
    },
  };
  cruaDoEnvelope.set(envelope, s);
  return envelope;
}

const desembrulhar = (s: StatementLike): StatementLike =>
  (typeof s === "object" && s !== null && cruaDoEnvelope.get(s)) || s;

/**
 * Envolve o banco do D1 para contar as operações do pedido. Fora de um
 * `comMedidor` o `getCatalogoDb()` não chama isto — devolve o banco cru.
 */
export function medirD1<T extends object>(db: T): T {
  const pronto = envelopes.get(db);
  if (pronto) return pronto as T;
  const b = db as unknown as BancoLike;
  const envelope = {
    ...(db as object),
    prepare: (sql: string) => envelopeStatement(b.prepare(sql)),
    batch: (declaracoes: StatementLike[]) => {
      registrarD1();
      return b.batch(declaracoes.map(desembrulhar));
    },
  } as unknown as T;
  envelopes.set(db, envelope);
  return envelope;
}

// --- chave liga/desliga --------------------------------------------------
// Fica no KV `home-config` (o mesmo das flags da Home), campo `medicaoCusto`:
//   { "medicaoCusto": { "enabled": true } }
// Vem DESLIGADA, ao contrário da medição de uso: medir custa (envelope do D1,
// cabeçalho em toda resposta), e em produção só se liga para tirar um número.
//
// Por que a leitura do KV NÃO é esperada na ida do pedido: um `get` de KV em
// todo pedido de `/api/*` seria exatamente o tipo de custo escondido que esta
// fase existe para tirar. Então cada pedido só olha o memo deste isolate (sem
// I/O) e, se estiver velho, dispara a releitura em segundo plano — quem
// aproveita a chave nova é o pedido seguinte. Ligar ou desligar chega a cada
// isolate em até `CHAVE_TTL_MS`.
const CHAVE_TTL_MS = 60_000;

interface FlagsKvLike {
  get(key: string): Promise<string | null>;
}

let chaveLigada = false;
let chaveValeAte = 0;
let leituraEmAndamento: Promise<void> | null = null;

const kvDoAmbiente = (): FlagsKvLike | undefined =>
  (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;

/** A medição está ligada neste isolate? Síncrono, sem I/O. */
export function medicaoCustoLigada(): boolean {
  return chaveLigada;
}

/** Relê a chave no KV agora e atualiza o memo. Nunca lança: erro = desligada. */
export async function atualizarMedicaoCusto(flags: FlagsKvLike | undefined = kvDoAmbiente()): Promise<void> {
  chaveValeAte = Date.now() + CHAVE_TTL_MS;
  try {
    const bruto = flags ? await flags.get("home-config") : null;
    const cfg = bruto ? (JSON.parse(bruto) as { medicaoCusto?: { enabled?: unknown } } | null) : null;
    chaveLigada = cfg?.medicaoCusto?.enabled === true;
  } catch {
    chaveLigada = false;
  }
}

/** Se o memo está velho, dispara a releitura SEM esperar por ela. */
export function talvezAtualizarMedicaoCusto(): void {
  if (Date.now() < chaveValeAte || leituraEmAndamento) return;
  leituraEmAndamento = atualizarMedicaoCusto().finally(() => {
    leituraEmAndamento = null;
  });
}

/** Só para teste: volta ao estado de isolate recém-nascido. */
export function __zerarChaveParaTeste(): void {
  chaveLigada = false;
  chaveValeAte = 0;
  leituraEmAndamento = null;
}

/**
 * Devolve a resposta com o cabeçalho `x-custo`. Algumas respostas têm
 * cabeçalhos imutáveis (as que vêm de um `fetch`), então se `set` não puder,
 * monta uma resposta nova com o mesmo corpo, status e cabeçalhos.
 */
export function comCabecalhoCusto(resposta: Response, custo: Custo): Response {
  const valor = cabecalhoCusto(custo);
  try {
    resposta.headers.set("x-custo", valor);
    return resposta;
  } catch {
    const cabecalhos = new Headers(resposta.headers);
    cabecalhos.set("x-custo", valor);
    return new Response(resposta.body, { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos });
  }
}
