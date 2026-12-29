import { expect, test } from "bun:test";
import { BLOCOS, cartazesDoBloco } from "../video/src/relampago/blocos";
import { ABRE, roteiroDoRelampago } from "../video/src/relampago/tempos";
import { daCategoria } from "../video/src/categoria/dados";

const ladoA = cartazesDoBloco(BLOCOS["lado-a"]!);

test("o relâmpago do Lado A entrega os nove prêmios que não têm vídeo completo", () => {
  const premios = ladoA.flatMap((c) => c.premios.map((p) => p.categoria));
  expect(new Set(premios).size).toBe(9);
  for (const p of premios) expect(p).toEndWith("do Lado A");
  expect(premios).not.toContain("Hino do Lado A");
  expect(premios).not.toContain("Icon do Lado A");
});

test("cada prêmio sai com o vencedor e o número da apuração", () => {
  for (const c of ladoA)
    for (const p of c.premios) {
      const primeiro = daCategoria(p.categoria).itens.find((i) => i.pos === 1)!;
      expect(c.item.rotulo).toBe(primeiro.rotulo);
      expect(p.valor).toBe(primeiro.valor);
    }
});

test("quem venceu mais de um prêmio aparece uma vez só, com todos juntos", () => {
  expect(new Set(ladoA.map((c) => c.item.rotulo)).size).toBe(ladoA.length);
  expect(ladoA.map((c) => c.premios.length).sort()).toEqual([1, 1, 1, 3, 3]);
});

test("os cartazes não deixam buraco nem se atropelam", () => {
  const { cartazes, total } = roteiroDoRelampago(ladoA.map((c) => c.premios.length));
  let t = ABRE;
  for (const c of cartazes) { expect(c.de).toBe(t); t += c.dura; }
  expect(total).toBe(t);
  expect(total / 30).toBeLessThanOrEqual(62);
});
