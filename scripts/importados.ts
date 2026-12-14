// Resolvedor de imports do projeto: quem importa quem, resolvido de verdade.
//
// Nasceu na fase 6 (limpeza). Um `grep` por nome de arquivo não serve de prova para
// apagar: nomes curtos batem em qualquer lugar e nomes de componente aparecem em texto,
// comentário e roteiro. Aqui os imports são resolvidos como o empacotador faz — `@/…`,
// caminho relativo, as extensões implícitas e `import()` dinâmico (que é como TODO o
// Beta é carregado).
//
// Usado por `scripts/morto-de-verdade.test.ts` (catraca do arquivo morto) e por
// `scripts/original-intocado.test.ts` (para entender arquivo apagado).
import { execSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const RAIZ = join(import.meta.dir, "..");

/**
 * As ENTRADAS do TanStack Start. Ninguém as importa — o framework as acha por convenção,
 * e por isso elas apareceriam como mortas em qualquer varredura de imports.
 */
export const PERMITIDOS = ["src/client.tsx", "src/server.ts"];

/** As extensões que um import pode omitir, na ordem em que o empacotador tenta. */
const EXTENSOES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

/**
 * Pega `from "x"`, `import "x"` e `import("x")` — o último é o do `lazy()`.
 *
 * Casa também import escrito DENTRO de comentário. É de propósito: a catraca manda
 * apagar, então errar para o lado de "ainda tem quem use" não apaga nada por engano;
 * errar para o outro lado apagaria arquivo vivo. (Foi assim que
 * `integrations/supabase/client.server.ts` apareceu como morto só depois que o
 * resolvedor passou a ignorar o arquivo se importando a si mesmo: o único import dele
 * é o exemplo no próprio comentário.)
 */
const IMPORTES = /(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g;

function arquivosDoProjeto(): string[] {
  return execSync("find src backend/src -name '*.ts' -o -name '*.tsx'", { cwd: RAIZ, encoding: "utf8" })
    .trim()
    .split("\n")
    .filter(Boolean);
}

/** Resolve um alvo de import para um caminho do projeto, ou `null` se é pacote de fora. */
function resolver(alvo: string, deArquivo: string): string | null {
  let base: string;
  if (alvo.startsWith("@/")) base = join(RAIZ, "src", alvo.slice(2));
  else if (alvo.startsWith(".")) base = resolve(RAIZ, dirname(deArquivo), alvo);
  else return null;
  for (const ext of EXTENSOES) {
    const caminho = base + ext;
    if (existsSync(caminho) && statSync(caminho).isFile()) return caminho.slice(RAIZ.length + 1);
  }
  return null;
}

/** Todo arquivo do projeto que algum outro arquivo do projeto importa. */
function importados(): Set<string> {
  const vistos = new Set<string>();
  for (const arquivo of arquivosDoProjeto()) {
    const texto = readFileSync(join(RAIZ, arquivo), "utf8");
    for (const achado of texto.matchAll(IMPORTES)) {
      const alvo = resolver(achado[1], arquivo);
      if (alvo && alvo !== arquivo) vistos.add(alvo);
    }
  }
  return vistos;
}

/** `true` se algum arquivo do projeto importa este caminho (relativo à raiz). */
export function temImportador(caminho: string): boolean {
  return importados().has(caminho);
}

/**
 * Os arquivos de `src/` e `backend/src/` que NINGUÉM importa, em ordem alfabética.
 *
 * Ficam de fora: `*.test.ts(x)` (rodam pelo `bun test`, não por import), `*.d.ts`
 * (declarações, lidas pelo compilador) e `src/routes/` (o TanStack as roteia pelo nome
 * do arquivo). As entradas do framework saem por `PERMITIDOS`, não aqui.
 */
export function arquivosSemUso(): string[] {
  const vistos = importados();
  return arquivosDoProjeto()
    .filter((f) => !vistos.has(f))
    .filter((f) => !f.includes(".test.") && !f.endsWith(".d.ts") && !f.startsWith("src/routes/"))
    .sort();
}
