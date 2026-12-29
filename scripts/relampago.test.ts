import { expect, test } from "bun:test";
import { BLOCOS, cartazesDoBloco } from "../video/src/relampago/blocos";
import { ABRE, roteiroDoRelampago } from "../video/src/relampago/tempos";
import { SAIDA } from "../video/src/categoria/motion";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";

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
  // Cada clipe fica pelo menos 16 segundos limpo na tela.
  for (const c of cartazes) expect(c.dura - c.vidro).toBeGreaterThanOrEqual(16 * 30);
  expect(total / 30).toBeLessThanOrEqual(112);
});

const COMPLETAS = [1, 2, 7, 11, 27, 28, 29, 39, 40, 50, 51, 54];

test("completas e relâmpagos juntos entregam as 54 categorias, sem repetir nem esquecer", () => {
  const relampago = Object.values(BLOCOS).flatMap((b) => b.premios.map(([c]) => c));
  const completas = COMPLETAS.map((n) => CATEGORIAS[n - 1]!.categoria);
  expect(relampago.length).toBe(42);
  expect([...relampago, ...completas].sort()).toEqual(CATEGORIAS.map((c) => c.categoria).sort());
});

test("todo vencedor de relâmpago tem clipe próprio e cabe na tela", () => {
  for (const b of Object.values(BLOCOS)) {
    const cartazes = cartazesDoBloco(b);
    expect(cartazes.length).toBeLessThanOrEqual(7);
    for (const c of cartazes) {
      expect(c.item.clipe?.nome).toBeTruthy();
      expect(c.premios.length).toBeLessThanOrEqual(3);
      // O cartaz e a saída dele cabem no trecho cortado, que tem 31,6 s.
      const [tempo] = roteiroDoRelampago([c.premios.length]).cartazes;
      expect(c.entra + (tempo!.dura + SAIDA) / 30).toBeLessThanOrEqual(31.6);
      // O nome na tela é o oficial; só o lado, que já está na cartela, sai.
      for (const p of c.premios) expect(p.nome + b.sufixo).toBe(p.categoria);
    }
  }
});
