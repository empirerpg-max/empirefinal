// A carta do campeão mostra a foto do artista; a letra é só para quem não tem.
//
// O caso (24/12): a carta sempre aceitou foto, mas o servidor nunca mandava, e o
// dono viu a primeira letra em todas as categorias.
//
// Uso: bun test scripts/wrapped-fotos.test.ts
import { describe, expect, test } from "bun:test";
import { buscadorDeFotos, comCapas } from "../backend/src/services/wrapped/fotos";

// As chaves chegam como o cadastro guarda: maiúsculas e com acento.
const fotos = new Map([
  ["TED", "foto-ted"],
  ["BREMM", "foto-bremm"],
  ["RAYNA", "foto-rayna"],
  ["ANNÍBAL PÁRIS", "foto-annibal"],
  ["TOONYA PARKER", "foto-toonya"],
  ["SA5M", "foto-sa5m"],
  ["SA5M & MOON GIRLS", "foto-dupla"],
]);
const foto = buscadorDeFotos(fotos);

describe("foto do Wrapped", () => {
  test("artista, música e álbum usam a foto do artista", () => {
    expect(foto("TED")).toBe("foto-ted");
    expect(foto("Rayna - Lasso")).toBe("foto-rayna");
    expect(foto("Anníbal Páris - Bad Friend")).toBe("foto-annibal");
  });
  test("em parceria, vale quem vem primeiro; dupla cadastrada tem a dela", () => {
    expect(foto("Rayna & Paul Carter - Kids Are Alright")).toBe("foto-rayna");
    expect(foto("TED x BREMM - Only Option")).toBe("foto-ted");
    expect(foto("SA5M & Moon Girls - Qualquer")).toBe("foto-dupla");
  });
  test("sem foto do primeiro, usa a de quem está junto", () => {
    expect(foto("Desconhecida & BREMM - Uma")).toBe("foto-bremm");
  });
  test("a grafia antiga acha o cadastro", () => {
    expect(foto("Toonya - Uma")).toBe("foto-toonya");
  });
  test("ninguém com foto devolve null, e a carta mostra a letra", () => {
    expect(foto("OVERDRIVE")).toBeNull();
    expect(foto("")).toBeNull();
  });
});

// Caso (24/12): 71 obras do "Ver como" ficaram sem capa. O catálogo não tem a
// capa delas, e os charts disfarçam com a foto do artista: aqui é igual.
describe("obra sem capa no catálogo", () => {
  const obra = (titulo: string, capa: string) => ({ titulo, capa, valor: 1, pos: 1, semanas: 1, melhor: 1 });
  const ano = {
    chave: "BREMM",
    rotulo: "BREMM",
    top: [obra("TED x BREMM - Only Option", ""), obra("BREMM - Outra", "capa-outra")],
    maiores: [
      { ...obra("Sem Cadastro - Uma", ""), categoria: "musica-do-ano", medida: "posicao" as const },
    ],
    colocacoes: [],
    totais: {},
    hot: null,
  };
  test("usa a foto de quem assina, depois a do artista aberto; capa de verdade fica", () => {
    const novo = comCapas(ano, foto);
    expect(novo.top.map((o) => o.capa)).toEqual(["foto-ted", "capa-outra"]);
    expect(novo.maiores.map((o) => o.capa)).toEqual(["foto-bremm"]);
    expect(ano.top[0]!.capa).toBe("");
  });
  test("ninguém com foto: continua vazia", () => {
    expect(comCapas({ ...ano, rotulo: "OVERDRIVE" }, () => null).top[0]!.capa).toBe("");
  });
});
