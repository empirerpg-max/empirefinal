// Onde o jogador estava no Como usar (versão escolhida, temas abertos e
// rolagem), guardado na própria entrada do histórico: voltar de um "Abrir …"
// reabre a tela exatamente como estava. Puro (sem DOM).

export type VersaoTutorial = "beta" | "anterior";
export type EstadoTutorial = { versao: VersaoTutorial; abertos: number[]; rolagem: number };

/** Chave dentro do `history.state` (ao lado das do roteador e das camadas, que ficam intactas). */
export const CHAVE_ESTADO_TUTORIAL = "comoUsar";

export const ESTADO_TUTORIAL_INICIAL: EstadoTutorial = { versao: "beta", abertos: [0], rolagem: 0 };

/** Lê o estado guardado na entrada; qualquer coisa fora do formato vira null. */
export function lerEstadoTutorial(state: unknown): EstadoTutorial | null {
  if (!state || typeof state !== "object") return null;
  const g = (state as Record<string, unknown>)[CHAVE_ESTADO_TUTORIAL];
  if (!g || typeof g !== "object") return null;
  const { versao, abertos, rolagem } = g as Record<string, unknown>;
  if (versao !== "beta" && versao !== "anterior") return null;
  if (!Array.isArray(abertos) || !abertos.every((n) => Number.isInteger(n) && n >= 0)) return null;
  return { versao, abertos: [...new Set(abertos as number[])], rolagem: typeof rolagem === "number" && rolagem > 0 ? rolagem : 0 };
}

/** `state` da entrada com o estado do Como usar: mantém todas as outras chaves (roteador, camadas). */
export function comEstadoTutorial(state: unknown, estado: EstadoTutorial): Record<string, unknown> {
  const base = state && typeof state === "object" ? (state as Record<string, unknown>) : {};
  return { ...base, [CHAVE_ESTADO_TUTORIAL]: estado };
}
