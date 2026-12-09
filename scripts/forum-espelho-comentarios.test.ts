// A regra que decide se o Fórum pode confiar só no D1 pros comentários de uma aba.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/forum-espelho-comentarios.test.ts
import { describe, expect, it } from "bun:test";
import { contarLinhasDeComentario, espelhoEstaEmDia } from "../backend/src/services/espelhoComentariosCompleto";

describe("contarLinhasDeComentario", () => {
  it("não conta o cabeçalho", () => {
    expect(contarLinhasDeComentario([["ID do tópico"], ["musica_1"], ["musica_2"]])).toBe(2);
  });
  it("não conta linha em branco no meio da aba", () => {
    expect(contarLinhasDeComentario([["ID do tópico"], ["musica_1"], [""], ["  "], ["musica_2"]])).toBe(2);
  });
  it("aba só com cabeçalho, ou vazia, dá zero", () => {
    expect(contarLinhasDeComentario([["ID do tópico"]])).toBe(0);
    expect(contarLinhasDeComentario([])).toBe(0);
  });
});

describe("espelhoEstaEmDia", () => {
  it("números iguais: em dia", () => {
    expect(espelhoEstaEmDia(1200, 1200)).toBe(true);
  });
  it("um comentário que não espelhou: NÃO está em dia (o atalho fica desligado)", () => {
    expect(espelhoEstaEmDia(1200, 1199)).toBe(false);
  });
  it("D1 com linha a mais (exclusão que não chegou lá): também não está em dia", () => {
    expect(espelhoEstaEmDia(1200, 1201)).toBe(false);
  });
  it("aba vazia não prova nada, mesmo com o D1 vazio", () => {
    expect(espelhoEstaEmDia(0, 0)).toBe(false);
  });
});
