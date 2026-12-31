// A abertura, quadro a quadro.
//
// Os números não são escolha de gosto: saem da medição da referência, em
// docs/wrapped/referencias/abertura/. Os cortes estão nos quadros exatos em que
// a referência corta; o brilho é a curva dela. O que mudou foi a chegada, que
// aqui é mais longa porque a Fama sorri, pisca e abre espaço para o nome — e
// isso pede tempo de tela que um cartaz não pede.
//
// A tabela do direcionamento lista os trechos com evento e deixa lacunas entre
// eles. Aqui as fases são contíguas: cada lacuna fica com a fase anterior, que
// segue fazendo o que faz até a próxima começar.

export type Fase = {
  nome: string;
  de: number;
  ate: number;
  /** Quadros em que o fundo corta (troca de família de acento). */
  cortes: number[];
  /** Brilho médio no início e no fim da fase, de 0 a 255. */
  brilho: [number, number];
};

export const TOTAL = 465;

/** Os 15 cortes da metralhadora: q213 a q241, de dois em dois. */
const METRALHADORA = Array.from({ length: 15 }, (_, i) => 213 + i * 2);

export const FASES: Fase[] = [
  // Nenhum corte por quase cinco segundos. O cenário muda no meio do
  // movimento, não por corte — é o que faz a explosão valer.
  { nome: "aproximacao", de: 0, ate: 145, cortes: [], brilho: [43, 99] },

  // A Fama acorda: cortes de um e dois quadros.
  { nome: "susto", de: 146, ate: 155, cortes: [146, 147, 148, 150, 152, 155], brilho: [99, 90] },

  { nome: "respiro", de: 156, ate: 189, cortes: [], brilho: [90, 55] },

  { nome: "rajada", de: 190, ate: 212, cortes: [190, 193, 194, 197], brilho: [55, 107] },

  // Ritmo mecânico, travado: é isso que dá a sensação de máquina.
  { nome: "metralhadora", de: 213, ate: 248, cortes: METRALHADORA, brilho: [98, 153] },

  // O quadro branco que também cobre a Fama voltando a ser inteira.
  { nome: "estouro", de: 249, ate: 254, cortes: [249], brilho: [153, 100] },

  { nome: "blackout", de: 255, ate: 277, cortes: [272, 274], brilho: [55, 55] },

  // A chegada. Daqui até o fim não há mais corte nenhum.
  { nome: "sorriso", de: 278, ate: 325, cortes: [278], brilho: [55, 173] },
  { nome: "piscadela", de: 326, ate: 364, cortes: [], brilho: [173, 173] },
  { nome: "desliza", de: 365, ate: 389, cortes: [], brilho: [173, 173] },
  { nome: "nome", de: 390, ate: 464, cortes: [], brilho: [173, 173] },
];
