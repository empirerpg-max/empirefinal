import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ALTURA_FILEIRA_PX } from "../src/lib/casca/abas";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("casca: altura da fileira de seção", () => {
  test("66 px (14 em cima + alvo de 44 + folga)", () => expect(ALTURA_FILEIRA_PX).toBe(66));
  test("FileiraSecao usa a constante (sem altura fixa no className)", () => {
    const src = ler("src/components/Casca/FileiraSecao.tsx");
    expect(src).toContain("height: ALTURA_FILEIRA_PX");
    expect(src).not.toMatch(/className="[^"]*\bh-(\[\d+px\]|14)\b[^"]*pt-3/);
  });
  test("a TV do Beta começa embaixo da fileira (mesma constante)", () => {
    const src = ler("src/routes/tv.tsx");
    expect(src).toContain("${ALTURA_FILEIRA_PX}px");
    expect(src).not.toContain('" + 3.5rem"');
  });
});
