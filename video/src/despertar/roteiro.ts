// A abertura da cerimônia: a Fama acorda, a câmera salta de clipe em clipe na
// batida e, num recuo só, descobre-se que a parede inteira forma o "2026".
//
// 120 batidas por minuto: uma batida é meio segundo, um compasso são dois. A
// imagem e a trilha (scripts/abertura-trilha.py) leem os mesmos instantes.
import { prender } from "../motion/curvas";

export const FPS = 30;
export const DURACAO = 28;
export const ACORDA = 2.5;
export const ABRE = 4;
export const RECUA = 14.2;
export const REVELA = 20;
export const LUGAR_DA_FAMA = 22;
export const PISCA = 24;
export const APAGA = 27.1;

/** Lado do ladrilho na parede, em pixels do quadro já aberto. */
export const LADRILHO = { l: 52, a: 29.25 };
export const COLUNAS = 45;
export const LINHAS = 45;

export interface Parada {
  clipe: string;
  /** Segundo do clipe em que a câmera chega. */
  de: number;
  chega: number;
  /** Ladrilho, contado do centro da parede. */
  em: [number, number];
  nome?: [string, string];
}
/** Em ordem alfabética, para a ordem não dizer nada de colocação. Os quatro últimos passam sem nome. */
export const PARADAS: Parada[] = [
  { clipe: "alexxa-hills-deal-with-it", de: 10.5, chega: 4, em: [-7, 2], nome: ["Alexxa Hills", "Deal With It"] },
  { clipe: "dagny-karma", de: 10.4, chega: 6, em: [-4, 1], nome: ["Dagny", "Karma"] },
  { clipe: "eva-breaking-frame", de: 6.6, chega: 7, em: [-4, -2], nome: ["EVA", "Breaking Frame"] },
  { clipe: "kyeh-kdla", de: 2.6, chega: 8, em: [-1, -3], nome: ["Kyeh", "KDLA"] },
  { clipe: "matthew-phantom", de: 2.6, chega: 9, em: [2, -1], nome: ["Matthew", "Phantom"] },
  { clipe: "raven-lucky-strike", de: 6.6, chega: 10, em: [2, 2], nome: ["Raven", "Lucky Strike"] },
  { clipe: "rose-thompson-showstopper", de: 10.4, chega: 11, em: [5, 3], nome: ["Rose Thompson", "Showstopper"] },
  { clipe: "rayna-until-dawn", de: 2.8, chega: 12, em: [6, 0] },
  { clipe: "samantha-cooper-cursed-blessed", de: 6.8, chega: 12.5, em: [4, -2] },
  { clipe: "skorpion-tal-do-skorpion", de: 2.8, chega: 13, em: [2, -4] },
  { clipe: "sa5m-capitalism", de: 2.4, chega: 13.5, em: [0, -1] },
];

/** Quanto antes da batida a câmera parte: ela chega NA batida, não depois. */
export const PARTE = 0.3;
const PERTO = (1920 / LADRILHO.l) * 0.95;

/** Mola sem passar do ponto, em [0,1]. */
const chegada = (t: number, v = 15) => (t <= 0 ? 0 : 1 - Math.exp(-v * t) * (1 + v * t));

/** Onde a câmera está: centro na parede, escala e a inclinação que a velocidade dá. */
export function camera(t: number): { x: number; y: number; escala: number; giro: number; tomba: number } {
  const onde = (s: number): [number, number] => {
    let [x, y] = PARADAS[0]!.em;
    for (let i = 1; i < PARADAS.length; i++) {
      const k = chegada(s - (PARADAS[i]!.chega - PARTE));
      x += (PARADAS[i]!.em[0] - PARADAS[i - 1]!.em[0]) * k;
      y += (PARADAS[i]!.em[1] - PARADAS[i - 1]!.em[1]) * k;
    }
    return [x * LADRILHO.l, y * LADRILHO.a];
  };
  const [x, y] = onde(t);
  const [xa, ya] = onde(t - 1 / 60);
  const [vx, vy] = [(x - xa) * 60, (y - ya) * 60];
  const rapidez = Math.min(1, Math.hypot(vx / LADRILHO.l, vy / LADRILHO.a) / 14);

  // O recuo é medido em razão, não em pixels: assim ele parece ter a mesma velocidade do começo ao fim.
  const r = prender((t - RECUA) / (REVELA - 0.12 - RECUA));
  const k = r * r * r * (r * (r * 6 - 15) + 10);
  const vivo = 1 + 0.016 * Math.max(0, t - ABRE - 1) * (1 - k) * 0.35 + 0.012 * Math.max(0, t - REVELA);
  const escala = Math.exp(Math.log(PERTO) * (1 - k)) * Math.exp(-0.62 * rapidez) * vivo;
  // Um ponto fixo só: a câmera sai em linha reta do último clipe.
  const resta = (1 / Math.max(1.00001, PERTO ** (1 - k)) - 1) / (1 / PERTO - 1);
  return { x: x * prender(resta), y: y * prender(resta), escala, giro: prender(vx / 900, -1, 1) * 13, tomba: prender(vy / 500, -1, 1) * -9 };
}
