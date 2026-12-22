#!/usr/bin/env bun
// Cor sem token (fase D, Task 13 — pendência da Entrega 2+3).
//
// Duas checagens, de rigor diferente, porque o estado de hoje é diferente:
//
// 1. `src/styles.css` — JÁ está limpo: toda cor crua ali é DEFINIÇÃO de token
//    (`--destaque: #957af8`) ou comentário. Então aqui a checagem é DURA:
//    qualquer cor crua usada numa regra (`color: #...`, `background: rgb(...)`)
//    reprova. É o arquivo dos tokens; quem precisa de cor nova define um token.
//
// 2. Classe de cor arbitrária do Tailwind no resto do `src/` (`bg-[#957af8]`,
//    `text-[#f0abfc]`) — são 85 hoje, espalhadas por telas antigas. Reprovar
//    todas pararia o app; então é CATRACA por arquivo: pode cair, nunca subir.
//    Cor nova usa token (`bg-[var(--destaque)]` ou a classe do tema).
//
// Uso: bun scripts/cor-sem-token.ts [--conferir|--gravar]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/cor-sem-token.json", import.meta.url).pathname;
const COR_CRUA = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;
const USOS = "bg|text|border|from|to|via|fill|stroke|ring|shadow|outline|decoration|caret|accent|divide|placeholder";
const CLASSE_ARBITRARIA = new RegExp(`\\b(?:${USOS})-\\[#[0-9a-fA-F]{3,8}\\]`, "g");
// 14/12: `text-white` e companhia NÃO eram contados, e foi por isso que a tela da playlist
// nasceu branco-no-branco no Modo claro sem nada acusar. Branco/preto nomeado é AMBÍGUO de
// propósito (sobre foto fica branco nos dois temas; sobre superfície tem de escurecer), então
// não entra no MAPA — mas entra AQUI, para o número só poder cair.
const BRANCO_PRETO = new RegExp(`\\b(?:${USOS})-(?:white|black)(?:\\/\\d+)?\\b`, "g");

/**
 * Linhas de `src/styles.css` com cor crua fora de definição de token e de
 * comentário. Parte pura: recebe o conteúdo.
 */
export function corCruaNoCss(css: string): string[] {
  const out: string[] = [];
  let emComentario = false;
  css.split("\n").forEach((linha, i) => {
    const bruta = linha;
    if (emComentario) {
      if (bruta.includes("*/")) emComentario = false;
      return;
    }
    if (bruta.trimStart().startsWith("/*")) {
      if (!bruta.includes("*/")) emComentario = true;
      return;
    }
    // Comentário no fim da linha: o que vem depois de /* não conta.
    const semComentario = bruta.split("/*")[0] ?? "";
    if (!COR_CRUA.test(semComentario)) return;
    // Definição de token (`--nome: valor`) é exatamente o lugar certo da cor.
    if (/^\s*--[\w-]+\s*:/.test(semComentario)) return;
    out.push(`styles.css:${i + 1}: ${semComentario.trim()}`);
  });
  return out;
}

// Pastas de código de TERCEIROS copiado verbatim: não são nossas telas e não podem ser
// editadas à mão (quem atualiza baixa de novo da registry do autor). As cores cruas delas
// são do kit, não do app — contá-las só esconderia as nossas. Fase 7, 15/12.
const VERBATIM = ["liquid-glass"];

function arquivos(dir = RAIZ): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (VERBATIM.includes(nome) && statSync(caminho).isDirectory()) continue;
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(relative(RAIZ, caminho));
  }
  return out.sort();
}

/** Arquivo -> quantas classes de cor arbitrária ele tem. */
export function contar(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const txt = ler(rel);
    const n = (txt.match(CLASSE_ARBITRARIA) || []).length + (txt.match(BRANCO_PRETO) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

export function pioras(agora: Record<string, number>, antes: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [arq, n] of Object.entries(agora)) {
    const a = antes[arq];
    if (a === undefined) out.push(`${arq}: arquivo novo com ${n} classe(s) de cor sem token`);
    else if (n > a) out.push(`${arq}: ${a} -> ${n} classe(s) de cor sem token`);
  }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const css = readFileSync(join(RAIZ, "styles.css"), "utf8");
  const cruasNoCss = corCruaNoCss(css);
  const agora = contar();
  const total = Object.values(agora).reduce((s, n) => s + n, 0);

  if (args.includes("--gravar")) {
    await Bun.write(
      ARQUIVO_CATRACA,
      JSON.stringify(
        {
          nota: "Catraca: classe de cor arbitrária (bg-[#...]) E branco/preto nomeado (text-white, bg-white/5, bg-black/40) por arquivo. Pode cair, nunca subir. Branco sobre FOTO vira text-texto-sobre-midia (igual nos dois temas); branco sobre SUPERFÍCIE vira text-texto-principal (escurece no claro). Os dois valem #fff no escuro, então o app escuro não muda.",
          total,
          porArquivo: agora,
        },
        null,
        2,
      ) + "\n",
    );
    console.log(`gravado: ${total} classe(s) de cor sem token em ${Object.keys(agora).length} arquivo(s)`);
  } else if (args.includes("--conferir")) {
    if (cruasNoCss.length) {
      console.error(`styles.css tem ${cruasNoCss.length} cor(es) crua(s) fora de definição de token:`);
      for (const l of cruasNoCss) console.error(`  ${l}`);
      console.error("\nDefina um token (`--nome: #hex`) e use `var(--nome)` na regra.");
      process.exit(1);
    }
    const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { total: number; porArquivo: Record<string, number> };
    const ruins = pioras(agora, antes.porArquivo);
    if (ruins.length) {
      console.error(`PIOROU em ${ruins.length} arquivo(s):`);
      for (const r of ruins) console.error(`  ${r}`);
      console.error("\nCor nova usa token: `bg-[var(--destaque)]` ou a classe do tema (ver src/styles.css).");
      process.exit(1);
    }
    const melhorou = antes.total - total;
    console.log(
      melhorou > 0
        ? `OK: styles.css limpo; ${total} classe(s) de cor sem token (${melhorou} menos que a catraca — regrave com --gravar)`
        : `OK: styles.css limpo; ${total} classe(s) de cor sem token, nenhuma nova`,
    );
  } else {
    if (cruasNoCss.length) for (const l of cruasNoCss) console.log(l);
    for (const [arq, n] of Object.entries(agora).sort((a, b) => b[1] - a[1]).slice(0, 15))
      console.log(`${String(n).padStart(3)}  ${arq}`);
    console.log(`\nstyles.css: ${cruasNoCss.length} cor(es) crua(s) | classes sem token: ${total}`);
  }
}
