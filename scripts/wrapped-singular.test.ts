// "1 obras" e "1 semanas" já foram ao ar na nota de quem tem um só.
//
// Uso: bun test scripts/wrapped-singular.test.ts
import { expect, test } from "bun:test";
import { rankingDeArtistas, rankingDePresenca } from "../backend/src/services/wrapped/apuracao";

const linhas = [{ chart: "BILLBOARD 200", data: "07/01/2026", pos: 1, titulo: "TED - A", valor: 10 }] as never;
const cad = new Set(["TED"]);

test("quem tem uma obra ou uma semana sai no singular", () => {
  const nota = (r: Array<{ detalhe?: string }>) => r[0]?.detalhe;
  expect(nota(rankingDeArtistas(linhas, "BILLBOARD 200" as never, cad, new Map(), {}, "posicao") as never)).toBe("1 obra");
  expect(nota(rankingDePresenca(linhas, "BILLBOARD 200" as never, cad, new Map(), "semanas") as never)).toBe("1 obra");
  expect(nota(rankingDePresenca(linhas, "BILLBOARD 200" as never, cad, new Map(), "obras") as never)).toBe("1 semana");
});
