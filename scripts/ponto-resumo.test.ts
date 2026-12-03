import { describe, expect, test } from "bun:test";
import { fracaoUtilizada, numeroPonto, lerTextoPontos, resumoPontos, formatarPontos, leituraMusica } from "../src/lib/ponto/resumo";

// Coluna F de verdade (fórmula da planilha): texto por música; G = % usada.
const BRIDA = "300.000 pontos utilizados de 00 pontos disponíveis.";
const EDUARDA = "00 pontos utilizados de 60.000 pontos disponíveis.";
const m = (f: string, g = "") => ({ pontosDisponiveis: f, pontosUtilizados: g });

describe("ponto: texto da coluna F", () => {
  test("os dois textos reais", () => {
    expect(lerTextoPontos(BRIDA)).toEqual({ usados: 300000, disponiveis: 0 });
    expect(lerTextoPontos(EDUARDA)).toEqual({ usados: 0, disponiveis: 60000 });
  });
  test("tolerante: espaços, maiúsculas, ponto/pontos, sem ponto final, sem acento", () => {
    expect(lerTextoPontos("  1.200 PONTOS Utilizados  de 1 ponto disponivel ")).toEqual({ usados: 1200, disponiveis: 1 });
    expect(lerTextoPontos("1 ponto utilizado de 2.500.000 pontos disponíveis")).toEqual({ usados: 1, disponiveis: 2500000 });
  });
  test("vazio ou texto inesperado → null", () => {
    expect(lerTextoPontos("")).toBeNull();
    expect(lerTextoPontos(undefined)).toBeNull();
    expect(lerTextoPontos("100")).toBeNull();
    expect(lerTextoPontos("#REF!")).toBeNull();
    expect(lerTextoPontos("pontos utilizados de pontos disponíveis")).toBeNull();
  });
});

describe("ponto: resumo da semana", () => {
  test("saldo = soma dos disponíveis (restantes); % = usados / (usados + disponíveis)", () => {
    // 300.000 usados, 60.000 restantes → 300.000 / 360.000 = 83,3 % → 83.
    expect(resumoPontos([{ musicas: [m(BRIDA, "100,00%")] }, { musicas: [m(EDUARDA, "0,00%"), m("")] }])).toEqual({ saldo: 60000, percentual: 83 });
  });
  test("sem nenhuma música com texto válido → null (a tela mostra \"—\", nunca NaN)", () => {
    expect(resumoPontos([])).toBeNull();
    expect(resumoPontos([{ musicas: [] }])).toBeNull();
    expect(resumoPontos([{ musicas: [m(""), m("abc", "50,00%")] }])).toBeNull();
  });
  test("tudo zero → 0 %, nunca NaN", () => {
    expect(resumoPontos([{ musicas: [m("00 pontos utilizados de 00 pontos disponíveis.")] }])).toEqual({ saldo: 0, percentual: 0 });
  });
  test("formatarPontos em pt-BR", () => {
    expect(formatarPontos(1200)).toBe("1.200");
    expect(formatarPontos(60000)).toBe("60.000");
    expect(formatarPontos(0)).toBe("0");
  });
});

describe("ponto: leitura da planilha Distribuir (inalterada)", () => {
  test("numeroPonto e fracaoUtilizada como antes", () => {
    expect(numeroPonto("37,5%")).toBe(37.5);
    expect(numeroPonto("")).toBe(0);
    expect(numeroPonto("abc")).toBe(0);
    expect(fracaoUtilizada(25, 75)).toBe(0.25);
    expect(fracaoUtilizada(200, -50)).toBe(1);
  });
});

describe("ponto: leitura por música na planilha Distribuir (F = texto, G = %)", () => {
  test("Brida: 300.000 usados de 00 restantes, G 100,00% → disponível 0, utilizado 300.000 · 100%, barra cheia", () => {
    expect(leituraMusica(BRIDA, "100,00%")).toEqual({ disponivel: "0", utilizado: "300.000", percentual: "100%", fracao: 1 });
  });
  test("Eduarda: 00 usados de 60.000 restantes, G 0,00% → disponível 60.000, barra vazia (mas presente)", () => {
    expect(leituraMusica(EDUARDA, "0,00%")).toEqual({ disponivel: "60.000", utilizado: "0", percentual: "0%", fracao: 0 });
  });
  test("fração = U / (U + D); G vazio → sem percentual; G decimal mantém a vírgula", () => {
    expect(leituraMusica("1.000 pontos utilizados de 3.000 pontos disponíveis.", "")).toEqual({ disponivel: "3.000", utilizado: "1.000", percentual: null, fracao: 0.25 });
    expect(leituraMusica("1 ponto utilizado de 2 pontos disponíveis", "33,33%").percentual).toBe("33,33%");
  });
  test("texto no formato com tudo zero → fração 0, nunca NaN", () => {
    expect(leituraMusica("00 pontos utilizados de 00 pontos disponíveis.", "")).toEqual({ disponivel: "0", utilizado: "0", percentual: null, fracao: 0 });
  });
  test("F e G vazios → \"0%\" e sem barra, como antes", () => {
    expect(leituraMusica("", "")).toEqual({ disponivel: "0%", utilizado: "0%", percentual: null, fracao: null });
    expect(leituraMusica(undefined, undefined)).toEqual({ disponivel: "0%", utilizado: "0%", percentual: null, fracao: null });
  });
  test("valor antigo numérico/% → valor cru e a barra de antes (numeroPonto/fracaoUtilizada)", () => {
    expect(leituraMusica("75", "25")).toEqual({ disponivel: "75", utilizado: "25", percentual: null, fracao: 0.25 });
    expect(leituraMusica("37,5%", "")).toEqual({ disponivel: "37,5%", utilizado: "0%", percentual: null, fracao: 0 });
  });
  test("texto inesperado → valor cru, sem barra quando não dá número (como antes)", () => {
    expect(leituraMusica("#REF!", "")).toEqual({ disponivel: "#REF!", utilizado: "0%", percentual: null, fracao: null });
  });
});
