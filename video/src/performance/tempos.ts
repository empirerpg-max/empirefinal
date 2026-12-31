// O tempo do anúncio de performance: 12 segundos.
//
//   0,0  a sala, e a caixa de vidro canelado com alguém se mexendo atrás
//   2,3  o vidro limpa, do meio para as pontas
//   3,2  o nome, rompendo a borda de baixo da caixa
//   9,6  a caixa cresce até virar a tela e entrega para a performance
import { mola } from "../motion/curvas";

export const LAMINAS = 9;
const LIMPA = 70;
/** Todas as lâminas limpas. */
export const ABERTO = 140;
export const NOME = 96;
export const SAI = 288;
export const TOTAL = 360;

/** Quanto a lâmina ainda distorce: 1 canelada, 0 vidro liso. */
export function vidroDaLamina(q: number, i: number): number {
  const longe = Math.abs(i - (LAMINAS - 1) / 2);
  const t = q - LIMPA - longe * 6;
  return t <= 0 ? 1 : 1 - mola(t / 30, 7, 1);
}
