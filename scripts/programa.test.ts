import { expect, test } from "bun:test";
import { CATEGORIAS } from "../video/src/categoria/dados";
import { PERFORMERS } from "../video/src/performance/performers";
import { BLOCOS } from "../video/src/relampago/blocos";
import { ORDEM, nomeNaPasta } from "./montar-programa";

test("ninguém fica de fora: todos os performers entram uma vez cada", () => {
  const nomes = ORDEM.filter((i) => i.tipo === "performance").map((i) => i.titulo.replace("Performance ", ""));
  expect([...nomes].sort()).toEqual(PERFORMERS.map((p) => p.artista).sort());
});

test("o programa entrega as 54 categorias, cada uma uma vez", () => {
  const completas = ORDEM.filter((i) => i.tipo === "completa").map((i) => i.titulo);
  const relampagos = ORDEM.filter((i) => i.tipo === "relampago").flatMap((i) => BLOCOS[i.bloco!]!.premios.map(([c]) => c));
  expect([...completas, ...relampagos].sort()).toEqual(CATEGORIAS.map((c) => c.categoria).sort());
});

test("a Música do Ano fecha a noite, logo depois da entrada das luzes", () => {
  expect(ORDEM.slice(-3).map((i) => i.tipo)).toEqual(["entrada", "completa", "encerramento"]);
  expect(ORDEM.at(-2)!.titulo).toBe("Música do Ano");
});

test("os nomes ordenam sozinhos na pasta", () => {
  const nomes = ORDEM.map(nomeNaPasta);
  expect([...nomes].sort()).toEqual(nomes);
  expect(new Set(nomes).size).toBe(nomes.length);
});
