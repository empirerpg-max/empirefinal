// O Wrapped de cada artista: o ano dele nas mesmas 21 categorias da premiação.
//
// O que não pode acontecer: o individual dizer um número e a premiação outro. Por
// isso os dois saem da mesma apuração, e o teste compara um com o outro.
//
// Uso: bun test scripts/wrapped-individual.test.ts
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import type { InfoArtista, LinhaAno } from "../backend/src/services/wrapped/apuracao";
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
