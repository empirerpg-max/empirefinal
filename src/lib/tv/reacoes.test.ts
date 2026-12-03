import { test, expect } from "bun:test";
import { resumirReacoes, aplicarEvento, EMOJIS_REACAO } from "./reacoes";

const L = (m: string, u: string, e: string) => ({ mensagem_id: m, user_id: u, emoji: e });

test("resumo segue a ordem de EMOJIS_REACAO e só mostra total > 0", () => {
  const r = resumirReacoes([L("m", "a", "🖤"), L("m", "b", "❤️"), L("m", "c", "🖤")], null);
  expect(r.m.map((x) => x.emoji)).toEqual(["❤️", "🖤"]);
  expect(r.m[1].total).toBe(2);
  expect(EMOJIS_REACAO[0]).toBe("❤️");
});

test("minha marca só o emoji que eu pus", () => {
  const r = resumirReacoes([L("m", "eu", "🔥"), L("m", "b", "❤️")], "eu");
  expect(r.m.find((x) => x.emoji === "🔥")!.minha).toBe(true);
  expect(r.m.find((x) => x.emoji === "❤️")!.minha).toBe(false);
});

test("INSERT repetido não conta duas vezes", () => {
  let r = resumirReacoes([], "eu");
  const ev = { tipo: "INSERT" as const, linha: L("m", "eu", "🔥") };
  r = aplicarEvento(r, ev, "eu");
  r = aplicarEvento(r, ev, "eu");
  expect(r.m).toEqual([{ emoji: "🔥", total: 1, minha: true }]);
});

test("DELETE de outra pessoa diminui sem mexer em minha", () => {
  let r = resumirReacoes([L("m", "eu", "🔥"), L("m", "b", "🔥")], "eu");
  r = aplicarEvento(r, { tipo: "DELETE", linha: L("m", "b", "🔥") }, "eu");
  expect(r.m).toEqual([{ emoji: "🔥", total: 1, minha: true }]);
});

test("DELETE do último remove o emoji e a mensagem; minha vira false", () => {
  let r = resumirReacoes([L("m", "eu", "🔥")], "eu");
  r = aplicarEvento(r, { tipo: "DELETE", linha: L("m", "eu", "🔥") }, "eu");
  expect(r.m).toBeUndefined();
});

test("INSERT novo mantém a ordem dos emojis", () => {
  let r = resumirReacoes([L("m", "a", "🖤")], null);
  r = aplicarEvento(r, { tipo: "INSERT", linha: L("m", "b", "❤️") }, null);
  expect(r.m.map((x) => x.emoji)).toEqual(["❤️", "🖤"]);
});
