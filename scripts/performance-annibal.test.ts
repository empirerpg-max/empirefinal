/**
 * Performance do Annibal Paris: medicao, catalogo, agendamento e render.
 *
 * Os dados que estes testes leem sao medicao, nao escolha: estao no git
 * porque as listas de exclusao sao por INDICE de plano, e uma re-exportacao
 * diferente do video renumeraria tudo em silencio, fazendo os indices
 * apontarem para o material errado.
 */
import { test, expect } from "bun:test";
import planos from "./performance/dados/annibal-planos.json";
import ritmo from "./performance/dados/annibal-ritmo.json";
import sopro from "./performance/dados/annibal-sopro.json";

test("os 76 planos medidos estao no git", () => {
  expect(planos.length).toBe(76);
  // cada entrada e [inicio, duracao, luma, forca do corte]; o catalogo e o
  // agendador so leem os dois primeiros
  expect(planos[0]!.slice(0, 2)).toEqual([0, 41.4]);
  for (const [, dur] of planos) expect(dur).toBeGreaterThan(0);
  // os planos cobrem o video inteiro, sem buraco nem sobreposicao. A folga de
  // uma casa e o arredondamento das proprias duas grandezas, gravadas a duas
  // casas; um buraco de verdade seria de decimos de segundo.
  for (let i = 1; i < planos.length; i++)
    expect(planos[i]![0]).toBeCloseTo(planos[i - 1]![0] + planos[i - 1]![1], 1);
});

test("o ritmo medido tem as 381 batidas e as 16 viradas", () => {
  expect(ritmo.bpm).toBeCloseTo(99.38, 2);
  expect(ritmo.batidas.length).toBe(381);
  // 16, e nao 15: a janela de 4 s da primeira medicao era mais larga do que a
  // secao mais curta do material (2,5 s) e nao conseguia ve-la.
  expect(ritmo.secoes.length).toBe(16);
  // A grade nao comeca no zero. A varredura de fase achou 0,567 s, que pega
  // 13% mais ataque do que comecar no zero: a musica entra fora da batida.
  expect(ritmo.t0).toBeCloseTo(0.5675, 3);
  // 230,00 e o WAV decodificado; o MP3 declara 230,04. A diferenca e padding
  // do MP3, e quem cobre a musica inteira e a Tarefa 3, pelo MP3.
  expect(ritmo.dur).toBeCloseTo(230.0, 1);
  // a grade e regular: 60/99,38 = 0,604 s
  for (let i = 1; i < ritmo.batidas.length; i++)
    expect(ritmo.batidas[i]! - ritmo.batidas[i - 1]!).toBeCloseTo(0.604, 2);
  // as viradas estao em ordem e dentro da musica
  for (let i = 1; i < ritmo.secoes.length; i++)
    expect(ritmo.secoes[i]!).toBeGreaterThan(ritmo.secoes[i - 1]!);
  expect(ritmo.secoes.at(-1)!).toBeLessThan(ritmo.dur);
});

test("as janelas de sopro sao as duas que sobreviveram a todos os limiares", () => {
  expect(sopro).toEqual([[97.7, 99.13], [101.25, 104.84]]);
});

// ------------------------------------------------------------------ catalogo

import { PLANOS, FUNDIDOS, pedacos, APARA, FORA } from "./performance/annibal/catalogo";

test("nenhum plano excluido entra no catalogo", () => {
  const fora = [6, 17, 18, 24, 28, 33, 35, 40, 51, 52, 54, 62, 63, 68, 69];
  expect(FORA).toEqual(fora);
  for (const i of fora) expect(PLANOS.find((p) => p.i === i)).toBeUndefined();
  expect(PLANOS.length).toBe(76 - fora.length);
});

test("os 16 closes de trompete estao marcados tpc", () => {
  const closes = [0, 7, 11, 13, 19, 31, 39, 41, 44, 45, 46, 47, 49, 58, 59, 66];
  for (const i of closes) expect(PLANOS.find((p) => p.i === i)?.tipo).toBe("tpc");
  expect(PLANOS.filter((p) => p.tipo === "tpc").length).toBe(closes.length);
});

test("so o plano de abertura e do primeiro trompetista", () => {
  expect(PLANOS.find((p) => p.i === 0)?.musico).toBe("A");
  for (const p of PLANOS.filter((q) => q.tipo.startsWith("tp") && q.i !== 0))
    expect(p.musico).toBe("B");
  for (const p of PLANOS.filter((q) => !q.tipo.startsWith("tp")))
    expect(p.musico).toBeNull();
});

test("os quatro pedacos que o detector partiu por flash sao um plano so", () => {
  expect(FUNDIDOS).toContainEqual([44, 45, 46, 47]);
});

test("a cor vem da medicao, nao de valor digitado", () => {
  // o plano 20 e o magenta mais forte do material; o 0 e quase sem cor
  expect(PLANOS.find((p) => p.i === 20)?.cor).toBe("roxo");
  expect(PLANOS.find((p) => p.i === 0)?.cor).toBe("escuro");
  for (const p of PLANOS) expect(["azul", "ciano", "verde", "roxo", "quente", "escuro"]).toContain(p.cor);
});

// Review Focus 2
test("nenhum pedaco cruza quadro excluido, nem dentro de plano fundido", () => {
  const proibido = FORA.map((i) => [planos[i]![0], planos[i]![0] + planos[i]![1]]);
  for (const p of pedacos())
    for (const [a, z] of proibido)
      expect(p.t >= z! || p.t + p.dur <= a!, `pedaco ${p.i} @ ${p.t}`).toBe(true);
});

test("todo pedaco cabe no seu plano com a apara nas duas pontas", () => {
  for (const p of pedacos()) {
    const grupo = FUNDIDOS.find((g) => g.includes(p.i)) ?? [p.i];
    const ini = planos[grupo[0]!]![0];
    const ult = grupo.at(-1)!;
    const fim = planos[ult]![0] + planos[ult]![1];
    expect(p.t).toBeGreaterThanOrEqual(ini + APARA - 1e-9);
    expect(p.t + p.dur).toBeLessThanOrEqual(fim - APARA + 1e-9);
  }
});

test("os 24 planos de trompete que sobrevivem as exclusoes estao marcados", () => {
  // 26 no material (16 close + 9 aberto/silhueta + 1 segurando), menos os
  // planos 17 e 33, que saem pelo logotipo do bumbo
  const tp = PLANOS.filter((p) => p.tipo.startsWith("tp"));
  expect(tp.length).toBe(24);
  for (const p of tp) expect(p.musico, `plano ${p.i}`).not.toBeNull();
});
