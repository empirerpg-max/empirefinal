import { describe, expect, test } from "bun:test";
import { etiquetaCartao } from "./cartao";

describe("etiquetaCartao: mostra a posição atual (pedido do dono, 06/12)", () => {
  test("posição 1 vence tudo", () => {
    expect(etiquetaCartao(1, "NEW")).toEqual({ texto: "Nº 1", cor: "dourada" });
    expect(etiquetaCartao(1, "↓")).toEqual({ texto: "Nº 1", cor: "dourada" });
  });
  test("estreia mostra a posição e o selo", () => expect(etiquetaCartao(7, "NEW")).toEqual({ texto: "Nº 7 · Estreia", cor: "verde" }));
  test("subiu, caiu ou manteve: só a posição, nunca 'Caiu'", () => {
    for (const st of ["+3", "↑", "-2", "↓", "=", "0"]) expect(etiquetaCartao(5, st)).toEqual({ texto: "Nº 5", cor: "azul" });
  });
});
