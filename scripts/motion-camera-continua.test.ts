// Prova que a câmera nunca para no meio da viagem.
//
// É o defeito que o dono apontou como "cortes mecânicos", e ele não estava
// falando dos cortes: estava falando da CÂMERA.
//
// A trilha de quadros-chave usava easeInOutCubic entre cada par de chaves.
// Essa curva começa e termina com velocidade ZERO — é o que a faz parecer
// suave num elemento que entra e sai. Encadeada em sete chaves, ela produz
// sete paradas completas no meio de um movimento que deveria ser contínuo: a
// câmera acelera, para, acelera, para. O olho lê cada parada como um corte,
// mesmo sem haver corte nenhum. Nenhuma montagem de cinema faz isso; é o
// movimento de um carrinho de slides.
//
// Catmull-Rom resolve porque é uma spline que PASSA pelos pontos (a câmera
// chega onde o roteiro manda) com velocidade contínua em cada um (ela não
// para para chegar lá): a tangente num ponto é dada pelos vizinhos, não zerada.
//
// Uso: bun test scripts/motion-camera-continua.test.ts
import { test, expect } from "bun:test";
import { catmull, kf } from "../video/src/motion/curvas";

const CHAVES: [number, number][] = [
  [0, 0], [75, 900], [150, 4200], [285, 9000], [360, 11800], [405, 12350], [435, 13600],
];

/** A velocidade num instante, por diferença: é o que o olho lê como ritmo. */
function velocidade(f: (t: number) => number, t: number): number {
  return Math.abs(f(t + 0.5) - f(t - 0.5));
}

test("a curva de quadros-chave antiga PARA em cada chave", () => {
  // Este teste documenta o defeito, para que ninguém volte a usar kf numa
  // câmera achando que o problema era outra coisa.
  const antiga = kf(CHAVES);
  for (const [q] of CHAVES.slice(1, -1)) {
    expect(velocidade(antiga, q)).toBeLessThan(2);
  }
});

test("a câmera contínua passa exatamente pelos pontos do roteiro", () => {
  const c = catmull(CHAVES);
  for (const [q, v] of CHAVES) {
    expect(c(q)).toBeCloseTo(v, 3);
  }
});

test("a câmera contínua nunca para no meio da viagem", () => {
  const c = catmull(CHAVES);
  // Em todo quadro entre a primeira e a última chave, a câmera está andando.
  // O piso de 4 px/quadro é a metade da velocidade mais lenta do trecho mais
  // lento do roteiro (o campo de torres: 900 px em 75 quadros = 12/quadro).
  for (let q = 4; q <= 431; q++) {
    expect(velocidade(c, q)).toBeGreaterThan(4);
  }
});

test("a câmera contínua não volta para trás", () => {
  // Uma spline pode passar do ponto e voltar. Numa viagem em profundidade
  // isso é a câmera andando de ré no meio do corredor.
  const c = catmull(CHAVES);
  for (let q = 1; q <= 435; q++) {
    expect(c(q)).toBeGreaterThanOrEqual(c(q - 1) - 0.001);
  }
});

test("fora das pontas, a curva segura o valor da ponta", () => {
  const c = catmull(CHAVES);
  expect(c(-30)).toBe(0);
  expect(c(900)).toBe(13600);
});
