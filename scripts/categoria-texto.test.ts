// Uso: bun test scripts/categoria-texto.test.ts
import { test, expect } from "bun:test";
import { detalhes, unidadeDe, unidadePorExtenso, valorNaTela } from "../video/src/categoria/texto";
import { PODIOS } from "../video/src/categoria/podios-apurados";

test("a abreviação da apuração vira frase", () => {
  expect(detalhes("47 sem., 19 no top 10, 3x nº1")).toEqual(["47 semanas", "19 no top 10", "3 vezes nº 1"]);
  expect(detalhes("1 sem., 1x nº1")).toEqual(["1 semana", "1 vez nº 1"]);
  expect(detalhes("")).toEqual([]);
  expect(unidadePorExtenso("pts")).toBe("pontos");
});

test("nenhum colocado das 54 categorias fica com abreviação na tela", () => {
  const ruins = PODIOS.flatMap((c) => c.recortes.flatMap((r) => r.itens.flatMap((i) => detalhes(i.detalhe))))
    .filter((d) => /sem\.|\dx /.test(d));
  expect([...new Set(ruins)].slice(0, 5)).toEqual([]);
});

test("dois colocados só mostram o mesmo número quando empataram", () => {
  // Empataram de verdade: 8.334.690 + 1.265.182 cada uma, na mesma semana (conferido no chart).
  const empate = "Abigail - One More Last Chance";
  for (const c of PODIOS)
    for (const r of c.recortes)
      r.itens.slice(1).forEach((i, k) => {
        const antes = r.itens[k]!;
        const u = unidadeDe(c.categoria);
        if (i.valor > 1e6 && !(i.rotulo === empate && c.categoria === "Melhor Semana do Lado A")) expect([c.categoria, r.recorte, i.rotulo, valorNaTela(i.valor, u).numero]).not.toEqual([c.categoria, r.recorte, i.rotulo, valorNaTela(antes.valor, u).numero]);
      });
});

test("número grande sai como se fala, com a unidade certa", () => {
  expect(valorNaTela(3_480_000_000, "streams")).toEqual({ numero: "3,48", unidade: "bilhões de streams" });
  expect(valorNaTela(951_400_000, "views")).toEqual({ numero: "951,4", unidade: "milhões de views" });
  expect(valorNaTela(1_000_000, "vendas")).toEqual({ numero: "1", unidade: "milhão de vendas" });
  expect(valorNaTela(1240, "pts")).toEqual({ numero: "1.240", unidade: "pontos" });
  expect(valorNaTela(1, "álbuns")).toEqual({ numero: "1", unidade: "álbum" });
  expect(valorNaTela(294, "semanas")).toEqual({ numero: "294", unidade: "semanas" });
});

test("a obra é chamada pelo que ela é em cada chart", () => {
  expect(unidadeDe("Rainha do Billboard 200")).toBe("álbuns");
  expect(unidadeDe("Maior Catálogo do Billboard 200")).toBe("álbuns");
  expect(unidadeDe("Maior Catálogo do Hot 100")).toBe("músicas");
  expect(unidadeDe("Maior Permanência em Álbuns")).toBe("semanas");
  expect(unidadeDe("Álbum Mais Vendido")).toBe("vendas");
  expect(unidadeDe("Chiclete do Lado A")).toBe("streams");
  expect(unidadeDe("Hino do Lado B")).toBe("pts");
  expect(unidadeDe("Estouro no YouTube do Lado A")).toBe("views");
  expect(unidadeDe("Estouro Geral do Lado B")).toBe("streams");
  expect(unidadeDe("Melhor Semana do Lado B")).toBe("streams");
  expect(unidadeDe("Melhor Semana de um Álbum")).toBe("vendas");
  expect(unidadeDe("Maior Salto")).toBe("posições");
  expect(unidadeDe("Os Cinco nº 1")).toBe("streams");
  expect(detalhes("2 semanas nº 1 nos cinco, semana de 16/12", "Os Cinco nº 1")).toEqual(["2 semanas nº 1 nos cinco", "semana de 16/12"]);
  expect(unidadeDe("Artista Revelação")).toBe("pts");
  expect(detalhes("do 93º ao 2º lugar, semana de 05/05", "Maior Salto")).toEqual(["do 93º ao 2º lugar", "semana de 05/05"]);
  expect(detalhes("56 obras", "Artista do Ano")).toEqual(["56 músicas no chart"]);
  expect(detalhes("5 obras", "Artista de Álbuns do Ano")).toEqual(["5 álbuns no chart"]);
  expect(detalhes("1 obras", "Artista do YouTube no Ano")).toEqual(["1 clipe no chart"]);
  expect(detalhes("294 semanas", "Rainha do Billboard 200")).toEqual(["294 semanas"]);
});

test("estreia: conta streams, no YouTube conta views, e a nota vira frase", () => {
  expect(unidadeDe("Melhor Estreia no Spotify")).toBe("streams");
  expect(unidadeDe("Melhor Estreia em Streaming")).toBe("streams");
  expect(unidadeDe("Melhor Estreia no YouTube")).toBe("views");
  // "nº 3" sozinho, ao lado da posição 4 do pódio, pareceria erro.
  expect(detalhes("nº 3, semana de 11/02", "Melhor Estreia no Spotify")).toEqual(["nº 3 no chart", "semana de 11/02"]);
  // Na soma a semana não cabe na linha: ficam as duas parcelas.
  expect(detalhes("484,9 mi no Spotify, 7 mi no Apple Music, semana de 11/02", "Melhor Estreia em Streaming")).toEqual(["484,9 mi no Spotify", "7 mi no Apple Music"]);
});
