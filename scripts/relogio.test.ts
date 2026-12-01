import { test, expect } from "bun:test";
import { registrarDataServidor, agoraServidor, zerarRelogio } from "../src/lib/relogio";

test("usa a diferença do cabeçalho Date", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 1, 18, 0, 0); // relógio do celular 3 h adiantado
  registrarDataServidor("Tue, 01 Dec 2026 15:00:00 GMT", local);
  expect(agoraServidor(local + 5000)).toBe(Date.UTC(2026, 11, 1, 15, 0, 5));
});

test("cabeçalho inválido não muda nada", () => {
  zerarRelogio();
  registrarDataServidor("ontem", 1000);
  expect(agoraServidor(1000)).toBe(1000);
  registrarDataServidor(null, 1000);
  expect(agoraServidor(1000)).toBe(1000);
});
