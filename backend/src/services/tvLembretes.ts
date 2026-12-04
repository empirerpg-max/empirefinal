// Lembretes dos programas da Empire TV (sininho "Lembrar"): tabela no D1 criada
// sob demanda (mesmo padrão de tvEnquetes.ts) e o envio dos avisos vencidos,
// chamado pelo cron de 10 em 10 minutos. Plano gratuito: o cron lê só pelo
// índice (enviado_em, aviso_em), com LIMIT.
import type { D1DatabaseLike } from "./catalogoDbService";

const SQL_TABELA = `CREATE TABLE IF NOT EXISTS tv_lembrete (jogador_id TEXT NOT NULL, programa_id TEXT NOT NULL, antecedencia_min INTEGER NOT NULL, aviso_em INTEGER NOT NULL, titulo TEXT NOT NULL, enviado_em INTEGER, PRIMARY KEY (jogador_id, programa_id)) WITHOUT ROWID`;
const SQL_INDICE = `CREATE INDEX IF NOT EXISTS tv_lembrete_aviso ON tv_lembrete (enviado_em, aviso_em)`;

/** Minutos de antecedência da folha: "Quando começar", 10 min, 30 min, 1 h e 1 dia antes. */
export const ANTECEDENCIAS = [0, 10, 30, 60, 1440] as const;

const MIN = 60_000;
/** Um lembrete de programa que começou há mais de 1 h já não serve: é marcado sem avisar. */
const TOLERANCIA_MS = 60 * MIN;
const MANTER_ENVIADOS_MS = 2 * 86_400_000;
const LIMITE_POR_RODADA = 200;

// Memo por isolate, chaveado no objeto db.
const tabelaGarantida = new WeakMap<object, Promise<void>>();

export function garantirTabelaLembretes(db: D1DatabaseLike): Promise<void> {
  let p = tabelaGarantida.get(db);
  if (!p) {
    p = (async () => {
      await db.prepare(SQL_TABELA).run();
      await db.prepare(SQL_INDICE).run();
    })();
    p.catch(() => tabelaGarantida.delete(db)); // falhou: tenta de novo na próxima
    tabelaGarantida.set(db, p);
  }
  return p;
}

const mudancas = (r: unknown) => (r as { meta?: { changes?: number } }).meta?.changes ?? 0;

/** Quando o aviso deve sair: o início do programa menos a antecedência. */
export function calcularAvisoEm(inicioMs: number, antecedenciaMin: number): number {
  return inicioMs - antecedenciaMin * MIN;
}

/** Grava (ou troca) o lembrete da pessoa para o programa; `null` apaga. */
export async function gravarLembrete(
  db: D1DatabaseLike,
  jogadorId: string,
  programaId: string,
  titulo: string,
  inicioMs: number,
  antecedenciaMin: number | null,
): Promise<void> {
  await garantirTabelaLembretes(db);
  if (antecedenciaMin == null) {
    await db.prepare("DELETE FROM tv_lembrete WHERE jogador_id = ? AND programa_id = ?").bind(jogadorId, programaId).run();
    return;
  }
  await db
    .prepare(
      "INSERT INTO tv_lembrete (jogador_id, programa_id, antecedencia_min, aviso_em, titulo, enviado_em) VALUES (?, ?, ?, ?, ?, NULL) " +
        "ON CONFLICT (jogador_id, programa_id) DO UPDATE SET antecedencia_min = excluded.antecedencia_min, aviso_em = excluded.aviso_em, titulo = excluded.titulo, enviado_em = NULL",
    )
    .bind(jogadorId, programaId, antecedenciaMin, calcularAvisoEm(inicioMs, antecedenciaMin), titulo)
    .run();
}

/** Lembretes ainda por avisar da pessoa (busca por chave primária). */
export async function lembretesDoJogador(
  db: D1DatabaseLike,
  jogadorId: string,
): Promise<{ programaId: string; antecedenciaMin: number }[]> {
  await garantirTabelaLembretes(db);
  const r = await db
    .prepare("SELECT programa_id, antecedencia_min FROM tv_lembrete WHERE jogador_id = ? AND enviado_em IS NULL")
    .bind(jogadorId)
    .all<{ programa_id: string; antecedencia_min: number }>();
  return (r.results ?? []).map((x) => ({ programaId: x.programa_id, antecedenciaMin: x.antecedencia_min }));
}

export interface LembreteVencido {
  jogadorId: string;
  programaId: string;
  titulo: string;
  inicioMs: number;
  antecedenciaMin: number;
}

/**
 * Cron: envia os lembretes com `aviso_em ≤ agora` ainda não enviados (até 200 por
 * rodada, lidos pelo índice). Marca `enviado_em` ANTES de enviar (no máximo um
 * aviso por lembrete, mesmo com duas rodadas ao mesmo tempo); programa que
 * começou há mais de 1 h é só marcado. Apaga os enviados há mais de 2 dias.
 * Devolve quantos avisos saíram. Uma falha de envio não derruba os outros.
 */
export async function enviarLembretesVencidos(
  db: D1DatabaseLike,
  agoraMs: number,
  enviar: (l: LembreteVencido) => Promise<void>,
): Promise<number> {
  await garantirTabelaLembretes(db);
  const r = await db
    .prepare(
      "SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete WHERE enviado_em IS NULL AND aviso_em <= ? ORDER BY aviso_em LIMIT ?",
    )
    .bind(agoraMs, LIMITE_POR_RODADA)
    .all<{ jogador_id: string; programa_id: string; antecedencia_min: number; aviso_em: number; titulo: string }>();
  let enviados = 0;
  for (const x of r.results ?? []) {
    const marcou = await db
      .prepare("UPDATE tv_lembrete SET enviado_em = ? WHERE jogador_id = ? AND programa_id = ? AND aviso_em = ? AND enviado_em IS NULL")
      .bind(agoraMs, x.jogador_id, x.programa_id, x.aviso_em)
      .run();
    if (mudancas(marcou) < 1) continue; // outra rodada (ou uma troca) chegou antes
    const inicioMs = x.aviso_em + x.antecedencia_min * MIN;
    if (agoraMs - inicioMs > TOLERANCIA_MS) continue;
    try {
      await enviar({ jogadorId: x.jogador_id, programaId: x.programa_id, titulo: x.titulo, inicioMs, antecedenciaMin: x.antecedencia_min });
      enviados++;
    } catch (err) {
      console.warn("[tvLembretes] Falha ao enviar lembrete:", err);
    }
  }
  await db.prepare("DELETE FROM tv_lembrete WHERE enviado_em IS NOT NULL AND enviado_em < ?").bind(agoraMs - MANTER_ENVIADOS_MS).run();
  return enviados;
}
