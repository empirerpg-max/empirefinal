// Qual tela fica embaixo de uma página empilhada do Beta (ex.: Meu Império),
// para o "‹ Início" do cabeçalho dizer para onde o voltar leva. Guarda o
// caminho de cada entrada do histórico do router pelo índice dela
// (`__TSR_index` no history.state); a de baixo é a do índice anterior.
// Puro (sem DOM): a casca chama `registrarRota` a cada troca de rota.

import { ABAS_BETA, abaDaRota } from "./casca";

const porIndice = new Map<number, string>();

export function registrarRota(indice: unknown, pathname: string): void {
  if (typeof indice === "number") porIndice.set(indice, pathname);
}

/** Caminho da entrada logo abaixo (null se não há ou não se sabe). */
export function rotaAbaixo(indice: unknown): string | null {
  if (typeof indice !== "number" || indice <= 0) return null;
  return porIndice.get(indice - 1) ?? null;
}

/** Dá para voltar no histórico (há entrada do app embaixo). */
export function podeVoltar(indice: unknown): boolean {
  return typeof indice === "number" && indice > 0;
}

/**
 * Rótulo do "‹ …" (protótipo: nome da aba de baixo). Sem entrada embaixo o
 * voltar leva ao Início; embaixo uma tela sem aba (ou desconhecida), "Voltar".
 */
export function rotuloVoltar(indice: unknown): string {
  if (!podeVoltar(indice)) return "Início";
  const abaixo = rotaAbaixo(indice);
  const aba = abaixo ? abaDaRota(abaixo) : null;
  return aba ? ABAS_BETA.find((a) => a.id === aba)!.rotulo : "Voltar";
}

/** Só para testes. */
export function limparRotas(): void {
  porIndice.clear();
}
