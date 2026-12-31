// A troca entre posições, medida na referência B (60 fps, convertida para 30).
// Ver docs/wrapped/analise-motion-categoria.md, seção 3.
import { mola, passo, prender } from "../motion/curvas";

/** A que sai leva 33 quadros a 60 fps na referência: 17 a 30 fps. */
export const SAIDA = 17;
/** Até a caixa nova assentar. A referência fica parada depois disso. */
export const ASSENTA = 40;

/**
 * A caixa que sai cresce e cai, passando pela câmera. Quem está atrás aparece
 * por cima dela, porque ela desce. A queda acelera; o borrão segue a velocidade.
 */
export function aQueSai(q: number): { escala: number; desce: number; borrao: number } {
  const t = prender(q / SAIDA);
  return { escala: 1 + 0.42 * t * t, desce: 1180 * Math.pow(t, 2.3), borrao: 20 * Math.pow(t, 1.3) };
}

/** A caixa nova já está lá atrás, menor e na penumbra, e vem para a frente. */
export function aQueEntra(q: number): { escala: number; luz: number } {
  const e = q >= ASSENTA ? 1 : mola(prender(q, 0, ASSENTA) / 30, 6.5, 1);
  return { escala: 0.8 + 0.2 * e, luz: 0.35 + 0.65 * passo(q, 2, 16) };
}

/** Quanto falta para um elemento chegar ao lugar: 1 fora, 0 no lugar. */
export function cai(q: number, atraso: number): number {
  return q <= atraso ? 1 : 1 - mola((q - atraso) / 30, 9, 1);
}

export interface Caixa { x: number; y: number; w: number; h: number }

/** A caixinha do 1º lugar crescendo até virar o palco. */
export function misturaCaixa(a: Caixa, b: Caixa, t: number): Caixa {
  const m = (p: number, r: number) => p + (r - p) * t;
  return { x: m(a.x, b.x), y: m(a.y, b.y), w: m(a.w, b.w), h: m(a.h, b.h) };
}
