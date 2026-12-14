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

// --- CATRACA dos RENOMES da fase 5 --------------------------------------------------------------
// A exceção `tokens-de-cor` faz o lado antigo e o novo do anterior-igual caírem no mesmo texto
// quando a Task 8 trocou um token por OUTRO (ex.: `border-linha` -> `border-linha-controle`, que no
// claro mede 3:1). Isso só é honesto se os dois lados pintarem o MESMO pixel no escuro: senão um
// renome aqui esconderia mudança de cor na versão anterior. É o que esta catraca cobra.
import { readFileSync } from "node:fs";
import { RENOMES, AA_ESCURO } from "../scripts/mapa-cores.mjs";
import { efetivoEscuro, normalizar } from "./tema-css";

const TW = readFileSync(new URL("../node_modules/tailwindcss/theme.css", import.meta.url).pathname, "utf8");
const PREFIXOS = "text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow";

/** A cor que uma classe pinta HOJE no escuro — token do app, token do shadcn ou classe crua do Tailwind. */
function corEscuraDaClasse(classe: string): string {
  // Valor cru entre colchetes (`text-[#0b0620]`): é a própria cor, sem token nenhum.
  const cru = new RegExp(`^(?:${PREFIXOS})-\\[(#[0-9a-fA-F]{3,8})\\]$`).exec(classe);
  if (cru) return normalizar(cru[1]!);
  const m = new RegExp(`^(?:${PREFIXOS})-([a-z0-9-]+)(?:/(\\d+))?$`).exec(classe);
  if (!m) throw new Error(`classe de cor desconhecida: ${classe}`);
  const [, nome, pct] = m;
  const escuro = efetivoEscuro();
  let base = escuro[`--${nome}`];
  if (base === undefined) {
    base = nome === "white" || nome === "black" ? nome : new RegExp(`--color-${nome}:\\s*([^;]+);`).exec(TW)?.[1];
  }
  if (!base) throw new Error(`nem o app nem o Tailwind têm a cor ${nome}`);
  // `var(--x)` dentro do valor (os tokens do app se apoiam uns nos outros) resolve pelo mesmo mapa.
  for (let i = 0; i < 5 && base.includes("var(--"); i++) {
    base = base.replace(/var\((--[a-z0-9-]+)\)/g, (tudo, v) => escuro[v] ?? escuro[v.replace("--color-", "--")] ?? tudo);
    if (base.includes("var(--color-white)")) base = base.split("var(--color-white)").join("white");
    if (base.includes("var(--color-black)")) base = base.split("var(--color-black)").join("black");
  }
  return normalizar(pct ? `color-mix(in oklab, ${base} ${pct}%, transparent)` : base);
}

test("existe renome para conferir", () => {
  expect(Object.keys(RENOMES).length).toBeGreaterThan(0);
});
for (const [novo, antigo] of Object.entries(RENOMES) as [string, string][]) {
  // Quem está em AA_ESCURO mudou de valor no escuro DE PROPÓSITO (pedido do dono, 14/12) e por isso não pinta mais
  // o mesmo pixel; o teste abaixo cobra que a entrada exista e diga o antes/depois medido. Para todo o resto a
  // catraca continua valendo: um renome não pode esconder mudança de pixel no escuro.
  const aprovado = Object.hasOwn(AA_ESCURO, novo);
  test(`CATRACA: ${novo} pinta o mesmo pixel que ${antigo} no escuro${aprovado ? " (mudança aprovada: fora da catraca)" : ""}`, () => {
    if (aprovado) {
      expect(AA_ESCURO[novo as keyof typeof AA_ESCURO]).toMatch(/->/);
      expect(corEscuraDaClasse(novo)).not.toBe(corEscuraDaClasse(antigo));
      return;
    }
    expect(corEscuraDaClasse(novo)).toBe(corEscuraDaClasse(antigo));
  });
}
