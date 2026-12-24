// O que a apuração escreve abreviado vira frase de tela.
const UNIDADES: Record<string, string> = { pts: "pontos" };
export const unidadePorExtenso = (u: string): string => UNIDADES[u] ?? u;

/** "47 sem., 19 no top 10, 3x nº1" → ["47 semanas", "19 no top 10", "3 vezes nº 1"] */
export function detalhes(d: string): string[] {
  return d.split(/,\s+/).filter(Boolean).map((p) =>
    p.replace(/^(\d+) sem\.?$/, (_, n) => `${n} ${n === "1" ? "semana" : "semanas"}`)
      .replace(/^(\d+)x nº\s?1$/, (_, n) => `${n} ${n === "1" ? "vez" : "vezes"} nº 1`));
}
