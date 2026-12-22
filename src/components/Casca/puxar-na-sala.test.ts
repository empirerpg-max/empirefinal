import { describe, expect, test } from "bun:test";
import { puxarLigado } from "../../lib/casca/abas";

describe("puxar para atualizar na sala da TV", () => {
  test("desligado em /tv com sala aberta", () => {
    expect(puxarLigado("/tv", { sala: "ao-vivo" })).toBe(false);
  });
  test("ligado em /tv sem sala (menu da TV)", () => {
    expect(puxarLigado("/tv", {})).toBe(true);
  });
  test("ligado nas outras telas", () => {
    expect(puxarLigado("/", {})).toBe(true);
    expect(puxarLigado("/social", { sala: "x" })).toBe(true);
  });
});
