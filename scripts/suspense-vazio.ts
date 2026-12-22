#!/usr/bin/env bun
// Catraca do `Suspense` com fallback VAZIO (fase D, Task 12).
//
// O que ela pega: `<Suspense fallback={<main className="min-h-[50vh]" />}>` e
// parentes — caixa sem nada dentro enquanto o pedaço (`lazy`) da tela chega. Era
// o padrão de 8 telas do Beta e dava **miolo branco por ~1 s** (medido pelo
// `scripts/navegador/percepcao-d.mjs`: aos 700 ms o `<main>` não tinha nem
// esqueleto nem texto). Agora todas usam `EsqueletoTela`.
//
// Por que catraca E roteiro: o roteiro mede o que a pessoa vê, mas só nas telas
// que ele abre e só com servidor de pé (~2 min). Esta catraca é estática, roda em
// 1 s e pega a tela NOVA que ninguém pensou em pôr no roteiro. `fallback={null}`
// fica de fora: é escolha legítima para coisa que não ocupa espaço na tela
// (modal, portal) — o que esta catraca persegue é a CAIXA vazia.
//
// Pode cair, nunca subir. Depois de BAIXAR, regravar com `--gravar`.
//
// Uso: bun scripts/suspense-vazio.ts [--conferir|--gravar]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/suspense-vazio.json", import.meta.url).pathname;
// Só `<Suspense ... fallback={...}>`: `fallback` de `<SmartImg>` é ícone de imagem
// que falhou, outra coisa. E só vale como VAZIA a tag de DOM em minúscula que se
// fecha sozinha (`<main ... />`, `<div ... />`) — um componente em maiúscula
// (`<EsqueletoTela />`) desenha algo, e `fallback={null}` é escolha legítima para
// o que não ocupa espaço (modal, portal).
const CAIXA_VAZIA = /^<[a-z][\w-]*(?:\s[\s\S]*?)?\/>$/;

/** Fora comentário: um `<Suspense fallback={<main />}>` CITADO num comentário (como o
 *  desta própria catraca e o do EsqueletoTela) não é código e não pode contar. */
export function semComentarios(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

/** A expressão dentro de cada `fallback={...}` de `<Suspense>` no arquivo. */
export function fallbacksDeSuspense(texto: string): string[] {
  const src = semComentarios(texto);
  const out: string[] = [];
  for (const m of src.matchAll(/<Suspense\b/g)) {
    // `fallback=` do PRÓPRIO Suspense: até o `>` que fecha a tag de abertura.
    const resto = src.slice(m.index);
    const i = resto.indexOf("fallback={");
    if (i < 0) continue;
    // Não atravessar para outro Suspense/elemento: o `fallback` tem de vir antes do próximo `<`.
    const antes = resto.slice(0, i);
    if (antes.includes("<Suspense", 1)) continue;
    let j = i + "fallback={".length;
    let fundo = 1;
    for (; j < resto.length && fundo > 0; j++) {
      if (resto[j] === "{") fundo++;
      else if (resto[j] === "}") fundo--;
    }
    out.push(resto.slice(i + "fallback={".length, j - 1).trim());
  }
  return out;
}

/** Tira comentários de linha e aperta o espaço, para o teste olhar só a tag. */
function limpar(expr: string): string {
  return expr.replace(/^\s*\/\/.*$/gm, "").replace(/\s+/g, " ").trim();
}

function arquivos(dir = RAIZ): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx$/.test(nome) && !/\.test\.tsx$/.test(nome)) out.push(relative(RAIZ, caminho));
  }
  return out.sort();
}

/** Arquivo -> quantos `fallback` de caixa vazia ele tem. */
export function contar(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const n = fallbacksDeSuspense(ler(rel)).filter((f) => CAIXA_VAZIA.test(limpar(f))).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

export function pioras(agora: Record<string, number>, antes: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [arq, n] of Object.entries(agora)) {
    const a = antes[arq];
    if (a === undefined) out.push(`${arq}: arquivo novo com ${n} fallback de caixa vazia`);
    else if (n > a) out.push(`${arq}: ${a} -> ${n} fallback de caixa vazia`);
  }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const agora = contar();
  const total = Object.values(agora).reduce((s, n) => s + n, 0);
  if (args.includes("--gravar")) {
    await Bun.write(
      ARQUIVO_CATRACA,
      JSON.stringify({ nota: "Catraca da fase D (Task 12): Suspense com fallback de caixa VAZIA, por arquivo. Pode cair, nunca subir. Use EsqueletoTela (src/components/Casca/EsqueletoTela.tsx) em tela nova.", total, porArquivo: agora }, null, 2) + "\n",
    );
    console.log(`gravado: ${total} fallback(s) de caixa vazia em ${Object.keys(agora).length} arquivo(s)`);
  } else if (args.includes("--conferir")) {
    const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { total: number; porArquivo: Record<string, number> };
    const ruins = pioras(agora, antes.porArquivo);
    if (ruins.length) {
      console.error(`PIOROU em ${ruins.length} arquivo(s):`);
      for (const r of ruins) console.error(`  ${r}`);
      console.error("\nTela que espera o pedaço (`lazy`) mostra `EsqueletoTela` (src/components/Casca/EsqueletoTela.tsx), não caixa vazia.");
      process.exit(1);
    }
    const melhorou = antes.total - total;
    console.log(
      melhorou > 0
        ? `OK: ${total} fallback(s) de caixa vazia (${melhorou} menos que a catraca — regrave com --gravar)`
        : `OK: ${total} fallback(s) de caixa vazia, nenhum novo`,
    );
  } else {
    for (const [arq, n] of Object.entries(agora).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(3)}  ${arq}`);
    console.log(`\ntotal: ${total}`);
  }
}
