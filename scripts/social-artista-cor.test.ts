// Fase 4b, Task 5/6: a cor do artista (anel da pílula, gradiente da grade). Sai do NOME, sempre a mesma.
import { describe, expect, test } from "bun:test";
import { indiceDoArtista, anelDoArtista, gradienteDoArtista, TOTAL_CORES_ARTISTA } from "../src/lib/social/artistaCor";

describe("cor do artista", () => {
  test("o mesmo nome dá sempre a mesma cor, sem diferenciar caixa nem espaços nas pontas", () => {
    expect(indiceDoArtista("Kai Moreau")).toBe(indiceDoArtista("  kai moreau "));
    expect(indiceDoArtista("Kai Moreau")).toBe(indiceDoArtista("Kai Moreau"));
  });
  test("o índice fica sempre dentro da paleta, até com nome vazio ou estranho", () => {
    for (const n of ["", " ", "A", "Íris Sol", "日本語", "x".repeat(500), "😀"]) {
      const i = indiceDoArtista(n);
      expect(Number.isInteger(i) && i >= 0 && i < TOTAL_CORES_ARTISTA).toBe(true);
    }
  });
  test("os nomes que os roteiros trocam entre si (artista do jogador e perfis de mídia) caem em cores diferentes", () => {
    // Com 10 cores, dois nomes quaisquer podem coincidir (é a natureza de uma paleta pequena); o roteiro da pílula
    // troca "Artista Teste" por "Empire News" e precisa ver o anel mudar, então estes pares são fixados aqui.
    for (const outro of ["Empire News", "Billboard Empire", "Pitchfork"]) expect(indiceDoArtista("Artista Teste")).not.toBe(indiceDoArtista(outro));
  });
  test("anel e gradiente só usam tokens de cor (nada de hex na regra)", () => {
    expect(anelDoArtista("Kai Moreau")).toMatch(/^var\(--artista-\d-a\)$/);
    const g = gradienteDoArtista("Kai Moreau", 160);
    expect(g).toMatch(/^linear-gradient\(160deg, var\(--artista-\d-a\), var\(--artista-\d-b\)\)$/);
    expect(g).not.toMatch(/#[0-9a-f]{3,8}|rgb/i);
  });
});
