import { test, expect } from "bun:test";
// Toda rota exata tratada em api.ts precisa estar em `supportedPaths`; senão o servidor responde 404 antes
// de chegar nela (caso "Histórico" do painel de NPC, 31/12). Uso: bun test scripts/rotas-na-lista.test.ts
import { readFileSync } from "node:fs";

const fonte = readFileSync(new URL("../backend/src/routes/api.ts", import.meta.url), "utf8");

test("rotas /api/admin/npc/* tratadas estão todas na lista de rotas aceitas", () => {
  const ini = fonte.indexOf("const supportedPaths");
  const lista = fonte.slice(ini, fonte.indexOf("]);", ini));
  const aceitas = new Set([...lista.matchAll(/"(\/api\/[^"]+)"/g)].map((m) => m[1]));
  const tratadas = [...fonte.matchAll(/url\.pathname === "(\/api\/admin\/npc\/[^"]+)"/g)].map((m) => m[1]!);
  expect(tratadas.length).toBeGreaterThan(0);
  expect(tratadas.filter((r) => !aceitas.has(r))).toEqual([]);
});
