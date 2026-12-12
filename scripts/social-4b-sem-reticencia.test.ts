// Fase 4b, Task 4: zero reticência no Social do Beta. Nenhum arquivo de `src/components/Social/beta/` pode cortar texto
// com "…" (`truncate`, `text-ellipsis`, `line-clamp-`) nem esconder o excedente sem avisar (`overflow-hidden text-nowrap`).
// Texto que não cabe QUEBRA. A única exceção de comportamento (legenda do cartão `alta`, quatro linhas com corte limpo)
// não usa nenhuma dessas classes: é `max-height` + `overflow: hidden` medidos em `LegendaExpansivel`.
// A lista de exceções é VAZIA de propósito; acrescentar uma é decisão do dono.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PASTA = join(import.meta.dir, "..", "src", "components", "Social", "beta");
const EXCECOES: string[] = [];
const PROIBIDO = /\btruncate\b|\btext-ellipsis\b|\bline-clamp-|overflow-hidden\s+text-nowrap|text-overflow:\s*ellipsis/;

describe("Social do Beta sem reticência", () => {
  const arquivos = readdirSync(PASTA).filter((f) => /\.(tsx?|css)$/.test(f));
  test("há arquivos para conferir", () => {
    expect(arquivos.length).toBeGreaterThan(10);
  });
  for (const f of arquivos) {
    test(f, () => {
      if (EXCECOES.includes(f)) return;
      const achados = readFileSync(join(PASTA, f), "utf8")
        .split("\n")
        .map((l, i) => ({ l, n: i + 1 }))
        .filter(({ l }) => PROIBIDO.test(l))
        .map(({ l, n }) => `${f}:${n}: ${l.trim().slice(0, 100)}`);
      expect(achados).toEqual([]);
    });
  }
});
