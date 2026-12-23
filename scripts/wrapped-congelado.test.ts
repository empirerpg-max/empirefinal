// Trava a edição congelada do Wrapped: o catálogo de categorias (que é
// contrato, porque vira id em wrapped_resultado e em playlist), a leitura das
// linhas de álbum vindas da planilha, e a memória que torna a apuração inteira
// viável dentro de um Worker.
//
// O caso que trouxe o teste: apurarTudo pede 88 rankings sobre o mesmo array de
// 28 mil linhas. Sem memória eram 8,3 s de CPU — acima do que um pedido aguenta;
// com memória, 163 ms. Mas memória errada é pior que lentidão: se o cache
// ignorasse o cadastro, uma apuração contaminaria a seguinte.
//
// Uso: bun test scripts/wrapped-congelado.test.ts
import { describe, expect, test } from "bun:test";
import {
  CATEGORIAS,
  GENEROS,
  categoriaPorId,
  recortesDe,
  rotuloDoRecorte,
} from "../backend/src/services/wrapped/categorias";
import {
  apurarTudo,
  filtroDoRecorte,
  linhasDeAlbuns,
  numeroDaPlanilha,
} from "../backend/src/services/wrapped/edicao";
import { linhasValidas, rankingDeArtistas, type InfoArtista, type LinhaAno } from "../backend/src/services/wrapped/apuracao";

describe("catálogo de categorias", () => {
  test("todo id é único: é ele que vai para o banco e para a playlist", () => {
    const ids = CATEGORIAS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("toda categoria tem rótulo, explicação e profundidade", () => {
    for (const c of CATEGORIAS) {
      expect(c.rotulo.length).toBeGreaterThan(3);
      expect(c.explica.length).toBeGreaterThan(20);
      expect(c.topo).toBeGreaterThanOrEqual(50);
      expect(categoriaPorId(c.id)).toBe(c);
      if (c.medida === "presenca") expect(c.presenca).toBeDefined();
    }
  });

  test("gênero musical só nas famílias de obra", () => {
    const obra = CATEGORIAS.find((c) => c.id === "musica-do-ano")!;
    const artista = CATEGORIAS.find((c) => c.id === "artista-do-ano")!;
    const presenca = CATEGORIAS.find((c) => c.id === "albuns-distintos")!;
    expect(recortesDe(obra)).toEqual([
      "geral",
      "feminino",
      "masculino",
      "banda",
      ...GENEROS.map((g) => `genero:${g}`),
    ]);
    // O cadastro guarda um gênero por artista: "artista de POP do ano" sairia
    // do cadastro, não do ano.
    expect(recortesDe(artista)).toEqual(["geral", "feminino", "masculino", "banda"]);
    expect(recortesDe(presenca)).toEqual(["geral"]);
  });

  test("o recorte vira filtro e vira rótulo de tela", () => {
    expect(filtroDoRecorte("geral")).toEqual({});
    expect(filtroDoRecorte("banda")).toEqual({ sexo: "BANDA" });
    expect(filtroDoRecorte("genero:R&B")).toEqual({ genero: "R&B" });
    expect(rotuloDoRecorte("genero:R&B")).toBe("R&B");
    expect(rotuloDoRecorte("feminino")).toBe("Feminino");
    expect(rotuloDoRecorte("geral")).toBe("Geral");
  });
});

describe("linhas de álbum vindas da planilha", () => {
  test("ponto é milhar; vírgula é decimal", () => {
    // Unidade equivalente de álbum tem fração: "45654,76292".
    expect(numeroDaPlanilha("1.234.567")).toBe(1234567);
    expect(numeroDaPlanilha("45654,76292")).toBeCloseTo(45654.76292, 5);
    expect(numeroDaPlanilha("")).toBeNull();
    expect(numeroDaPlanilha("—")).toBeNull();
    expect(numeroDaPlanilha(null)).toBeNull();
  });

  test("lê só o ano pedido e descarta linha sem posição ou título", () => {
    const cruas = [
      ["BILLBOARD 200", "07/01/2026", "1", "TED - Solivagant", "45654,76292", "4.975.398"],
      ["BILLBOARD 200", "31/12/2025", "1", "Angela - ANGELA", "22593", "2.852.944"],
      ["BILLBOARD 200", "07/01/2026", "", "Sem posição", "100", ""],
      ["BILLBOARD 200", "07/01/2026", "2", "", "100", ""],
    ];
    const r = linhasDeAlbuns(cruas, 2026);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      chart: "BILLBOARD 200",
      data: "07/01/2026",
      pos: 1,
      titulo: "TED - Solivagant",
    });
    expect(r[0]!.valor).toBeCloseTo(45654.76292, 5);
  });
});

describe("memória da apuração", () => {
  const info = new Map<string, InfoArtista>([
    ["TED", { sexo: "MULHER", genero: "POP" }],
    ["PAUL CARTER", { sexo: "HOMEM", genero: "RAP/HIP-HOP" }],
  ]);
  const linhas: LinhaAno[] = [
    { chart: "BILLBOARD HOT 100", data: "07/01/2026", pos: 1, titulo: "TED - a", valor: null },
    { chart: "BILLBOARD HOT 100", data: "07/01/2026", pos: 2, titulo: "Paul Carter - b", valor: null },
    { chart: "SPOTIFY", data: "07/01/2026", pos: 1, titulo: "TED - a", valor: 1_000 },
  ];

  test("estar fora do cadastro não tira ninguém do prêmio", () => {
    // O nome mora no título: o cadastro só decide se um crédito com "/" ou "&"
    // fica inteiro. Paul Carter concorre mesmo sem cadastro nenhum.
    expect(linhasValidas(linhas, new Set())).toHaveLength(3);
    expect(
      rankingDeArtistas(linhas, "BILLBOARD HOT 100", new Set(), info).map((i) => i.rotulo),
    ).toEqual(["TED", "Paul Carter"]);
  });

  test("o mesmo array com cadastros diferentes dá resultados diferentes", () => {
    // Se o cache ignorasse o cadastro, a segunda apuração herdaria a primeira.
    // "Sa5m & Moon Girls" é dupla cadastrada: o " & " só é separador quando o
    // nome inteiro não está no cadastro.
    const dupla: LinhaAno[] = [
      { chart: "SPOTIFY", data: "07/01/2026", pos: 1, titulo: "Sa5m & Moon Girls - Supercombo", valor: 500 },
    ];
    const com = new Set(["SA5M & MOON GIRLS"]);
    const sem = new Set<string>();
    const nomes = (c: Set<string>) =>
      rankingDeArtistas(dupla, "SPOTIFY", c, info).map((i) => i.rotulo);
    expect(nomes(com)).toEqual(["Sa5m & Moon Girls"]);
    expect(nomes(sem)).toEqual(["Moon Girls", "Sa5m"]);
    // e de novo, agora com o cache quente, na ordem inversa
    expect(nomes(sem)).toEqual(["Moon Girls", "Sa5m"]);
    expect(nomes(com)).toEqual(["Sa5m & Moon Girls"]);
  });

  test("chamar duas vezes devolve o mesmo conteúdo", () => {
    const cad = new Set(["TED", "PAUL CARTER"]);
    const a = apurarTudo(linhas, cad, info);
    const b = apurarTudo(linhas, cad, info);
    expect(b).toEqual(a);
  });

  test("apurarTudo preenche categoria e recorte de cada linha gravada", () => {
    const cad = new Set(["TED", "PAUL CARTER"]);
    const r = apurarTudo(linhas, cad, info);
    expect(r.length).toBeGreaterThan(0);
    const validos = new Set(CATEGORIAS.map((c) => c.id));
    for (const l of r) {
      expect(validos.has(l.categoria)).toBe(true);
      expect(recortesDe(categoriaPorId(l.categoria)!)).toContain(l.recorte);
      expect(l.pos).toBeGreaterThanOrEqual(1);
      expect(l.rotulo.length).toBeGreaterThan(0);
      expect(Number.isFinite(l.valor)).toBe(true);
    }
    // A música do Hot 100 entra no gênero da artista, não num gênero qualquer.
    const pop = r.filter((l) => l.categoria === "musica-do-ano" && l.recorte === "genero:POP");
    expect(pop.map((l) => l.rotulo)).toEqual(["TED - a"]);
  });
});
