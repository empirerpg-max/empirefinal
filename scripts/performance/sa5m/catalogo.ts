/**
 * O catalogo dos planos da performance da SA5M.
 *
 * Aqui o eixo que manda e a ORDEM. A pessoa nao muda de lugar: canta a
 * apresentacao inteira em pe, no mesmo figurino, com o microfone na mao. O
 * que nao pode trocar de lugar e a coreografia — passo que vem depois nao
 * pode vir antes — e os adereços que entram em cena no meio (uma bolsa por
 * volta de 107 s, um bone por volta de 147 s) e nunca mais saem.
 *
 * Por isso nao ha `momento` como na performance anterior: ha `ini`, e o
 * agendador so anda para a frente. Ver
 * docs/superpowers/specs/2026-12-29-performance-sa5m-roteiro.md.
 */

/** O que o plano mostra. */
export type Tipo = "canto" | "aoRedor" | "fora";

/** Quanto da articulacao da para ler. A musica nao e a do video. */
export type Boca = "ilegivel" | "media";

export interface Plano {
  i: number;
  /** Onde comeca no video base, em segundos. */
  ini: number;
  /** Quanto dura no video base. */
  dur: number;
  tipo: Tipo;
  boca?: Boca;
  /** O unico trecho limpo do plano, quando o resto nao serve. */
  janela?: [number, number];
  motivo?: string;
}

/**
 * Os 38 planos, medidos por deteccao de cena (limiar 0,26) com fusao dos
 * planos abaixo de 0,8 s. A deteccao do medir.py nao serve para material de
 * palco: a luz piscando levanta a mediana da vizinhanca e engole corte real.
 */
export const PLANOS: Plano[] = [
  // A abertura do programa: trechos de videoclipe com cartela de divulgacao.
  // O dono pediu para nao usar.
  { i: 0, ini: 0.0, dur: 2.3, tipo: "fora", motivo: "intro do programa" },
  { i: 1, ini: 2.3, dur: 2.1, tipo: "fora", motivo: "intro do programa" },
  { i: 2, ini: 4.4, dur: 1.67, tipo: "fora", motivo: "intro do programa" },
  { i: 3, ini: 6.07, dur: 0.9, tipo: "fora", motivo: "intro do programa" },
  { i: 4, ini: 6.97, dur: 3.0, tipo: "fora", motivo: "intro do programa" },

  // O palco, ainda escuro, com ela ao longe.
  { i: 5, ini: 9.98, dur: 0.9, tipo: "aoRedor" },
  { i: 6, ini: 10.88, dur: 1.17, tipo: "aoRedor" },
  { i: 7, ini: 12.05, dur: 5.14, tipo: "canto", boca: "ilegivel" },

  // O telao sobe o nome real aos 18,3 s: so o trecho antes dele serve.
  { i: 8, ini: 17.18, dur: 4.6, tipo: "canto", boca: "ilegivel", janela: [17.3, 18.2] },

  { i: 9, ini: 21.79, dur: 4.84, tipo: "canto", boca: "media" },
  { i: 10, ini: 26.63, dur: 4.74, tipo: "canto", boca: "ilegivel" },
  { i: 11, ini: 31.36, dur: 14.48, tipo: "canto", boca: "media" },
  { i: 12, ini: 45.85, dur: 4.74, tipo: "canto", boca: "media" },
  { i: 13, ini: 50.58, dur: 6.47, tipo: "canto", boca: "ilegivel" },
  { i: 14, ini: 57.06, dur: 5.27, tipo: "canto", boca: "media" },
  { i: 15, ini: 62.33, dur: 1.13, tipo: "canto", boca: "media" },
  { i: 16, ini: 63.46, dur: 10.71, tipo: "canto", boca: "media" },
  { i: 17, ini: 74.17, dur: 3.54, tipo: "canto", boca: "media" },
  { i: 18, ini: 77.71, dur: 6.07, tipo: "canto", boca: "media" },
  { i: 19, ini: 83.78, dur: 4.74, tipo: "canto", boca: "media" },
  { i: 20, ini: 88.52, dur: 4.74, tipo: "canto", boca: "media" },
  { i: 21, ini: 93.26, dur: 4.6, tipo: "canto", boca: "media" },
  { i: 22, ini: 97.86, dur: 7.24, tipo: "canto", boca: "media" },

  // A bolsa entra em cena por aqui.
  { i: 23, ini: 105.11, dur: 7.17, tipo: "aoRedor" },
  { i: 24, ini: 112.28, dur: 1.7, tipo: "canto", boca: "media" },
  { i: 25, ini: 113.98, dur: 5.94, tipo: "aoRedor" },
  { i: 26, ini: 119.92, dur: 6.51, tipo: "canto", boca: "media" },
  { i: 27, ini: 126.43, dur: 4.8, tipo: "canto", boca: "media" },
  { i: 28, ini: 131.23, dur: 4.74, tipo: "canto", boca: "media" },
  { i: 29, ini: 135.97, dur: 4.81, tipo: "canto", boca: "media" },
  { i: 30, ini: 140.77, dur: 4.77, tipo: "aoRedor" },

  // O bone entra em cena por aqui.
  { i: 31, ini: 145.54, dur: 2.24, tipo: "canto", boca: "media" },
  { i: 32, ini: 147.78, dur: 4.84, tipo: "aoRedor" },
  { i: 33, ini: 152.62, dur: 1.57, tipo: "canto", boca: "media" },
  { i: 34, ini: 154.19, dur: 2.0, tipo: "canto", boca: "media" },
  { i: 35, ini: 156.19, dur: 5.97, tipo: "aoRedor" },

  // O telao sobe o nome real aos 167,2 s.
  { i: 36, ini: 162.16, dur: 7.11, tipo: "aoRedor", janela: [162.3, 167.0] },

  // O fecho: ela em close, parada na pose. Nao canta — serve de ultimo plano.
  { i: 37, ini: 169.27, dur: 2.33, tipo: "aoRedor" },
];

/** O trecho util de um plano: a janela, quando tem; o plano inteiro, quando nao. */
export function util(p: Plano): [number, number] {
  return p.janela ?? [p.ini, p.ini + p.dur];
}

export interface Pedaco {
  plano: number;
  /** Onde este pedaco comeca no video base. */
  inicio: number;
  dur: number;
  /** Fim da regiao liberada do plano. A fusao nao pode ler alem disto. */
  ate: number;
  tipo: Exclude<Tipo, "fora">;
  boca?: Boca;
}

/**
 * Parte os planos em pedacos de cerca de `alvo` segundos, na ordem do video.
 * Um plano longo vira varios pedacos consecutivos; um curto fica inteiro.
 */
export function pedacos(alvo = 2.6): Pedaco[] {
  const saida: Pedaco[] = [];
  for (const p of PLANOS) {
    if (p.tipo === "fora") continue;
    const [a, z] = util(p);
    const livre = z - a;
    if (livre < 0.4) continue;
    const n = Math.max(1, Math.round(livre / alvo));
    const passo = livre / n;
    for (let k = 0; k < n; k++) {
      saida.push({
        plano: p.i,
        inicio: a + k * passo,
        dur: passo,
        ate: z,
        tipo: p.tipo,
        boca: p.boca,
      });
    }
  }
  return saida;
}
