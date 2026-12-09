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

// ---------------------------------------------------------------- o espelho grava só a diferença
// POR QUE: o espelho trocava a aba INTEIRA a cada escrita. Nas abas de álbum (centenas de linhas) passava; nas de
// comentário (mais de mil) um comentário novo custaria milhares de linhas gravadas no D1 — o estouro de cota de 08/12
// de novo. Esta é a mesma lição da reconciliação de músicas: comparar antes de gravar.
import { planoDeSincronizacao, type RegistroLinha } from "../backend/src/services/espelhoAbasD1";

const reg = (linha: number, celulas: string[]): RegistroLinha => ({
  linha, celulas_json: JSON.stringify(celulas), chave: celulas[0] ?? null, codigo: null, chaves_busca: null,
});
const noD1 = (regs: RegistroLinha[]) => new Map(regs.map((r) => [r.linha, r.celulas_json]));

describe("planoDeSincronizacao", () => {
  const planilha = [reg(1, ["ID do tópico", "Jogador"]), reg(2, ["musica_1", "Ana"]), reg(3, ["musica_2", "Bia"])];

  it("nada mudou: não grava nada (é o caso de quase toda rodada)", () => {
    expect(planoDeSincronizacao(planilha, noD1(planilha))).toEqual({ gravar: [], apagar: [] });
  });

  it("um comentário novo: grava UMA linha, não a aba inteira", () => {
    const antes = noD1(planilha.slice(0, 2));
    const p = planoDeSincronizacao(planilha, antes);
    expect(p.gravar.map((r) => r.linha)).toEqual([3]);
    expect(p.apagar).toEqual([]);
  });

  it("comentário editado: grava só a linha dele", () => {
    const antes = noD1([planilha[0], planilha[1], reg(3, ["musica_2", "Bia (texto velho)"])]);
    expect(planoDeSincronizacao(planilha, antes).gravar.map((r) => r.linha)).toEqual([3]);
  });

  it("linha que sumiu da planilha: sai do D1", () => {
    const antes = noD1([...planilha, reg(4, ["musica_3", "Caio"])]);
    const p = planoDeSincronizacao(planilha, antes);
    expect(p.gravar).toEqual([]);
    expect(p.apagar).toEqual([4]);
  });
});
