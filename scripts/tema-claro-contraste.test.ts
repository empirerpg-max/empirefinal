// Paleta clara (fase 5, Task 1): os tokens de base existem e todo par texto/fundo passa AA.
// Lê src/styles.css como texto; nada de navegador.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const CSS = readFileSync(new URL("../src/styles.css", import.meta.url).pathname, "utf8");

function bloco(seletor: string): Record<string, string> {
  const ini = CSS.indexOf(`\n${seletor} {`);
  if (ini < 0) return {};
  const fim = CSS.indexOf("\n}", ini);
  const corpo = CSS.slice(ini, fim).replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Record<string, string> = {};
  for (const m of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
export const temaClaro = () => bloco(".tema-claro");
export const raiz = () => bloco(":root");

type Rgb = [number, number, number];
export function rgb(valor: string): Rgb {
  const v = valor.trim();
  const h = /^#([0-9a-f]{6})$/i.exec(v);
  if (!h) throw new Error(`cor opaca em #rrggbb esperada, veio: ${v}`);
  const n = parseInt(h[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: Rgb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
/** Contraste WCAG entre duas cores opacas `#rrggbb`. */
export function contraste(a: string, b: string): number {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const FUNDOS = ["--background", "--card", "--superficie-1", "--superficie-2"];
export const PARES_DE_CONTRASTE: Array<[string, string]> = [
  ...FUNDOS.map((f): [string, string] => ["--foreground", f]),
  ...FUNDOS.map((f): [string, string] => ["--texto-secundario", f]),
  ...["--background", "--card", "--superficie-1"].map((f): [string, string] => ["--destaque", f]),
  ...["--alta", "--queda", "--ouro", "--ao-vivo"].map((t): [string, string] => [t, "--background"]),
];

describe("paleta clara", () => {
  test("a paleta clara tem todos os tokens de base", () => {
    for (const t of ["--background", "--foreground", "--card", "--card-foreground", "--popover", "--popover-foreground", "--muted", "--muted-foreground", "--secondary", "--secondary-foreground", "--border", "--input", "--ring", "--surface", "--surface-2"])
      expect(temaClaro()).toHaveProperty(t);
  });
  test("os valores são os decididos pelo dono (violeta frio)", () => {
    const c = temaClaro();
    expect(c["--background"]).toBe("#f6f5fc");
    for (const t of ["--card", "--popover", "--folha"]) expect(c[t]).toBe("#ffffff");
    for (const t of ["--superficie-1", "--surface"]) expect(c[t]).toBe("#f1eff9");
    for (const t of ["--superficie-2", "--muted", "--secondary"]) expect(c[t]).toBe("#e7e3f3");
    expect(c["--foreground"]).toBe("#16131f");
    for (const t of ["--texto-secundario", "--muted-foreground"]) expect(c[t]).toBe("#565068");
    for (const t of ["--linha", "--border", "--input"]) expect(c[t]).toBe("rgba(36, 22, 78, 0.13)");
    for (const t of ["--destaque", "--ring"]) expect(c[t]).toBe("#6c4ce8");
    expect([c["--alta"], c["--queda"], c["--ouro"], c["--ao-vivo"]]).toEqual(["#087a54", "#d1323a", "#92400e", "#d61f35"]);
  });
  test("todo par de texto sobre fundo passa AA (4,5:1)", () => {
    const c = temaClaro();
    for (const [texto, fundo] of PARES_DE_CONTRASTE) {
      expect(c[texto], texto).toBeDefined();
      expect(c[fundo], fundo).toBeDefined();
      expect(contraste(c[texto]!, c[fundo]!), `${texto} sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("o que fica sobre foto NÃO muda entre escuro e claro", () => {
    for (const t of ["--texto-sobre-midia", "--texto-sobre-midia-suave", "--veu-midia", "--vidro-acoes", "--vidro-acoes-linha", "--vidro-selo"]) {
      expect(raiz()[t], t).toBeDefined();
      expect(temaClaro()[t], t).toBe(raiz()[t]);
    }
  });
  test("o contraste mede de verdade (cinza claro sobre branco reprova)", () => {
    expect(contraste("#ffffff", "#000000")).toBeCloseTo(21, 1);
    expect(contraste("#cccccc", "#ffffff")).toBeLessThan(4.5);
  });
});
