// Janela temporária do Wrapped 2026 (pedido do dono, 23/12/2026): de 23/12 até
// segunda, 28/12, às 21:00 de Brasília. O que estes testes travam é o LIMITE —
// 21:00:00 em ponto já está fechado — porque é o mesmo módulo que a tela usa
// pra mostrar o interruptor e o servidor usa pra aceitar o envio: esconder e
// recusar nunca podem discordar.
import { expect, test } from "bun:test";
import {
  CATEGORIA_WRAPPED_2026,
  ERRO_JANELA_WRAPPED_2026,
  WRAPPED_2026_FIM_MS,
  janelaWrapped2026Aberta,
  rotuloPrazoWrapped2026,
} from "../src/lib/gestao/wrapped2026";

const FIM = Date.parse("2026-12-28T21:00:00-03:00");

test("o prazo é segunda 28/12/2026 às 21:00 de Brasília (= 29/12 00:00 UTC)", () => {
  expect(WRAPPED_2026_FIM_MS).toBe(FIM);
  expect(new Date(FIM).toISOString()).toBe("2026-12-29T00:00:00.000Z");
});

test("20:59:59 ainda entra; 21:00:00 em ponto já está fechado", () => {
  expect(janelaWrapped2026Aberta(FIM - 1000)).toBe(true);
  expect(janelaWrapped2026Aberta(FIM)).toBe(false);
  expect(janelaWrapped2026Aberta(FIM + 1)).toBe(false);
});

test("a categoria é Performance e os textos fixos existem", () => {
  expect(CATEGORIA_WRAPPED_2026).toBe("Performance");
  expect(rotuloPrazoWrapped2026()).toContain("28/12");
  expect(ERRO_JANELA_WRAPPED_2026).toContain("21:00");
});
