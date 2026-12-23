import { describe, expect, test } from "bun:test";
import {
  ABAS_MEUS_LANCAMENTOS,
  albunsAntigosDoArtista,
  artistasDoJogador,
  corpoPublicar,
  erroAoPublicar,
  exigeFoco,
  filtrarPorTitulo,
  rotuloEncontrados,
} from "./meusLancamentos";

describe("meus lançamentos", () => {
  test("as quatro abas, na ordem do protótipo", () => {
    expect(ABAS_MEUS_LANCAMENTOS.map((a) => a.rotulo)).toEqual(["Músicas", "Vídeos", "Álbuns", "Pre-save"]);
  });
  test("busca por título sem diferenciar maiúscula; vazia devolve tudo", () => {
    const l = [{ titulo: "Vidro Quebrado" }, { titulo: "Neon" }];
    expect(filtrarPorTitulo(l, "VIDRO")).toEqual([{ titulo: "Vidro Quebrado" }]);
    expect(filtrarPorTitulo(l, "  ")).toHaveLength(2);
    expect(filtrarPorTitulo(l, "zzz")).toHaveLength(0);
  });
  test("rótulo da contagem", () => {
    expect(rotuloEncontrados(3, 3, "")).toBe("Lançamentos Encontrados (3)");
    expect(rotuloEncontrados(1, 3, "vi")).toBe("Lançamentos Encontrados (1 de 3)");
  });
  test("artistas do jogador: sem repetir nem vazio, o principal primeiro", () => {
    expect(artistasDoJogador({ artistName: "Nova Valente", associatedArtists: ["Nova Valente", "  ", "Íris Sol", "iris sol"] })).toEqual(["Nova Valente", "Íris Sol"]);
    expect(artistasDoJogador(null)).toEqual([]);
  });
  test("material antigo só do artista escolhido", () => {
    const l = [{ artista: "Íris Sol", id: "1" }, { artista: "Nova Valente", id: "2" }];
    expect(albunsAntigosDoArtista(l, "iris sol").map((a) => a.id)).toEqual(["1"]);
    expect(albunsAntigosDoArtista(l, "")).toEqual([]);
  });
  test("foco: obrigatório fora de TRACKLIST ALBUM, salvo se já travado", () => {
    expect(exigeFoco("LEAD SINGLE", null)).toBe(true);
    expect(exigeFoco("LEAD SINGLE", "Brasil")).toBe(false);
    expect(exigeFoco("TRACKLIST ALBUM", null)).toBe(false);
    expect(erroAoPublicar("LEAD SINGLE", "", null)).toBe("Escolha o foco do lançamento.");
    expect(erroAoPublicar("LEAD SINGLE", "Brasil", null)).toBeNull();
    expect(erroAoPublicar("TRACKLIST ALBUM", "", null)).toBeNull();
  });
  test("corpo do publicar", () => {
    expect(corpoPublicar({ musicaRowIndex: 7, titulo: "Ana - X", codigoUnico: "EMP1" }, "", "")).toEqual({ musicaRowIndex: 7, titulo: "Ana - X", codigoUnico: "EMP1", nomeJogador: "Jogador", tipoSingle: "LEAD SINGLE" });
    expect(corpoPublicar({ musicaRowIndex: 7, titulo: "Ana - X" }, "João", "REMIX")).toEqual({ musicaRowIndex: 7, titulo: "Ana - X", codigoUnico: undefined, nomeJogador: "João", tipoSingle: "REMIX" });
  });
});
