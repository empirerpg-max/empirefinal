// Regras puras do resumo do Ponto (Beta, cartão "Semana da divulgação"):
// mesma leitura das colunas F (PONTOS DISPONÍVEIS) e G (PONTOS UTILIZADOS)
// que a planilha de Distribuir já faz por música, somada sobre todas as
// músicas do jogador. Sem leitura nova: recebe o que `api.listarPontos` deu.

/** Número de uma célula de pontos ("37,5%", "100", "" → 37.5, 100, 0). */
export function numeroPonto(valor: unknown): number {
  return parseFloat(String(valor ?? "").replace("%", "").replace(",", ".")) || 0;
}

/** Parte já utilizada (0–1): utilizado / max(1, utilizado + disponível) — a barra da planilha de Distribuir. */
export function fracaoUtilizada(utilizado: number, disponivel: number): number {
  return Math.min(1, utilizado / Math.max(1, utilizado + disponivel));
}

export type ResumoPontos = { saldo: number; percentual: number };

type GrupoPontos = { musicas: { pontosDisponiveis: string; pontosUtilizados: string }[] };

/** Saldo (soma dos disponíveis) e % distribuído (arredondado); null sem nenhuma música. */
export function resumoPontos(grupos: readonly GrupoPontos[]): ResumoPontos | null {
  const musicas = grupos.flatMap((g) => g.musicas);
  if (musicas.length === 0) return null;
  let disponivel = 0;
  let utilizado = 0;
  for (const m of musicas) {
    disponivel += numeroPonto(m.pontosDisponiveis);
    utilizado += numeroPonto(m.pontosUtilizados);
  }
  const saldo = Math.round(disponivel * 100) / 100;
  return { saldo, percentual: Math.round(fracaoUtilizada(utilizado, disponivel) * 100) };
}

const FORMATO = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** "1.200", "12,5". */
export function formatarPontos(n: number): string {
  return FORMATO.format(n);
}
