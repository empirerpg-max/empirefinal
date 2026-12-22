// "Substituir nos Charts" mostra "N faixas hoje" e numera as faixas novas a partir de N+1.
// A contagem sai da tracklist do álbum (Albuns!M), que `meus-albuns` já tem na mão: zero leitura nova.
// Sem tracklist a contagem é DESCONHECIDA (null) — nunca 0, que se confundiria com "álbum vazio".
import { describe, expect, it } from "bun:test";
import { montarMeusAlbuns } from "./gestaoController";

const linha = (extra: Record<number, string> = {}): string[] => {
  const r = Array(13).fill("");
  r[1] = "T1";
  r[2] = "https://capa";
  r[6] = "Ana - Midnights";
  r[9] = "https://e1, https://e2";
  for (const [i, v] of Object.entries(extra)) r[Number(i)] = v;
  return r;
};
const cab = ["cabecalho"];
const tracklist = (n: number) =>
  JSON.stringify(Array.from({ length: n }, (_, i) => ({ titulo: `Ana - F${i + 1}`, disco: 1, ordem: i + 1 })));

describe("montarMeusAlbuns", () => {
  it("M preenchida: devolve a contagem da tracklist", () => {
    const [a] = montarMeusAlbuns([cab, linha({ 12: tracklist(12) })]);
    expect(a.faixas).toBe(12);
    expect(a.encarte).toEqual(["https://e1", "https://e2"]);
    expect(a.topicId).toBe("T1");
  });
  it("M vazia: contagem desconhecida (null), nunca 0", () => {
    expect(montarMeusAlbuns([cab, linha()])[0].faixas).toBeNull();
  });
  it("M corrompida ou lista vazia: também desconhecida", () => {
    expect(montarMeusAlbuns([cab, linha({ 12: "{lixo" })])[0].faixas).toBeNull();
    expect(montarMeusAlbuns([cab, linha({ 12: "[]" })])[0].faixas).toBeNull();
  });
});
