// O caminho até a Música do Ano: alguém de salto alto anda no escuro, as luzes
// apagam par a par atrás dela, e só o telão do fundo fica aceso.
//
// Tudo sai do passo: a câmera, as lâmpadas, as pegadas e o som (scripts/caminho-trilha.sh).
import { catmull, passo } from "../motion/curvas";

export const FPS = 30;
/** De um salto ao outro. Andar de quem não tem pressa. */
export const PASSO = 0.64;
export const passoEm = (j: number): number => 0.5 + j * PASSO;

export const PAREDE = 1120;
export const CHAO = 640;
export const TETO = -700;
export const QUADRO_W = 1480;
export const QUADRO_H = 832;
export const VAO = 1700;
export const PERSPECTIVA = 1150;
/** Pares de categorias nas paredes: dois passos para cada um. */
export const PARES = 11;
const PRIMEIRO = 6000;
const POR_PASSO = VAO / 2;

export const zDoPar = (k: number): number => PRIMEIRO + k * VAO;
export const zDaMoldura = (k: number): number => PRIMEIRO + (k - 0.5) * VAO;
export const zDoTelao = zDoPar(PARES - 1) + 1500;
/** O telão tem 16:9 e, na parada, cobre a tela ponto a ponto. */
export const TELAO_W = 2 * PAREDE - 120;
export const TELAO_H = (TELAO_W * 9) / 16;
export const PARADA = zDoTelao - (PERSPECTIVA * TELAO_W) / 1920;

/** A sala acende no terceiro passo: os dois primeiros são só som. */
export const ACENDE = passoEm(2);
/** Sete pares caem no compasso do salto; o resto cai em fila até o telão. */
export const NO_PASSO = 7;
export const apagaEm = (k: number): number =>
  k < NO_PASSO ? passoEm(5 + 2 * k) : passoEm(5 + 2 * (NO_PASSO - 1)) + 0.34 * (k - NO_PASSO + 1);
export const ESCURO = apagaEm(PARES - 1);

/** Quantos passos até parar diante do telão. O último é mais curto. */
export const PASSOS = Math.ceil(PARADA / POR_PASSO);
export const CHEGA = passoEm(PASSOS);
/** As 53 já entregues apagam, devagar e depois em disparada. */
export const VARRE = CHEGA + 1.5;
export const VARRIDA = 3;
export const telaApagaEm = (i: number, n: number): number => VARRE + VARRIDA * (i / (n - 1)) ** 0.5;
/** Meio segundo sem nada. Aí a última acende. */
export const ULTIMA = VARRE + VARRIDA + 0.75;
export const CORTA = ULTIMA + 3.4;
/** No escuro, dois saltos se afastam. */
export const VAI = [CORTA + 0.75, CORTA + 0.75 + PASSO] as const;
export const TOTAL = Math.round((VAI[1] + 0.9) * FPS);

export interface Olho { x: number; y: number; z: number; giro: number }
const anda = catmull([
  [0, 0], [passoEm(0), 0.12 * POR_PASSO], [passoEm(1), POR_PASSO], [passoEm(PASSOS - 2), (PASSOS - 2) * POR_PASSO],
  [passoEm(PASSOS - 1), PARADA - 0.42 * POR_PASSO], [CHEGA + 0.5, PARADA],
]);
/** O peso do corpo em cada passo: a câmera desce quando o salto toca o chão. */
export function olhoEm(t: number): Olho {
  const vivo = passo(t, 0.2, passoEm(1)) * (1 - passo(t, passoEm(PASSOS - 2), CHEGA + 0.3));
  const fase = (Math.PI * (t - passoEm(0))) / PASSO;
  return { x: 34 * vivo * Math.sin(fase), y: vivo * 13 * (1 - Math.abs(Math.sin(fase))), z: anda(t), giro: 0.9 * vivo * Math.sin(fase - 0.4) };
}

/** 0 apagado, 1 aceso. Acende com estalo; ao apagar, pisca uma vez e cai. */
export function luzDoPar(t: number, k: number): number {
  const a = t - ACENDE - 0.035 * k;
  if (a < 0) return 0;
  const fora = t - apagaEm(k);
  if (fora >= 0) return fora < 0.04 ? 1.5 : fora < 0.08 ? 0.12 : fora < 0.12 ? 0.75 : 0.3 * Math.exp(-(fora - 0.12) * 14);
  return passo(a, 0, 0.1) + 0.5 * Math.exp(-a * 5) * passo(a, 0, 0.06);
}

/** O telão respira desde o começo, bem longe, e toma a sala quando tudo apaga. */
export const luzDoTelao = (t: number): number => 0.5 * passo(t, 0.2, 1.4) + 0.5 * passo(t, ESCURO - 0.4, ESCURO + 0.8);

/** A pegada nasce adiante da câmera, no instante do salto. */
export const ADIANTE = 2150;
export const pegada = (j: number): { t: number; z: number; lado: -1 | 1 } => ({ t: passoEm(j), z: anda(passoEm(j)) + ADIANTE, lado: j % 2 ? 1 : -1 });
export const PEGADAS = Array.from({ length: PASSOS + 1 }, (_, j) => pegada(j)).filter((p) => p.z < zDoTelao - 160);
