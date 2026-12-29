// Janela temporária do Wrapped 2026 (pedido do dono, 23/12/2026): de 23/12 até
// terça, 29/12, às 10:00 de Brasília (era 28/12 às 21:00; o dono estendeu na noite
// do dia 28). O que estes testes travam é o LIMITE —
// 10:00:00 em ponto já está fechado — porque é o mesmo módulo que a tela usa
// pra mostrar o interruptor e o servidor usa pra aceitar o envio: esconder e
// recusar nunca podem discordar.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  AVISO_PRAZO_VENCIDO_WRAPPED_2026,
  CATEGORIA_WRAPPED_2026,
  ERRO_JANELA_WRAPPED_2026,
  WRAPPED_2026_FIM_MS,
  janelaWrapped2026Aberta,
  rotuloPrazoWrapped2026,
} from "../src/lib/gestao/wrapped2026";

const FIM = Date.parse("2026-12-29T10:00:00-03:00");

test("o prazo é terça 29/12/2026 às 10:00 de Brasília (= 13:00 UTC)", () => {
  expect(WRAPPED_2026_FIM_MS).toBe(FIM);
  expect(new Date(FIM).toISOString()).toBe("2026-12-29T13:00:00.000Z");
});

test("09:59:59 ainda entra; 10:00:00 em ponto já está fechado", () => {
  expect(janelaWrapped2026Aberta(FIM - 1000)).toBe(true);
  expect(janelaWrapped2026Aberta(FIM)).toBe(false);
  expect(janelaWrapped2026Aberta(FIM + 1)).toBe(false);
});

test("a categoria é Performance e os textos fixos existem", () => {
  expect(CATEGORIA_WRAPPED_2026).toBe("Performance");
  expect(rotuloPrazoWrapped2026()).toBe("Fecha terça, 29/12, às 10:00 (horário de Brasília)");
  expect(ERRO_JANELA_WRAPPED_2026).toContain("29/12, às 10:00");
  expect(AVISO_PRAZO_VENCIDO_WRAPPED_2026).toBe("O prazo fechou às 10:00. Desmarque aqui pra publicar o vídeo agora.");
});

test("quem perdeu as 21:00 do dia 28 volta a conseguir guardar", () => {
  expect(janelaWrapped2026Aberta(Date.parse("2026-12-28T22:45:00-03:00"))).toBe(true);
});

test("nenhuma tela escreve o horário por conta própria", () => {
  for (const f of ["src/components/EmpirePlay/Gestao.tsx", "src/components/Gestao/beta/TelaNovoVideo.tsx"]) {
    expect(readFileSync(f, "utf8")).not.toMatch(/prazo fechou às \d/);
  }
});
