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
import { Database } from "bun:sqlite";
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
  carregarCadastro,
  carregarLinhasDoAno,
  gravarEdicao,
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

  test("as 27 famílias do ano, em cinco grupos, e as cinco extras medem o que o nome promete", () => {
    const doAno = CATEGORIAS.filter((c) => !c.semestre && !c.extra);
    const conta = (m: string) => doAno.filter((c) => c.medida === m).length;
    expect(doAno).toHaveLength(27);
    expect(conta("posicao")).toBe(12); // o prêmio: 6 charts x obra/artista
    expect(conta("volume")).toBe(5); //  o recorde: um por chart de volume
    expect(conta("presenca")).toBe(5);
    expect(conta("estreia")).toBe(4); // a primeira semana do single: 3 charts e uma soma
    expect(conta("semana")).toBe(1);
    expect(CATEGORIAS.filter((c) => c.extra).map((c) => c.medida)).toEqual(["posicao", "posicao", "salto", "semana", "semana"]);
    // Volume não existe para o Hot 100: o "valor" semanal dele varia 70 vezes.
    expect(CATEGORIAS.filter((c) => c.medida === "volume").map((c) => c.chart)).not.toContain(
      "BILLBOARD HOT 100",
    );
    // Nome e critério têm de combinar: "Mais Ouvida" é volume, "do Ano" é posição.
    for (const c of CATEGORIAS) {
      if (/Mais (Ouvida|Visto|Vendida|Vendido)/.test(c.rotulo)) expect(c.medida).toBe("volume");
      if (/do Ano$/.test(c.rotulo)) expect(c.medida).not.toBe("volume");
    }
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

describe("as datas, que existem em dois formatos", () => {
  test("o banco guarda aaaa-mm-dd: a apuração tem de achar o ano mesmo assim", async () => {
    // A consulta procurava "%/2026", formato da planilha. No banco não há barra
    // nenhuma: os cinco charts de música sairiam vazios ao apurar.
    const lite = new Database(":memory:");
    lite.run("CREATE TABLE chart_semana (chart TEXT, data TEXT, pos INTEGER, titulo TEXT, valor INTEGER, genero TEXT)");
    lite.run("INSERT INTO chart_semana VALUES ('SPOTIFY','2026-01-07',1,'TED - a',10,'POP'),('SPOTIFY','2025-12-31',1,'TED - velha',10,'POP')");
    const db = { prepare: (sql: string) => ({ bind: (...p: never[]) => ({ all: async () => ({ results: lite.query(sql).all(...p) }) }) }) };
    const r = await carregarLinhasDoAno(db as never, 2026);
    // Sai no formato que o resto da apuração espera, o mesmo dos álbuns.
    expect(r.map((l) => [l.data, l.titulo])).toEqual([["07/01/2026", "TED - a"]]);
  });

  test("as três semanas de álbum com data errada voltam para o lugar delas", () => {
    // Fora de ordem, elas mudam quais são as seis primeiras semanas do álbum.
    const r = linhasDeAlbuns(
      ["23/0/2026", "30/07/2026", "12/08/2026", "28/07/2026"].map((d) => ["", d, "1", "TED - Solivagant", "1"]),
      2026,
    );
    expect(r.map((l) => l.data)).toEqual(["23/06/2026", "30/06/2026", "11/08/2026", "28/07/2026"]);
  });
});

describe("2026 está encerrado em 23/12 (dono, 24/12)", () => {
  test("chart que sair depois não entra, nem de música nem de álbum", async () => {
    const lite = new Database(":memory:");
    lite.run("CREATE TABLE chart_semana (chart TEXT, data TEXT, pos INTEGER, titulo TEXT, valor INTEGER, genero TEXT)");
    lite.run("INSERT INTO chart_semana VALUES ('SPOTIFY','2026-12-23',1,'TED - a',10,'POP'),('SPOTIFY','2026-12-30',1,'TED - nova',10,'POP'),('SPOTIFY','2027-12-29',1,'TED - outra',10,'POP')");
    const db = { prepare: (sql: string) => ({ bind: (...p: never[]) => ({ all: async () => ({ results: lite.query(sql).all(...p) }) }) }) };
    expect((await carregarLinhasDoAno(db as never, 2026)).map((l) => l.data)).toEqual(["23/12/2026"]);
    // Os outros anos seguem inteiros.
    expect((await carregarLinhasDoAno(db as never, 2027)).map((l) => l.data)).toEqual(["29/12/2027"]);
    const albuns = ["23/12/2026", "30/12/2026"].map((d) => ["", d, "1", "TED - Solivagant", "1"]);
    expect(linhasDeAlbuns(albuns, 2026).map((l) => l.data)).toEqual(["23/12/2026"]);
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

describe("cadastro de artistas", () => {
  // O bug: eu lia `SELECT nome, sexo, genero FROM artista_info`. Lá não existe
  // coluna `sexo` — a consulta nem rodava — e o gênero é incompleto (93 de 136
  // linhas). O sexo mora em `artistas` (139 linhas, 121 com sexo), que é o
  // cadastro do jogo. Sem isto o Wrapped sairia sem recorte por sexo nenhum.
  const bancoFalso = (
    artistas: Array<{ nome: string; sexo: string | null; genero_principal: string | null }>,
    info: Array<{ nome: string; genero: string | null }>,
  ) => {
    const vistas: string[] = [];
    const db = {
      prepare(sql: string) {
        vistas.push(sql);
        return {
          bind: () => this.prepare(sql),
          all: async () => ({ results: /FROM artistas/.test(sql) ? artistas : info }),
          run: async () => ({}),
        };
      },
      batch: async () => [],
    };
    return { db: db as never, vistas };
  };

  test("o sexo vem de artistas; artista_info só reforça o gênero", async () => {
    const { db, vistas } = bancoFalso(
      [
        { nome: "TED", sexo: "MULHER", genero_principal: "POP" },
        { nome: "OVERDRIVE", sexo: "GRUPO/DUO", genero_principal: null },
        { nome: "Zaira", sexo: "?", genero_principal: "?" },
      ],
      [
        { nome: "OVERDRIVE", genero: "ALTERNATIVE/ROCK" },
        { nome: "Só nos charts", genero: "LATIN" },
      ],
    );
    const { cadastrados, info } = await carregarCadastro(db);

    expect(vistas.some((s) => /FROM artistas/.test(s))).toBe(true);
    expect(vistas.some((s) => /sexo.*FROM artista_info/s.test(s))).toBe(false);

    expect(info.get("TED")).toEqual({ sexo: "MULHER", genero: "POP" });
    // GRUPO/DUO vira Banda, e o gênero que falta em `artistas` vem do espelho.
    expect(info.get("OVERDRIVE")).toEqual({ sexo: "BANDA", genero: "ALTERNATIVE/ROCK" });
    // "?" é pendência de cadastro: fica fora dos recortes, sem virar erro.
    expect(info.get("ZAIRA")).toEqual({ sexo: undefined, genero: undefined });
    // Quem só existe no espelho também conta como cadastrado.
    expect(cadastrados.has("SO NOS CHARTS")).toBe(true);
    expect(cadastrados.size).toBe(4);
  });
});

describe("gravar a edição cabe no plano gratuito e é tudo ou nada", () => {
  const abrir = () => {
    const lite = new Database(":memory:");
    lite.run("CREATE TABLE wrapped_resultado (ano INTEGER, categoria TEXT, recorte TEXT, pos INTEGER, tipo TEXT, chave TEXT, rotulo TEXT, valor REAL, detalhe TEXT, PRIMARY KEY (ano, categoria, recorte, pos))");
    lite.run("CREATE TABLE wrapped_edicao (ano INTEGER PRIMARY KEY, estado TEXT, criterio TEXT, apurado_em TEXT, liberado_em TEXT, liberado_por TEXT)");
    const conta = { idas: 0 };
    const preparar = (sql: string, p: never[] = []) => ({
      bind: (...q: never[]) => preparar(sql, q),
      executar: () => lite.query(sql).run(...p),
      run: async () => (conta.idas++, lite.query(sql).run(...p)),
      all: async () => (conta.idas++, { results: lite.query(sql).all(...p) }),
    });
    const db = {
      prepare: (sql: string) => preparar(sql),
      batch: async (l: Array<{ executar: () => unknown }>) => (conta.idas++, lite.transaction(() => l.map((x) => x.executar()))()),
    };
    return { lite, db: db as never, conta };
  };
  const linha = (pos: number) => ({ categoria: "musica-do-ano", recorte: "geral", pos, tipo: "musica", chave: `k${pos}`, rotulo: `TED - "É" ${pos}`, valor: 1240.5, detalhe: pos % 2 ? '{"nota":"3x nº1"}' : null });

  test("sete mil linhas em até cinco idas ao banco", async () => {
    const { lite, db, conta } = abrir();
    const todas = Array.from({ length: 7000 }, (_, i) => linha(i + 1));
    expect(await gravarEdicao(db, 2026, todas, {})).toEqual({ gravadas: 7000 });
    expect(conta.idas).toBeLessThanOrEqual(5);
    expect(lite.query("SELECT count(*) n FROM wrapped_resultado").get()).toEqual({ n: 7000 });
    expect(lite.query("SELECT rotulo, valor, detalhe FROM wrapped_resultado WHERE pos = 3").get()).toEqual({ rotulo: 'TED - "É" 3', valor: 1240.5, detalhe: '{"nota":"3x nº1"}' });
    expect(lite.query("SELECT detalhe FROM wrapped_resultado WHERE pos = 2").get()).toEqual({ detalhe: null });
  });

  test("se a gravação falha, a edição anterior continua inteira", async () => {
    const { lite, db } = abrir();
    await gravarEdicao(db, 2026, [linha(1)], {});
    await expect(gravarEdicao(db, 2026, [linha(1), linha(1)], {})).rejects.toThrow();
    expect(lite.query("SELECT count(*) n FROM wrapped_resultado").get()).toEqual({ n: 1 });
  });
});
