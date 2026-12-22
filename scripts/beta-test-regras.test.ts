import { test, expect } from "bun:test";
// Regras puras da versão do Beta test. Uso: bun test scripts/beta-test-regras.test.ts
import {
  estadoBeta,
  lerConfigBeta,
  CONFIG_BETA_PADRAO,
  MOTIVOS_VOLTA,
  ROTULO_MOTIVO,
  mostrarBoasVindas,
  acoesBoasVindas,
  segurarPopupsDiarios,
  ESPERA_MAX_POPUPS_MS,
  type EstadoBeta,
} from "../src/lib/beta/regras";

const linhas: [any, boolean, boolean, any, boolean, boolean, string][] = [
  ["desligado", false, false, null, false, false, "anterior"],
  ["desligado", false, true, "beta", false, false, "anterior"],
  ["desligado", true, false, null, true, true, "anterior"],
  ["desligado", true, false, "beta", true, true, "beta"],
  ["convidados", false, false, "beta", false, false, "anterior"],
  ["convidados", false, true, null, true, true, "beta"],
  ["convidados", false, true, "anterior", true, true, "anterior"],
  ["todos", false, false, null, true, true, "beta"],
  ["todos", false, false, "anterior", true, true, "anterior"],
  ["obrigatorio", false, false, "anterior", true, false, "beta"],
  ["obrigatorio", true, false, "anterior", true, false, "beta"],
].map(([modo, admin, convidado, escolha, v, b, ver]) => [modo, admin, convidado, escolha, v, b, ver] as any);

test.each(linhas)("estadoBeta modo=%s admin=%s convidado=%s escolha=%s", (modo, admin, convidado, escolha, podeVer, podeVoltar, versao) => {
  expect(estadoBeta({ modo, admin, convidado, escolha })).toEqual({ podeVer, podeVoltar, versao } as any);
});

test("lerConfigBeta aceita só config válida", () => {
  expect(lerConfigBeta(null)).toEqual(CONFIG_BETA_PADRAO);
  expect(lerConfigBeta("x")).toEqual(CONFIG_BETA_PADRAO);
  expect(lerConfigBeta('{"modo":"zzz"}')).toEqual(CONFIG_BETA_PADRAO);
  expect(lerConfigBeta('{"modo":"todos","convidados":["a","a",""," b ",3]}')).toEqual({ modo: "todos", convidados: ["a", "b"] });
  expect(lerConfigBeta('{"modo":"todos"}')).toEqual({ modo: "todos", convidados: [] });
  const muitos = JSON.stringify({ modo: "convidados", convidados: Array.from({ length: 600 }, (_, i) => "j" + i) });
  expect(lerConfigBeta(muitos).convidados.length).toBe(500);
});

test("motivos têm rótulo", () => {
  expect(MOTIVOS_VOLTA.map((m) => ROTULO_MOTIVO[m])).toEqual(["Não achei uma função", "Algo quebrou", "Ficou lento", "Prefiro o visual antigo", "Outro"]);
});

const baseBV = { modo: "todos", podeVer: true, podeVoltar: true, versao: "beta", boasVindasVistas: false } as EstadoBeta;
test("mostrarBoasVindas: só no Beta, com o estado do servidor e sem ter visto", () => {
  expect(mostrarBoasVindas(baseBV, true)).toBe(true);
  expect(mostrarBoasVindas(baseBV, false)).toBe(false); // estado ainda do aparelho
  expect(mostrarBoasVindas({ ...baseBV, boasVindasVistas: true }, true)).toBe(false);
  expect(mostrarBoasVindas({ ...baseBV, versao: "anterior" }, true)).toBe(false);
});
test("acoesBoasVindas: \"anterior\" só com podeVoltar e fora da revisão", () => {
  expect(acoesBoasVindas(baseBV, false)).toEqual(["tutorial", "comecar", "anterior"]);
  expect(acoesBoasVindas({ ...baseBV, modo: "obrigatorio", podeVoltar: false }, false)).toEqual(["tutorial", "comecar"]);
  expect(acoesBoasVindas(baseBV, true)).toEqual(["tutorial", "comecar"]);
});

test("segurarPopupsDiarios: nunca junto com as boas-vindas; quem nunca viu o Beta não espera; espera tem teto", () => {
  const nunca = { modo: "desligado", podeVer: false, podeVoltar: false, versao: "anterior", boasVindasVistas: true } as EstadoBeta;
  const anteriorQueVe = { ...baseBV, versao: "anterior", boasVindasVistas: true } as EstadoBeta;
  const livre = { confirmando: false, esperaEsgotada: false, boasVindasNaTela: false, boasVindasPendente: false };
  // Nunca elegível: nem com o estado do servidor pendente.
  expect(segurarPopupsDiarios({ ...livre, estado: nunca, confirmando: true })).toBe(false);
  // Aparelho diz que vê o Beta: espera o servidor, até o teto.
  expect(segurarPopupsDiarios({ ...livre, estado: anteriorQueVe, confirmando: true })).toBe(true);
  expect(segurarPopupsDiarios({ ...livre, estado: anteriorQueVe, confirmando: true, esperaEsgotada: true })).toBe(false);
  expect(segurarPopupsDiarios({ ...livre, estado: baseBV, confirmando: true, esperaEsgotada: true })).toBe(false);
  // Estado confirmado, versão anterior: nada segura.
  expect(segurarPopupsDiarios({ ...livre, estado: anteriorQueVe })).toBe(false);
  // Beta: segura com as boas-vindas na tela ou para abrir; não pela marca sozinha.
  expect(segurarPopupsDiarios({ ...livre, estado: baseBV, boasVindasNaTela: true })).toBe(true);
  expect(segurarPopupsDiarios({ ...livre, estado: baseBV, boasVindasPendente: true })).toBe(true);
  expect(segurarPopupsDiarios({ ...livre, estado: baseBV })).toBe(false);
  expect(ESPERA_MAX_POPUPS_MS).toBeLessThanOrEqual(1500);
});
