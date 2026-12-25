import { expect, test } from "bun:test";
import { CATEGORIAS } from "../video/src/categoria/dados";
import * as R from "../video/src/explica/roteiro";

const cenas = Object.values(R.CENAS);
const dura = (nome: R.NomeDaCena) => (cenas[cenas.indexOf(R.CENAS[nome]) + 1] ?? R.DURACAO) - R.CENAS[nome];

test("a tabela de pontos é a da apuração de 2026", () => {
  expect(R.FAIXAS.map(([, p]) => p)).toEqual([10, 20, 40, 60, 80, 100]);
});

test("a roleta passa por todas as categorias e o som de cada dente cai na linha certa", () => {
  const n = CATEGORIAS.length;
  expect(n).toBe(46);
  for (let i = 0; i < n; i++) expect(R.roleta(R.passaEm(i, n), n)).toBeCloseTo(i, 6);
});

test("tudo que acontece numa cena cabe nela, com tempo de ler o último texto", () => {
  expect(cenas).toEqual([...cenas].sort((a, b) => a - b));
  expect(R.SOMA + 1).toBeLessThan(dura("semanas"));
  expect(R.TAMBEM + 1.5).toBeLessThan(dura("pontos"));
  expect(R.CATEGORIA_PARA + 1).toBeLessThan(dura("categorias"));
  expect(R.PERFORMANCES + 1.5).toBeLessThan(dura("cerimonia"));
  expect(R.TELAS.at(-1)!.de + 1.5).toBeLessThan(dura("ano"));
  expect(R.DESTINO(2) + 1.5).toBeLessThan(dura("posta"));
  expect(R.FIM.frase + 2).toBeLessThan(dura("fim"));
});

test("nenhum som cai fora do vídeo", () => {
  for (const [quando] of R.efeitos()) {
    expect(quando).toBeGreaterThanOrEqual(0);
    expect(quando).toBeLessThan(R.DURACAO - 1);
  }
});
