// Checagem estática: tela cheia que chega por `lazy` não pode esperar em branco.
//
// POR QUE EXISTE (09/12, relato do dono: "ao abrir um tópico do fórum ele demora MUITO pra carregar"): a página do
// lançamento é `lazy`, e o Fórum a envolvia num `<Suspense fallback={null}>`. Do toque até o pedaço de JavaScript
// chegar não havia NADA: a lista continuava na tela, como se o toque não tivesse pegado — e numa rede ruim isso são
// segundos. `fallback={null}` é escolha certa para o que não ocupa espaço (modal, portal), e por isso a catraca
// `suspense-vazio` não acusa; para uma TELA CHEIA é tela branca com outro nome.
//
// A regra: arquivo que carrega uma tela cheia (`fixed inset-0` na camada Z_TELA_CHEIA) por `lazy` não pode ter
// `fallback={null}` — tem de desenhar a casca da tela (ex.: EsqueletoLancamento, EsqueletoTela).
//
// Uso: scripts/rodar-testes-isolados.sh scripts/tela-cheia-sem-espera-branca.test.ts
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Z_TELA_CHEIA } from "../src/lib/player/sobreposicao";

const RAIZ = new URL("../src/", import.meta.url).pathname;

function arquivosTsx(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) saida.push(...arquivosTsx(caminho));
    else if (nome.endsWith(".tsx")) saida.push(caminho);
  }
  return saida;
}

/** Exceções, cada uma com o motivo escrito. Mudar esta lista é decisão do dono. */
const EXCECOES: Record<string, string> = {};

/** O arquivo desenha uma tela cheia do Beta? (`fixed inset-0` na camada Z_TELA_CHEIA.) */
export function ehTelaCheia(codigo: string): boolean {
  return codigo.includes("fixed inset-0") && codigo.includes(`z-[${Z_TELA_CHEIA}]`);
}

/** Módulos carregados por `lazy(() => import("..."))` neste arquivo. */
export function modulosLazy(codigo: string): string[] {
  return [...codigo.matchAll(/lazy\(\s*\(\)\s*=>\s*import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
}

export function temFallbackNulo(codigo: string): boolean {
  return /<Suspense[^>]*fallback=\{\s*null\s*\}/.test(codigo);
}

/** "@/components/X/Y" → caminho no disco; `null` quando não é um módulo do app. */
function arquivoDoModulo(especificador: string, arquivoAtual: string): string | null {
  const rel = especificador.startsWith("@/")
    ? join(RAIZ, especificador.slice(2))
    : especificador.startsWith(".")
      ? join(arquivoAtual, "..", especificador)
      : null;
  if (!rel) return null;
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    if (existsSync(rel + ext)) return rel + ext;
  }
  return existsSync(rel) ? rel : null;
}

describe("as peças da checagem medem o que dizem medir", () => {
  test("acha tela cheia e não confunde com modal", () => {
    expect(ehTelaCheia(`<section className="fixed inset-0 z-[${Z_TELA_CHEIA}] bg-background">`)).toBe(true);
    expect(ehTelaCheia(`<div className="fixed inset-0 z-[200] bg-black/60">`)).toBe(false);
  });
  test("acha o módulo do lazy", () => {
    expect(modulosLazy(`const P = lazy(() => import("@/components/X"));`)).toEqual(["@/components/X"]);
    expect(modulosLazy(`const P = lazy(() =>\n  import("./Y"),\n);`)).toEqual(["./Y"]);
  });
  test("acha fallback nulo e não confunde com esqueleto", () => {
    expect(temFallbackNulo(`<Suspense key={i} fallback={null}>`)).toBe(true);
    expect(temFallbackNulo(`<Suspense fallback={ null }>`)).toBe(true);
    expect(temFallbackNulo(`<Suspense fallback={<EsqueletoLancamento previa={p} />}>`)).toBe(false);
  });
});

test("nenhuma tela cheia carregada por lazy espera em branco", () => {
  const faltando: string[] = [];
  for (const arquivo of arquivosTsx(RAIZ)) {
    const rel = arquivo.slice(RAIZ.length);
    const codigo = readFileSync(arquivo, "utf8");
    if (!temFallbackNulo(codigo)) continue;
    const telasCheias = modulosLazy(codigo)
      .map((m) => arquivoDoModulo(m, arquivo))
      .filter((f): f is string => !!f && ehTelaCheia(readFileSync(f, "utf8")))
      .map((f) => f.slice(RAIZ.length));
    if (!telasCheias.length) continue;
    if (EXCECOES[rel]) continue;
    faltando.push(`${rel}: fallback={null} para tela cheia (${telasCheias.join(", ")}) — desenhe a casca da tela`);
  }
  expect(faltando).toEqual([]);
});
