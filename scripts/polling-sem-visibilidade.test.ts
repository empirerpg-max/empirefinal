import { test, expect } from "bun:test";
// A catraca precisa MEDIR (mesmo motivo da catraca de leituras).
import { contar, pioras, ARQUIVO_CATRACA } from "./polling-sem-visibilidade.ts";

test("conta setInterval sem guarda e ignora arquivo que cuida da visibilidade", () => {
  const falso: Record<string, string> = {
    "components/A.tsx": `const t = setInterval(f, 1000); const u = setInterval(g, 50);`,
    "components/B.tsx": `if (document.visibilityState === "visible") setInterval(f, 1000);`,
    "components/C.tsx": `return agendarVisivel({ aoRodar: f, ms: 1000 });`,
    "components/D.tsx": `const t = setTimeout(f, 1000);`,
  };
  const agora = contar((rel) => falso[rel] ?? "", Object.keys(falso));
  expect(agora["components/A.tsx"]).toBe(2);
  expect(agora["components/B.tsx"]).toBeUndefined();
  expect(agora["components/C.tsx"]).toBeUndefined();
  expect(agora["components/D.tsx"]).toBeUndefined();
});

test("reprova intervalo novo e arquivo novo; aprova quando cai", () => {
  const antes = { "components/A.tsx": 1 };
  expect(pioras({ "components/A.tsx": 2 }, antes)).toEqual([
    "components/A.tsx: 1 -> 2 setInterval sem guarda de visibilidade",
  ]);
  expect(pioras({ "components/Z.tsx": 1 }, antes)).toEqual([
    "components/Z.tsx: arquivo novo com 1 setInterval sem guarda de visibilidade",
  ]);
  expect(pioras({}, antes)).toEqual([]);
});

test("a catraca de verdade bate com o arquivo gravado", async () => {
  const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { porArquivo: Record<string, number> };
  expect(pioras(contar(), antes.porArquivo)).toEqual([]);
});
