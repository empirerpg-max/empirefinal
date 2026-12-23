/**
 * Quanto da vida de uma música aconteceu ANTES de ela entrar no chart.
 *
 * A coluna "VENDAS GERAIS" dos charts é o acumulado da música até aquela
 * semana, INCLUINDO a semana corrente. Então, na primeira aparição dela no ano
 * apurado, `acumulado - semana` é exatamente o acumulado de fechamento do ano
 * anterior. Isso dispensa qualquer arquivo de datas de lançamento — ver
 * "Elegibilidade" em docs/superpowers/specs/2026-12-23-wrapped-empire-2026-design.md
 * para os três métodos que falharam antes deste.
 */

/** A primeira semana da música em um chart, no ano apurado. */
export interface PrimeiraAparicao {
  /** Pontos, reproduções ou vendas daquela semana (coluna 4 do CSV). */
  semana: number;
  /** Acumulado de vida até aquela semana, ela inclusa (coluna 5 do CSV). */
  acumulado: number;
}

/**
 * Piso técnico de uma estreia pura: uma música que nasceu no ano ainda traz um
 * resto pequeno e constante por chart (pré-save, pré-venda). Medido nos charts
 * de 2026: 0 no YouTube, ~10.200 no Spotify, ~4.080 no Apple Music, ~72 no
 * Digital Sales.
 */
export const PISO_ESTREIA = 20_000;

/** Vida da música antes de entrar neste chart. Nunca negativo. */
export function vidaAntes(primeira: PrimeiraAparicao): number {
  return Math.max(0, primeira.acumulado - primeira.semana);
}

/**
 * Vida anterior da música considerando todos os charts em que ela apareceu.
 *
 * É o MAIOR valor entre os charts, nunca o menor nem a média: cada chart tem
 * acumulado próprio, e uma música pode ser veterana no Spotify e estreante no
 * YouTube porque o clipe saiu depois. Pegar o menor faz veterana passar por
 * estreia — foi o bug que este módulo existe para impedir.
 */
export function vidaAnteriorDaMusica(
  porChart: ReadonlyMap<string, PrimeiraAparicao>,
): number {
  let maior = 0;
  for (const primeira of porChart.values()) {
    const v = vidaAntes(primeira);
    if (v > maior) maior = v;
  }
  return maior;
}

/** A música nasceu no ano apurado (não vinha do ano anterior). */
export function estreouNoAno(
  porChart: ReadonlyMap<string, PrimeiraAparicao>,
): boolean {
  return vidaAnteriorDaMusica(porChart) < PISO_ESTREIA;
}
