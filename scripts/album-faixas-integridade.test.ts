// Integridade das faixas de um álbum recém-lançado.
//
// Caso real que motivou isto (álbum "Clara Kant - pré-flourish", EMPALBM099,
// 25/11/2026): a faixa 4 ("Clara Kant - Huntress") ficou com linha em
// "Musicas" (linha 908) mas SEM linha em "EDIÇÃO CHARTS" e SEM Código único
// (Musicas!Z vazio) — e o lançamento mesmo assim contou a faixa como gravada
// e respondeu "sucesso", sem log nenhum. Sem código, a faixa não entra nos
// charts, não cruza comentários e nem espelha pro D1 direito (chave "c:|…").
//
// Uso: bun test scripts/album-faixas-integridade.test.ts
import { test, expect } from "bun:test";
const I = await import("../backend/src/controllers/faixasDoAlbumIntegridade.ts");

const completa = { num: 1, titulo: "Clara Kant - Superhuman", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1058" };

test("faixa com Musicas + EDIÇÃO CHARTS + código está completa", () => {
  expect(I.faixaEstaCompleta(completa)).toBe(true);
  expect(I.motivoIncompleta(completa)).toBeNull();
});

test("faixa sem linha em EDIÇÃO CHARTS é incompleta (caso Huntress)", () => {
  const f = { ...completa, num: 4, titulo: "Clara Kant - Huntress", edicaoChartsOk: false, codigoUnico: "" };
  expect(I.faixaEstaCompleta(f)).toBe(false);
  expect(I.motivoIncompleta(f)).toBe("não entrou em EDIÇÃO CHARTS e ficou sem Código único");
});

test("faixa que entrou nos charts mas ficou sem Código único é incompleta", () => {
  const f = { ...completa, codigoUnico: "" };
  expect(I.faixaEstaCompleta(f)).toBe(false);
  expect(I.motivoIncompleta(f)).toBe("ficou sem Código único");
});

test("faixa que nem chegou em Musicas é incompleta", () => {
  const f = { ...completa, musicasOk: false, edicaoChartsOk: false, codigoUnico: "" };
  expect(I.motivoIncompleta(f)).toBe("não foi gravada em Musicas");
});

test("resumo separa completas de incompletas e nunca conta incompleta como gravada", () => {
  const r = I.resumoDasFaixas([
    completa,
    { num: 2, titulo: "Clara Kant - affection", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1059" },
    { num: 3, titulo: "Clara Kant - hunger", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1060" },
    { num: 4, titulo: "Clara Kant - Huntress", musicasOk: true, edicaoChartsOk: false, codigoUnico: "" },
  ]);
  expect(r.completas).toBe(3);
  expect(r.incompletas.map((f) => f.num)).toEqual([4]);
  expect(r.mensagem).toBe(
    'Faixa 4 ("Clara Kant - Huntress") não entrou em EDIÇÃO CHARTS e ficou sem Código único.',
  );
});

test("álbum inteiro gravado não gera mensagem nenhuma", () => {
  const r = I.resumoDasFaixas([completa]);
  expect(r.incompletas).toEqual([]);
  expect(r.mensagem).toBeNull();
});

// A regra que o pré-flourish quebrou e ninguém viu: o álbum declara N faixas
// em "EDIÇÃO CHARTS ÁLBUMS"!E, mas só M entraram de verdade em Musicas.
test("declarado x real: acusa álbum que ficou com menos faixas do que diz ter", () => {
  const d = I.conferirContagem({ album: "Clara Kant - pré-flourish", declaradas: 13, reais: 4 });
  expect(d.ok).toBe(false);
  expect(d.faltando).toBe(9);
  expect(d.mensagem).toBe(
    'Álbum "Clara Kant - pré-flourish" diz ter 13 faixa(s) mas só 4 estão em Musicas (faltam 9).',
  );
});

test("declarado x real: álbum coerente passa", () => {
  const d = I.conferirContagem({ album: "TED - end of route", declaradas: 16, reais: 16 });
  expect(d.ok).toBe(true);
  expect(d.mensagem).toBeNull();
});

// ---- Varredura das abas (auditarAlbuns) ----
// Linhas reduzidas às colunas que importam, com os VALORES REAIS de produção
// do caso pré-flourish (Albuns 110, Musicas 905-908, EC 1059-1061, ECA 100).
function col(pares: Record<number, string>, tamanho = 26): string[] {
  const l = new Array(tamanho).fill("");
  for (const [i, v] of Object.entries(pares)) l[Number(i)] = v;
  return l;
}

const ABAS = {
  albuns: [
    col({ 6: "Nome" }),
    col({ 6: "Clara Kant - pré-flourish", 11: "EMPALBM099" }),
    col({ 6: "TED - end of route", 11: "EMPALBM100" }),
  ],
  musicas: [
    col({ 7: "Nome da música" }),
    col({ 7: "Clara Kant - Superhuman", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1058" }),
    col({ 7: "Clara Kant - affection", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1059" }),
    col({ 7: "Clara Kant - hunger", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1060" }),
    col({ 7: "Clara Kant - Huntress", 10: "Clara Kant - pré-flourish", 23: "Sim" }),
    col({ 7: "TED - speakers", 10: "TED - end of route", 23: "Não", 25: "EMP1090" }),
  ],
  edicaoChartsAlbuns: [
    col({ 3: "NOME DO ALBUM" }),
    col({ 3: "Clara Kant - pré-flourish", 4: "13", 17: "EMPALBM099" }),
    col({ 3: "TED - end of route", 4: "1", 17: "EMPALBM100" }),
  ],
  edicaoCharts: [
    col({ 1: "MÚSICA" }),
    // Repare: a linha 1059 de verdade diz "shame", não "Superhuman".
    col({ 1: "Clara Kant - shame", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "Clara Kant - affection", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "Clara Kant - hunger", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "TED - speakers", 4: "TED - end of route" }),
  ],
};

test("a varredura acha o pré-flourish e descreve os três defeitos", () => {
  const achados = I.auditarAlbuns(ABAS);
  const pre = achados.find((a) => a.album === "Clara Kant - pré-flourish");
  expect(pre).toBeDefined();
  expect(pre!.codigoUnico).toBe("EMPALBM099");
  expect(pre!.declaradas).toBe(13);
  expect(pre!.reais).toBe(4);
  expect(pre!.faltando).toBe(9);
  expect(pre!.semCodigo).toEqual(["Clara Kant - Huntress"]);
  // "Superhuman" está em Musicas mas EDIÇÃO CHARTS tem "shame" naquela linha.
  expect(pre!.foraDosCharts).toEqual(["Clara Kant - Superhuman", "Clara Kant - Huntress"]);
  expect(pre!.problemas.length).toBe(3);
});

test("álbum coerente não vira problema", () => {
  const achados = I.auditarAlbuns(ABAS);
  expect(achados.some((a) => a.album === "TED - end of route")).toBe(false);
});

test("álbum sem linha em EDIÇÃO CHARTS ÁLBUMS não acusa falta de faixa", () => {
  const achados = I.auditarAlbuns({
    ...ABAS,
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" })],
  });
  const pre = achados.find((a) => a.album === "Clara Kant - pré-flourish");
  expect(pre!.problemas.some((p) => p.includes("diz ter"))).toBe(false);
});
