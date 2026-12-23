/**
 * Trava a regra de elegibilidade do Wrapped: como se mede quanto da vida de uma
 * música aconteceu antes de ela entrar no chart.
 *
 * O caso que este arquivo existe para impedir: tomar o MENOR valor entre os
 * charts em vez do maior. Rose Thompson - Marilyn Monroe tinha 637 milhões de
 * reproduções no Spotify antes de entrar no chart de 2026, mas estreou do zero
 * no YouTube (o clipe saiu depois). Pelo menor valor ela aparece como estreia
 * pura de 2026 e vai disputar Revelação do Ano contra músicas que realmente
 * nasceram no ano.
 *
 * Os números de 2025 abaixo são os acumulados gravados em 31/12/2025, trazidos
 * pelo dono em 23/12, e servem de prova externa da conta.
 *
 * Uso: bun test scripts/wrapped-elegibilidade.test.ts
 */
import { describe, expect, test } from "bun:test";
import {
  PISO_ESTREIA,
  estreouNoAno,
  vidaAnteriorDaMusica,
  vidaAntes,
  type PrimeiraAparicao,
} from "../backend/src/services/wrapped/elegibilidade";

const charts = (
  entradas: Record<string, PrimeiraAparicao>,
): ReadonlyMap<string, PrimeiraAparicao> => new Map(Object.entries(entradas));

describe("vida antes de entrar no chart", () => {
  test("é o acumulado da primeira semana menos a própria semana", () => {
    // TED - Prize of the Year, Spotify, 07/01/2026.
    expect(vidaAntes({ semana: 36_100_226, acumulado: 266_339_754 })).toBe(
      230_239_528,
    );
    // Gravado em 31/12/2025: 230.239.529. Um de diferença, arredondamento.
  });

  test("bate exato com o fechamento de 2025 em mais de um caso", () => {
    // Angela - Hot Girls Can Cry, Spotify, 07/01/2026 → 31/12/2025 diz
    // 1.842.981.144.
    expect(vidaAntes({ semana: 123_593_222, acumulado: 1_966_574_366 })).toBe(
      1_842_981_144,
    );
    // Luke - tous les garçons → 31/12/2025 diz 689.443.990.
    expect(vidaAntes({ semana: 7_321_990, acumulado: 696_765_980 })).toBe(
      689_443_990,
    );
  });

  test("nunca é negativo", () => {
    expect(vidaAntes({ semana: 500, acumulado: 100 })).toBe(0);
  });
});

describe("vida anterior da música, entre charts", () => {
  test("usa o MAIOR entre os charts, não o menor", () => {
    // O caso Marilyn Monroe: veterana no Spotify, estreante no YouTube.
    const marilyn = charts({
      SPOTIFY: { semana: 50_000_000, acumulado: 687_409_811 },
      YOUTUBE: { semana: 20_000_000, acumulado: 20_000_000 },
    });
    expect(vidaAnteriorDaMusica(marilyn)).toBe(637_409_811);
    expect(estreouNoAno(marilyn)).toBe(false);
  });

  test("a ordem dos charts não muda o resultado", () => {
    const a = charts({
      YOUTUBE: { semana: 20_000_000, acumulado: 20_000_000 },
      SPOTIFY: { semana: 50_000_000, acumulado: 687_409_811 },
    });
    expect(vidaAnteriorDaMusica(a)).toBe(637_409_811);
  });

  test("estreia pura fica abaixo do piso técnico e conta como do ano", () => {
    // Eduarda Papper - Theatrical: nasceu em 25/11/2026.
    const theatrical = charts({
      SPOTIFY: { semana: 110_725_680, acumulado: 110_725_680 },
      "DIGITAL SALES": { semana: 1_370_000, acumulado: 1_370_072 },
    });
    expect(vidaAnteriorDaMusica(theatrical)).toBeLessThan(PISO_ESTREIA);
    expect(estreouNoAno(theatrical)).toBe(true);
  });

  test("o piso do Spotify (10.200) ainda é estreia", () => {
    // Raven - RELIC e Paul Carter - Lion's Den caem exatamente nesse piso.
    const relic = charts({
      SPOTIFY: { semana: 90_000_000, acumulado: 90_010_200 },
    });
    expect(vidaAnteriorDaMusica(relic)).toBe(10_200);
    expect(estreouNoAno(relic)).toBe(true);
  });

  test("música sem nenhum chart de acumulado não vira estreia falsa por erro", () => {
    // Só o Hot 100 (que não tem acumulado): não dá para afirmar nada, mas a
    // função devolve 0 — quem chama precisa tratar o conjunto vazio.
    expect(vidaAnteriorDaMusica(charts({}))).toBe(0);
  });
});
