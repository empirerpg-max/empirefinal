// Prova que o vidro é o que foi medido, e não o que pareceu bonito.
//
// Uso: bun test scripts/categoria-vidro.test.ts
import { test, expect } from "bun:test";
import { bordaDeVidro, fundoDeVidro, raioDoVidro } from "../video/src/categoria/vidro";

test("o raio do canto é 3,9% da largura, como na referência", () => {
  // 28 px em 720 na referência; em 1920 são 75.
  expect(raioDoVidro(720)).toBe(28);
  expect(raioDoVidro(1920)).toBe(75);
});

test("o fio da borda toma a cor da cena, não é branco fixo", () => {
  // Um `white/10` fixo deixa o painel cinza sobre qualquer cor, que é o que
  // faz vidro falso parecer adesivo. O fio medido era rgb(136,104,100) sobre
  // um fundo quente: branco a 45% misturado com o que está atrás.
  const borda = bordaDeVidro("var(--wrapped-coral)");
  expect(borda).toContain("color-mix");
  expect(borda).toContain("var(--wrapped-coral)");
  expect(borda).not.toMatch(/rgb\(255[,\s]+255[,\s]+255/);
});

test("a borda é sombra, luz, sombra — não um contorno só", () => {
  const borda = bordaDeVidro("var(--wrapped-coral)");
  const camadas = borda.split("),").length;
  expect(camadas).toBeGreaterThanOrEqual(6);
  // A sombra de contato por fora e a interna logo abaixo do fio.
  expect(borda).toContain("black 55%");
  expect(borda).toContain("black 42%");
});

test("o fio é mais forte em cima que nas laterais", () => {
  // Luz vindo de cima batendo numa quina. Igual em toda a volta vira moldura.
  const borda = bordaDeVidro("var(--wrapped-violeta)");
  expect(borda).toContain("white 45%");
  expect(borda).toContain("white 16%");
  expect(borda).toContain("white 12%");
});

test("o interior borra o que está atrás, não o cobre", () => {
  // A razão interior/fundo variou de 0,79 a 1,27 ao longo da largura: o card
  // ACHATA o contraste de trás. Opacidade nenhuma faz isso.
  const f = fundoDeVidro();
  expect(f.backdropFilter).toContain("blur(");
  expect(f.background).toContain("transparent");
});
