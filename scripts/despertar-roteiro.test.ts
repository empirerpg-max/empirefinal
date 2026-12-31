import { expect, test } from "bun:test";
import clipes from "../video/src/despertar/clipes.json";
import * as R from "../video/src/despertar/roteiro";

test("toda chegada da câmera cai numa batida (120 por minuto)", () => {
  for (const p of R.PARADAS) expect(p.chega % 0.5).toBe(0);
  for (const t of [R.ACORDA, R.ABRE, R.REVELA, R.LUGAR_DA_FAMA, R.PISCA]) expect(t % 0.5).toBe(0);
});

test("quem tem nome vem em ordem alfabética, sem repetir artista: a ordem não diz colocação", () => {
  const nomes = R.PARADAS.flatMap((p) => (p.nome ? [p.nome[0]] : []));
  expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt")));
  expect(new Set(nomes).size).toBe(nomes.length);
  expect(R.PARADAS.every((p) => clipes.includes(p.clipe))).toBe(true);
});

test("cada nome fica pelo menos um segundo na tela", () => {
  R.PARADAS.forEach((p, i) => p.nome && expect(R.PARADAS[i + 1]!.chega - p.chega).toBeGreaterThanOrEqual(1));
});

test("na batida a câmera já está em cima do clipe", () => {
  for (const p of R.PARADAS) {
    const c = R.camera(p.chega + 0.12);
    expect(Math.abs(c.x / R.LADRILHO.l - p.em[0])).toBeLessThan(0.12);
    expect(Math.abs(c.y / R.LADRILHO.a - p.em[1])).toBeLessThan(0.12);
  }
});

test("o recuo só recua, sem tranco, e termina com o número inteiro no quadro", () => {
  let antes = R.camera(R.RECUA).escala;
  for (let t = R.RECUA + 0.35; t < R.REVELA - 0.12; t += 1 / 30) {
    const e = R.camera(t).escala;
    expect(e).toBeLessThanOrEqual(antes * 1.0001);
    expect(antes / e).toBeLessThan(1.12);
    antes = e;
  }
  const fim = R.camera(R.REVELA);
  expect(fim.escala).toBeCloseTo(1, 1);
  expect(Math.hypot(fim.x, fim.y)).toBeLessThan(1);
});

test("a parede cobre o quadro mesmo aberta", () => {
  expect(R.COLUNAS * R.LADRILHO.l).toBeGreaterThan(1920);
  expect(R.LINHAS * R.LADRILHO.a).toBeGreaterThan(1080);
});
