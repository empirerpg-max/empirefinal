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
//   janela — o unico trecho do plano que presta. Dois motivos ate agora: marca
//           que ANDA pelo quadro (recorte fixo nao serve, e recorte que corre
//           atras da marca e efeito, nao edicao) e abertura em fade de preto.
//   boca  — so para `canto`: quanto da articulacao da para ler. A musica nao e
//           a que ela canta no video, entao boca legivel sobre silaba rapida
//           denuncia a peca. `escondida` e perfil ou microfone na frente;
//           `ilegivel` e plano aberto; `sustentada` so serve em nota longa.

export type Boca = "escondida" | "media" | "sustentada" | "ilegivel";
export type Tipo = "canto" | "aoRedor";

export interface Plano {
  i: number;
  tipo: Tipo | "fora";
  boca?: Boca;
  /** [inicio, fim] em segundos: o unico trecho do plano que pode ser usado. */
  janela?: [number, number];
  motivo?: string;
}

export interface Pedaco {
  plano: number;
  inicio: number;
  dur: number;
  tipo: Tipo;
  boca?: Boca;
}

export const PLANOS: Plano[] = [
  // Fade de preto na abertura: luz medida 6,6 -> 54,8, so estabiliza em 4,2 s.
  { i: 0, tipo: "aoRedor", janela: [4.3, 6.27] },
  { i: 1, tipo: "aoRedor" },
  { i: 2, tipo: "fora", motivo: "marca movel sem janela limpa" },
  { i: 3, tipo: "aoRedor" },
  { i: 4, tipo: "aoRedor" },
  { i: 5, tipo: "canto", boca: "escondida" },
  { i: 6, tipo: "fora", motivo: "marca" },
  { i: 7, tipo: "canto", boca: "escondida" },
  { i: 8, tipo: "aoRedor" },
  { i: 9, tipo: "aoRedor" },
  { i: 10, tipo: "canto", boca: "media" },
  { i: 11, tipo: "aoRedor", janela: [45.0, 48.8] },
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

/**
 * Segundos aparados de cada ponta.
 *
 * Nao e enfeite: o detector de cortes trabalha a 15 fps, entao a borda que ele
 * aponta pode estar ate 0,067 s adiantada. Medido neste material — o quadro a
 * 12,01 s, que o JSON poe dentro do plano 02, ja e o plano seguinte. 0,2 s da
 * tres quadros do detector de folga em cada ponta.
 */
export const APARA = 0.2;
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
    const [de, ate] = p.janela ?? [ini + apara, ini + dur - apara];
    const util = ate - de;
    if (util <= 0) continue;
    const n = Math.max(1, Math.round(util / alvo));
    const passo = util / n;
    for (let k = 0; k < n; k++)
      out.push({
        plano: p.i,
        inicio: Number((de + k * passo).toFixed(3)),
        dur: Number(passo.toFixed(3)),
        tipo: p.tipo,
        ...(p.boca ? { boca: p.boca } : {}),
      });
  }
  return out;
}
