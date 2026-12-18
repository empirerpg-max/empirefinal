// Catraca da tinta do "Pra fazer hoje" (17/12), sem navegador.
//
// O problema que ela guarda: no `ListaPraFazer` o anel é a cor do item a 13% (`${cor}22`) e o ícone
// é a MESMA cor. Isso só funciona sobre superfície escura; sobre a clara o tingido fica quase tão
// claro quanto a cor e o ícone some — medido em 17/12 pela auditoria de não-texto: âmbar 1,73:1,
// esmeralda 1,99:1, céu 2,16:1, violeta 2,54:1, rosa 2,66:1, quando borda e ícone pedem 3:1.
//
// Item NOVO nasce com uma cor escrita à mão em praFazer.ts. Sem esta catraca, uma cor nova volta a
// sumir no claro e ninguém fica sabendo até alguém abrir a tela no celular — foi assim que o dono
// achou a folha Info. Aqui o custo é 0 s: a conta de contraste é aritmética, não precisa de tela.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TINTA_PRA_FAZER, tintaDe } from "../src/components/Inicio/ListaPraFazer";

const RAIZ = join(import.meta.dir, "..", "src");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const CSS = ler("styles.css");

/** Todas as cores que os itens usam hoje, lidas do próprio praFazer.ts. */
function coresDosItens(): string[] {
  const src = ler("lib/inicio/praFazer.ts");
  const achadas = src.match(/cor: [^,\n]*/g) ?? [];
  const hexes = new Set<string>();
  for (const a of achadas) for (const h of a.match(/#[0-9a-fA-F]{6}/g) ?? []) hexes.add(h.toLowerCase());
  return [...hexes];
}

/** O valor de um token dentro de um bloco do styles.css. */
function valorNoBloco(bloco: "escuro" | "claro", token: string): string | null {
  const i = bloco === "claro" ? CSS.indexOf("\n.tema-claro {") : CSS.indexOf("\n:root {");
  const fim = CSS.indexOf("\n}", i);
  const trecho = CSS.slice(i, fim);
  return trecho.match(new RegExp(`--${token}:\\s*([^;]+);`))?.[1].trim() ?? null;
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : Math.pow((c / 255 + 0.055) / 1.055, 2.4));
const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
function contraste(a: number[], b: number[]): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** O anel: a cor do item a 13% (o `22` do style) sobre a superfície dada. */
const anel = (cor: string, fundo: number[]) => rgb(cor).map((c, i) => Math.round(c * (0x22 / 255) + fundo[i] * (1 - 0x22 / 255)));

describe("tinta do Pra fazer hoje", () => {
  test("toda cor de item tem tinta (item novo sem tinta reprova aqui)", () => {
    const semTinta = coresDosItens().filter((c) => !TINTA_PRA_FAZER[c]);
    expect(semTinta).toEqual([]);
  });

  test("no ESCURO a tinta é a cor de hoje, letra por letra (o escuro não muda)", () => {
    for (const [cor, ref] of Object.entries(TINTA_PRA_FAZER)) {
      const token = ref.replace("var(--", "").replace(")", "");
      expect({ [cor]: valorNoBloco("escuro", token)?.toLowerCase() }).toEqual({ [cor]: cor });
    }
  });

  test("no CLARO toda tinta passa de 3:1 contra o anel (WCAG 1.4.11)", () => {
    const SUP1 = rgb(valorNoBloco("claro", "superficie-1")!);
    for (const [cor, ref] of Object.entries(TINTA_PRA_FAZER)) {
      const token = ref.replace("var(--", "").replace(")", "");
      const tinta = valorNoBloco("claro", token);
      expect({ [cor]: typeof tinta }).toEqual({ [cor]: "string" });
      const cr = contraste(rgb(tinta!), anel(cor, SUP1));
      expect({ [cor]: cr >= 3, medido: Number(cr.toFixed(2)) >= 3 }).toEqual({ [cor]: true, medido: true });
    }
  });

  test("cor sem tinta cai na própria cor, nunca em undefined", () => {
    expect(tintaDe("#123456")).toBe("#123456");
    expect(tintaDe("#F59E0B")).toBe("var(--tinta-pf-ambar)");
  });
});
