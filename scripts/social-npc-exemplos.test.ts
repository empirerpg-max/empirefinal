import { expect, test } from "bun:test";
import { EXEMPLOS_COMENTARIO, escolherExemplos, limparReferencia } from "../src/lib/social/npc/exemplos";

test("escolherExemplos devolve n exemplos sem repetir, de tipos variados", () => {
  let s = 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ex = escolherExemplos(rnd, 8);
  expect(ex).toHaveLength(8);
  expect(new Set(ex).size).toBe(8);
  const tipos = new Set(ex.map((e) => Object.keys(EXEMPLOS_COMENTARIO).find((k) => EXEMPLOS_COMENTARIO[k]!.includes(e))));
  expect(tipos.size).toBeGreaterThanOrEqual(5);
});

test("limparReferencia tira @, junta linhas, corta e descarta link e vazio", () => {
  expect(limparReferencia("@fulana  que\nlinda")).toBe("que linda");
  expect(limparReferencia("olha https://x.com")).toBe("");
  expect(limparReferencia("   ")).toBe("");
  expect(limparReferencia("a".repeat(300))).toHaveLength(120);
});
