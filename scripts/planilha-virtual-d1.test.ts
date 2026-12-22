import { test, expect, beforeEach } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
import {
  PLANILHA_VIRTUAL_CREATE_STATEMENTS,
  parseA1,
  lerIntervalo,
  gravarIntervalo,
  proximaLinhaAppend,
  removerLinhas,
  limparIntervalo,
  substituirAba,
  itemFila,
  chaveDaLinha,
  chaveDeBusca,
  linhasPorChaveVirtual,
} from "../backend/src/services/planilhaVirtualD1";

let db: any;
beforeEach(() => {
  const sqlite = instalarFakeD1();
  for (const s of PLANILHA_VIRTUAL_CREATE_STATEMENTS) sqlite.exec(s);
  db = (globalThis as any).__CATALOGO_DB__;
});

test("parseA1", () => {
  expect(parseA1("A:ZZ")).toEqual({ c1: 0, r1: 1, c2: 701, r2: null });
  expect(parseA1("A2:A20000")).toEqual({ c1: 0, r1: 2, c2: 0, r2: 20000 });
  expect(parseA1("F5")).toEqual({ c1: 5, r1: 5, c2: 5, r2: 5 });
  expect(parseA1("A1:I1")).toEqual({ c1: 0, r1: 1, c2: 8, r2: 1 });
});

test("gravar e ler devolve aparado como o Sheets", async () => {
  await db.batch(await gravarIntervalo("p", "Aba", "A1:C3", [["a", "", ""], ["", "", ""], ["x", "y", ""]]));
  expect(await lerIntervalo("p", "Aba", "A:ZZ")).toEqual([["a"], [], ["x", "y"]]);
  expect(await lerIntervalo("p", "Aba", "B3:C3")).toEqual([["y"]]);
  expect(await lerIntervalo("p", "Aba", "A5:C9")).toEqual([]);
});

test("intervalo que começa no meio devolve a partir da primeira linha pedida", async () => {
  await db.batch(await substituirAba("p", "M", [["h"], [], ["a", "b"]]));
  expect(await lerIntervalo("p", "M", "A2:B3")).toEqual([[], ["a", "b"]]);
});

test("valor gravado volta literal (sem reformatar)", async () => {
  await db.batch(await gravarIntervalo("p", "Aba", "A1:C1", [["2026-11-18", "0123", 95]]));
  expect(await lerIntervalo("p", "Aba", "A1:C1")).toEqual([["2026-11-18", "0123", "95"]]);
});

test("append cai depois da última linha com QUALQUER célula", async () => {
  await db.batch(await gravarIntervalo("p", "MV", "A1:B2", [["h1", "h2"], ["v", ""]]));
  await db.batch(await gravarIntervalo("p", "MV", "T7", [["thumb-padrao"]]));
  expect(await proximaLinhaAppend("p", "MV")).toBe(8);
});

test("removerLinhas desloca as de baixo", async () => {
  await db.batch(await substituirAba("p", "R", [["h"], ["1"], ["2"], ["3"]]));
  await db.batch(await removerLinhas("p", "R", [2]));
  expect(await lerIntervalo("p", "R", "A:A")).toEqual([["h"], ["2"], ["3"]]);
  await db.batch(await removerLinhas("p", "R", [1, 3]));
  expect(await lerIntervalo("p", "R", "A:A")).toEqual([["2"]]);
});

test("gravação parcial preserva as outras células da linha", async () => {
  await db.batch(await substituirAba("p", "S", [["a", "b", "c"]]));
  await db.batch(await gravarIntervalo("p", "S", "B1", [["X"]]));
  expect(await lerIntervalo("p", "S", "A1:C1")).toEqual([["a", "X", "c"]]);
});

test("limparIntervalo esvazia só as células pedidas", async () => {
  await db.batch(await substituirAba("p", "L", [["a", "b", "c"], ["d"]]));
  await db.batch(await limparIntervalo("p", "L", "B1:C2"));
  expect(await lerIntervalo("p", "L", "A:ZZ")).toEqual([["a"], ["d"]]);
});

test("itemFila entra na fila", async () => {
  await db.batch([itemFila("p", "MV", "update", "A2:B2", [["x", "y"]])]);
  const r = await db.prepare("SELECT aba, operacao, intervalo, valores_json FROM fila_backup_planilha").all();
  expect(r.results).toEqual([{ aba: "MV", operacao: "update", intervalo: "A2:B2", valores_json: '[["x","y"]]' }]);
});

test("C1: gravação montada com leitura velha é recusada e não sobrescreve a linha", async () => {
  await db.batch(await substituirAba("p", "C", [["a", "b", "c"]]));
  const velhos = await gravarIntervalo("p", "C", "A1", [["X"]]); // leu a linha antes
  await db.batch(await gravarIntervalo("p", "C", "C1", [["Z"]])); // outra gravação no meio
  await expect(db.batch(velhos)).rejects.toThrow();
  expect(await lerIntervalo("p", "C", "A1:C1")).toEqual([["a", "b", "Z"]]);
});

test("C1: limpeza montada com leitura velha também é recusada", async () => {
  await db.batch(await substituirAba("p", "C", [["a", "b"]]));
  const velhos = await limparIntervalo("p", "C", "A1");
  await db.batch(await gravarIntervalo("p", "C", "B1", [["Y"]]));
  await expect(db.batch(velhos)).rejects.toThrow();
  expect(await lerIntervalo("p", "C", "A1:B1")).toEqual([["a", "Y"]]);
});

// --- Chave indexada por aba (Fórum "D1 primeiro", fases 2 e 3) -------------
// POR QUE EXISTE: com as abas do Fórum no porteiro, o tópico precisa pegar SÓ
// as linhas de comentário dele. Sem a chave, cada abertura leria a aba inteira
// (~1.400 linhas de "Comentarios_Musicas") — era justamente o custo que a
// migração veio tirar.

test("chaveDaLinha: coluna certa por aba, normalizada; aba sem regra = nula", () => {
  expect(chaveDaLinha("Comentarios_Musicas", ["Musica_1762 ", "42", "Ana", "oi"])).toBe("musica_1762");
  expect(chaveDaLinha("Musicas", ["01/01/2026", " TOP_9 ", "audio"])).toBe("top_9");
  expect(chaveDaLinha("Music Videos", ["u", "titulo", "msg", "", "", " 1638 "])).toBe("1638");
  expect(chaveDaLinha("Extra_Musicas", ["EMP457", "[]"])).toBe("emp457");
  expect(chaveDaLinha("Comentarios_Musicas", ["", "42"])).toBe(null);
  expect(chaveDaLinha("VIDEOS_PENDENTES_EMPIRE_TV", ["x", "y"])).toBe(null);
});

test("chaveDeBusca iguala acento, caixa e espaço invisível (mesma regra do resto do app)", () => {
  expect(chaveDeBusca(" Álbum  X ")).toBe("album x");
  expect(chaveDeBusca("ID​7")).toBe("id7");
});

test("linhasPorChaveVirtual: cabeçalho + só as linhas do tópico", async () => {
  await db.batch(
    await substituirAba("p", "Comentarios_Musicas", [
      ["ID do tópico", "Jogador", "Nome", "Comentário"],
      ["musica_1", "1", "Ana", "primeiro"],
      ["musica_2", "2", "Bia", "de outro tópico"],
      ["MUSICA_1", "3", "Caio", "mesmo tópico, caixa diferente"],
    ]),
  );
  const linhas = await linhasPorChaveVirtual("p", "Comentarios_Musicas", ["musica_1"]);
  expect(linhas?.map((l) => l.linha)).toEqual([1, 2, 4]);
  expect(JSON.parse(linhas![2].celulas_json)[3]).toBe("mesmo tópico, caixa diferente");
});

test("gravar por intervalo e append mantêm a chave em dia", async () => {
  await db.batch(await substituirAba("p", "Comentarios_Musicas", [["ID do tópico"], ["musica_1", "1", "Ana", "oi"]]));
  // Editar o texto (coluna D) não mexe na chave.
  await db.batch(await gravarIntervalo("p", "Comentarios_Musicas", "D2", [["editado"]]));
  expect((await linhasPorChaveVirtual("p", "Comentarios_Musicas", ["musica_1"]))?.length).toBe(2);
  // Mudar a coluna A muda a chave.
  await db.batch(await gravarIntervalo("p", "Comentarios_Musicas", "A2", [["musica_9"]]));
  expect((await linhasPorChaveVirtual("p", "Comentarios_Musicas", ["musica_1"]))?.length).toBe(1);
  expect((await linhasPorChaveVirtual("p", "Comentarios_Musicas", ["musica_9"]))?.length).toBe(2);
});

test("linha de aba sem chave e pedido sem chave não quebram", async () => {
  await db.batch(await substituirAba("p", "Aba", [["h"], ["a"]]));
  // Aba sem regra de chave: só o cabeçalho volta (nenhuma linha tem chave).
  expect((await linhasPorChaveVirtual("p", "Aba", ["x"]))?.map((l) => l.linha)).toEqual([1]);
  expect(await linhasPorChaveVirtual("p", "Comentarios_Musicas", [""])).toBe(null);
});
