// O detalhe do pódio precisa chegar na tela como OBJETO, nunca como a string
// JSON guardada no banco.
//
// O caso: a rota da categoria parseava o campo e a rota da edição mandava cru.
// Enquanto a tela não mostrava o detalhe do pódio, ninguém viu. Quando a cena
// nova passou a exibir a nota, apareceu na tela, para o jogador ler:
//
//     {"nota":"47 sem., 19 no top 10, 3x nº1"}
//
// com chave, aspas e tudo. Dois caminhos entregando o mesmo campo em formatos
// diferentes é o bug; o teste trava o formato dos dois.
//
// Uso: bun test scripts/wrapped-detalhe.test.ts
import { describe, expect, it } from "bun:test";
import { lerDetalhe } from "../backend/src/controllers/wrappedController";

describe("detalhe do Wrapped", () => {
  it("vira objeto, não a string crua que estava no banco", () => {
    const d = lerDetalhe('{"nota":"47 sem., 19 no top 10, 3x nº1"}');
    expect(d).toEqual({ nota: "47 sem., 19 no top 10, 3x nº1" });
    // O que não pode voltar a acontecer: a string chegar inteira na tela.
    expect(typeof d).toBe("object");
  });

  it("não derruba a edição inteira por uma linha com JSON quebrado", () => {
    expect(lerDetalhe('{"nota": isso não é json}')).toBeNull();
    expect(lerDetalhe("")).toBeNull();
    expect(lerDetalhe(null)).toBeNull();
    expect(lerDetalhe(undefined)).toBeNull();
  });

  it("recusa JSON que não é objeto, em vez de deixar passar um número", () => {
    expect(lerDetalhe("42")).toBeNull();
    expect(lerDetalhe('"só um texto"')).toBeNull();
    expect(lerDetalhe("null")).toBeNull();
  });
});
