// Reconciliação de `musicas` (planilha -> D1), 2026-12-09.
//
// POR QUE EXISTE: o app lê `musicas` do D1 PRIMEIRO (readMusicasFromD1), e o espelho só é
// escrito quando a gravação passa pelo app. Qualquer mudança feita direto na planilha — ou
// perdida num pico do Google, como no lançamento de 11/11 — nunca chegava ao jogador, e linha
// que trocou de Código único ficava DUAS vezes no D1 (a chave vem do código: ver chaveMusica).
// Foi assim que "LOST FREQUENCY" apareceu repetida no álbum da Samantha e que duas faixas
// (CURSED BLESSED, FUCKED UP) ficaram sem álbum no app. Álbuns e vídeos já têm reconciliação
// no cron; músicas não tinham.
//
// A planilha é a referência SÓ enquanto `Musicas` não virar "D1 primeiro" (planilha virtual).
// Quando virar, esta reconciliação tem de sair do cron — copiar planilha -> D1 depois disso é
// anti-objetivo declarado em docs/superpowers/specs/2026-11-18-catalogo-d1-primeiro-design.md.
import { type D1DatabaseLike } from "./catalogoDbService";
import { CHAVE_CACHE_CATALOGO_MUSICAS, buildMusicaUpsertStatement, chaveMusica } from "./musicasDbService";
import { invalidateCache } from "./shortCache";
import { normalizeComparison, normalizeText, readValuesFresh } from "./googleSheetsService";
import { lerExtrasMusicas, musicaDaLinhaPlanilha } from "../controllers/adminMigrarMusicasD1Controller";

/** Abaixo disto a leitura da planilha não é digna de confiança pra apagar nada. */
export const MINIMO_LINHAS_PLANILHA = 100;
/** Teto de exclusões por rodada: o maior entre 20 linhas e 5% do que o D1 tem. */
export const chaoDeExclusoes = (total: number) => Math.max(20, Math.ceil(total * 0.05));

export interface PlanoApagar {
  /** Tudo que está no D1 e a planilha não tem mais — SEMPRE preenchido, mesmo bloqueado:
   *  sem a lista, quem lê a simulação não consegue decidir se o bloqueio é susto ou lixo real. */
  sobrando: string[];
  /** `true` = não execute as exclusões desta rodada (passou do teto). */
  bloqueado: boolean;
  motivo?: string;
}

/**
 * Chaves do D1 que a planilha não tem mais. Bloqueia quando o número é grande demais para ser
 * verdade — uma leitura parcial do Google não pode virar exclusão em massa do espelho.
 */
export function planoApagarMusicas(
  chavesEsperadas: readonly string[],
  chavesNoD1: readonly string[],
  opcoes: { forcar?: boolean } = {},
): PlanoApagar {
  const esperadas = new Set(chavesEsperadas);
  const sobrando = [...new Set(chavesNoD1)].filter((c) => !esperadas.has(c));
  const teto = chaoDeExclusoes(new Set(chavesNoD1).size);
  if (!opcoes.forcar && sobrando.length > teto) {
    return {
      sobrando,
      bloqueado: true,
      motivo: `${sobrando.length} linhas sobrando no D1 (teto desta rodada: ${teto}) — nada apagado. Confira a planilha e repita com forçar.`,
    };
  }
  return { sobrando, bloqueado: false };
}

export interface ResultadoReconciliacao {
  confirmado: boolean;
  linhasPlanilha: number;
  linhasD1: number;
  /** Linhas da planilha reescritas no D1 (upsert; inclui as que já estavam iguais). */
  gravadas: number;
  /** Candidatas a sair do D1. Com `bloqueado`, ficam todas — a lista é só o relatório. */
  apagar: { chave: string; titulo: string; codigo: string | null }[];
  bloqueado: boolean;
  motivo?: string;
  erro?: string;
}

interface LinhaD1 {
  chave: string;
  titulo: string;
  codigo_unico: string | null;
}

/**
 * Deixa o D1 igual à aba `Musicas`: regrava toda linha da planilha (upsert, idempotente) e
 * apaga do D1 o que a planilha não tem mais. Sem `confirmar`, só descreve o que faria.
 */
export async function reconciliarMusicasD1(
  db: D1DatabaseLike,
  opcoes: { confirmar?: boolean; forcar?: boolean } = {},
): Promise<ResultadoReconciliacao> {
  const [rows, extras, existentes] = await Promise.all([
    readValuesFresh("principal", "Musicas", "A:AE"),
    lerExtrasMusicas(),
    db.prepare("SELECT chave, titulo, codigo_unico FROM musicas").all<LinhaD1>(),
  ]);
  const d1 = existentes.results || [];
  const base = {
    confirmado: false,
    linhasPlanilha: Math.max(rows.length - 1, 0),
    linhasD1: d1.length,
    gravadas: 0,
    apagar: [],
    bloqueado: false,
  } satisfies ResultadoReconciliacao;

  if (rows.length - 1 < MINIMO_LINHAS_PLANILHA) {
    return { ...base, bloqueado: true, erro: `planilha devolveu ${Math.max(rows.length - 1, 0)} linhas (mínimo ${MINIMO_LINHAS_PLANILHA}) — nada feito.` };
  }

  const chavesEsperadas: string[] = [];
  const statements = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    if (!normalizeText(r[7])) continue; // linha sem título (coluna H) não é música
    const m = musicaDaLinhaPlanilha(r, extras.get(normalizeComparison(normalizeText(r[25]))));
    chavesEsperadas.push(chaveMusica(m.idTopico, m.codigoUnico, m.titulo));
    statements.push(buildMusicaUpsertStatement(db, m));
  }

  const plano = planoApagarMusicas(chavesEsperadas, d1.map((r) => r.chave), opcoes);
  const porChave = new Map(d1.map((r) => [r.chave, r]));
  const apagar = plano.sobrando.map((chave) => ({
    chave,
    titulo: porChave.get(chave)?.titulo ?? "",
    codigo: porChave.get(chave)?.codigo_unico ?? null,
  }));

  if (!opcoes.confirmar) {
    return { ...base, gravadas: statements.length, apagar, bloqueado: plano.bloqueado, motivo: plano.motivo };
  }

  // Grava primeiro, apaga depois: se a escrita falhar no meio, nada some antes de entrar.
  for (let i = 0; i < statements.length; i += 50) await db.batch(statements.slice(i, i + 50));
  if (!plano.bloqueado) {
    for (let i = 0; i < plano.sobrando.length; i += 50) {
      await db.batch(plano.sobrando.slice(i, i + 50).map((chave) => db.prepare("DELETE FROM musicas WHERE chave = ?").bind(chave)));
    }
  }
  invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS); // o catálogo lê do cache de 60 s
  return { ...base, confirmado: true, gravadas: statements.length, apagar, bloqueado: plano.bloqueado, motivo: plano.motivo };
}
