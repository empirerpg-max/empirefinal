// 09/12: excluir tópico mostrou "This promise was created by a request that has
// since ended..." — o pedido se juntou a uma leitura em andamento de outro
// pedido que já tinha terminado. Quem se junta precisa refazer, não falhar.
import { test, expect } from "bun:test";
import { aguardarCompartilhada, ehPromessaDeOutroPedido } from "../backend/src/services/promessaCompartilhada";

const ERRO_CF =
  "This promise was created by a request that has since ended, so it can never settle. With the handle_cross_request_promise_resolution compatibility flag, a promise can only settle in the request that created it, and settling it after that request ends is dropped.";

test("reconhece o erro do Workers", () => {
  expect(ehPromessaDeOutroPedido(new Error(ERRO_CF))).toBe(true);
  expect(ehPromessaDeOutroPedido(new Error("HTTP 500"))).toBe(false);
});

test("promessa morta com o pedido dono: refaz por conta própria", async () => {
  const r = await aguardarCompartilhada(Promise.reject(new Error(ERRO_CF)), async () => "refeito");
  expect(r).toBe("refeito");
});

test("outros erros continuam subindo; sucesso passa direto", async () => {
  await expect(aguardarCompartilhada(Promise.reject(new Error("quota")), async () => "x")).rejects.toThrow("quota");
  expect(await aguardarCompartilhada(Promise.resolve(1), async () => 2)).toBe(1);
});
