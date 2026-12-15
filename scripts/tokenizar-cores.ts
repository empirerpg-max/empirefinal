#!/usr/bin/env bun
// Substituidor de classes de cor crua -> token (plano modo-claro, Task 5).
//
// Uso:
//   bun scripts/tokenizar-cores.ts              inventário de cores cruas em src/
//   bun scripts/tokenizar-cores.ts --conferir   lista o que mudaria (não escreve)
//   bun scripts/tokenizar-cores.ts --aplicar    escreve os arquivos
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { MAPA as MAPA_CRU } from "./mapa-cores.mjs";
import { join, relative } from "node:path";

export type Mapa = Record<string, string>;

/**
 * Classe crua -> classe de token. Só entra aqui o que o token iguala no escuro (catraca em
 * tokenizar-cores.test.ts). Ficam de fora, de propósito, text-white/bg-white/text-black e os
 * derivados de branco/preto sobre texto ou ícone (Task 8, tela a tela).
 */
export const MAPA: Mapa = MAPA_CRU as Mapa;

// Caracteres que podem fazer parte de uma classe do Tailwind (inclui `/`, `.`, `%`, `[ ]`).
const CLASSE_CHAR = /[\w\-/.%[\]]/;

/**
 * Troca classes inteiras do mapa dentro de literais de string (", ', `),
 * ignorando comentários de linha e de bloco e texto fora de aspas (JSX). Prefixos de
 * variante (`hover:`, `md:`, `[&>*]:`, `!`) são preservados: o que se compara
 * é a classe depois do último `:`.
 */
export function trocar(fonte: string, mapa: Mapa): { saida: string; trocas: number } {
  let saida = "";
  let trocas = 0;
  const n = fonte.length;
  let i = 0;

  const trocarNoLiteral = (texto: string): string =>
    // `$`, `{` e `}` também separam palavra: dentro de template literal a classe pode vir
    // colada numa interpolação (`bg-black${beta ? ... }` em TikTokViewer.tsx:122) e aí ela não
    // era vista. Nenhum valor arbitrário do app usa chave (conferido por grep), e um que usasse
    // só deixaria de ser trocado — nunca viraria troca errada.
    texto.replace(/[^\s"'`${}]+/g, (palavra) => {
      // Separa variantes (`md:hover:`) e o `!` de importante da classe em si.
      const corte = palavra.lastIndexOf(":");
      const prefixo = palavra.slice(0, corte + 1);
      let nucleo = palavra.slice(corte + 1);
      const bang = nucleo.startsWith("!") ? "!" : "";
      if (bang) nucleo = nucleo.slice(1);
      const novo = Object.hasOwn(mapa, nucleo) ? mapa[nucleo] : undefined;
      if (novo === undefined) return palavra;
      trocas++;
      return prefixo + bang + novo;
    });

  while (i < n) {
    const c = fonte[i];
    const d = fonte[i + 1];
    if (c === "/" && d === "/") {
      const fim = fonte.indexOf("\n", i);
      const f = fim === -1 ? n : fim;
      saida += fonte.slice(i, f);
      i = f;
    } else if (c === "/" && d === "*") {
      const fim = fonte.indexOf("*/", i + 2);
      const f = fim === -1 ? n : fim + 2;
      saida += fonte.slice(i, f);
      i = f;
    } else if (c === '"' || c === "'" || c === "`") {
      // Aspas simples/duplas não atravessam linha: apóstrofo em texto JSX
      // ("don't") não pode engolir o resto do arquivo.
      // Exceção: valor de atributo JSX (`className="a\n b"`) pode ter várias linhas.
      const multilinha = c === "`" || /=\s*$/.test(fonte.slice(Math.max(0, i - 8), i));
      let j = i + 1;
      while (j < n && fonte[j] !== c) {
        if (fonte[j] === "\\") j++;
        else if (!multilinha && fonte[j] === "\n") break;
        j++;
      }
      if (j >= n || fonte[j] !== c) {
        saida += c;
        i++;
      } else {
        saida += c + trocarNoLiteral(fonte.slice(i + 1, j)) + c;
        i = j + 1;
      }
    } else {
      saida += c;
      i++;
    }
  }
  return { saida, trocas };
}

// ---- Inventário -----------------------------------------------------------

const PALETA =
  "(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)";
const USO = "(?:text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow)";
const COR_CRUA = new RegExp(`${USO}-(?:(?:white|black)|${PALETA}-\\d{2,3})(?:/\\d{1,3})?`, "g");

// Pastas de código de TERCEIROS copiado verbatim: as cores cruas delas são do kit, não do app,
// e não podem ser trocadas por token (quem atualiza baixa de novo da registry do autor). Mesma
// isenção de `scripts/cor-sem-token.ts`. Fase 7, 15/12.
const VERBATIM = ["liquid-glass"];

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (VERBATIM.includes(nome) && statSync(caminho).isDirectory()) continue;
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(caminho);
  }
  return out.sort();
}

/** Conta as classes de cor crua de UM texto. Serve para testar sem depender da árvore. */
export function contarNoTexto(texto: string, cont: Map<string, number> = new Map()): Map<string, number> {
  for (const m of texto.matchAll(COR_CRUA)) {
    const ini = m.index ?? 0;
    const antes = texto[ini - 1];
    const depois = texto[ini + m[0].length];
    // palavra inteira: não pode ser pedaço de outra classe (`bg-white/100`, `x-bg-white`)
    if (antes !== undefined && /[\w\-/.%]/.test(antes)) continue;
    if (depois !== undefined && CLASSE_CHAR.test(depois) && depois !== "[") continue;
    cont.set(m[0], (cont.get(m[0]) ?? 0) + 1);
  }
  return cont;
}

const ordenar = (cont: Map<string, number>) =>
  [...cont.entries()]
    .map(([classe, vezes]) => ({ classe, vezes }))
    .sort((a, b) => b.vezes - a.vezes || a.classe.localeCompare(b.classe));

/** O mesmo, para um texto solto. */
export function inventarioDeTexto(texto: string): Array<{ classe: string; vezes: number }> {
  return ordenar(contarNoTexto(texto));
}

/** Classes de cor crua do Tailwind (sem variante) e quantas vezes aparecem, da mais frequente para a menos. */
export function inventario(raiz: string): Array<{ classe: string; vezes: number }> {
  const cont = new Map<string, number>();
  for (const arq of arquivos(raiz)) contarNoTexto(readFileSync(arq, "utf8"), cont);
  return [...cont.entries()]
    .map(([classe, vezes]) => ({ classe, vezes }))
    .sort((a, b) => b.vezes - a.vezes || a.classe.localeCompare(b.classe));
}

// ---- CLI ------------------------------------------------------------------

if (import.meta.main) {
  const args = process.argv.slice(2);
  const raiz = new URL("../src/", import.meta.url).pathname;
  if (args.includes("--conferir") || args.includes("--aplicar")) {
    const aplicar = args.includes("--aplicar");
    let total = 0;
    let tocados = 0;
    for (const arq of arquivos(raiz)) {
      const fonte = readFileSync(arq, "utf8");
      const { saida, trocas } = trocar(fonte, MAPA);
      if (trocas === 0) continue;
      total += trocas;
      tocados++;
      console.log(`${String(trocas).padStart(4)}  ${relative(raiz, arq)}`);
      if (aplicar) writeFileSync(arq, saida);
    }
    console.log(`\n${aplicar ? "aplicado" : "mudaria"}: ${total} troca(s) em ${tocados} arquivo(s)`);
  } else {
    const inv = inventario(raiz);
    for (const { classe, vezes } of inv) console.log(`${String(vezes).padStart(5)}  ${classe}`);
    console.log(`\n${inv.length} classe(s) distinta(s), ${inv.reduce((s, x) => s + x.vezes, 0)} ocorrência(s)`);
  }
}
