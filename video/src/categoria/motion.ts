// O motion das referências de categoria, em números medidos.
//
// Ver docs/wrapped/analise-motion-categoria.md, seção 3.

import { prender } from "../motion/curvas";

/**
 * A troca: 33 quadros a 60 fps na referência B, ou seja ~0,55 s.
 *
 * A 30 fps da nossa peça, 17 quadros.
 */
export const TROCA = 17;

/**
 * Quantos quadros as duas telas ficam juntas na tela.
 *
 * Na referência são seis de trinta e três — não há um instante em que só uma
 * esteja visível. É o que faz parecer navegação em vez de slide, e é
 * exatamente o que faltava no meu primeiro modelo, onde uma saía e a outra
 * entrava depois.
 */
export const COEXISTEM = 9;

/**
 * O zoom que corre durante a cena inteira.
 *
 * A referência nunca para: o zoom anda devagar do começo ao fim. É por isso
 * que ela mede movimento 0,95 e 72% de "quadros parados" ao mesmo tempo —
 * parada por quadro, nunca parada no total.
 *
 * O meu primeiro modelo entrava, assentava e congelava, o que dá o oposto:
 * um pico na entrada e nada depois.
 */
export function zoomDaCena(q: number, dura: number, forca = 0.055): number {
  return 1 + (prender(q / Math.max(1, dura)) * forca);
}

export interface Saida {
  /** Escala: ela CRESCE ao sair, não encolhe. */
  escala: number;
  /** Quanto subiu, em fração da altura. */
  sobe: number;
  /** Borrão de movimento, em pixels. */
  borrao: number;
  opacidade: number;
}

/**
 * A tela que sai: cresce, sobe e borra.
 *
 * Crescer ao sair é o contrário do que a intuição pede — e é o que a
 * referência faz. A tela que sai vira o primeiro plano por um instante, e é
 * isso que dá a sensação de a câmera atravessar a interface em vez de trocar
 * a figura.
 */
export function aQueSai(t: number): Saida {
  const e = prender(t);
  return {
    escala: 1 + e * 0.42,
    sobe: e * 1.25,
    // O borrão é maior no meio do movimento, não no fim: é a velocidade que
    // borra, e ela é máxima quando a tela está a meio caminho.
    borrao: Math.sin(e * Math.PI) * 22,
    opacidade: 1 - prender((e - 0.55) / 0.45),
  };
}

export interface Entrada {
  escala: number;
  /** De quanto abaixo ela vem. */
  sobe: number;
  borrao: number;
  opacidade: number;
}

/** A tela que entra: vem de baixo, menor, e cresce até assentar. */
export function aQueEntra(t: number): Entrada {
  const e = prender(t);
  const macio = 1 - Math.pow(1 - e, 3);
  return {
    escala: 0.82 + macio * 0.18,
    sobe: (1 - macio) * 0.55,
    borrao: Math.sin(e * Math.PI) * 10,
    opacidade: prender(e / 0.3),
  };
}
