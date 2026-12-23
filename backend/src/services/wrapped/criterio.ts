// Wrapped Empire — critério de pontuação das categorias "do Ano" (Hot 100).
// Desenho e porquês: docs/superpowers/specs/2026-12-23-wrapped-empire-2026-design.md
//
// O Hot 100 é medido por POSIÇÃO, nunca por pontos: o cálculo dos pontos mudou
// durante 2026 e os valores não são comparáveis entre semanas (o total semanal
// foi de 1.087 a 19.116 no mesmo ano).

/** Curva A: quanto vale uma semana, por faixa de posição. */
export const FAIXAS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 100],
  [2, 3, 80],
  [4, 10, 60],
  [11, 20, 40],
  [21, 50, 20],
  [51, 100, 10],
];

/**
 * Semanas de impulso de uma música, contadas da estreia dela no chart. Regra do
 * jogo: "tempo útil = impulso; de resto, a música vai caindo."
 */
export const IMPULSO = 6;

/** Músicas por artista que contam no Artista do Ano. */
export const TETO_DO_ANO = 5;

export function faixa(pos: number): number {
  for (const [de, ate, pontos] of FAIXAS) if (pos >= de && pos <= ate) return pontos;
  return 0;
}

export interface PontosDaCorrida {
  pontos: number;
  /** Semanas em nº 1 DENTRO da janela de impulso — as que valeram faixa de nº 1. */
  n1Validos: number;
}

/**
 * Pontos de uma música no ano, a partir das posições dela em ordem cronológica.
 *
 * Nas primeiras IMPULSO semanas vale a faixa da posição. Da seguinte em diante a
 * música está em queda e NUNCA sobe de faixa: a faixa é a pior que ela já
 * atingiu. Sem isso, uma música em decaimento que "lidera" um chart vazio ganha
 * os mesmos 100 pontos de uma liderança real — foi o caso de "Marilyn Monroe",
 * nº 1 em junho e julho com 41 pontos, contra 2.070 da estreia dela em março.
 */
export function pontosDaCorrida(posicoes: readonly number[]): PontosDaCorrida {
  let pontos = 0;
  let n1Validos = 0;
  let teto: number | null = null;
  posicoes.forEach((pos, i) => {
    const valor = faixa(pos);
    if (i < IMPULSO) {
      pontos += valor;
      if (pos === 1) n1Validos += 1;
      return;
    }
    teto = teto === null ? valor : Math.min(teto, valor);
    pontos += teto;
  });
  return { pontos, n1Validos };
}

/**
 * Pontos de um artista no ano: só as TETO_DO_ANO melhores músicas dele.
 * Sem o teto o prêmio vira "quem tem o catálogo maior" — o rodapé do Hot 100
 * é quase todo catálogo antigo valendo 6 a 18 pontos por semana.
 */
export function pontosDoArtista(pontosPorMusica: readonly number[]): number {
  return [...pontosPorMusica]
    .sort((a, b) => b - a)
    .slice(0, TETO_DO_ANO)
    .reduce((soma, p) => soma + p, 0);
}
