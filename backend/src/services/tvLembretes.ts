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
/**
 * Avisos por execução do cron. Cada aviso gasta ~3 a 5 chamadas (append do sino + prefs/inscrições
 * no KV + 1 fetch de push por aparelho) e a execução do cron de 10 em 10 min já divide o limite com os outros
 * jobs (~40-50 medidas, ver src/cronJobs.ts): 8 avisos ≈ 24 a 40, com folga. Atraso máximo de um
 * lote grande: ⌈vencidos ÷ 8⌉ × 10 min (80 vencidos ≈ 100 min).
 */
export const LIMITE_ENVIOS = 8;
/** Linhas lidas por rodada (índice); só até LIMITE_ENVIOS saem, as outras são conferidas/ficam. */
const LIMITE_LEITURA = 50;
const JANELA_CONCILIAR_MS = 2 * 86_400_000;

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

/** A grade como o cron a enxerga: id do programa → título e início (o segmento mais cedo). Sumiu = cancelado. */
export type GradeLembretes = () => Promise<Map<string, { titulo: string; inicioMs: number }>>;

type Linha = { jogador_id: string; programa_id: string; antecedencia_min: number; aviso_em: number; titulo: string };

const sqlApagar = "DELETE FROM tv_lembrete WHERE jogador_id = ? AND programa_id = ? AND aviso_em = ? AND enviado_em IS NULL";
const sqlAtualizar =
  "UPDATE tv_lembrete SET aviso_em = ?, titulo = ? WHERE jogador_id = ? AND programa_id = ? AND aviso_em = ? AND enviado_em IS NULL";

/**
 * Confere as linhas com a grade (spec 6.16: o lembrete acompanha o horário e some se o
 * programa for cancelado). Programa que saiu da grade: apaga sem avisar. Início ou título
 * mudou: recalcula `aviso_em`. Um `batch` só. Devolve as que continuam (com os valores
 * novos) e quantas mudaram ou saíram.
 */
async function conciliar(
  db: D1DatabaseLike,
  linhas: Linha[],
  grade: Map<string, { titulo: string; inicioMs: number }>,
): Promise<{ ficam: Linha[]; alteradas: number }> {
  const ficam: Linha[] = [];
  const stmts = [];
  for (const x of linhas) {
    const g = grade.get(x.programa_id);
    if (!g) {
      stmts.push(db.prepare(sqlApagar).bind(x.jogador_id, x.programa_id, x.aviso_em));
      continue;
    }
    const aviso = calcularAvisoEm(g.inicioMs, x.antecedencia_min);
    if (aviso !== x.aviso_em || g.titulo !== x.titulo) {
      stmts.push(db.prepare(sqlAtualizar).bind(aviso, g.titulo, x.jogador_id, x.programa_id, x.aviso_em));
      ficam.push({ ...x, aviso_em: aviso, titulo: g.titulo });
    } else ficam.push(x);
  }
  if (stmts.length) await db.batch(stmts);
  return { ficam, alteradas: stmts.length };
}

/**
 * Passada por hora (ciclo da hora do cron): recalcula os lembretes pendentes dos próximos ~2 dias,
 * para pegar programa ADIANTADO (o aviso novo cai antes do antigo) ou cancelado. Lê pelo índice,
 * os 50 de aviso mais próximo (os mais urgentes primeiro; acima de 50, os mais distantes são
 * conferidos nas passadas seguintes, quando entram na faixa dos 50), e a grade UMA vez. Grade
 * que não pôde ser lida lança (nada é apagado). Devolve quantos mudaram ou saíram.
 */
export async function conciliarPendentes(db: D1DatabaseLike, agoraMs: number, grade: GradeLembretes): Promise<number> {
  await garantirTabelaLembretes(db);
  const r = await db
    .prepare(
      "SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete WHERE enviado_em IS NULL AND aviso_em > ? AND aviso_em <= ? ORDER BY aviso_em LIMIT ?",
    )
    .bind(agoraMs, agoraMs + JANELA_CONCILIAR_MS, LIMITE_LEITURA)
    .all<Linha>();
  const linhas = r.results ?? [];
  if (!linhas.length) return 0;
  return (await conciliar(db, linhas, await grade())).alteradas;
}

/**
 * Cron: avisa os lembretes com `aviso_em ≤ agora` ainda não enviados. Poucos por execução
 * (`LIMITE_ENVIOS`): cada aviso gasta chamadas (planilha do sino + push) e a execução do cron
 * tem limite de chamadas; o resto sai na rodada seguinte (10 min depois). Com `grade`, antes de
 * avisar confere o horário (adiado: não avisa ainda; cancelado: apaga sem avisar; a hora do texto
 * é a da grade). Marca `enviado_em` em lote só dos que vão sair agora; se o envio falhar, devolve
 * a marca (tenta de novo na rodada seguinte; o sino nunca recebe 2 linhas porque só repete se a
 * gravação falhou). Programa que começou há mais de 1 h só é marcado. Apaga enviados há mais de 2
 * dias. Devolve quantos avisos saíram.
 */
export async function enviarLembretesVencidos(
  db: D1DatabaseLike,
  agoraMs: number,
  enviar: (l: LembreteVencido) => Promise<void>,
  grade?: GradeLembretes,
): Promise<number> {
  await garantirTabelaLembretes(db);
  const r = await db
    .prepare(
      "SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete WHERE enviado_em IS NULL AND aviso_em <= ? ORDER BY aviso_em LIMIT ?",
    )
    .bind(agoraMs, LIMITE_LEITURA)
    .all<Linha>();
  let linhas = r.results ?? [];
  let enviados = 0;
  if (linhas.length) {
    let ok = true;
    if (grade) {
      try {
        linhas = (await conciliar(db, linhas, await grade())).ficam;
      } catch (err) {
        // Sem a grade não dá para conferir o horário: deixa para a rodada seguinte (nada se perde).
        console.warn("[tvLembretes] Grade indisponível; lembretes ficam para a próxima rodada:", err);
        ok = false;
      }
    }
    if (ok) {
      const marcar: Linha[] = [];
      const sair: Linha[] = [];
      for (const x of linhas) {
        if (x.aviso_em > agoraMs) continue; // adiado: ainda não venceu
        const inicioMs = x.aviso_em + x.antecedencia_min * MIN;
        if (agoraMs - inicioMs > TOLERANCIA_MS) marcar.push(x);
        else if (sair.length < LIMITE_ENVIOS) {
          sair.push(x);
          marcar.push(x);
        }
      }
      if (marcar.length) {
        const res = await db.batch(
          marcar.map((x) =>
            db
              .prepare("UPDATE tv_lembrete SET enviado_em = ? WHERE jogador_id = ? AND programa_id = ? AND aviso_em = ? AND enviado_em IS NULL")
              .bind(agoraMs, x.jogador_id, x.programa_id, x.aviso_em),
          ),
        );
        const meus = new Set(marcar.filter((_, i) => mudancas(res[i]) >= 1));
        const devolver = [];
        for (const x of sair) {
          if (!meus.has(x)) continue; // outra rodada (ou uma troca) chegou antes
          try {
            await enviar({ jogadorId: x.jogador_id, programaId: x.programa_id, titulo: x.titulo, inicioMs: x.aviso_em + x.antecedencia_min * MIN, antecedenciaMin: x.antecedencia_min });
            enviados++;
          } catch (err) {
            console.warn("[tvLembretes] Falha ao enviar lembrete; fica para a próxima rodada:", err);
            devolver.push(
              db
                .prepare("UPDATE tv_lembrete SET enviado_em = NULL WHERE jogador_id = ? AND programa_id = ? AND aviso_em = ? AND enviado_em = ?")
                .bind(x.jogador_id, x.programa_id, x.aviso_em, agoraMs),
            );
          }
        }
        if (devolver.length) await db.batch(devolver);
      }
    }
  }
  await db.prepare("DELETE FROM tv_lembrete WHERE enviado_em IS NOT NULL AND enviado_em < ?").bind(agoraMs - MANTER_ENVIADOS_MS).run();
  return enviados;
}
