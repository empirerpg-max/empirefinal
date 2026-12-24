// A carta do campeão mostra a foto do artista; a letra é só para quem não tem.
//
// O caso (24/12): a carta sempre aceitou foto, mas o servidor nunca mandava, e o
// dono viu a primeira letra em todas as categorias.
//
// Uso: bun test scripts/wrapped-fotos.test.ts
import { describe, expect, test } from "bun:test";
import { buscadorDeFotos } from "../backend/src/services/wrapped/fotos";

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
