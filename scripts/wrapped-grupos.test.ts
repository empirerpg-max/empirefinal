// Os submenus do Wrapped: cada categoria mora em um grupo, e só em um.
// Uso: bun test scripts/wrapped-grupos.test.ts
import { expect, test } from "bun:test";
import { CATEGORIAS } from "../backend/src/services/wrapped/categorias";
import { LADOS, montarLado } from "../src/lib/wrappedGrupos";
import type { CategoriaWrapped } from "../src/lib/wrapped";

const comPodio = CATEGORIAS.map((c) => ({ ...c, recortes: [], podio: [{ pos: 1, rotulo: "TED", valor: 1, detalhe: null }] })) as unknown as CategoriaWrapped[];

test("toda categoria da apuração aparece em exatamente um grupo", () => {
  const nosGrupos = LADOS.flatMap((l) => l.grupos.flatMap((g) => g.ids));
  expect([...nosGrupos].sort()).toEqual(CATEGORIAS.map((c) => c.id).sort());
});

test("o lado A só tem o primeiro semestre, o B só o segundo, e o Geral nenhum", () => {
  const semestres = Object.fromEntries(LADOS.map((l) => [l.id, [...new Set(l.grupos.flatMap((g) => g.ids).map((id) => CATEGORIAS.find((c) => c.id === id)!.semestre))]]));
  expect(semestres).toEqual({ geral: [undefined], "lado-a": [1], "lado-b": [2] });
});

test("nenhum grupo é uma lista corrida", () => {
  for (const l of LADOS) for (const g of l.grupos) expect(g.ids.length).toBeLessThanOrEqual(8);
});

test("edição gravada antes da categoria existir: ela não aparece, e grupo vazio some", () => {
  const velha = comPodio.map((c) => (c.id === "parceria-do-ano" || c.id.startsWith("lado-a-") ? { ...c, podio: [] } : c));
  const geral = montarLado(LADOS[0]!, velha);
  expect(geral.flatMap((g) => g.categorias.map((c) => c.id))).not.toContain("parceria-do-ano");
  expect(geral[0]!.categorias[0]!.id).toBe("musica-do-ano");
  expect(montarLado(LADOS[1]!, velha)).toEqual([]);
});
