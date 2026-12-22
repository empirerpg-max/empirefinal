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
import {
  CHAVE_CACHE_CATALOGO_MUSICAS,
  MUSICAS_UPSERT_COLUNAS,
  buildMusicaUpsertStatement,
  valoresMusicaUpsert,
} from "./musicasDbService";
import { invalidateCache } from "./shortCache";
import { normalizeComparison, normalizeText, readValuesFresh } from "./googleSheetsService";
import { lerExtrasMusicas, musicaDaLinhaPlanilha } from "../controllers/adminMigrarMusicasD1Controller";

/** Abaixo disto a leitura da planilha não é digna de confiança pra apagar nada. */
export const MINIMO_LINHAS_PLANILHA = 100;
/** Teto de exclusões por rodada: o maior entre 20 linhas e 5% do que o D1 tem. */
export const chaoDeExclusoes = (total: number) => Math.max(20, Math.ceil(total * 0.05));

/**
 * Acima disto, a rodada automática gravou linha demais pra ser manutenção normal — sinal de
 * que a comparação parou de funcionar e o cron voltou a regravar o catálogo inteiro. Não
 * bloqueia (o espelho certo vale mais que a cota), mas acende um alerta no LOGS do admin.
 *
 * Existe porque o estouro de 09/12 só apareceu num e-mail da Cloudflare, horas depois: o app
 * não tinha como perceber sozinho que estava gastando 7x o limite diário.
 */
export const tetoDeGravacoes = (totalPlanilha: number) => Math.max(50, Math.ceil(totalPlanilha * 0.1));

/** Mensagem de alerta quando a rodada automática gravou mais do que deveria — `undefined` no
 *  caso normal. Cada linha gravada custa 5 linhas de escrita no D1 (a tabela + 4 índices). */
export function alertaDeGravacoes(gravadas: number, totalPlanilha: number): string | undefined {
  const teto = tetoDeGravacoes(totalPlanilha);
  if (gravadas <= teto) return undefined;
  return `Reconciliação de músicas gravou ${gravadas} de ${totalPlanilha} linhas numa rodada (teto esperado: ${teto}). Custo no D1: ~${gravadas * 5} linhas gravadas. Se repetir toda hora, a comparação planilha x D1 parou de funcionar — conferir musicasReconciliacaoD1.assinaturaMusica.`;
}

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

/**
 * Assinatura comparável de uma linha de música. Os DOIS lados (a linha montada da planilha e
 * a linha lida do D1) passam por aqui, então "igual" quer dizer igual de verdade.
 *
 * `null` ganha uma marca própria: vazio ("") e ausente (null) são coisas diferentes no banco,
 * e tratar os dois como iguais esconderia uma mudança real. Já número vira texto porque o
 * SQLite guarda `weeks`/`ordem`/`metacritic_media` com afinidade numérica e o valor pode
 * voltar como 3 ou "3" — tratar isso como diferença faria o cron regravar tudo pra sempre,
 * que é justamente o que este arquivo existe pra evitar.
 */
export function assinaturaMusica(valores: readonly unknown[]): string {
  return valores.map((v) => (v === null || v === undefined ? "\u0000" : String(v))).join("\u0001");
}

/** chave -> assinatura das linhas que já estão no D1, pra comparar com a planilha. */
export function assinaturasDoD1(linhas: readonly Record<string, unknown>[]): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const linha of linhas) {
    mapa.set(String(linha.chave), assinaturaMusica(MUSICAS_UPSERT_COLUNAS.map((c) => linha[c])));
  }
  return mapa;
}

export interface ResultadoReconciliacao {
  confirmado: boolean;
  linhasPlanilha: number;
  linhasD1: number;
  /** Linhas da planilha que REALMENTE foram gravadas (só as que diferiam do D1). */
  gravadas: number;
  /** Linhas conferidas e já idênticas no D1 — custo zero de escrita. Numa rodada
   *  normal do cron isto é tudo e `gravadas` é 0. */
  inalteradas: number;
  /** Candidatas a sair do D1. Com `bloqueado`, ficam todas — a lista é só o relatório. */
  apagar: { chave: string; titulo: string; codigo: string | null }[];
  bloqueado: boolean;
  motivo?: string;
  /** Preenchido só quando a rodada gravou linha demais (ver `alertaDeGravacoes`). */
  alerta?: string;
  erro?: string;
}

/** Linha do D1 com TODAS as colunas do upsert — é preciso o conteúdo inteiro pra saber
 *  se mudou alguma coisa. São ~1 MB pra 900 músicas: cabe folgado e custa as mesmas
 *  linhas lidas que buscar só três colunas (o D1 cobra por linha, não por coluna). */
type LinhaD1 = Record<string, unknown> & {
  chave: string;
  // Nomeadas porque o relatório de exclusões usa as duas; o resto das colunas só é lido
  // pela assinatura, por nome, então `unknown` basta.
  titulo: string;
  codigo_unico: string | null;
};

/**
 * Deixa o D1 igual à aba `Musicas`: grava SÓ as linhas que estão diferentes (ou faltando) e
 * apaga do D1 o que a planilha não tem mais. Sem `confirmar`, só descreve o que faria.
 *
 * "Só as que estão diferentes" é a regra que segura o custo. Um upsert é idempotente no
 * RESULTADO, mas não no PREÇO: no D1 toda gravação conta, mesmo reescrevendo valor igual, e
 * cada linha de `musicas` custa 5 (a tabela + 4 índices). Regravar as ~1.000 músicas a cada
 * rodada dava ~738 mil linhas gravadas por dia contra um limite diário de 100 mil. Numa
 * rodada em que a planilha não mudou, esta função grava ZERO.
 *
 * É o mesmo desenho da reconciliação de álbuns (espelhoAbasD1.reconciliarAbasEspelho), que
 * compara antes e só ressincroniza a aba que divergiu.
 */
export async function reconciliarMusicasD1(
  db: D1DatabaseLike,
  opcoes: { confirmar?: boolean; forcar?: boolean } = {},
): Promise<ResultadoReconciliacao> {
  const [rows, extras, existentes] = await Promise.all([
    readValuesFresh("principal", "Musicas", "A:AE"),
    lerExtrasMusicas(),
    db.prepare(`SELECT ${MUSICAS_UPSERT_COLUNAS.join(", ")} FROM musicas`).all<LinhaD1>(),
  ]);
  const d1 = existentes.results || [];
  const base = {
    confirmado: false,
    linhasPlanilha: Math.max(rows.length - 1, 0),
    linhasD1: d1.length,
    gravadas: 0,
    inalteradas: 0,
    apagar: [],
    bloqueado: false,
  } satisfies ResultadoReconciliacao;

  if (rows.length - 1 < MINIMO_LINHAS_PLANILHA) {
    return { ...base, bloqueado: true, erro: `planilha devolveu ${Math.max(rows.length - 1, 0)} linhas (mínimo ${MINIMO_LINHAS_PLANILHA}) — nada feito.` };
  }

  const assinaturas = assinaturasDoD1(d1);
  const chavesEsperadas: string[] = [];
  const statements = [];
  let inalteradas = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    if (!normalizeText(r[7])) continue; // linha sem título (coluna H) não é música
    const m = musicaDaLinhaPlanilha(r, extras.get(normalizeComparison(normalizeText(r[25]))));
    const valores = valoresMusicaUpsert(m);
    const chave = String(valores[0]);
    chavesEsperadas.push(chave);
    // Já idêntica no D1: nada a fazer. É o caso de quase toda linha em quase toda rodada.
    if (assinaturas.get(chave) === assinaturaMusica(valores)) {
      inalteradas++;
      continue;
    }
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
    return { ...base, gravadas: statements.length, inalteradas, apagar, bloqueado: plano.bloqueado, motivo: plano.motivo };
  }

  // Grava primeiro, apaga depois: se a escrita falhar no meio, nada some antes de entrar.
  for (let i = 0; i < statements.length; i += 50) await db.batch(statements.slice(i, i + 50));
  if (!plano.bloqueado) {
    for (let i = 0; i < plano.sobrando.length; i += 50) {
      await db.batch(plano.sobrando.slice(i, i + 50).map((chave) => db.prepare("DELETE FROM musicas WHERE chave = ?").bind(chave)));
    }
  }
  // Só esquece o cache de 60 s se alguma coisa mudou mesmo — rodada sem mudança não
  // pode obrigar o app a reler o catálogo inteiro do D1 de graça.
  if (statements.length || (!plano.bloqueado && plano.sobrando.length)) invalidateCache(CHAVE_CACHE_CATALOGO_MUSICAS);
  return {
    ...base,
    confirmado: true,
    gravadas: statements.length,
    inalteradas,
    apagar,
    bloqueado: plano.bloqueado,
    motivo: plano.motivo,
    alerta: alertaDeGravacoes(statements.length, statements.length + inalteradas),
  };
}
