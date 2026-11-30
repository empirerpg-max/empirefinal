// Puxar para atualizar (U12): regras puras do gesto, sem DOM.

/** Quanto (px, já com resistência) o jogador precisa puxar para soltar e atualizar. */
export const LIMIAR_PUXAR = 70;
/** O indicador nunca desce mais que isso, por mais que o dedo desça. */
export const MAXIMO_PUXAR = 110;
/** O dedo anda 2 px para o indicador andar 1 (sensação de "elástico"). */
const RESISTENCIA = 0.5;

export type FasePuxar = "parado" | "puxando" | "solte" | "atualizando";

/** Distância mostrada para um arrasto `dy` (px do dedo; negativo = subiu). */
export function distanciaPuxada(dy: number): number {
  if (!(dy > 0)) return 0;
  return Math.min(MAXIMO_PUXAR, dy * RESISTENCIA);
}

/** Fase do indicador durante o arrasto. */
export function fasePuxar(distancia: number): Exclude<FasePuxar, "atualizando"> {
  if (distancia <= 0) return "parado";
  return distancia >= LIMIAR_PUXAR ? "solte" : "puxando";
}

/** Ao soltar o dedo: atualiza só se passou do limiar. */
export function aoSoltar(distancia: number): "atualizar" | "cancelar" {
  return distancia >= LIMIAR_PUXAR ? "atualizar" : "cancelar";
}

/** Texto do indicador em cada fase. */
export function textoPuxar(fase: FasePuxar): string {
  if (fase === "atualizando") return "Atualizando…";
  if (fase === "solte") return "Solte para atualizar";
  return "Puxe para atualizar";
}
