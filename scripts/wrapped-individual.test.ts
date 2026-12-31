// O Wrapped de cada artista: o ano dele nas mesmas 21 categorias da premiação.
//
// O que não pode acontecer: o individual dizer um número e a premiação outro. Por
// isso os dois saem da mesma apuração, e o teste compara um com o outro.
//
// Uso: bun test scripts/wrapped-individual.test.ts
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import type { InfoArtista, LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { elenco } from "../backend/src/services/wrapped/historia";
import { anosDosArtistas } from "../backend/src/services/wrapped/individual";
import { apurarTudo, gravarEdicao, lerAnoDoArtista, lerArtistasDoAno } from "../backend/src/services/wrapped/edicao";
import { podeVerArtista } from "../backend/src/services/wrapped/individual";

const l = (chart: string, dia: number, pos: number, titulo: string, valor = 0): LinhaAno =>
  ({ chart, data: `${String(dia).padStart(2, "0")}/01/2026`, pos, titulo, valor, genero: "POP" }) as LinhaAno;
const cad = new Set(["TED", "BREMM", "SA5M", "MOON GIRLS", "SA5M & MOON GIRLS", "PEQUENA"]);
const info = new Map<string, InfoArtista>([
  ["TED", { sexo: "HOMEM" }], ["BREMM", { sexo: "HOMEM" }], ["SA5M", { sexo: "MULHER" }], ["PEQUENA", { sexo: "MULHER" }],
]);
const linhas = [
  l("BILLBOARD HOT 100", 1, 1, "TED - Prize"), l("BILLBOARD HOT 100", 8, 4, "TED - Prize"),
  l("BILLBOARD HOT 100", 1, 30, "TED x BREMM - Only Option"),
  l("BILLBOARD HOT 100", 1, 2, "Sa5m - Um"), l("BILLBOARD HOT 100", 1, 90, "Pequena - Quase"),
  l("SPOTIFY", 1, 1, "TED x BREMM - Only Option", 900), l("SPOTIFY", 8, 2, "TED - Prize", 400),
  l("SPOTIFY", 8, 3, "Sa5m & Moon Girls - Dueto", 700),
  l("BILLBOARD 200", 1, 1, "TED - Disco", 50),
];
const resultado = apurarTudo(linhas, cad, info);
const anos = anosDosArtistas(linhas, resultado, cad, (tipo, t) => `capa:${tipo}:${t}`);
const de = (chave: string) => anos.find((a) => a.chave === chave)!;

describe("o ano de cada artista", () => {
  test("todo artista que entrou num chart tem o seu, parceria e membro de dupla também", () => {
    expect(anos.map((a) => a.chave).sort()).toEqual(["BREMM", "MOON GIRLS", "PEQUENA", "SA5M", "SA5M & MOON GIRLS", "TED"]);
  });
  test("as maiores músicas vêm do Hot 100, da maior para a menor, com capa e lugar geral", () => {
    const top = de("TED").top;
    expect(top.map((m) => m.titulo)).toEqual(["TED - Prize", "TED x BREMM - Only Option"]);
    expect(top[0]).toMatchObject({ valor: 160, pos: 1, semanas: 2, melhor: 1, capa: "capa:musica:TED - Prize" });
  });
  test("cada categoria de obra traz a melhor obra dele", () => {
    const m = Object.fromEntries(de("TED").maiores.map((x) => [x.categoria, x]));
    expect(m["spotify-volume"]).toMatchObject({ titulo: "TED x BREMM - Only Option", valor: 900, pos: 1 });
    expect(m["spotify-musica"]).toMatchObject({ titulo: "TED x BREMM - Only Option", valor: 100 });
    expect(m["album-do-ano"]).toMatchObject({ titulo: "TED - Disco", capa: "capa:album:TED - Disco" });
    expect(m["youtube-volume"]).toBeUndefined();
  });
  test("as colocações são as da premiação, com o recorte dele junto", () => {
    const c = de("PEQUENA").colocacoes.find((x) => x.categoria === "artista-do-ano")!;
    const geral = resultado.find((r) => r.categoria === "artista-do-ano" && r.recorte === "geral" && r.chave === "PEQUENA")!;
    expect(c.pos).toBe(geral.pos);
    expect(c.valor).toBe(geral.valor);
    expect(c.recorte).toEqual({ rotulo: "Feminino", pos: 2 });
  });
  test("os totais somam o ano inteiro", () => {
    expect(de("TED").totais).toMatchObject({ SPOTIFY: 1300, "BILLBOARD 200": 50 });
    expect(de("TED").hot).toEqual({ musicas: 2, semanas: 3, top10: 2, numero1: 1, melhor: 1 });
    expect(de("PEQUENA").totais.SPOTIFY).toBeUndefined();
  });
});

describe("as categorias novas no ano do artista", () => {
  const s = (chart: string, data: string, pos: number, titulo: string, valor = 0): LinhaAno => ({ chart, data, pos, titulo, valor, genero: "POP" }) as LinhaAno;
  // Prize of the Year virou single em 20/01 (ver singles.ts).
  const ano = [
    s("SPOTIFY", "13/01/2026", 9, "TED - Prize of the Year", 5), s("SPOTIFY", "20/01/2026", 1, "TED - Prize of the Year", 100),
    s("APPLE MUSIC", "20/01/2026", 2, "TED - Prize of the Year", 10), s("SPOTIFY", "14/07/2026", 1, "TED - Prize of the Year", 300),
    s("SPOTIFY", "14/07/2026", 2, "Sa5m - Um", 80),
    s("BILLBOARD HOT 100", "20/01/2026", 1, "TED - Prize of the Year"), s("BILLBOARD HOT 100", "14/07/2026", 12, "TED - Prize of the Year"),
    s("BILLBOARD HOT 100", "14/07/2026", 3, "Sa5m - Um"),
  ];
  const r = apurarTudo(ano, cad, info);
  const lista = anosDosArtistas(ano, r, cad, () => "");
  const maiores = (chave: string) => Object.fromEntries(lista.find((a) => a.chave === chave)!.maiores.map((m) => [m.categoria, m]));

  test("a estreia e a melhor semana trazem a data e o valor da premiação", () => {
    expect(maiores("TED")["streaming-estreia"]).toMatchObject({ valor: 110, quando: "20/01", pos: 1 });
    expect(maiores("TED")["semana-do-ano"]).toMatchObject({ valor: 300, quando: "14/07", pos: 1 });
    expect(maiores("SA5M")["semana-do-ano"]).toMatchObject({ valor: 80, pos: 2 });
    expect(maiores("SA5M")["streaming-estreia"]).toBeUndefined();
  });
  test("cada lado conta só as suas semanas", () => {
    expect(maiores("TED")["lado-a-spotify"]).toMatchObject({ valor: 105, semanas: 2 });
    expect(maiores("TED")["lado-b-spotify"]).toMatchObject({ valor: 300, semanas: 1 });
    expect(maiores("TED")["lado-b-musica"]).toMatchObject({ valor: 40, pos: 2, melhor: 12 });
    expect(maiores("SA5M")["lado-a-musica"]).toBeUndefined();
  });
  test("todo número do individual é o mesmo da premiação", () => {
    for (const a of lista) for (const m of a.maiores) {
      const g = r.find((x) => x.categoria === m.categoria && x.recorte === "geral" && x.pos === m.pos)!;
      expect([m.categoria, m.titulo, m.valor]).toEqual([g.categoria, g.rotulo, g.valor]);
    }
    const icon = lista.find((a) => a.chave === "SA5M")!.colocacoes.find((c) => c.categoria === "lado-b-artista");
    expect(icon).toMatchObject({ rotulo: "Icon do Lado B", pos: 1 });
  });
});

describe("quem vê o quê", () => {
  test("antes de liberar só a administração; depois, cada um os seus", () => {
    const meus = ["Ted"];
    expect(podeVerArtista({ admin: true, liberada: false, meus: [], chave: "SA5M" })).toBe(true);
    expect(podeVerArtista({ admin: false, liberada: false, meus, chave: "TED" })).toBe(false);
    expect(podeVerArtista({ admin: false, liberada: true, meus, chave: "TED" })).toBe(true);
    expect(podeVerArtista({ admin: false, liberada: true, meus, chave: "SA5M" })).toBe(false);
  });
});

test("grava junto da edição e lê um artista por vez", async () => {
  const lite = new Database(":memory:");
  lite.run("CREATE TABLE wrapped_resultado (ano INTEGER, categoria TEXT, recorte TEXT, pos INTEGER, tipo TEXT, chave TEXT, rotulo TEXT, valor REAL, detalhe TEXT, PRIMARY KEY (ano, categoria, recorte, pos))");
  lite.run("CREATE TABLE wrapped_edicao (ano INTEGER PRIMARY KEY, estado TEXT, criterio TEXT, apurado_em TEXT, liberado_em TEXT, liberado_por TEXT)");
  lite.run("CREATE TABLE wrapped_artista (ano INTEGER, chave TEXT, rotulo TEXT, dados TEXT, PRIMARY KEY (ano, chave))");
  const p = (sql: string, a: never[] = []) => ({
    bind: (...b: never[]) => p(sql, b),
    executar: () => lite.query(sql).run(...a),
    all: async () => ({ results: lite.query(sql).all(...a) }),
  });
  const db = { prepare: (s: string) => p(s), batch: async (x: Array<{ executar: () => unknown }>) => lite.transaction(() => x.map((y) => y.executar()))() } as never;
  await gravarEdicao(db, 2026, resultado, {}, anos);
  await gravarEdicao(db, 2026, resultado, {}, anos);
  expect((await lerArtistasDoAno(db, 2026)).length).toBe(6);
  expect(await lerAnoDoArtista(db, 2026, "TED")).toEqual(de("TED"));
  expect(await lerAnoDoArtista(db, 2026, "NINGUEM")).toBeNull();
});

describe("a história do artista", () => {
  const s = (chart: string, data: string, pos: number, titulo: string, valor = 0): LinhaAno => ({ chart, data, pos, titulo, valor, genero: null }) as LinhaAno;
  const ano = [
    s("BILLBOARD HOT 100", "07/01/2026", 40, "TED - Velha"), s("BILLBOARD HOT 100", "07/01/2026", 12, "TED - Outra"), s("BILLBOARD HOT 100", "14/01/2026", 1, "TED - Nova (feat. Sa5m)"),
    s("BILLBOARD HOT 100", "14/01/2026", 2, "Sa5m - Um"), s("BILLBOARD HOT 100", "14/01/2026", 3, "Sa5m & Moon Girls - Dueto"),
    s("SPOTIFY", "07/01/2026", 1, "TED - Outra", 50), s("SPOTIFY", "04/02/2026", 1, "TED - Nova (feat. Sa5m)", 70), s("SPOTIFY", "11/02/2026", 1, "TED x BREMM - Only Option", 30),
    s("BILLBOARD 200", "07/01/2026", 2, "TED - Disco", 50), s("BILLBOARD 200", "07/01/2026", 1, "TED - Outro disco", 90),
  ];
  const anteriores = [
    { ano: "2025", chart: "SPOTIFY", titulo: "TED - Antiga", melhor: 3, soma: 900 }, { ano: "2025", chart: "BILLBOARD HOT 100", titulo: "TED - Antiga", melhor: 2, soma: 9 },
    { ano: "2025", chart: "SPOTIFY", titulo: "TED - Menor", melhor: 1, soma: 100 }, { ano: "2023", chart: "BILLBOARD HOT 100", titulo: "TED - Só no Hot", melhor: 8, soma: 9 },
  ];
  const lista = anosDosArtistas(ano, apurarTudo(ano, cad, info), cad, (t, x) => `${t}:${x}`, anteriores);
  const de = (chave: string) => lista.find((a) => a.chave === chave)!;

  test("a primeira do ano é a da primeira semana, na melhor posição", () => {
    expect(de("TED").primeira).toEqual({ titulo: "TED - Outra", capa: "musica:TED - Outra", quando: "07/01", posicao: 12 });
  });
  test("o maior mês soma todas as músicas e diz qual puxou", () => {
    expect(de("TED").mes).toEqual({ mes: 2, valor: 100, titulo: "TED - Nova (feat. Sa5m)" });
  });
  test("parceria vale para os dois lados, com convidado e com dupla aberta nos membros", () => {
    expect(de("TED").parcerias.map((p) => [p.nome, p.musicas])).toEqual([["Sa5m", 1], ["BREMM", 1]]);
    expect(de("SA5M").parcerias.map((p) => p.nome).sort()).toEqual(["Moon Girls", "TED"]);
    expect(de("SA5M & MOON GIRLS").parcerias).toEqual([]);
  });
  test("música com dois convidados conta uma vez, e quem passa do quinto parceiro também conta", () => {
    const linhas = [
      s("BILLBOARD HOT 100", "07/01/2026", 1, "TED - Trio (feat. EVA & Rayna)"),
      ...["Raven", "Marco", "Dagny", "Luke", "Kyeh"].map((n, i) => s("BILLBOARD HOT 100", "07/01/2026", i + 2, `TED - Com ${n} (feat. ${n})`)),
    ];
    const ted = anosDosArtistas(linhas, apurarTudo(linhas, cad, info), cad, () => "", []).find((a) => a.chave === "TED")!;
    expect(ted.parcerias).toHaveLength(5);
    expect(ted.divididas).toBe(6);
  });
  test("'desde' é o primeiro ano de todos, mesmo com mais de cinco anos", () => {
    const seis = ["2020", "2021", "2022", "2023", "2024", "2025"].map((a) => ({ ano: a, chart: "SPOTIFY", titulo: "TED - X", melhor: 1, soma: 1 }));
    const ted = anosDosArtistas(ano, apurarTudo(ano, cad, info), cad, () => "", seis).find((a) => a.chave === "TED")!;
    expect(ted.anos).toHaveLength(5);
    expect(ted.desde).toBe("2020");
  });
  test("o vizinho é outro artista, nunca a própria dupla", () => {
    expect(de("TED").vizinho).toMatchObject({ meu: de("TED").colocacoes.find((c) => c.categoria === "artista-do-ano")!.valor });
    expect(["SA5M & Moon Girls", "Sa5m & Moon Girls"]).not.toContain(de("SA5M").vizinho?.rotulo);
  });
  test("os álbuns saem do mais vendido para o menos", () => {
    expect(de("TED").albuns.map((a) => [a.titulo, a.capa])).toEqual([["TED - Outro disco", "album:TED - Outro disco"], ["TED - Disco", "album:TED - Disco"]]);
  });
  test("cada ano anterior traz a mais ouvida, do mais novo para o mais antigo", () => {
    expect(de("TED").anos).toEqual([
      { ano: "2025", titulo: "TED - Antiga", capa: "musica:TED - Antiga", valor: 900, melhor: 2 },
      { ano: "2023", titulo: "TED - Só no Hot", capa: "musica:TED - Só no Hot", valor: 0, melhor: 8 },
    ]);
    expect(de("SA5M").anos).toEqual([]);
  });
});

test("parceria escrita com 'with' conta, e o que vem depois do nome não entra nele", () => {
  const quem = (t: string) => elenco(t, new Set());
  expect(quem("Raven - THE FAME (with Paul Carter)")).toEqual(["Raven", "Paul Carter"]);
  expect(quem("TED - Clown Rodeo (Cowgirl Version with Rayna)")).toEqual(["TED", "Rayna"]);
  expect(quem("Mark - Winter in September feat. Helenna (Remix)")).toEqual(["Mark", "Helenna"]);
  expect(quem("Rayna - Dancing With A Stranger")).toEqual(["Rayna"]);
  expect(quem("Alexxa Hills - deal with it")).toEqual(["Alexxa Hills"]);
});
