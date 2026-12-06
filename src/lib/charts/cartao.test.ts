import { describe, expect, test } from "bun:test";
import { etiquetaCartao } from "./cartao";

describe("etiquetaCartao", () => {
  test("posição 1 vence tudo", () => {
    expect(etiquetaCartao(1, "NEW")).toEqual({ texto: "Nº 1", cor: "dourada" });
    expect(etiquetaCartao(1, "↓")).toEqual({ texto: "Nº 1", cor: "dourada" });
  });
  test("estreia", () => expect(etiquetaCartao(7, "NEW")).toEqual({ texto: "Estreia", cor: "verde" }));
  test("subiu com e sem número", () => {
    expect(etiquetaCartao(5, "+3")).toEqual({ texto: "Subiu 3", cor: "azul" });
    expect(etiquetaCartao(5, "↑")).toEqual({ texto: "Subiu", cor: "azul" });
  });
  test("caiu com e sem número", () => {
    expect(etiquetaCartao(5, "-2")).toEqual({ texto: "Caiu 2", cor: "neutra" });
    expect(etiquetaCartao(5, "↓")).toEqual({ texto: "Caiu", cor: "neutra" });
  });
  test("mantém", () => {
    expect(etiquetaCartao(5, "=")).toEqual({ texto: "Mantém a posição", cor: "neutra" });
    expect(etiquetaCartao(5, "0")).toEqual({ texto: "Mantém a posição", cor: "neutra" });
  });
});
