// O que cada plano do video base serve, e como ele se parte em pedacos.
//
// A classificacao abaixo veio de OLHAR os quadros, nao de medir, e por isso
// mora aqui e em lugar nenhum mais: duplicada, uma copia seria corrigida e a
// outra nao.
//
// Dois eixos:
//
//   tipo  — `canto` mostra ela cantando, `aoRedor` mostra o lugar, `fora` nao
//           entra nunca.
//   boca  — so para `canto`: quanto da articulacao da para ler. A musica nao e
//           a que ela canta no video, entao boca legivel sobre silaba rapida
//           denuncia a peca. `escondida` e perfil ou microfone na frente;
//           `ilegivel` e plano aberto; `sustentada` so serve em nota longa.

export type Boca = "escondida" | "media" | "sustentada" | "ilegivel";
export type Tipo = "canto" | "aoRedor";

export interface Recorte {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Plano {
  i: number;
  tipo: Tipo | "fora";
  boca?: Boca;
  recorte?: Recorte;
  motivo?: string;
}

export interface Pedaco {
  plano: number;
  inicio: number;
  dur: number;
  tipo: Tipo;
  boca?: Boca;
  recorte?: Recorte;
}

export const PLANOS: Plano[] = [
  { i: 0, tipo: "aoRedor" },
  { i: 1, tipo: "aoRedor" },
  { i: 2, tipo: "fora", motivo: "marca, recorte por verificar" },
  { i: 3, tipo: "aoRedor" },
  { i: 4, tipo: "aoRedor" },
  { i: 5, tipo: "canto", boca: "escondida" },
  { i: 6, tipo: "fora", motivo: "marca" },
  { i: 7, tipo: "canto", boca: "escondida" },
  { i: 8, tipo: "aoRedor" },
  { i: 9, tipo: "aoRedor" },
  { i: 10, tipo: "canto", boca: "media" },
  { i: 11, tipo: "fora", motivo: "marca, recorte por verificar" },
  { i: 12, tipo: "canto", boca: "escondida" },
  { i: 13, tipo: "fora", motivo: "marca" },
  { i: 14, tipo: "aoRedor" },
  { i: 15, tipo: "canto", boca: "escondida" },
  { i: 16, tipo: "aoRedor" },
  { i: 17, tipo: "canto", boca: "sustentada" },
  { i: 18, tipo: "aoRedor" },
  { i: 19, tipo: "fora", motivo: "marca" },
  { i: 20, tipo: "canto", boca: "sustentada" },
  { i: 21, tipo: "canto", boca: "ilegivel" },
  { i: 22, tipo: "fora", motivo: "cartela de outro programa" },
];

/** Segundos aparados de cada ponta: o quadro da transicao nunca entra. */
export const APARA = 0.1;
/** Tamanho que um pedaco quer ter. O numero de pedacos sai da divisao por ele. */
export const ALVO = 2.6;

/**
 * Parte os planos utilizaveis em pedacos de trabalho.
 *
 * Um plano de 9,87 s nao e um plano: e tres ou quatro pedacos, porque o
 * enquadramento se move dentro dele e janelas diferentes leem como planos
 * diferentes. E essa recontagem que faz a musica inteira caber no material.
 */
export function pedacos(planos: number[][], alvo = ALVO, apara = APARA): Pedaco[] {
  const out: Pedaco[] = [];
  for (const p of PLANOS) {
    if (p.tipo === "fora") continue;
    const linha = planos[p.i];
    if (!linha) continue;
    const [ini, dur] = linha as [number, number];
    const util = dur - 2 * apara;
    if (util <= 0) continue;
    const n = Math.max(1, Math.round(util / alvo));
    const passo = util / n;
    for (let k = 0; k < n; k++)
      out.push({
        plano: p.i,
        inicio: Number((ini + apara + k * passo).toFixed(3)),
        dur: Number(passo.toFixed(3)),
        tipo: p.tipo,
        ...(p.boca ? { boca: p.boca } : {}),
        ...(p.recorte ? { recorte: p.recorte } : {}),
      });
  }
  return out;
}
