#!/usr/bin/env bun
// Substituidor de classes de cor crua -> token (plano modo-claro, Task 5).
//
// Uso:
//   bun scripts/tokenizar-cores.ts              inventário de cores cruas em src/
//   bun scripts/tokenizar-cores.ts --conferir   lista o que mudaria (não escreve)
//   bun scripts/tokenizar-cores.ts --aplicar    escreve os arquivos
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export type Mapa = Record<string, string>;

/**
 * Classe crua -> classe de token. Só entra aqui o que o token iguala no escuro (catraca em
 * tokenizar-cores.test.ts). Ficam de fora, de propósito, text-white/bg-white/text-black e os
 * derivados de branco/preto sobre texto ou ícone (Task 8, tela a tela).
 */
export const MAPA: Mapa = {
  "bg-amber-400": "bg-fundo-ambar-400",
  "bg-amber-400/10": "bg-fundo-ambar-400-10",
  "bg-amber-400/20": "bg-fundo-ambar-400-20",
  "bg-amber-400/30": "bg-fundo-ambar-400-30",
  "bg-amber-500": "bg-fundo-ambar-500",
  "bg-amber-500/10": "bg-fundo-ambar-500-10",
  "bg-amber-500/15": "bg-fundo-ambar-500-15",
  "bg-amber-500/20": "bg-fundo-ambar-500-20",
  "bg-amber-500/25": "bg-fundo-ambar-500-25",
  "bg-amber-500/30": "bg-fundo-ambar-500-30",
  "bg-amber-500/5": "bg-fundo-ambar-500-5",
  "bg-black": "bg-veu-100",
  "bg-black/0": "bg-veu-0",
  "bg-black/10": "bg-veu-10",
  "bg-black/20": "bg-veu-20",
  "bg-black/25": "bg-veu-25",
  "bg-black/30": "bg-veu-30",
  "bg-black/35": "bg-veu-35",
  "bg-black/40": "bg-veu-40",
  "bg-black/45": "bg-veu-45",
  "bg-black/50": "bg-veu-50",
  "bg-black/55": "bg-veu-55",
  "bg-black/60": "bg-veu-60",
  "bg-black/70": "bg-veu-70",
  "bg-black/80": "bg-veu-80",
  "bg-black/85": "bg-veu-85",
  "bg-black/90": "bg-veu-90",
  "bg-black/95": "bg-veu-95",
  "bg-emerald-300": "bg-fundo-esmeralda-300",
  "bg-emerald-400": "bg-fundo-esmeralda-400",
  "bg-emerald-400/80": "bg-fundo-esmeralda-400-80",
  "bg-emerald-400/85": "bg-fundo-esmeralda-400-85",
  "bg-emerald-400/90": "bg-fundo-esmeralda-400-90",
  "bg-emerald-500": "bg-fundo-esmeralda-500",
  "bg-emerald-500/10": "bg-fundo-esmeralda-500-10",
  "bg-emerald-500/15": "bg-fundo-esmeralda-500-15",
  "bg-emerald-500/20": "bg-fundo-esmeralda-500-20",
  "bg-emerald-500/25": "bg-fundo-esmeralda-500-25",
  "bg-emerald-500/70": "bg-fundo-esmeralda-500-70",
  "bg-emerald-500/90": "bg-fundo-esmeralda-500-90",
  "bg-fuchsia-400": "bg-fundo-fucsia-400",
  "bg-fuchsia-500": "bg-fundo-fucsia-500",
  "bg-fuchsia-500/10": "bg-fundo-fucsia-500-10",
  "bg-fuchsia-500/15": "bg-fundo-fucsia-500-15",
  "bg-fuchsia-500/20": "bg-fundo-fucsia-500-20",
  "bg-fuchsia-500/25": "bg-fundo-fucsia-500-25",
  "bg-fuchsia-600": "bg-fundo-fucsia-600",
  "bg-neutral-500/15": "bg-fundo-neutro-500-15",
  "bg-neutral-600": "bg-fundo-neutro-600",
  "bg-neutral-700": "bg-fundo-neutro-700",
  "bg-neutral-700/60": "bg-fundo-neutro-700-60",
  "bg-neutral-800": "bg-fundo-neutro-800",
  "bg-neutral-800/30": "bg-fundo-neutro-800-30",
  "bg-neutral-800/40": "bg-fundo-neutro-800-40",
  "bg-neutral-800/50": "bg-fundo-neutro-800-50",
  "bg-neutral-800/60": "bg-fundo-neutro-800-60",
  "bg-neutral-800/70": "bg-fundo-neutro-800-70",
  "bg-neutral-800/80": "bg-fundo-neutro-800-80",
  "bg-neutral-900": "bg-fundo-neutro-900",
  "bg-neutral-900/40": "bg-fundo-neutro-900-40",
  "bg-neutral-900/50": "bg-fundo-neutro-900-50",
  "bg-neutral-900/60": "bg-fundo-neutro-900-60",
  "bg-neutral-900/70": "bg-fundo-neutro-900-70",
  "bg-neutral-900/80": "bg-fundo-neutro-900-80",
  "bg-neutral-900/90": "bg-fundo-neutro-900-90",
  "bg-neutral-900/95": "bg-fundo-neutro-900-95",
  "bg-neutral-950": "bg-fundo-neutro-950",
  "bg-neutral-950/60": "bg-fundo-neutro-950-60",
  "bg-neutral-950/80": "bg-fundo-neutro-950-80",
  "bg-neutral-950/90": "bg-fundo-neutro-950-90",
  "bg-neutral-950/98": "bg-fundo-neutro-950-98",
  "bg-pink-500": "bg-fundo-rosa-500",
  "bg-purple-500": "bg-fundo-roxo-500",
  "bg-red-300": "bg-fundo-vermelho-300",
  "bg-red-500": "bg-fundo-vermelho-500",
  "bg-red-500/10": "bg-fundo-vermelho-500-10",
  "bg-red-500/15": "bg-fundo-vermelho-500-15",
  "bg-red-500/20": "bg-fundo-vermelho-500-20",
  "bg-red-500/25": "bg-fundo-vermelho-500-25",
  "bg-red-500/30": "bg-fundo-vermelho-500-30",
  "bg-red-500/5": "bg-fundo-vermelho-500-5",
  "bg-red-500/85": "bg-fundo-vermelho-500-85",
  "bg-red-500/90": "bg-fundo-vermelho-500-90",
  "bg-red-600": "bg-fundo-vermelho-600",
  "bg-red-600/0": "bg-fundo-vermelho-600-0",
  "bg-red-600/20": "bg-fundo-vermelho-600-20",
  "bg-red-600/70": "bg-fundo-vermelho-600-70",
  "bg-red-600/80": "bg-fundo-vermelho-600-80",
  "bg-red-600/90": "bg-fundo-vermelho-600-90",
  "bg-red-700": "bg-fundo-vermelho-700",
  "bg-red-900/20": "bg-fundo-vermelho-900-20",
  "bg-red-950/40": "bg-fundo-vermelho-950-40",
  "bg-rose-400": "bg-fundo-rosado-400",
  "bg-rose-500": "bg-fundo-rosado-500",
  "bg-rose-600": "bg-fundo-rosado-600",
  "bg-sky-500": "bg-fundo-ceu-500",
  "bg-sky-500/15": "bg-fundo-ceu-500-15",
  "bg-sky-500/25": "bg-fundo-ceu-500-25",
  "bg-slate-500": "bg-fundo-ardosia-500",
  "bg-slate-600": "bg-fundo-ardosia-600",
  "bg-slate-900": "bg-fundo-ardosia-900",
  "bg-violet-600": "bg-fundo-violeta-600",
  "bg-white/10": "bg-superficie-2",
  "bg-white/15": "bg-superficie-3",
  "bg-white/20": "bg-superficie-4",
  "bg-white/25": "bg-superficie-5",
  "bg-white/30": "bg-superficie-6",
  "bg-white/5": "bg-superficie-1",
  "bg-yellow-500": "bg-fundo-amarelo-500",
  "bg-yellow-500/15": "bg-fundo-amarelo-500-15",
  "bg-zinc-100": "bg-fundo-zinco-100",
  "bg-zinc-200": "bg-fundo-zinco-200",
  "bg-zinc-50": "bg-fundo-zinco-50",
  "bg-zinc-500/20": "bg-fundo-zinco-500-20",
  "bg-zinc-800": "bg-fundo-zinco-800",
  "bg-zinc-900": "bg-fundo-zinco-900",
  "border-amber-400/25": "border-linha-ambar-400-25",
  "border-amber-400/30": "border-linha-ambar-400-30",
  "border-amber-400/40": "border-linha-ambar-400-40",
  "border-amber-500": "border-linha-ambar-500",
  "border-amber-500/15": "border-linha-ambar-500-15",
  "border-amber-500/20": "border-linha-ambar-500-20",
  "border-amber-500/25": "border-linha-ambar-500-25",
  "border-amber-500/30": "border-linha-ambar-500-30",
  "border-amber-500/40": "border-linha-ambar-500-40",
  "border-black": "border-linha-preto",
  "border-black/10": "border-linha-preto-10",
  "border-emerald-300/50": "border-linha-esmeralda-300-50",
  "border-emerald-400": "border-linha-esmeralda-400",
  "border-emerald-400/30": "border-linha-esmeralda-400-30",
  "border-emerald-500": "border-linha-esmeralda-500",
  "border-emerald-500/20": "border-linha-esmeralda-500-20",
  "border-emerald-500/25": "border-linha-esmeralda-500-25",
  "border-emerald-500/30": "border-linha-esmeralda-500-30",
  "border-emerald-500/40": "border-linha-esmeralda-500-40",
  "border-emerald-500/50": "border-linha-esmeralda-500-50",
  "border-fuchsia-400/20": "border-linha-fucsia-400-20",
  "border-fuchsia-400/30": "border-linha-fucsia-400-30",
  "border-fuchsia-400/40": "border-linha-fucsia-400-40",
  "border-fuchsia-400/50": "border-linha-fucsia-400-50",
  "border-fuchsia-500/25": "border-linha-fucsia-500-25",
  "border-fuchsia-500/30": "border-linha-fucsia-500-30",
  "border-neutral-500/30": "border-linha-neutro-500-30",
  "border-red-400": "border-linha-vermelho-400",
  "border-red-400/20": "border-linha-vermelho-400-20",
  "border-red-400/30": "border-linha-vermelho-400-30",
  "border-red-500": "border-linha-vermelho-500",
  "border-red-500/20": "border-linha-vermelho-500-20",
  "border-red-500/30": "border-linha-vermelho-500-30",
  "border-red-500/40": "border-linha-vermelho-500-40",
  "border-red-500/50": "border-linha-vermelho-500-50",
  "border-red-600": "border-linha-vermelho-600",
  "border-rose-500": "border-linha-rosado-500",
  "border-sky-400/30": "border-linha-ceu-400-30",
  "border-sky-500/30": "border-linha-ceu-500-30",
  "border-white/10": "border-linha",
  "border-white/15": "border-linha-3",
  "border-white/20": "border-linha-4",
  "border-white/25": "border-linha-5",
  "border-white/30": "border-linha-6",
  "border-white/5": "border-linha-2",
  "border-white/8": "border-linha-7",
  "border-zinc-200": "border-linha-zinco-200",
  "border-zinc-600": "border-linha-zinco-600",
  "border-zinc-800": "border-linha-zinco-800",
  "divide-white/5": "divide-linha-2",
  "fill-emerald-400": "fill-icone-esmeralda-400",
  "fill-emerald-500": "fill-icone-esmeralda-500",
  "fill-fuchsia-400": "fill-icone-fucsia-400",
  "fill-fuchsia-500": "fill-icone-fucsia-500",
  "fill-red-500": "fill-icone-vermelho-500",
  "fill-rose-500": "fill-icone-rosado-500",
  "fill-yellow-400": "fill-icone-amarelo-400",
  "from-amber-400": "from-fundo-ambar-400",
  "from-amber-400/10": "from-fundo-ambar-400-10",
  "from-amber-500/15": "from-fundo-ambar-500-15",
  "from-black": "from-veu-100",
  "from-black/40": "from-veu-40",
  "from-black/50": "from-veu-50",
  "from-black/55": "from-veu-55",
  "from-black/60": "from-veu-60",
  "from-black/70": "from-veu-70",
  "from-black/80": "from-veu-80",
  "from-black/85": "from-veu-85",
  "from-black/90": "from-veu-90",
  "from-black/95": "from-veu-95",
  "from-blue-600": "from-fundo-azul-600",
  "from-emerald-800/60": "from-fundo-esmeralda-800-60",
  "from-fuchsia-500": "from-fundo-fucsia-500",
  "from-neutral-600": "from-fundo-neutro-600",
  "from-neutral-800": "from-fundo-neutro-800",
  "from-neutral-900": "from-fundo-neutro-900",
  "from-neutral-950/60": "from-fundo-neutro-950-60",
  "from-neutral-950/70": "from-fundo-neutro-950-70",
  "from-pink-200": "from-fundo-rosa-200",
  "from-purple-800/60": "from-fundo-roxo-800-60",
  "from-red-900/60": "from-fundo-vermelho-900-60",
  "from-rose-800/60": "from-fundo-rosado-800-60",
  "from-zinc-100": "from-fundo-zinco-100",
  "from-zinc-700": "from-fundo-zinco-700",
  "from-zinc-800": "from-fundo-zinco-800",
  "from-zinc-950": "from-fundo-zinco-950",
  "ring-amber-400": "ring-linha-ambar-400",
  "ring-emerald-500/30": "ring-linha-esmeralda-500-30",
  "ring-fuchsia-500": "ring-linha-fucsia-500",
  "ring-white/10": "ring-linha",
  "ring-white/15": "ring-linha-3",
  "ring-white/20": "ring-linha-4",
  "ring-white/40": "ring-linha-8",
  "shadow-black/10": "shadow-veu-10",
  "shadow-black/20": "shadow-veu-20",
  "shadow-black/40": "shadow-veu-40",
  "shadow-emerald-500/20": "shadow-fundo-esmeralda-500-20",
  "shadow-emerald-500/30": "shadow-fundo-esmeralda-500-30",
  "shadow-red-600/20": "shadow-fundo-vermelho-600-20",
  "shadow-red-600/40": "shadow-fundo-vermelho-600-40",
  "text-amber-100": "text-texto-ambar-100",
  "text-amber-200": "text-texto-ambar-200",
  "text-amber-200/90": "text-texto-ambar-200-90",
  "text-amber-300": "text-texto-ambar-300",
  "text-amber-400": "text-texto-ambar-400",
  "text-amber-500": "text-texto-ambar-500",
  "text-amber-700": "text-texto-ambar-700",
  "text-blue-400": "text-texto-azul-400",
  "text-blue-500": "text-texto-azul-500",
  "text-emerald-300": "text-texto-esmeralda-300",
  "text-emerald-400": "text-texto-esmeralda-400",
  "text-emerald-400/80": "text-texto-esmeralda-400-80",
  "text-emerald-500": "text-texto-esmeralda-500",
  "text-emerald-500/30": "text-texto-esmeralda-500-30",
  "text-emerald-500/60": "text-texto-esmeralda-500-60",
  "text-fuchsia-200": "text-texto-fucsia-200",
  "text-fuchsia-300": "text-texto-fucsia-300",
  "text-fuchsia-400": "text-texto-fucsia-400",
  "text-fuchsia-500": "text-texto-fucsia-500",
  "text-neutral-100": "text-texto-neutro-100",
  "text-neutral-200": "text-texto-neutro-200",
  "text-neutral-300": "text-texto-secundario-3",
  "text-neutral-400": "text-texto-secundario-4",
  "text-neutral-500": "text-texto-secundario-2",
  "text-neutral-600": "text-texto-neutro-600",
  "text-neutral-700": "text-texto-neutro-700",
  "text-orange-400": "text-texto-laranja-400",
  "text-pink-400": "text-texto-rosa-400",
  "text-purple-400": "text-texto-roxo-400",
  "text-red-300": "text-texto-vermelho-300",
  "text-red-300/70": "text-texto-vermelho-300-70",
  "text-red-400": "text-texto-vermelho-400",
  "text-red-400/80": "text-texto-vermelho-400-80",
  "text-red-500": "text-texto-vermelho-500",
  "text-rose-400": "text-texto-rosado-400",
  "text-rose-500": "text-texto-rosado-500",
  "text-sky-300": "text-texto-ceu-300",
  "text-sky-400": "text-texto-ceu-400",
  "text-slate-300": "text-texto-ardosia-300",
  "text-teal-400": "text-texto-verde-agua-400",
  "text-violet-400": "text-texto-violeta-400",
  "text-yellow-300": "text-texto-amarelo-300",
  "text-yellow-400": "text-texto-amarelo-400",
  "text-zinc-300": "text-texto-zinco-300",
  "text-zinc-400": "text-texto-zinco-400",
  "text-zinc-500": "text-texto-zinco-500",
  "text-zinc-600": "text-texto-zinco-600",
  "to-amber-600": "to-fundo-ambar-600",
  "to-amber-900": "to-fundo-ambar-900",
  "to-black": "to-veu-100",
  "to-black/10": "to-veu-10",
  "to-black/15": "to-veu-15",
  "to-black/20": "to-veu-20",
  "to-black/5": "to-veu-5",
  "to-black/70": "to-veu-70",
  "to-black/90": "to-veu-90",
  "to-black/95": "to-veu-95",
  "to-cyan-400": "to-fundo-ciano-400",
  "to-emerald-500": "to-fundo-esmeralda-500",
  "to-fuchsia-500/80": "to-fundo-fucsia-500-80",
  "to-fuchsia-600": "to-fundo-fucsia-600",
  "to-fuchsia-600/15": "to-fundo-fucsia-600-15",
  "to-fuchsia-600/20": "to-fundo-fucsia-600-20",
  "to-neutral-900": "to-fundo-neutro-900",
  "to-neutral-950": "to-fundo-neutro-950",
  "to-orange-200": "to-fundo-laranja-200",
  "to-red-800": "to-fundo-vermelho-800",
  "to-violet-900": "to-fundo-violeta-900",
  "to-zinc-200": "to-fundo-zinco-200",
  "to-zinc-900": "to-fundo-zinco-900",
  "via-black": "via-veu-100",
  "via-black/0": "via-veu-0",
  "via-black/10": "via-veu-10",
  "via-black/20": "via-veu-20",
  "via-black/25": "via-veu-25",
  "via-black/30": "via-veu-30",
  "via-black/35": "via-veu-35",
  "via-black/40": "via-veu-40",
  "via-black/55": "via-veu-55",
  "via-black/60": "via-veu-60",
  "via-neutral-950/85": "via-fundo-neutro-950-85",
  "via-purple-200": "via-fundo-roxo-200",
  "via-sky-400": "via-fundo-ceu-400",
  "via-white/15": "via-superficie-3",
};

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

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(caminho);
  }
  return out.sort();
}

/** Classes de cor crua do Tailwind (sem variante) e quantas vezes aparecem, da mais frequente para a menos. */
export function inventario(raiz: string): Array<{ classe: string; vezes: number }> {
  const cont = new Map<string, number>();
  for (const arq of arquivos(raiz)) {
    const texto = readFileSync(arq, "utf8");
    for (const m of texto.matchAll(COR_CRUA)) {
      const ini = m.index ?? 0;
      const antes = texto[ini - 1];
      const depois = texto[ini + m[0].length];
      // palavra inteira: não pode ser pedaço de outra classe (`bg-white/100`, `x-bg-white`)
      if (antes !== undefined && /[\w\-/.%]/.test(antes)) continue;
      if (depois !== undefined && CLASSE_CHAR.test(depois) && depois !== "[") continue;
      cont.set(m[0], (cont.get(m[0]) ?? 0) + 1);
    }
  }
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
