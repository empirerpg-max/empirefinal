// Lembretes dos programas da Empire TV (sininho "Lembrar"): tabela no D1 criada
// sob demanda (mesmo padrão de tvEnquetes.ts) e o envio dos avisos vencidos,
// chamado pelo cron de 10 em 10 minutos. Plano gratuito: o cron lê só pelo
// índice (enviado_em, aviso_em), com LIMIT.
import type { D1DatabaseLike } from "./catalogoDbService";

const SQL_TABELA = `CREATE TABLE IF NOT EXISTS tv_lembrete (jogador_id TEXT NOT NULL, programa_id TEXT NOT NULL, antecedencia_min INTEGER NOT NULL, aviso_em INTEGER NOT NULL, titulo TEXT NOT NULL, enviado_em INTEGER, PRIMARY KEY (jogador_id, programa_id)) WITHOUT ROWID`;
const SQL_INDICE = `CREATE INDEX IF NOT EXISTS tv_lembrete_aviso ON tv_lembrete (enviado_em, aviso_em)`;
// Fila do push (04/12, revisão final I1): 1 = o sino já foi gravado e o push ainda não saiu.
// Coluna nova em tabela que pode já existir: ALTER que falha com "duplicate column" é ignorado.
const SQL_COLUNA_PUSH = `ALTER TABLE tv_lembrete ADD COLUMN push_pendente INTEGER`;
const SQL_INDICE_PUSH = `CREATE INDEX IF NOT EXISTS tv_lembrete_push ON tv_lembrete (push_pendente, aviso_em)`;

/** Minutos de antecedência da folha: "Quando começar", 10 min, 30 min, 1 h e 1 dia antes. */
export const ANTECEDENCIAS = [0, 10, 30, 60, 1440] as const;

const MIN = 60_000;
/** Push de programa que começou há mais de 1 h já não serve: é descartado (o sino já chegou). */
const TOLERANCIA_PUSH_MS = 60 * MIN;
const MANTER_ENVIADOS_MS = 2 * 86_400_000;
/**
 * Sinos por execução do cron, lidos pelo índice. O sino de todos sai numa chamada só à planilha
 * (append em lote), então o limite não é de chamadas, é de tamanho: 200 linhas por append e
 * poucas instruções no D1 (agrupadas por programa). Acima de 200 vencidos, o resto vai na
 * rodada seguinte (10 min) — nenhum é descartado.
 */
export const LIMITE_SINO = 200;
/**
 * Pushes por execução. Cada push gasta ~3 a 5 chamadas (preferências e inscrições no KV + 1
 * fetch por aparelho) e a execução do cron de 10 em 10 min divide o limite com os outros jobs
 * (src/cronJobs.ts): 8 ≈ 24 a 40, com folga. Os outros ficam na fila (`push_pendente`) e saem
 * nas rodadas seguintes, até 1 h depois do início do programa.
 */
export const LIMITE_PUSH = 8;
/** Linhas lidas pela passada da hora (conciliarPendentes). */
const LIMITE_CONCILIAR = 50;
const JANELA_CONCILIAR_MS = 2 * 86_400_000;
/** D1: até 100 parâmetros por instrução. */
const JOGADORES_POR_INSTRUCAO = 90;

// Memo por isolate, chaveado no objeto db.
const tabelaGarantida = new WeakMap<object, Promise<void>>();

export function garantirTabelaLembretes(db: D1DatabaseLike): Promise<void> {
  let p = tabelaGarantida.get(db);
  if (!p) {
    p = (async () => {
      await db.prepare(SQL_TABELA).run();
      await db.prepare(SQL_INDICE).run();
      try {
        await db.prepare(SQL_COLUNA_PUSH).run();
      } catch (err) {
        if (!/duplicate column/i.test(String((err as Error)?.message ?? err))) throw err;
      }
      await db.prepare(SQL_INDICE_PUSH).run();
    })();
    p.catch(() => tabelaGarantida.delete(db)); // falhou: tenta de novo na próxima
    tabelaGarantida.set(db, p);
  }
  return p;
}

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
        "ON CONFLICT (jogador_id, programa_id) DO UPDATE SET antecedencia_min = excluded.antecedencia_min, aviso_em = excluded.aviso_em, titulo = excluded.titulo, enviado_em = NULL, push_pendente = NULL",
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

/** Como o cron avisa: o sino de vários de uma vez (true = gravado) e o push de um. */
export interface AvisosLembrete {
  sino: (ls: LembreteVencido[]) => Promise<boolean>;
  push: (l: LembreteVencido) => Promise<void>;
}

type Linha = { jogador_id: string; programa_id: string; antecedencia_min: number; aviso_em: number; titulo: string };

const vencido = (x: Linha): LembreteVencido => ({
  jogadorId: x.jogador_id,
  programaId: x.programa_id,
  titulo: x.titulo,
  inicioMs: x.aviso_em + x.antecedencia_min * MIN,
  antecedenciaMin: x.antecedencia_min,
});

/** Agrupa por uma chave (as instruções do D1 saem por grupo, não por pessoa). */
function agrupar<T>(itens: T[], chave: (x: T) => string): T[][] {
  const m = new Map<string, T[]>();
  for (const x of itens) {
    const k = chave(x);
    const g = m.get(k);
    if (g) g.push(x);
    else m.set(k, [x]);
  }
  return [...m.values()];
}

function fatias<T>(itens: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < itens.length; i += n) out.push(itens.slice(i, i + n));
  return out;
}

/**
 * Confere as linhas com a grade (spec 6.16: o lembrete acompanha o horário e some se o
 * programa for cancelado). Programa que saiu da grade: apaga sem avisar. Início ou título
 * mudou: recalcula `aviso_em`. Uma instrução por programa/horário (não por pessoa), num
 * `batch` só: com 200 pessoas no mesmo programa são 1 ou 2 instruções. Devolve as que
 * continuam (com os valores novos) e quantas das lidas mudaram ou saíram.
 */
async function conciliar(
  db: D1DatabaseLike,
  linhas: Linha[],
  grade: Map<string, { titulo: string; inicioMs: number }>,
): Promise<{ ficam: Linha[]; alteradas: number }> {
  const ficam: Linha[] = [];
  const stmts = [];
  const feitos = new Set<string>();
  let alteradas = 0;
  for (const x of linhas) {
    const g = grade.get(x.programa_id);
    if (!g) {
      alteradas++;
      const k = `apagar|${x.programa_id}|${x.aviso_em}`;
      if (!feitos.has(k)) {
        feitos.add(k);
        stmts.push(
          db.prepare("DELETE FROM tv_lembrete WHERE programa_id = ? AND aviso_em = ? AND enviado_em IS NULL").bind(x.programa_id, x.aviso_em),
        );
      }
      continue;
    }
    const aviso = calcularAvisoEm(g.inicioMs, x.antecedencia_min);
    if (aviso !== x.aviso_em || g.titulo !== x.titulo) {
      alteradas++;
      const k = `mudar|${x.programa_id}|${x.antecedencia_min}|${x.aviso_em}`;
      if (!feitos.has(k)) {
        feitos.add(k);
        stmts.push(
          db
            .prepare(
              "UPDATE tv_lembrete SET aviso_em = ?, titulo = ? WHERE programa_id = ? AND antecedencia_min = ? AND aviso_em = ? AND enviado_em IS NULL",
            )
            .bind(aviso, g.titulo, x.programa_id, x.antecedencia_min, x.aviso_em),
        );
      }
      ficam.push({ ...x, aviso_em: aviso, titulo: g.titulo });
    } else ficam.push(x);
  }
  if (stmts.length) await db.batch(stmts);
  return { ficam, alteradas };
}

/**
 * Passada por hora (ciclo da hora do cron): recalcula os lembretes pendentes dos próximos ~2 dias,
 * para pegar programa ADIANTADO (o aviso novo cai antes do antigo) ou cancelado. Lê pelo índice,
 * os 50 de aviso mais próximo (os mais urgentes primeiro; a correção vale para todos do mesmo
 * programa e horário, lidos ou não; os outros são conferidos nas passadas seguintes), e a grade
 * UMA vez. Grade que não pôde ser lida lança (nada é apagado). Devolve quantos dos lidos mudaram
 * ou saíram.
 */
export async function conciliarPendentes(db: D1DatabaseLike, agoraMs: number, grade: GradeLembretes): Promise<number> {
  await garantirTabelaLembretes(db);
  const r = await db
    .prepare(
      "SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete WHERE enviado_em IS NULL AND aviso_em > ? AND aviso_em <= ? ORDER BY aviso_em LIMIT ?",
    )
    .bind(agoraMs, agoraMs + JANELA_CONCILIAR_MS, LIMITE_CONCILIAR)
    .all<Linha>();
  const linhas = r.results ?? [];
  if (!linhas.length) return 0;
  return (await conciliar(db, linhas, await grade())).alteradas;
}

/**
 * Sino: lê até LIMITE_SINO vencidos pelo índice, confere com a grade (adiado: não avisa ainda;
 * cancelado: apaga sem avisar; a hora do texto é a da grade), marca `enviado_em` (e
 * `push_pendente` = 1 se o programa começou há no máximo 1 h) só dos que ainda estavam por
 * avisar (instrução condicional com RETURNING: duas rodadas ao mesmo tempo nunca pegam o mesmo)
 * e grava o sino de todos numa chamada só. Sino não gravado: a marca volta inteira (nada fica
 * como enviado sem sino; sai na rodada seguinte). Devolve quantos sinos foram gravados.
 */
async function rodadaSino(db: D1DatabaseLike, agoraMs: number, avisos: AvisosLembrete, grade?: GradeLembretes): Promise<number> {
  const r = await db
    .prepare(
      "SELECT jogador_id, programa_id, antecedencia_min, aviso_em, titulo FROM tv_lembrete WHERE enviado_em IS NULL AND aviso_em <= ? ORDER BY aviso_em LIMIT ?",
    )
    .bind(agoraMs, LIMITE_SINO)
    .all<Linha>();
  let linhas = r.results ?? [];
  if (!linhas.length) return 0;
  if (grade) {
    try {
      linhas = (await conciliar(db, linhas, await grade())).ficam;
    } catch (err) {
      // Sem a grade não dá para conferir o horário: deixa para a rodada seguinte (nada se perde).
      console.warn("[tvLembretes] Grade indisponível; lembretes ficam para a próxima rodada:", err);
      return 0;
    }
  }
  const sair = linhas.filter((x) => x.aviso_em <= agoraMs); // adiado: ainda não venceu
  if (!sair.length) return 0;

  const marcados: Linha[] = [];
  for (const grupo of agrupar(sair, (x) => `${x.programa_id}|${x.antecedencia_min}|${x.aviso_em}`)) {
    const x0 = grupo[0];
    const comPush = agoraMs - (x0.aviso_em + x0.antecedencia_min * MIN) <= TOLERANCIA_PUSH_MS ? 1 : null;
    for (const parte of fatias(grupo, JOGADORES_POR_INSTRUCAO)) {
      const res = await db
        .prepare(
          `UPDATE tv_lembrete SET enviado_em = ?, push_pendente = ? WHERE programa_id = ? AND antecedencia_min = ? AND aviso_em = ? AND enviado_em IS NULL AND jogador_id IN (${parte.map(() => "?").join(",")}) RETURNING jogador_id`,
        )
        .bind(agoraMs, comPush, x0.programa_id, x0.antecedencia_min, x0.aviso_em, ...parte.map((x) => x.jogador_id))
        .all<{ jogador_id: string }>();
      const meus = new Set((res.results ?? []).map((y) => y.jogador_id));
      marcados.push(...parte.filter((x) => meus.has(x.jogador_id))); // o resto: outra rodada (ou uma troca) chegou antes
    }
  }
  if (!marcados.length) return 0;

  let gravou = false;
  try {
    gravou = await avisos.sino(marcados.map(vencido));
  } catch (err) {
    console.warn("[tvLembretes] Falha ao gravar o sino:", err);
  }
  if (!gravou) {
    // Desfaz só o que esta rodada marcou (enviado_em = agoraMs) e ainda não foi trocado pela pessoa.
    const desfazer = [];
    for (const grupo of agrupar(marcados, (x) => `${x.programa_id}|${x.antecedencia_min}|${x.aviso_em}`)) {
      const x0 = grupo[0];
      for (const parte of fatias(grupo, JOGADORES_POR_INSTRUCAO))
        desfazer.push(
          db
            .prepare(
              `UPDATE tv_lembrete SET enviado_em = NULL, push_pendente = NULL WHERE programa_id = ? AND antecedencia_min = ? AND aviso_em = ? AND enviado_em = ? AND jogador_id IN (${parte.map(() => "?").join(",")})`,
            )
            .bind(x0.programa_id, x0.antecedencia_min, x0.aviso_em, agoraMs, ...parte.map((x) => x.jogador_id)),
        );
    }
    await db.batch(desfazer);
    console.warn(`[tvLembretes] Sino não gravado; ${marcados.length} lembrete(s) ficam para a próxima rodada.`);
    return 0;
  }
  return marcados.length;
}

/**
 * Push: descarta (sem mandar) o da fila cujo programa começou há mais de 1 h — o sino já
 * chegou — e tira da fila até LIMITE_PUSH, os mais antigos primeiro, numa instrução só
 * (UPDATE … RETURNING: nunca o mesmo duas vezes). O push nunca lança. Devolve quantos saíram.
 */
async function rodadaPush(db: D1DatabaseLike, agoraMs: number, avisos: AvisosLembrete): Promise<number> {
  const limite = agoraMs - TOLERANCIA_PUSH_MS;
  await db
    .prepare("UPDATE tv_lembrete SET push_pendente = NULL WHERE push_pendente = 1 AND aviso_em < ? AND aviso_em + antecedencia_min * 60000 < ?")
    .bind(limite, limite)
    .run();
  const r = await db
    .prepare(
      "UPDATE tv_lembrete SET push_pendente = NULL WHERE push_pendente = 1 AND (jogador_id, programa_id) IN (SELECT jogador_id, programa_id FROM tv_lembrete WHERE push_pendente = 1 ORDER BY aviso_em LIMIT ?) RETURNING jogador_id, programa_id, antecedencia_min, aviso_em, titulo",
    )
    .bind(LIMITE_PUSH)
    .all<Linha>();
  const linhas = r.results ?? [];
  for (const x of linhas) {
    try {
      await avisos.push(vencido(x));
    } catch (err) {
      console.warn("[tvLembretes] Falha no push do lembrete (o sino já chegou):", err);
    }
  }
  return linhas.length;
}

/**
 * Cron (de 10 em 10 min). Nenhum lembrete some sem aviso:
 * - sino: todos os vencidos, até LIMITE_SINO por rodada, numa chamada só à planilha; o que passar
 *   disso sai na rodada seguinte. Sino que falha não marca nada. Sino atrasado (programa começou
 *   há mais de 1 h, por exemplo depois de a planilha ficar fora do ar) chega mesmo assim ("começou");
 * - push: fila própria, LIMITE_PUSH por rodada, até 1 h depois do início (depois, descartado).
 * Apaga enviados há mais de 2 dias.
 */
export async function enviarLembretesVencidos(
  db: D1DatabaseLike,
  agoraMs: number,
  avisos: AvisosLembrete,
  grade?: GradeLembretes,
): Promise<{ sino: number; push: number }> {
  await garantirTabelaLembretes(db);
  const sino = await rodadaSino(db, agoraMs, avisos, grade);
  const push = await rodadaPush(db, agoraMs, avisos);
  await db.prepare("DELETE FROM tv_lembrete WHERE enviado_em IS NOT NULL AND enviado_em < ?").bind(agoraMs - MANTER_ENVIADOS_MS).run();
  return { sino, push };
}
