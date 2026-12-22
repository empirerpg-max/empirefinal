import { describe, expect, test } from "bun:test";
import { CATEGORIAS_BETA, estilosDe, filtrarGlobal, filtrarPais, linhaDoChart, linhaDoPais, paisesDe, rotuloUnidade } from "./leituras";

describe("categorias", () => {
  test("abas da planilha iguais às de hoje", () => {
    expect(CATEGORIAS_BETA.hot100.tab).toBe("BILLBOARD HOT 100");
    expect(CATEGORIAS_BETA.albums.tab).toBe("DADOS ÁLBUNS");
    expect(CATEGORIAS_BETA.spotify.countryTab).toBe("SPOTIFY COUNTRIES");
    expect(CATEGORIAS_BETA.paradas.tab).toBe("PARADAS OFICIAIS");
  });
  test("unidade do valor", () => {
    expect(rotuloUnidade(CATEGORIAS_BETA.hot100)).toBe("PTS SEMANA");
    expect(rotuloUnidade(CATEGORIAS_BETA.youtube)).toBe("VIEWS SEMANA");
    expect(rotuloUnidade(CATEGORIAS_BETA.albums)).toBe("UNIDADES SEMANA");
    expect(rotuloUnidade(CATEGORIAS_BETA.spotify)).toBe("SEMANA");
    expect(rotuloUnidade(CATEGORIAS_BETA.sales)).toBe("SEMANA");
  });
});

describe("linhaDoChart", () => {
  test("cadeia de campos e total", () => {
    const l = linhaDoChart({ pos: "2", tit: "A - B", art: "A", val: "10", valTotal: "99", st: "↑", style: "Pop" }, "spotify");
    expect(l).toMatchObject({ pos: "2", tit: "A - B", art: "A", val: "10", valTotal: "99", st: "↑", estilo: "Pop" });
  });
  test("Global 100 nunca mostra o total", () => {
    expect(linhaDoChart({ pos: "1", tit: "x", valTotal: "99" }, "hot100").valTotal).toBe("");
  });
  test("padrões: posição '-', valor '0', movimento '='", () => {
    expect(linhaDoChart({}, "sales")).toMatchObject({ pos: "-", tit: "—", val: "0", st: "=" });
  });
  test("país", () => {
    expect(linhaDoPais({ pos: "1", tit: "t", art: "a", val: "5", pais: "BRASIL" }).pais).toBe("BRASIL");
  });
});

describe("filtros", () => {
  const rows = [
    { tit: "Nova - Vidro", art: "Nova", style: "Pop" },
    { tit: "Lumi - Neon", art: "Lumi", style: "Hip-Hop" },
  ];
  test("estilo e busca mantêm a ordem", () => {
    expect(filtrarGlobal(rows, { hasStyle: true, estilo: "Pop", busca: "" })).toHaveLength(1);
    expect(filtrarGlobal(rows, { hasStyle: true, estilo: "ALL", busca: "neon" })[0].art).toBe("Lumi");
    expect(filtrarGlobal(rows, { hasStyle: false, estilo: "Pop", busca: "" })).toHaveLength(2);
  });
  test("estilos da API ou tirados das linhas", () => {
    expect(estilosDe(["X"], rows, true)).toEqual(["X"]);
    expect(estilosDe([], rows, true)).toEqual(["Hip-Hop", "Pop"]);
    expect(estilosDe([], rows, false)).toEqual([]);
  });
  test("países: alfabética; paradas: pela ordem da planilha", () => {
    const r = [{ pais: "Japão", ordem: "2" }, { pais: "Brasil", ordem: "3" }, { pais: "Reino Unido", ordem: "1" }];
    expect(paisesDe(r, false)).toEqual(["Brasil", "Japão", "Reino Unido"]);
    expect(paisesDe(r, true)).toEqual(["Reino Unido", "Japão", "Brasil"]);
  });
  test("filtro de país busca também no país", () => {
    const r = [{ tit: "a", art: "b", pais: "BRASIL" }, { tit: "c", art: "d", pais: "JAPÃO" }];
    expect(filtrarPais(r, "", "japão")).toHaveLength(1);
    expect(filtrarPais(r, "BRASIL", "")).toHaveLength(1);
  });
});
