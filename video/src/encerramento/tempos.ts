// O tempo do encerramento, e a câmera que atravessa o quadro da noite.
//
// Todos têm um palco do mesmo tamanho; quem levou mais tem mais vidros nele, e
// mais tempo de tela para dar para ler.
import { mola, passo } from "../motion/curvas";

export const PALCO_W = 1480;
export const PALCO_H = 740;
const PASSO_X = PALCO_W + 260;
const PASSO_Y = PALCO_H + 420;

/** O quadro inteiro apagado, com a conta da noite. */
export const CONTA = 84;
/** Depois do último vencedor: a câmera recua e vê todos. */
const RECUO = 84;
/** O adeus. */
export const ADEUS = 216;

export interface Parada {
  x: number;
  y: number;
  de: number;
  dura: number;
  /** Quantos quadros do clipe tocam: na vez dele e, de novo, no quadro final. */
  toca: number;
}
/** A câmera ainda vê o palco por este tempo depois de sair dele. */
export const SAINDO = 40;
export interface Roteiro {
  paradas: Parada[];
  /** O quadro em que a câmera recua. */
  recua: number;
  /** O quadro em que o adeus começa. */
  fecho: number;
  total: number;
  longe: { x: number; y: number; zoom: number };
}

/** Quantos vidros em cada linha: 1; 2; 3; 2+2; 2+3; 3+3; 3+4; 4+4; 3+3+3... */
export function grade(n: number): number[] {
  const linhas = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  return Array.from({ length: linhas }, (_, l) => Math.floor((n + l) / linhas));
}

export function roteiroDoEncerramento(premios: readonly number[]): Roteiro {
  const colunas = Math.min(4, Math.ceil(Math.sqrt(premios.length)));
  const linhas = Math.ceil(premios.length / colunas);
  let t = CONTA;
  const paradas = premios.map((n, i) => {
    const l = Math.floor(i / colunas);
    // Vai e volta, linha a linha: a câmera anda sempre para o vizinho.
    const c = l % 2 ? colunas - 1 - (i % colunas) : i % colunas;
    const dura = 71 + n * 9;
    // A última fileira, se vier incompleta, fica no meio.
    const falta = l === linhas - 1 ? colunas * linhas - premios.length : 0;
    const coluna = l % 2 ? c - falta / 2 : c + falta / 2;
    const p = { x: coluna * PASSO_X, y: l * PASSO_Y, de: t, dura, toca: dura + SAINDO + RECUO + SAINDO };
    t += dura;
    return p;
  });
  return {
    paradas,
    recua: t,
    fecho: t + RECUO,
    total: t + RECUO + ADEUS,
    longe: {
      x: ((colunas - 1) * PASSO_X) / 2,
      y: ((linhas - 1) * PASSO_Y) / 2,
      zoom: Math.min(1700 / (colunas * PASSO_X), 1000 / (linhas * PASSO_Y)),
    },
  };
}

/** O centro da câmera e o zoom. Uma mola por mudança: nada para no meio. */
export function cameraEm(q: number, r: Roteiro): { x: number; y: number; zoom: number } {
  const c = { ...r.longe, zoom: Math.log(r.longe.zoom) };
  let antes = { ...c };
  const ir = (quando: number, alvo: typeof c, v: number) => {
    const e = q <= quando ? 0 : mola((q - quando) / 30, v, 1);
    c.x += (alvo.x - antes.x) * e;
    c.y += (alvo.y - antes.y) * e;
    c.zoom += (alvo.zoom - antes.zoom) * e;
    antes = alvo;
  };
  for (const p of r.paradas) ir(p.de, { x: p.x, y: p.y, zoom: 0 }, 5.4);
  ir(r.recua, { ...r.longe, zoom: Math.log(r.longe.zoom) }, 3.6);
  // Respira: nem parada ela fica congelada.
  const respiro = 1 + 0.02 * passo(q, 0, r.total) + 0.02 * passo(q, r.fecho, r.total);
  return { x: c.x, y: c.y, zoom: Math.exp(c.zoom) * respiro };
}
