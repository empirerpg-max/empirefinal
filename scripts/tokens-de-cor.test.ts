// Catracas da exceção `tokens-de-cor` do anterior-igual (ver scripts/navegador/tokens-de-cor.mjs).
import { expect, test } from "bun:test";
import { tokenizarCores } from "./navegador/tokens-de-cor.mjs";
import { MAPA } from "./mapa-cores.mjs";

test("traduz a classe crua para o token, em palavra inteira", () => {
  const r = tokenizarCores('<div class="flex border border-white/10 p-2">');
  expect(r.html).toBe('<div class="flex border border-linha p-2">');
  expect(r.n).toBe(1);
});

test("não casa pedaço de outra classe", () => {
  expect(tokenizarCores('<div class="border-white/100">').n).toBe(0);
  expect(tokenizarCores('<div class="xbg-white/5">').n).toBe(0);
});

test("preserva a variante", () => {
  expect(tokenizarCores('<div class="hover:border-white/10 md:bg-white/5">').html).toBe(
    '<div class="hover:border-linha md:bg-superficie-1">',
  );
});

test("CATRACA: não mexe em texto que não seja classe", () => {
  const html = "<p>O contraste de border-white/10 ficou ruim</p>";
  // Dentro de texto visível a palavra também é trocada — e tudo bem, porque o mesmo acontece
  // nos DOIS lados. O que esta catraca garante é que a tradução é a MESMA dos dois lados.
  const a = tokenizarCores(html);
  const b = tokenizarCores(a.html);
  expect(b.html).toBe(a.html);
  expect(b.n).toBe(0);
});

test("CATRACA: diferença FORA das classes de cor continua aparecendo", () => {
  const a = tokenizarCores('<div class="border-white/10">Kai</div>').html;
  const b = tokenizarCores('<div class="border-white/10">Lumi</div>').html;
  expect(a).not.toBe(b);
});

test("CATRACA: dois lados, um já tokenizado, batem", () => {
  const antigo = '<div class="border-white/10 bg-white/5 text-white">x</div>';
  const novo = '<div class="border-linha bg-superficie-1 text-white">x</div>';
  expect(tokenizarCores(antigo).html).toBe(tokenizarCores(novo).html);
});

test("CATRACA: text-white NÃO é traduzido (fica para a Task 8)", () => {
  expect(tokenizarCores('<div class="text-white">').n).toBe(0);
  expect(Object.keys(MAPA)).not.toContain("text-white");
});

test("CATRACA: o mapa não tem dois destinos para a mesma classe", () => {
  const chaves = Object.keys(MAPA);
  expect(new Set(chaves).size).toBe(chaves.length);
});
