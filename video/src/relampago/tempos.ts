// O tempo de um relâmpago: a cartela e um cartaz por vencedor.
export const ABRE = 4 * 30;
/** Quanto o nome do prêmio fica na tela antes de o vidro limpar. */
export const vidroDe = (premios: number): number => (premios > 1 ? 4.6 : 3.4) * 30;
/** Do vidro até a troca: tempo de reconhecer o clipe, ler e ainda curtir o refrão (dono, 29/12). */
const VENCEDOR = (premios: number): number => (premios > 1 ? 18.4 : 16.6) * 30;

export interface TempoDoCartaz { de: number; dura: number; vidro: number }

export function roteiroDoRelampago(premios: number[]): { cartazes: TempoDoCartaz[]; total: number } {
  let t = ABRE;
  const cartazes = premios.map((n) => {
    const c = { de: t, vidro: Math.round(vidroDe(n)), dura: Math.round(vidroDe(n) + VENCEDOR(n)) };
    t += c.dura;
    return c;
  });
  return { cartazes, total: t };
}
