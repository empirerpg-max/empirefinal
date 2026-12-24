import { describe, expect, test } from "bun:test";
import { ALAS, CAMINHO, LIMITE_DETALHE, PLANTA, cartasPerto, comDetalhe } from "../video/src/mundo/planta";
import { naFrente } from "../video/src/mundo/camera";

describe("a planta do arquivo", () => {
  test("tem as cinco alas da proposta", () => {
    expect(ALAS.map((a) => a.nome)).toEqual(["torres", "descida", "corredor", "escada", "salao"]);
  });

  test("as alas se seguem sem buraco nem sobreposição", () => {
    for (let i = 1; i < ALAS.length; i++) {
      expect(ALAS[i].de).toBe(ALAS[i - 1].ate);
    }
  });

  test("nenhuma carta fica em cima do caminho da câmera", () => {
    // Uma carta dentro do corredor por onde a câmera passa entra pela lente e
    // tapa a tela por um quadro. É o defeito mais fácil de cometer e o mais
    // difícil de ver numa folha de contato.
    const dentro = PLANTA.filter((c) => {
      const p = CAMINHO(c.z);
      return Math.abs(c.x - p.x) < 260 && Math.abs(c.y - p.y) < 260;
    });
    expect(dentro.map((c) => `z${c.z} x${c.x}`)).toEqual([]);
  });

  test("o arquivo é grande, mas cada quadro desenha poucas cartas inteiras", () => {
    expect(PLANTA.length).toBeGreaterThan(90);
    // O campo de torres mostra oitenta cartas de uma vez, e é isso que faz a
    // cena parecer um arquivo. O que não pode é desenhar oitenta cartas
    // inteiras: a doze por quadro, as de trás são vultos.
    for (let z = 0; z < 14000; z += 500) {
      const c = { x: 0, y: 0, z, giro: 0, inclina: 0 };
      expect(comDetalhe(cartasPerto(c), c).size).toBeLessThanOrEqual(LIMITE_DETALHE);
    }
  });

  test("há carta à vista em todo ponto do caminho", () => {
    // Um trecho sem nada à frente é um trecho de tela vazia.
    for (let z = 0; z < 13000; z += 400) {
      const c = { ...CAMINHO(z), z, giro: 0, inclina: 0 };
      expect(PLANTA.filter((o) => naFrente(o, c)).length).toBeGreaterThan(3);
    }
  });
});
