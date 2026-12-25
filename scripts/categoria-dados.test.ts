// Prova que as 46 categorias da premiação saem dos pódios sem ninguém digitar.
//
// Os pódios já foram apurados pelo código do app, de 28.160 linhas de chart, e
// estão escritos em docs/wrapped/wrapped-2026-podios.md. Transcrever isso à mão
// para dentro do vídeo seriam 46 categorias, 349 recortes e 1621 colocados:
// linhas copiadas, cada uma com um nome, um número e um detalhe — e um erro de
// digitação numa delas credita a música errada a alguém numa cerimônia.
//
// Já aconteceu neste projeto: a edição de "Amanda Brokne - Troublemaker" foi
// gravada na linha do "Cowboy Fresh - Pero Tú" e os charts creditaram a música
// ao artista errado por quatro semanas. Aqui a fonte é uma só, e ninguém
// transcreve nada.
//
// Uso: bun test scripts/categoria-dados.test.ts
import { test, expect } from "bun:test";
import { RECORTES_DA_PREMIACAO, lerPodios } from "../video/src/categoria/ler-podios";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const MD = readFileSync(
  join(import.meta.dir, "..", "docs", "wrapped", "wrapped-2026-podios.md"),
  "utf8",
);

test("lê as 46 categorias da premiação", () => {
  const cats = lerPodios(MD);
  expect(cats.length).toBe(46);
  expect(cats.map((c) => c.categoria)).toContain("Música do Ano");
  expect(cats.map((c) => c.categoria)).toContain("Rainha do Billboard 200");
});

test("cada categoria traz o critério que a justifica", () => {
  for (const c of lerPodios(MD)) {
    expect(c.criterio.length).toBeGreaterThan(20);
    // O critério é uma frase, não um título: tem de explicar a conta.
    expect(c.criterio).not.toBe(c.categoria);
  }
});

test("a Música do Ano traz o pódio certo, com pontos e detalhe", () => {
  const musica = lerPodios(MD).find((c) => c.categoria === "Música do Ano")!;
  const geral = musica.recortes.find((r) => r.recorte === "Geral")!;
  expect(geral.itens[0]).toEqual({
    pos: 1,
    rotulo: "TED - Prize of the Year",
    valor: 1240,
    detalhe: "47 sem., 19 no top 10, 3x nº1",
  });
  expect(geral.itens).toHaveLength(5);
});

test("o ponto de milhar não vira ponto decimal", () => {
  // "1.240" em português é mil duzentos e quarenta. Lido como número em
  // inglês, viram 1,24 pontos — e o pódio inteiro empata em zero.
  const musica = lerPodios(MD).find((c) => c.categoria === "Música do Ano")!;
  const geral = musica.recortes.find((r) => r.recorte === "Geral")!;
  expect(geral.itens[0].valor).toBe(1240);
  expect(geral.itens[1].valor).toBe(1180);
});

test("todo pódio vem ordenado e sem buraco de posição", () => {
  for (const c of lerPodios(MD)) {
    for (const r of c.recortes) {
      expect(r.itens.length).toBeGreaterThan(0);
      r.itens.forEach((it, i) => expect(it.pos).toBe(i + 1));
    }
  }
});

test("toda categoria traz os recortes que a premiação exibe", () => {
  for (const c of lerPodios(MD)) {
    // O Geral é o que sempre vai ao palco.
    expect(c.recortes.some((r) => r.recorte === "Geral")).toBe(true);
  }
});

test("os recortes de gênero são lidos, mas não se misturam com os quatro", () => {
  // O apurador produz POP, LATIN, R&B e companhia, que a premiação não exibe.
  // Eles são lidos mesmo assim: descartá-los na leitura jogaria as linhas
  // deles dentro do recorte anterior, e a Banda da Música do Ano apareceu com
  // 35 colocados em vez de 2 enquanto foi assim.
  const musica = lerPodios(MD).find((c) => c.categoria === "Música do Ano")!;
  expect(musica.recortes.map((r) => r.recorte)).toContain("POP");
  for (const nome of RECORTES_DA_PREMIACAO) {
    const r = musica.recortes.find((x) => x.recorte === nome);
    if (r) expect(r.itens.length).toBeLessThanOrEqual(5);
  }
});

test("um artista chamado |808| não quebra a leitura", () => {
  // As barras do nome dele são o separador de célula do Markdown. Um split
  // ingênuo devolve rótulo vazio e pontuação errada, e ele apareceu no pódio
  // de Banda do Apple Music como um colocado sem nome.
  const apple = lerPodios(MD).find((c) => c.categoria === "Artista do Apple Music no Ano")!;
  const banda = apple.recortes.find((r) => r.recorte === "Banda")!;
  const oitoZeroOito = banda.itens.find((i) => i.rotulo.includes("808"));
  expect(oitoZeroOito).toBeDefined();
  expect(oitoZeroOito!.rotulo).toBe("|808|");
  expect(oitoZeroOito!.valor).toBe(280);
});

test("nenhum colocado entra sem nome", () => {
  for (const c of lerPodios(MD)) {
    for (const r of c.recortes) {
      for (const i of r.itens) expect(i.rotulo.trim().length).toBeGreaterThan(0);
    }
  }
});

test("bilhão, milhão e mil chegam inteiros: 3,48 bi não é 3,48", () => {
  const item = (cat: string, pos: number) =>
    lerPodios(MD).find((c) => c.categoria === cat)!.recortes[0]!.itens[pos - 1]!;
  expect(item("Música Mais Ouvida do Spotify", 1).valor).toBe(3_480_000_000);
  // Trocar a escala inverte a leitura: 969,7 milhões não pode parecer mais que 2,12 bilhões.
  expect(item("Vídeo Mais Visto do YouTube", 4).valor).toBe(969_700_000);
});

test("o valor desce junto com a posição, em toda categoria", () => {
  for (const c of lerPodios(MD))
    for (const r of c.recortes)
      r.itens.forEach((it, i) => {
        if (i) expect(it.valor).toBeLessThanOrEqual(r.itens[i - 1]!.valor);
      });
});
