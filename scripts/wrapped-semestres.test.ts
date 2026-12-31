// Categorias por semestre (pedido do dono, 25/12): a mesma conta do ano, só com
// as semanas do Lado A (janeiro a junho) ou do Lado B (julho a dezembro).
// Uso: bun test scripts/wrapped-semestres.test.ts
import { expect, test } from "bun:test";
import type { ChartWrapped, LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { CATEGORIAS } from "../backend/src/services/wrapped/categorias";
import { apurarTudo } from "../backend/src/services/wrapped/edicao";
import { valorDaFaixa } from "../backend/src/services/wrapped/playlists";
import { numeroDoPremio } from "../src/lib/wrapped";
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

test("são onze por lado, com nome próprio, depois das do ano: primeiro o A, depois o B", () => {
  const lados = CATEGORIAS.slice(27, 49);
  const nomes = ["Hino", "Icon", "No Repeat", "Parou Tudo", "Chiclete", "Crush", "Estouro no Spotify", "Estouro no Apple Music", "Estouro no YouTube", "Estouro Geral", "Melhor Semana"];
  expect(lados.map((c) => c.rotulo)).toEqual([...nomes.map((n) => `${n} do Lado A`), ...nomes.map((n) => `${n} do Lado B`)]);
  expect(lados.map((c) => c.semestre)).toEqual([...Array(11).fill(1), ...Array(11).fill(2)]);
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

test("melhor semana: a maior de cada música no lado, com a mesma semana somada nos dois charts", () => {
  const de = [
    // O pico do ano dela é no Lado A; no B vale o pico do B.
    l("SPOTIFY", "EVA - Hot Lens 70mm", "24/02/2026", 1, 499_700_000),
    l("APPLE MUSIC", "EVA - Hot Lens 70mm", "24/02/2026", 7, 5_500_000),
    l("APPLE MUSIC", "EVA - Hot Lens 70mm", "11/03/2026", 3, 9_000_000),
    l("SPOTIFY", "EVA - Hot Lens 70mm", "18/08/2026", 9, 40_000_000),
    // Nunca precisou ser single, e a estreia não é a maior semana.
    l("SPOTIFY", "Eduarda Papper - Theatrical", "25/11/2026", 6, 110_000_000),
    l("SPOTIFY", "Eduarda Papper - Theatrical", "23/12/2026", 1, 440_400_000),
    l("APPLE MUSIC", "Eduarda Papper - Theatrical", "23/12/2026", 2, 34_300_000),
    l("APPLE MUSIC", "Eduarda Papper - Theatrical", "09/12/2026", 1, 47_700_000),
    l("SPOTIFY", "Jessica Johnson - REIGN", "16/09/2026", 1, 900_000_000),
  ];
  const r = apurarTudo(de, new Set(), new Map());
  const p = (id: string) => r.filter((x) => x.categoria === id && x.recorte === "geral").map((x) => [x.rotulo, x.valor, JSON.parse(x.detalhe!).nota]);
  expect(p("lado-a-melhor-semana")).toEqual([["EVA - Hot Lens 70mm", 505_200_000, "499,7 mi no Spotify, 5,5 mi no Apple Music, semana de 24/02"]]);
  expect(p("lado-b-melhor-semana")).toEqual([
    ["Eduarda Papper - Theatrical", 474_700_000, "440,4 mi no Spotify, 34,3 mi no Apple Music, semana de 23/12"],
    ["EVA - Hot Lens 70mm", 40_000_000, "40 mi no Spotify, semana de 18/08"],
  ]);
  // No ano, a mesma música só entra uma vez, com o pico do ano.
  expect(p("semana-do-ano").map(([t, v]) => [t, v])).toEqual([["EVA - Hot Lens 70mm", 505_200_000], ["Eduarda Papper - Theatrical", 474_700_000]]);
  expect(numeroDoPremio(474_700_000, "semana")).toBe("474,7 mi");
  expect(valorDaFaixa(474_700_000, "semana")).toBe("474,7 mi");
});

test("o ano de cada artista traz os lugares dele nos dois lados", () => {
  const ted = anosDosArtistas(linhas, tudo, new Set(), () => "").find((a) => a.rotulo === "TED")!;
  for (const x of [...ted.maiores, ...ted.colocacoes].filter((c) => c.categoria.startsWith("lado-") && c.pos)) {
    const g = tudo.find((r) => r.categoria === x.categoria && r.recorte === "geral" && r.pos === x.pos)!;
    expect(x.valor).toBe(g.valor);
  }
  expect(ted.colocacoes.map((c) => c.categoria)).toContain("lado-a-artista");
});
