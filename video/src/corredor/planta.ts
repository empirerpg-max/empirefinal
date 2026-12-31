// O corredor da noite: onde cada clipe fica, quando acende e onde a câmera está.
//
// Tudo sai da música do ano, medida em "Prize of the Year": 0,6908 s por tempo,
// refrão em 142,09 s, dois segundos de quase silêncio a partir de 189,65 s, o
// último refrão em 191,80 s e o fim em 220,75 s. O vídeo começa em 138,90 s.
import { catmull, passo } from "../motion/curvas";

export const FPS = 30;
export const COMECO_DA_MUSICA = 138.9;
const TEMPO = 0.6908;
const naMusica = (s: number) => s - COMECO_DA_MUSICA;
export const REFRAO = naMusica(142.09);
/** A música quase some: o corredor inteiro apaga. */
export const APAGA = naMusica(189.65);
/** O último refrão: a parede do fundo acende. */
export const ESTOURO = naMusica(191.8);
/** A câmera já está dentro do clipe. */
export const DENTRO = 60.5;
/** Começa a recuar pelo corredor. */
export const RECUA = 67.2;
/** Chega à entrada quando a música descansa, e a Fama se despede. */
export const ADEUS = naMusica(213.5);
export const TOTAL = Math.round(84 * FPS);

/** Meia largura do corredor, e a altura do chão abaixo do olho. */
export const PAREDE = 1120;
export const CHAO = 640;
export const TETO = -700;
export const QUADRO_W = 1480;
export const QUADRO_H = 832;
/** De um par ao próximo: os clipes ficam frente a frente. */
export const VAO = 1700;
const PRIMEIRO = 2300;
export const PERSPECTIVA = 1150;
export const ALCANCE = 9000;

export const zDoClipe = (i: number): number => PRIMEIRO + Math.floor(i / 2) * VAO;
export const ladoDoClipe = (i: number): -1 | 1 => (i % 2 ? 1 : -1);
export const zDoFundo = (n: number): number => zDoClipe(n - 1) + 2300;
/** As molduras de luz ficam entre um par e outro, nunca na frente de um clipe. */
export const zDaMoldura = (k: number): number => PRIMEIRO + (k - 0.5) * VAO;

/** Dois no escuro, quatro correndo com a entrada do refrão, e o resto na batida. */
export function acendeEm(i: number, n: number): number {
  if (i === 0) return 0.7;
  if (i === 1) return 2.05;
  if (i < 6) return REFRAO + ((i - 2) * TEMPO) / 2;
  // O último acende dois tempos antes de tudo apagar.
  const fim = APAGA - 2 * TEMPO;
  const inicio = REFRAO + 4 * TEMPO;
  const bruto = inicio + ((i - 6) / Math.max(1, n - 7)) * (fim - inicio);
  return REFRAO + Math.round((bruto - REFRAO) / (TEMPO / 2)) * (TEMPO / 2);
}

export interface Olho { x: number; y: number; z: number; giro: number }

/** Uma trajetória que nunca para, a não ser dentro do clipe e na despedida. */
export function olhoEm(t: number, n: number): Olho {
  const fundo = zDoFundo(n);
  const z = catmull([
    [0, 0], [REFRAO, 700], [6, 2900],
    [27.7, zDoClipe(0) + ((n + 5) / 4) * VAO - 7300], [APAGA, fundo - 5900], [ESTOURO, fundo - 4700],
    [DENTRO, fundo - 860], [RECUA, fundo - 800],
    [RECUA + 1.2, fundo - 2600], [ADEUS - 1.6, 1500], [ADEUS + 1.2, 60], [TOTAL / FPS, 0],
  ])(t);
  // Balança de um lado ao outro, na direção de quem acabou de acender.
  const anda = passo(t, REFRAO, REFRAO + 3) * (1 - passo(t, APAGA - 1, ESTOURO));
  const fase = (Math.PI * (t - REFRAO)) / (TEMPO * 8);
  return { x: 130 * anda * Math.sin(fase), y: 10 * Math.sin(t * 0.9) * anda, z, giro: 5.5 * anda * Math.sin(fase - 0.5) };
}

/** 0 apagado, 1 aceso; passa um pouco de 1 no estalo da lâmpada. */
export function luzDoClipe(t: number, i: number, n: number): number {
  const estalo = (em: number) => {
    const d = t - em;
    if (d < 0) return 0;
    return passo(d, 0, 0.1) + 0.55 * passo(d, 0, 0.07) * Math.exp(-d * 5);
  };
  if (t < APAGA) return estalo(acendeEm(i, n));
  if (t < ESTOURO) return Math.max(0, 1 - passo(t, APAGA, APAGA + 0.12));
  // No fim as luzes se apagam do fundo para a entrada.
  const some = passo(t, ADEUS + 5.4 - (i / n) * 1.6, ADEUS + 6.4 - (i / n) * 1.6);
  return estalo(ESTOURO + 0.02 * (n - i)) * (1 - some);
}

export function luzDoFundo(t: number): number {
  if (t < ESTOURO) return 0;
  const d = t - ESTOURO;
  return (passo(d, 0, 0.1) + 0.6 * Math.exp(-d * 4)) * (1 - passo(t, ADEUS + 3.6, ADEUS + 4.6));
}
