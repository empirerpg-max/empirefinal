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

import { reduzirLinhas, type LinhaReacao } from "./reacoes";

const vazio = () => new Map<string, LinhaReacao>();

test("carga nova de outra mensagem mantém o INSERT de realtime anterior", () => {
  let m = reduzirLinhas(vazio(), { tipo: "INSERT", linha: L("m1", "b", "🔥") });
  m = reduzirLinhas(m, { tipo: "carga", linhas: [L("m2", "c", "❤️")] });
  const r = resumirReacoes([...m.values()], null);
  expect(r.m1).toEqual([{ emoji: "🔥", total: 1, minha: false }]);
  expect(r.m2[0].total).toBe(1);
});

test("eco do INSERT + carga com a mesma linha conta uma vez", () => {
  let m = reduzirLinhas(vazio(), { tipo: "INSERT", linha: L("m1", "eu", "🔥") });
  m = reduzirLinhas(m, { tipo: "carga", linhas: [L("m1", "eu", "🔥")] });
  m = reduzirLinhas(m, { tipo: "INSERT", linha: L("m1", "eu", "🔥") });
  expect(resumirReacoes([...m.values()], "eu").m1[0].total).toBe(1);
});

test("DELETE de linha ausente é no-op", () => {
  const m = reduzirLinhas(vazio(), { tipo: "DELETE", linha: L("m1", "a", "🔥") });
  expect(m.size).toBe(0);
});

test("trocar eu inverte minha sem recarregar", () => {
  const m = reduzirLinhas(vazio(), { tipo: "INSERT", linha: L("m1", "ana", "🔥") });
  const linhas = [...m.values()];
  expect(resumirReacoes(linhas, null).m1[0].minha).toBe(false);
  expect(resumirReacoes(linhas, "ana").m1[0].minha).toBe(true);
});

// ---- Correção 1 da Task 11: leitura só quando precisa
import { idsParaLer, reduzirLinhas as reduzir2 } from "./reacoes";

test("idsParaLer: sem tempo real assinado, lê todo id ainda não buscado", () => {
  expect(idsParaLer(["a", "b", "c"], new Set(["a"]), false)).toEqual({ ler: ["b", "c"], pular: [] });
});
test("idsParaLer: com tempo real, id novo no FIM (ao vivo) não lê", () => {
  expect(idsParaLer(["a", "b", "c", "d"], new Set(["a", "b"]), true)).toEqual({ ler: [], pular: ["c", "d"] });
});
test("idsParaLer: com tempo real, ids anteriores (antes do 1º já buscado) leem em lote", () => {
  expect(idsParaLer(["x", "y", "a", "b", "c"], new Set(["a", "b"]), true)).toEqual({ ler: ["x", "y"], pular: ["c"] });
});
test("idsParaLer: lista toda nova (nada buscado) lê tudo mesmo com tempo real", () => {
  expect(idsParaLer(["a", "b"], new Set(), true)).toEqual({ ler: ["a", "b"], pular: [] });
});
test("reduzirLinhas recarga: troca as linhas só das mensagens lidas (tira as que sumiram)", () => {
  let s = reduzir2(new Map(), { tipo: "carga", linhas: [L("m1", "a", "❤️"), L("m1", "b", "🔥"), L("m2", "a", "❤️")] });
  s = reduzir2(s, { tipo: "recarga", ids: ["m1"], linhas: [L("m1", "b", "🔥"), L("m1", "c", "😂")] });
  expect([...s.keys()].sort()).toEqual(["m1|b|🔥", "m1|c|😂", "m2|a|❤️"].sort());
});
test("reduzirLinhas recarga sem mudança devolve o mesmo Map", () => {
  const s = reduzir2(new Map(), { tipo: "carga", linhas: [L("m1", "a", "❤️")] });
  expect(reduzir2(s, { tipo: "recarga", ids: ["m1"], linhas: [L("m1", "a", "❤️")] })).toBe(s);
});
