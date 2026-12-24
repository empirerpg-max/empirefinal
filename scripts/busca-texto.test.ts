import { expect, test } from "bun:test";
// Artista e título digitados juntos (caso "eva adrenaline rush", 24/12). Uso: bun test scripts/busca-texto.test.ts
import { buscador } from "../src/lib/buscaTexto";
import { buscarNoIndice, termosDeBusca, type ItemBusca } from "../backend/src/services/buscaRapida";

const acha = (q: string, ...campos: Array<string | null | undefined>) => buscador(q)(...campos);
const EVA = ["Adrenaline Rush", "EVA", "EVA - HollyWouldn't"];

test("artista e título juntos, em qualquer ordem, com ou sem traço", () => {
  for (const q of ["eva adrenaline rush", "EVA - Adrenaline Rush", "adrenaline rush eva", "adrenaline eva", "eva adren"]) expect([q, acha(q, ...EVA)]).toEqual([q, true]);
});
test("o que já achava continua achando: pedaço no meio, acento, símbolo", () => {
  expect(acha("naline", ...EVA)).toBe(true);
  expect(acha("nao sei", "Não Sei", "X")).toBe(true);
  expect(acha("f$$k", "Lucky as F$$k", "EVA")).toBe(true);
  expect(acha("hollywouldn't", ...EVA)).toBe(true);
  expect(acha("hollywouldn’t", ...EVA)).toBe(true);
});
test("toda palavra precisa existir, no começo de uma palavra", () => {
  expect(acha("eva hot lens", ...EVA)).toBe(false);
  expect(acha("ted prize", "Prize", "Wanted")).toBe(false);
});
test("vazio mostra tudo; campo vazio não quebra; só traço não acha nada", () => {
  expect(acha("  ", undefined)).toBe(true);
  expect(acha("eva", null, undefined, "EVA")).toBe(true);
  expect(acha("- -", "EVA")).toBe(false);
});

const item = (id: string, titulo: string, artista: string): ItemBusca => ({ grupo: "musicas", id, titulo, subtitulo: artista, link: "/x", termos: termosDeBusca(titulo, artista) });
test("busca do cabeçalho: acha junto, e quem casa a frase inteira vem antes", () => {
  const idx = [item("1", "Rush da Adrenaline", "EVA"), item("2", "Adrenaline Rush", "EVA"), item("3", "Hot Lens 70mm", "EVA")];
  const ids = (q: string) => buscarNoIndice(idx, q).grupos.flatMap((g) => g.itens.map((i) => i.id));
  expect(ids("eva adrenaline rush").sort()).toEqual(["1", "2"]);
  expect(ids("adrenaline rush")).toEqual(["2", "1"]);
  expect(ids("eva hot lens")).toEqual(["3"]);
});
test("catraca: nenhuma tela volta a filtrar título e artista separados", async () => {
  const ruins: string[] = [];
  for await (const f of new Bun.Glob("src/**/*.{ts,tsx}").scan(".")) {
    const t = await Bun.file(f).text();
    if (/(tit|titulo|title)\b[^\n;]{0,40}\.includes\((q|termo)\)\s*\|\|\s*[^;]{0,60}\b(art|artist|artista|artistaBase|album)\b[^;]{0,40}\.includes\((q|termo)\)/.test(t)) ruins.push(f);
  }
  expect(ruins).toEqual([]);
});
