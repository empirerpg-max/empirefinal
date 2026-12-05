import { describe, expect, test } from "bun:test";
import { movimentoDoSt } from "./movimento";

describe("movimentoDoSt", () => {
  test("NEW e vazio são estreia", () => {
    expect(movimentoDoSt("NEW")).toEqual({ tipo: "new", rotulo: "NEW" });
    expect(movimentoDoSt("new")).toEqual({ tipo: "new", rotulo: "NEW" });
    expect(movimentoDoSt("")).toEqual({ tipo: "new", rotulo: "NEW" });
    expect(movimentoDoSt(undefined)).toEqual({ tipo: "new", rotulo: "NEW" });
  });
  test("formatos do D1: setas sem número", () => {
    expect(movimentoDoSt("↑")).toEqual({ tipo: "up", rotulo: "▲" });
    expect(movimentoDoSt("↓")).toEqual({ tipo: "down", rotulo: "▼" });
    expect(movimentoDoSt("=")).toEqual({ tipo: "igual", rotulo: "=" });
  });
  test("formatos com número", () => {
    expect(movimentoDoSt("+3")).toEqual({ tipo: "up", n: 3, rotulo: "▲3" });
    expect(movimentoDoSt("-2")).toEqual({ tipo: "down", n: 2, rotulo: "▼2" });
    expect(movimentoDoSt("−2")).toEqual({ tipo: "down", n: 2, rotulo: "▼2" });
    expect(movimentoDoSt(" +10 ")).toEqual({ tipo: "up", n: 10, rotulo: "▲10" });
  });
  test("zero e desconhecido ficam iguais", () => {
    expect(movimentoDoSt("0")).toEqual({ tipo: "igual", rotulo: "=" });
    expect(movimentoDoSt("+0")).toEqual({ tipo: "igual", rotulo: "=" });
    expect(movimentoDoSt("???")).toEqual({ tipo: "igual", rotulo: "=" });
  });
});
