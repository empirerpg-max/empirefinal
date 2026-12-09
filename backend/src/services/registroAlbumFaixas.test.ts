import { describe, expect, it } from "bun:test";
import {
  categoriaPorFaixas,
  dentroDaJanela,
  dentroDoPrimeiroMes,
  RETROATIVO,
  diaDaData,
  faixasPorCodigoDeColunas,
} from "./registroAlbumFaixas";
import { derivadosDaAba } from "./cacheKv";

describe("categoriaPorFaixas", () => {
  it("segue as faixas pedidas pelo dono", () => {
    expect(categoriaPorFaixas(5)).toBeNull();
    expect(categoriaPorFaixas(6)).toBe("ÁLBUNS - 6 E 10");
    expect(categoriaPorFaixas(10)).toBe("ÁLBUNS - 6 E 10");
    expect(categoriaPorFaixas(11)).toBe("ÁLBUNS - 11 E 15");
    expect(categoriaPorFaixas(15)).toBe("ÁLBUNS - 11 E 15");
    expect(categoriaPorFaixas(16)).toBe("ÁLBUNS - +15");
    expect(categoriaPorFaixas(null)).toBeNull();
    expect(categoriaPorFaixas(Number.NaN)).toBeNull();
  });
});

describe("dentroDoPrimeiroMes (28 dias, Brasília)", () => {
  // 15:00 UTC = 12:00 em Brasília.
  const agora = new Date("2026-12-09T15:00:00Z");
  it("dia do lançamento até o 28º dia contam; 29º não", () => {
    expect(dentroDoPrimeiroMes("09/12/2026", agora)).toBe(true);
    expect(dentroDoPrimeiroMes("12/11/2026", agora)).toBe(true); // 27 dias atrás = 28º dia
    expect(dentroDoPrimeiroMes("11/11/2026", agora)).toBe(false); // 28 dias atrás = 29º dia
  });
  it("data futura, vazia ou inválida não conta", () => {
    expect(dentroDoPrimeiroMes("10/12/2026", agora)).toBe(false);
    expect(dentroDoPrimeiroMes("", agora)).toBe(false);
    expect(dentroDoPrimeiroMes("abc", agora)).toBe(false);
  });
  it("usa o dia de Brasília perto da meia-noite UTC", () => {
    // 02:00 UTC do dia 07/01 = 23:00 de 06/01 em Brasília → ainda 28º dia de 10/12.
    expect(dentroDoPrimeiroMes("10/12/2026", new Date("2027-01-07T02:00:00Z"))).toBe(true);
  });
  it("aceita número de série do Sheets", () => {
    expect(diaDaData("46304")).toBe(Date.UTC(2026, 9, 9)); // 09/10/2026
  });
});

describe("faixasPorCodigoDeColunas", () => {
  it("cruza E (faixas) com R (código) e ignora vazios", () => {
    const mapa = faixasPorCodigoDeColunas(
      [["12"], [""], ["8"]],
      [["EMPALBM001"], ["EMPALBM002"], ["empalbm003"]],
    );
    expect(mapa).toEqual({ empalbm001: 12, empalbm003: 8 });
  });
});

it("escrita em EDIÇÃO CHARTS ÁLBUMS esquece o cache de faixas", () => {
  expect(derivadosDaAba("EDIÇÃO CHARTS ÁLBUMS")).toContain("edicaoChartsAlbuns:faixas-por-codigo");
});

describe("exceções (09/12/2026)", () => {
  const dia = (iso: string) => new Date(`${iso}T15:00:00Z`);
  it("álbuns antigos da lista valem até 21/01/2027; dia 22 não", () => {
    expect(dentroDaJanela("EMPALBM061", "09/09/2026", dia("2026-12-09"))).toBe(true);
    expect(dentroDaJanela("EMPALBM095", "11/11/2026", dia("2027-01-21"))).toBe(true);
    expect(dentroDaJanela("EMPALBM061", "09/09/2026", dia("2027-01-22"))).toBe(false);
  });
  it("pré-flourish: 49 dias do lançamento (25/11 → até 12/01)", () => {
    expect(dentroDaJanela("EMPALBM099", "25/11/2026", dia("2027-01-12"))).toBe(true);
    expect(dentroDaJanela("EMPALBM099", "25/11/2026", dia("2027-01-13"))).toBe(false);
  });
  it("álbum fora da lista segue os 28 dias", () => {
    expect(dentroDaJanela("EMPALBM001", "09/09/2026", dia("2026-12-09"))).toBe(false);
    expect(dentroDaJanela("EMPALBM001", "01/12/2026", dia("2026-12-09"))).toBe(true);
  });
  it("retroativo: 1 linha por jogador por álbum", () => {
    const chaves = RETROATIVO.map((r) => `${r.codigo}|${r.jogador}`);
    expect(new Set(chaves).size).toBe(chaves.length);
    expect(RETROATIVO.length).toBe(17);
  });
});
