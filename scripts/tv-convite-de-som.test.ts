import { test, expect, describe } from "bun:test";
import { precisaDeConviteDeSom } from "../src/components/EmpireTV/conviteDeSom";

const base = { compacto: false, tocando: true, mudo: true, mudoForcado: true };

describe("convite de som", () => {
  test("tocando mudo por imposição do navegador: convite aparece", () => {
    expect(precisaDeConviteDeSom(base)).toBe(true);
  });

  test("segunda visita no iPhone (som lembrado, play com som recusado): convite VOLTA", () => {
    // Era o furo: a condição antiga ("nunca liberou o som") escondia o convite
    // de quem já tinha liberado, deixando a pessoa muda e sem saída visível.
    expect(precisaDeConviteDeSom({ ...base, mudo: true, mudoForcado: true })).toBe(true);
  });

  test("pessoa escolheu o silêncio no botão do canto: convite NÃO toma o vídeo", () => {
    expect(precisaDeConviteDeSom({ ...base, mudoForcado: false })).toBe(false);
  });

  test("com som: sem convite", () => {
    expect(precisaDeConviteDeSom({ ...base, mudo: false })).toBe(false);
  });

  test("ainda não começou: sem convite", () => {
    expect(precisaDeConviteDeSom({ ...base, tocando: false })).toBe(false);
  });

  test("player compacto (mini player): sem convite", () => {
    expect(precisaDeConviteDeSom({ ...base, compacto: true })).toBe(false);
  });
});
