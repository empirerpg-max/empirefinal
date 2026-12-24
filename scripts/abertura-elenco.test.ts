// O elenco são pessoas de verdade do jogo. Estas regras existem para que uma
// edição futura não troque um nome por engano nem quebre o que a peça mostra.
//
// Uso: bun test scripts/abertura-elenco.test.ts
import { test, expect } from "bun:test";
import { ELENCO, noElenco } from "../video/src/abertura/elenco";

test("o elenco tem 24 entradas, sem artista repetido", () => {
  expect(ELENCO.length).toBe(24);
  expect(new Set(ELENCO.map((e) => e.artista)).size).toBe(24);
});

test("nenhuma entrada tem artista ou obra em branco", () => {
  for (const e of ELENCO) {
    expect(e.artista.trim().length).toBeGreaterThan(0);
    expect(e.obra.trim().length).toBeGreaterThan(0);
  }
});

test("o artista nunca ficou dentro da obra", () => {
  // O catálogo guarda "Artista - Obra"; separar errado deixaria o nome na
  // obra, que é o bug que já voltou cinco vezes no app.
  for (const e of ELENCO) expect(e.obra).not.toContain(" - ");
});

test("os picos são posições de chart plausíveis", () => {
  for (const e of ELENCO) {
    expect(e.pico).toBeGreaterThanOrEqual(1);
    expect(e.pico).toBeLessThanOrEqual(100);
    expect(e.semanas).toBeGreaterThan(0);
  }
});

test("a volta do elenco não sai da lista, nem com índice negativo", () => {
  expect(noElenco(0)).toBe(ELENCO[0]);
  expect(noElenco(24)).toBe(ELENCO[0]);
  expect(noElenco(-1)).toBe(ELENCO[23]);
});
