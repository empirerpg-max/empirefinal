// Quantas mensagens o chat segura VIVAS na tela. A medição de 30/12/2026
// mostrou que o chat não vaza memória (heap, nós e listeners ficam parados
// por 12 min), mas derruba o quadro por segundo pela metade no celular:
// 60 FPS só com o vídeo, 30 FPS com o chat a 3 mensagens por segundo.
// Segurar menos linhas vivas é o que devolve a fluidez.
import { describe, expect, test } from "bun:test";
import { tetoDeMensagensVivas } from "../src/components/EmpireTV/beta/tetoMensagens";

describe("teto de mensagens vivas", () => {
  test("celular segura menos", () => {
    expect(tetoDeMensagensVivas(true)).toBe(60);
  });

  test("computador segura o de sempre", () => {
    expect(tetoDeMensagensVivas(false)).toBe(150);
  });

  test("o teto do celular não pode ser maior que o do computador", () => {
    expect(tetoDeMensagensVivas(true)).toBeLessThan(tetoDeMensagensVivas(false));
  });
});
