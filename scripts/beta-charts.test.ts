import { test, expect } from "bun:test";
import {
  camposDaLinha,
  tituloDoChart,
  semanaAnterior,
  posicaoAnterior,
  etiquetaMomento,
  filaTocavel,
  embaralhar,
  albunsDoForum,
  acharAlbumNoForum,
  tituloSemArtista,
  type LinhaChart,
} from "../src/lib/beta/charts";

const linha = (o: Partial<LinhaChart> = {}): LinhaChart => ({
  pos: 3,
  posTexto: "3",
  titulo: "A",
  artista: "B",
  valor: "10",
  valTotal: "",
  st: "=",
  ...o,
});

test("camposDaLinha mapeia os campos como o ChartsGlobalView", () => {
  const l = camposDaLinha({ posicao: "3", musica: "A", artista: "B", semana: "10", st: "↑" }, "spotify");
  expect(l).toMatchObject({ pos: 3, titulo: "A", artista: "B", valor: "10", st: "↑" });
});

test("camposDaLinha: posição inválida e título ausente", () => {
  const l = camposDaLinha({ pos: "x" }, "spotify");
  expect(l.pos).toBe(0);
  expect(l.titulo).toBe("—");
  expect(l.st).toBe("=");
  expect(l.valor).toBe("0");
});

test("camposDaLinha: hot100 não tem valTotal; outros têm", () => {
  expect(camposDaLinha({ posicao: "1", total: "99" }, "hot100").valTotal).toBe("");
  expect(camposDaLinha({ posicao: "1", total: "99" }, "spotify").valTotal).toBe("99");
});

test("camposDaLinha: st desconhecido vira '=' e capa vem de capa/c", () => {
  expect(camposDaLinha({ status: "??" }, "x").st).toBe("=");
  expect(camposDaLinha({ status: "NEW" }, "x").st).toBe("NEW");
  expect(camposDaLinha({ c: "u.jpg" }, "x").capa).toBe("u.jpg");
});

test("tituloDoChart", () => {
  expect(tituloDoChart(linha())).toBe("B - A");
  expect(tituloDoChart(linha({ artista: "" }))).toBe("A");
});

test("semanaAnterior", () => {
  expect(semanaAnterior(["22/11", "15/11"], "22/11")).toBe("15/11");
  expect(semanaAnterior(["22/11", "15/11"], "15/11")).toBeNull();
  expect(semanaAnterior(["22/11"], "01/01")).toBeNull();
});

test("etiquetaMomento", () => {
  expect(etiquetaMomento(linha({ pos: 1, st: "NEW" }), null)).toEqual({ tipo: "n1", texto: "Nº 1" });
  expect(etiquetaMomento(linha({ st: "NEW" }), null)).toEqual({ tipo: "estreia", texto: "Estreia" });
  expect(etiquetaMomento(linha({ pos: 3, st: "↑" }), 7)).toEqual({ tipo: "subiu", texto: "Subiu 4" });
  expect(etiquetaMomento(linha({ st: "↑" }), null)).toEqual({ tipo: "subiu", texto: "Subiu" });
  expect(etiquetaMomento(linha({ pos: 3, st: "↑" }), 2)).toEqual({ tipo: "subiu", texto: "Subiu" });
  expect(etiquetaMomento(linha({ st: "=" }), 3)).toEqual({ tipo: "mantem", texto: "Mantém a posição" });
  expect(etiquetaMomento(linha({ pos: 5, st: "↓" }), 2)).toEqual({ tipo: "caiu", texto: "Caiu 3" });
  expect(etiquetaMomento(linha({ pos: 3, st: "↓" }), 5)).toEqual({ tipo: "caiu", texto: "Caiu" });
  expect(etiquetaMomento(linha({ pos: 5, st: "↓" }), null)).toEqual({ tipo: "caiu", texto: "Caiu" });
});

test("posicaoAnterior ignora acento/caixa e usa a menor posição", () => {
  const ant = [
    linha({ pos: 9, titulo: "Halo", artista: "Beyoncé" }),
    linha({ pos: 4, titulo: " halo ", artista: "beyonce" }),
    linha({ pos: 1, titulo: "Outra", artista: "X" }),
  ];
  expect(posicaoAnterior(linha({ titulo: "HALO", artista: "Beyonce" }), ant)).toBe(4);
  expect(posicaoAnterior(linha({ titulo: "Nada", artista: "Ninguém" }), ant)).toBeNull();
});

test("posicaoAnterior ignora linhas com pos 0", () => {
  const ant = [linha({ pos: 0, titulo: "A", artista: "B" })];
  expect(posicaoAnterior(linha(), ant)).toBeNull();
});

test("filaTocavel e embaralhar", () => {
  expect(filaTocavel(["a", null, "b"])).toEqual(["a", "b"]);
  const entrada = [1, 2, 3, 4];
  const saida = embaralhar(entrada, () => 0);
  expect(saida).toEqual([2, 3, 4, 1]);
  expect(entrada).toEqual([1, 2, 3, 4]);
  expect([...saida].sort()).toEqual([1, 2, 3, 4]);
});

test("albunsDoForum mapeia como o Fórum (id, título, artista)", () => {
  const a = albunsDoForum([
    { id: "x1", title: "Lover", artist: "Taylor" },
    { titulo: "Midnights", artista: "Taylor" },
    { nome_do_album: "Sem id", act_principal: "Fulano" },
    null,
  ]);
  expect(a).toEqual([
    { id: "x1", titulo: "Lover", artista: "Taylor" },
    { id: "Midnights", titulo: "Midnights", artista: "Taylor" },
  ]);
});

test("acharAlbumNoForum casa título+artista normalizados", () => {
  const albuns = [
    { id: "1", titulo: "Lover", artista: "Taylor Swift" },
    { id: "2", titulo: "Ação  Total", artista: "Beyoncé" },
  ];
  expect(acharAlbumNoForum({ titulo: "ação total", artista: "BEYONCE" }, albuns)).toBe("2");
  expect(acharAlbumNoForum({ titulo: "Lover", artista: "Outro" }, albuns)).toBeNull();
  expect(acharAlbumNoForum({ titulo: "Nada", artista: "Taylor Swift" }, albuns)).toBeNull();
});

test("tituloSemArtista tira o 'Artista - ' do começo (só para mostrar)", () => {
  expect(tituloSemArtista("Hayley Wonderwall - Beautiful Distortion", "Hayley Wonderwall")).toBe("Beautiful Distortion");
  // Sem diferenciar maiúsculas.
  expect(tituloSemArtista("HAYLEY WONDERWALL - Beautiful", "hayley wonderwall")).toBe("Beautiful");
  // Só o prefixo exato: título que só começa com o nome fica igual.
  expect(tituloSemArtista("Louise Forever", "Louise")).toBe("Louise Forever");
  // Título que é só o prefixo fica como está (nunca vazio).
  expect(tituloSemArtista("Louise - ", "Louise")).toBe("Louise - ");
  // Artista vazio não mexe.
  expect(tituloSemArtista("A - B", "")).toBe("A - B");
  expect(tituloSemArtista("A - B", "  ")).toBe("A - B");
});
