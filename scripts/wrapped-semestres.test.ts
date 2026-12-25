// Categorias por semestre (pedido do dono, 25/12): a mesma conta do ano, só com
// as semanas do Lado A (janeiro a junho) ou do Lado B (julho a dezembro).
// Uso: bun test scripts/wrapped-semestres.test.ts
import { expect, test } from "bun:test";
import type { ChartWrapped, LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { CATEGORIAS } from "../backend/src/services/wrapped/categorias";
import { apurarTudo } from "../backend/src/services/wrapped/edicao";
import { anosDosArtistas } from "../backend/src/services/wrapped/individual";

const l = (chart: ChartWrapped, titulo: string, data: string, pos: number, valor = 1): LinhaAno => ({ chart, titulo, data, pos, valor, genero: null });
const linhas = [
  l("BILLBOARD HOT 100", "TED - Prize of the Year", "20/01/2026", 1),
  l("BILLBOARD HOT 100", "TED - Prize of the Year", "30/06/2026", 1),
  l("BILLBOARD HOT 100", "TED - Prize of the Year", "01/07/2026", 60),
  l("BILLBOARD HOT 100", "Marco - Home", "01/07/2026", 1),
  l("BILLBOARD HOT 100", "Marco - Home", "23/12/2026", 2),
  l("SPOTIFY", "EVA - Hot Lens 70mm", "11/02/2026", 1, 400_000_000),
  l("SPOTIFY", "EVA - Hot Lens 70mm", "18/08/2026", 90, 1_000_000),
  l("SPOTIFY", "Marco - Home", "18/08/2026", 1, 90_000_000),
];
const tudo = apurarTudo(linhas, new Set(), new Map());
const podio = (id: string) => tudo.filter((r) => r.categoria === id && r.recorte === "geral").map((r) => [r.rotulo, r.valor]);

test("cada lado conta só as semanas dele; 30/06 é do A e 01/07 é do B", () => {
  expect(podio("lado-a-musica")).toEqual([["TED - Prize of the Year", 200]]);
  expect(podio("lado-b-musica")).toEqual([["Marco - Home", 180], ["TED - Prize of the Year", 10]]);
  expect(podio("lado-a-spotify")).toEqual([["EVA - Hot Lens 70mm", 400_000_000]]);
  expect(podio("lado-b-spotify")).toEqual([["Marco - Home", 90_000_000], ["EVA - Hot Lens 70mm", 1_000_000]]);
  expect(podio("lado-b-artista").map(([a]) => a)).toEqual(["Marco", "TED"]);
});

test("o ano inteiro continua contando tudo", () => {
  expect(podio("musica-do-ano")).toEqual([["TED - Prize of the Year", 210], ["Marco - Home", 180]]);
});

test("são dez por lado, com nome próprio, no fim da lista: primeiro o A, depois o B", () => {
  const lados = CATEGORIAS.slice(-20);
  const nomes = ["Hino", "Icon", "No Repeat", "Parou Tudo", "Chiclete", "Crush", "Estouro no Spotify", "Estouro no Apple Music", "Estouro no YouTube", "Estouro Geral"];
  expect(lados.map((c) => c.rotulo)).toEqual([...nomes.map((n) => `${n} do Lado A`), ...nomes.map((n) => `${n} do Lado B`)]);
  expect(lados.map((c) => c.semestre)).toEqual([...Array(10).fill(1), ...Array(10).fill(2)]);
  // O nome é brincadeira: quem diz o que foi medido é a frase.
  for (const c of lados) expect(c.explica).toContain(c.semestre === 1 ? "janeiro a junho" : "julho a dezembro");
});

test("a estreia é do lado em que o single estreou, e só dele", () => {
  const de = [
    // Single de fevereiro que ainda toca em agosto: não estreia de novo.
    l("SPOTIFY", "EVA - Hot Lens 70mm", "11/02/2026", 1, 484_000_000),
    l("SPOTIFY", "EVA - Hot Lens 70mm", "18/08/2026", 90, 1_000_000),
    l("APPLE MUSIC", "EVA - Hot Lens 70mm", "11/02/2026", 7, 7_000_000),
    l("SPOTIFY", "Rose Thompson - Boulangerie", "16/09/2026", 6, 201_000_000),
    l("APPLE MUSIC", "Rose Thompson - Boulangerie", "16/09/2026", 6, 7_000_000),
  ];
  const r = apurarTudo(de, new Set(), new Map());
  const p = (id: string) => r.filter((x) => x.categoria === id && x.recorte === "geral").map((x) => [x.rotulo, x.valor]);
  expect(p("lado-a-spotify-estreia")).toEqual([["EVA - Hot Lens 70mm", 484_000_000]]);
  expect(p("lado-b-spotify-estreia")).toEqual([["Rose Thompson - Boulangerie", 201_000_000]]);
  expect(p("lado-a-streaming-estreia")).toEqual([["EVA - Hot Lens 70mm", 491_000_000]]);
  expect(p("lado-b-streaming-estreia")).toEqual([["Rose Thompson - Boulangerie", 208_000_000]]);
  expect(p("lado-b-apple-estreia")).toEqual([["Rose Thompson - Boulangerie", 7_000_000]]);
  expect(p("lado-b-youtube-estreia")).toEqual([]);
});

test("o ano de cada artista não repete a mesma música por semestre", () => {
  const ted = anosDosArtistas(linhas, tudo, new Set(), () => "").find((a) => a.rotulo === "TED")!;
  expect([...ted.maiores, ...ted.colocacoes].filter((x) => x.categoria.startsWith("lado-"))).toEqual([]);
});
