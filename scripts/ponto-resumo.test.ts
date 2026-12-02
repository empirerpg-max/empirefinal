import { describe, expect, test } from "bun:test";
import { fracaoUtilizada, numeroPonto, resumoPontos, formatarPontos } from "../src/lib/ponto/resumo";

const m = (d: string, u: string) => ({ pontosDisponiveis: d, pontosUtilizados: u });

describe("ponto: resumo da semana", () => {
  test("numeroPonto: mesma leitura da planilha (tira %, vírgula decimal, vazio = 0)", () => {
    expect(numeroPonto("100")).toBe(100);
    expect(numeroPonto("37,5%")).toBe(37.5);
    expect(numeroPonto("")).toBe(0);
    expect(numeroPonto("abc")).toBe(0);
    expect(numeroPonto(undefined)).toBe(0);
  });
  test("fracaoUtilizada: utilizado / max(1, utilizado + disponível), no máximo 1", () => {
    expect(fracaoUtilizada(0, 100)).toBe(0);
    expect(fracaoUtilizada(25, 75)).toBe(0.25);
    expect(fracaoUtilizada(0, 0)).toBe(0);
    expect(fracaoUtilizada(0.5, 0)).toBe(0.5);
    expect(fracaoUtilizada(200, -50)).toBe(1);
  });
  test("resumoPontos soma todas as músicas de todos os artistas", () => {
    const r = resumoPontos([
      { musicas: [m("100", "0"), m("50%", "50%")] },
      { musicas: [m("1.050", "")] },
    ]);
    // "1.050" → parseFloat("1.050") = 1.05 (a planilha lê igual).
    expect(r).toEqual({ saldo: 151.05, percentual: 25 });
  });
  test("sem músicas → null (a tela mostra sem números, nunca NaN)", () => {
    expect(resumoPontos([])).toBeNull();
    expect(resumoPontos([{ musicas: [] }])).toBeNull();
  });
  test("percentual arredondado e nunca NaN", () => {
    expect(resumoPontos([{ musicas: [m("2", "1")] }])).toEqual({ saldo: 2, percentual: 33 });
    expect(resumoPontos([{ musicas: [m("", "")] }])).toEqual({ saldo: 0, percentual: 0 });
  });
  test("formatarPontos em pt-BR", () => {
    expect(formatarPontos(1200)).toBe("1.200");
    expect(formatarPontos(12.5)).toBe("12,5");
    expect(formatarPontos(0)).toBe("0");
  });
});
