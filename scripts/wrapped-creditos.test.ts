import { expect, test } from "bun:test";
// Wrapped Empire 2026: o nome do artista mora no título, e a coluna ARTISTA do chart NÃO serve
// como fonte única — a semana corrigida de 23/12/2026 veio com ela inteiramente vazia.
// O que esta catraca trava (spec 2026-12-23-wrapped-empire-2026-design, Parte 1 do critério):
//   - principal x participação ficam SEPARADOS (participação não pontua em categoria oficial;
//     foi o bug que fez TheDarkInside, que não lançou nada em 2026, ganhar Banda do Ano);
//   - travessão "–" conta como " - " (TED – Clown Rodeo ficava sem artista);
//   - artista cadastrado com separador no nome fica inteiro (|808|, tainted / ratchet, Sa5m & Moon Girls);
//   - álbum sem " - " cai no prefixo antes de ":" (OVERDRIVE: The EP).
// Uso: bun test scripts/wrapped-creditos.test.ts
import { creditosDoTitulo, principaisDoTitulo } from "../backend/src/services/chartsD1/artistas";

test("separa crédito principal de participação", () => {
  expect(creditosDoTitulo("Angela - Stamp On It (feat. Anne Gray)")).toEqual({
    principais: ["Angela"],
    participacoes: ["Anne Gray"],
  });
  expect(creditosDoTitulo("TED - Glass Skin feat. Rose Thompson")).toEqual({
    principais: ["TED"],
    participacoes: ["Rose Thompson"],
  });
  expect(creditosDoTitulo("Raven - THE FAME (with Paul Carter)")).toEqual({
    principais: ["Raven"],
    participacoes: ["Paul Carter"],
  });
});

test("vários artistas principais", () => {
  expect(creditosDoTitulo("TED x BREMM - Only Option").principais).toEqual(["TED", "BREMM"]);
  expect(creditosDoTitulo("Rayna & Paul Carter - Kids Are Alright").principais).toEqual(["Rayna", "Paul Carter"]);
  expect(creditosDoTitulo("Skorpion, SOLAR & Destiny - RIO").principais).toEqual(["Skorpion", "SOLAR", "Destiny"]);
});

test("travessão conta como hífen", () => {
  // "TED – Clown Rodeo (Cowgirl Version with Rayna)" ficava com o título inteiro como artista.
  const c = creditosDoTitulo("TED – Clown Rodeo (Cowgirl Version with Rayna)");
  expect(c.principais).toEqual(["TED"]);
  expect(c.participacoes).toEqual(["Rayna"]);
});

test("participação nunca vira principal", () => {
  // TheDarkInside: 57 linhas em 2026, nenhuma música própria.
  const c = creditosDoTitulo("Paul Carter - Summer Time (Holiday) (feat. TheDarkInside)");
  expect(c.principais).toEqual(["Paul Carter"]);
  expect(c.principais).not.toContain("TheDarkInside");
});

test("artista cadastrado com separador no nome fica inteiro", () => {
  const cad = new Set(["|808|", "TAINTED / RATCHET", "SA5M & MOON GIRLS", "TED", "BREMM"]);
  expect(principaisDoTitulo("|808| - Human", cad)).toEqual(["|808|"]);
  expect(principaisDoTitulo("tainted / ratchet - FIGHT SONG", cad)).toEqual(["tainted / ratchet"]);
  expect(principaisDoTitulo("Sa5m & Moon Girls - The summer i turned rover", cad)).toEqual(["Sa5m & Moon Girls"]);
  // sem cadastro que case, divide normalmente
  expect(principaisDoTitulo("TED x BREMM - Only Option", cad)).toEqual(["TED", "BREMM"]);
});

test('"with" só conta dentro de parênteses', () => {
  // "Alexxa Hills - deal with it": fora de parênteses, "with" é palavra da letra, não crédito.
  // Sem esta regra a música ganharia um convidado chamado "it".
  expect(creditosDoTitulo("Alexxa Hills - deal with it")).toEqual({
    principais: ["Alexxa Hills"],
    participacoes: [],
  });
});

test("álbum sem hífen usa o prefixo antes dos dois-pontos", () => {
  expect(creditosDoTitulo("OVERDRIVE: The EP").principais).toEqual(["OVERDRIVE"]);
});

test("título sem artista nenhum não inventa", () => {
  expect(creditosDoTitulo("").principais).toEqual([]);
});
