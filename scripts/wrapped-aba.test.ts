// A aba Wrapped é só do admin até a edição ser liberada (pedido do dono, 24/12).
//
// Uso: bun test scripts/wrapped-aba.test.ts
import { expect, test } from "bun:test";
import { abaWrappedVisivel, wrappedLiberado } from "../src/lib/wrapped";

test("antes da liberação só o admin encontra a aba", () => {
  expect(abaWrappedVisivel(false, false)).toBe(false);
  expect(abaWrappedVisivel(true, false)).toBe(true);
  expect(abaWrappedVisivel(false, true)).toBe(true);
});

test("rota fora do ar não abre a aba, e a próxima visita pergunta de novo", async () => {
  const antes = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response("{}", { status: 503 })) as never;
    expect(await wrappedLiberado(2026)).toBe(false);
    globalThis.fetch = (async () => Response.json({ success: true, liberada: true, categorias: [] })) as never;
    expect(await wrappedLiberado(2026)).toBe(true);
  } finally {
    globalThis.fetch = antes;
  }
});

test("as duas versões do app têm a entrada, e com a mesma regra", async () => {
  for (const tela of ["EmpirePlay/TabNav.tsx", "Catalogo/beta/CatalogoBeta.tsx"]) {
    const codigo = await Bun.file(new URL(`../src/components/${tela}`, import.meta.url)).text();
    expect(codigo).toContain('"/empire-play/wrapped"');
    expect(codigo).toContain("useAbaWrapped()");
  }
});
