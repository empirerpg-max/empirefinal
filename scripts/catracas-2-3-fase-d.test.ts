// Testes das duas catracas novas da Task 13 (pendências da Entrega 2+3): a do
// `replace: true` com camada aberta e a de cor sem token.
import { describe, expect, test } from "bun:test";
import * as RC from "./replace-com-camada";
import * as CT from "./cor-sem-token";

describe("catraca do replace: true com camada", () => {
  test("conta só arquivo que mexe com camada", () => {
    const fake: Record<string, string> = {
      "a.tsx": "useHistoryOverlay();\nnavigate({ replace: true });",
      "b.tsx": "navigate({ replace: true });", // sem camada: não conta
      "c.tsx": "history.pushState({}, '');\nnavigate({ replace: true });\nnavigate({ replace: true });",
    };
    expect(RC.contar((rel) => fake[rel]!, Object.keys(fake))).toEqual({ "a.tsx": 1, "c.tsx": 2 });
  });

  test("subir reprova, cair não", () => {
    expect(RC.pioras({ "a.tsx": 2 }, { "a.tsx": 1 })).toHaveLength(1);
    expect(RC.pioras({ "a.tsx": 1 }, { "a.tsx": 2 })).toHaveLength(0);
    expect(RC.pioras({ "novo.tsx": 1 }, {})).toHaveLength(1);
  });

  test("a catraca gravada bate com o código de hoje", async () => {
    const antes = (await Bun.file(RC.ARQUIVO_CATRACA).json()) as { porArquivo: Record<string, number> };
    expect(RC.pioras(RC.contar(), antes.porArquivo)).toEqual([]);
  });
});

describe("cor sem token", () => {
  test("definição de token e comentário não contam; regra com cor crua conta", () => {
    const css = [
      ":root {",
      "  --destaque: #957af8;",
      "  /* roxo da marca #957AF8 */",
      "}",
      ".x { color: #ff0000; }",
      ".y { background: var(--destaque); }",
      ".z { box-shadow: 0 0 0 rgba(0,0,0,.5); }",
    ].join("\n");
    const achados = CT.corCruaNoCss(css);
    expect(achados).toHaveLength(2);
    expect(achados[0]).toContain("color: #ff0000");
    expect(achados[1]).toContain("rgba(");
  });

  test("comentário de várias linhas não conta", () => {
    const css = ["/*", " * fúcsia #d946ef, texto #f0abfc", " */", ".a { color: var(--x); }"].join("\n");
    expect(CT.corCruaNoCss(css)).toEqual([]);
  });

  test("styles.css de hoje está limpo (checagem dura)", async () => {
    const css = await Bun.file(new URL("../src/styles.css", import.meta.url).pathname).text();
    expect(CT.corCruaNoCss(css)).toEqual([]);
  });

  test("classe arbitrária do Tailwind: conta por arquivo, catraca bate", async () => {
    const fake = { "a.tsx": 'className="bg-[#957af8] text-[#fff]"', "b.tsx": 'className="bg-destaque"' };
    expect(CT.contar((rel) => (fake as Record<string, string>)[rel]!, Object.keys(fake))).toEqual({ "a.tsx": 2 });
    const antes = (await Bun.file(CT.ARQUIVO_CATRACA).json()) as { porArquivo: Record<string, number> };
    expect(CT.pioras(CT.contar(), antes.porArquivo)).toEqual([]);
  });
});
