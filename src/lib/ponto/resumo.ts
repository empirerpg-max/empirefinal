// Regras puras do Ponto. `leituraMusica`: o que a planilha de Distribuir mostra
// por música (texto da coluna F; `numeroPonto`/`fracaoUtilizada` só para valores
// fora do formato). `resumoPontos`: o cartão
// "Semana da divulgação" do Beta, a partir do texto da coluna F. Sem leitura
// nova: recebe o que `api.listarPontos` deu.

/** Número de uma célula de pontos ("37,5%", "100", "" → 37.5, 100, 0). */
export function numeroPonto(valor: unknown): number {
  return parseFloat(String(valor ?? "").replace("%", "").replace(",", ".")) || 0;
}

/** Parte já utilizada (0–1): utilizado / max(1, utilizado + disponível) — a barra da planilha de Distribuir. */
export function fracaoUtilizada(utilizado: number, disponivel: number): number {
  return Math.min(1, utilizado / Math.max(1, utilizado + disponivel));
}

export type ResumoPontos = { saldo: number; percentual: number };

// Coluna F (PONTOS DISPONÍVEIS) é texto de fórmula, por música:
// "300.000 pontos utilizados de 00 pontos disponíveis." — milhar com ponto,
// "disponíveis" = o que ainda resta. Vazio quando a música não tem pontos.
const TEXTO_F = /^\s*(\d[\d.]*)\s*pontos?\s+utilizados?\s+de\s+(\d[\d.]*)\s*pontos?\s+dispon[ií]ve(?:l|is)\s*\.?\s*$/i;
const inteiro = (s: string) => parseInt(s.replace(/\./g, ""), 10);

/** Usados e disponíveis (restantes) do texto da coluna F; null se vazio ou fora do formato. */
export function lerTextoPontos(texto: unknown): { usados: number; disponiveis: number } | null {
  const m = TEXTO_F.exec(String(texto ?? ""));
  if (!m) return null;
  const usados = inteiro(m[1]);
  const disponiveis = inteiro(m[2]);
  return Number.isFinite(usados) && Number.isFinite(disponiveis) ? { usados, disponiveis } : null;
}

type GrupoPontos = { musicas: { pontosDisponiveis: string }[] };

/**
 * Saldo (soma dos disponíveis = o que resta) e % distribuído (soma dos usados
 * / (usados + disponíveis), arredondado), sobre as músicas com o texto da
 * coluna F no formato; null se nenhuma tem.
 */
export function resumoPontos(grupos: readonly GrupoPontos[]): ResumoPontos | null {
  let usados = 0;
  let disponiveis = 0;
  let validas = 0;
  for (const g of grupos)
    for (const musica of g.musicas) {
      const t = lerTextoPontos(musica.pontosDisponiveis);
      if (!t) continue;
      validas++;
      usados += t.usados;
      disponiveis += t.disponiveis;
    }
  if (validas === 0) return null;
  const total = usados + disponiveis;
  return { saldo: disponiveis, percentual: total > 0 ? Math.round((usados / total) * 100) : 0 };
}

const FORMATO = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** "1.200", "12,5". */
export function formatarPontos(n: number): string {
  return FORMATO.format(n);
}

export type LeituraMusica = {
  /** O que ainda resta ("60.000"), ou o valor cru da coluna F fora do formato ("0%" se vazio). */
  disponivel: string;
  /** O que já foi usado ("300.000"), ou o valor cru da coluna G fora do formato ("0%" se vazio). */
  utilizado: string;
  /** O % da coluna G ao lado do utilizado ("100%"), só com F no formato e G preenchido. */
  percentual: string | null;
  /** Parte usada (0–1) para a barra; null = sem barra. */
  fracao: number | null;
};

/** "100,00%" → "100%", "33,33%" → "33,33%"; texto que não é número fica como veio. */
function percentualDeG(g: string): string {
  const n = parseFloat(g.replace("%", "").replace(",", "."));
  return Number.isFinite(n) ? `${formatarPontos(n)}%` : g;
}

/**
 * Leitura de uma música na planilha de Distribuir. Com a coluna F no formato
 * "U pontos utilizados de D pontos disponíveis.": disponível = D, utilizado = U
 * (+ o % de G), fração = U / (U + D) (0 se tudo zero). Fora do formato, o
 * comportamento de antes: valores crus (ou "0%") e a barra por `numeroPonto`.
 */
export function leituraMusica(pontosDisponiveis: unknown, pontosUtilizados: unknown): LeituraMusica {
  const f = String(pontosDisponiveis ?? "");
  const gCru = String(pontosUtilizados ?? "");
  const g = gCru.trim();
  const t = lerTextoPontos(f);
  if (t) {
    const total = t.usados + t.disponiveis;
    return {
      disponivel: formatarPontos(t.disponiveis),
      utilizado: formatarPontos(t.usados),
      percentual: g ? percentualDeG(g) : null,
      fracao: total > 0 ? t.usados / total : 0,
    };
  }
  const disp = numeroPonto(f);
  const util = numeroPonto(gCru);
  return {
    disponivel: f || "0%",
    utilizado: gCru || "0%",
    percentual: null,
    fracao: disp > 0 || util > 0 ? fracaoUtilizada(util, disp) : null,
  };
}
