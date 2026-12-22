import { expect, test } from "bun:test";
import { montarFios } from "../src/lib/social/fios";

test("resposta fica dentro do comentário respondido, e resposta de resposta sobe até a raiz", () => {
  const l = [
    { id: "c-1", t: "a" },
    { id: "p:npc:1", t: "b" },
    { id: "c-2", t: "c", respA: "c-1" },
    { id: "p:tre:9", t: "d", respA: "c-2" },
    { id: "c-3", t: "e", respA: "p:npc:1" },
  ];
  const f = montarFios(l);
  expect(f.map((x) => x.c.t)).toEqual(["a", "b"]);
  expect(f[0]!.respostas.map((x) => x.t)).toEqual(["c", "d"]);
  expect(f[1]!.respostas.map((x) => x.t)).toEqual(["e"]);
});

test("sem o comentário respondido na lista, a resposta aparece solta; ciclo não trava", () => {
  const f = montarFios([
    { id: "c-5", respA: "sumiu" },
    { id: "x", respA: "y" },
    { id: "y", respA: "x" },
    { t: "sem id" } as { id?: string; respA?: string; t?: string },
  ]);
  expect(f.length).toBeGreaterThanOrEqual(2);
  expect(f[0]!.c.id).toBe("c-5");
  expect(f.reduce((n, x) => n + 1 + x.respostas.length, 0)).toBe(4);
});
