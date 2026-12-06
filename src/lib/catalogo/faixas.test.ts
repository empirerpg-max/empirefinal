import { test, expect } from "bun:test";
import { faixas } from "./faixas";

test("faixas: singular só para 1", () => {
  expect(faixas(1)).toBe("1 faixa");
  expect(faixas(0)).toBe("0 faixas");
  expect(faixas(12)).toBe("12 faixas");
});
