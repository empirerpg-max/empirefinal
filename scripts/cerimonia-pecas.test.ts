// Anúncio de performance e encerramento: tempo e dados, sem renderizar nada.
//
// Uso: bun test scripts/cerimonia-pecas.test.ts
import { describe, expect, test } from "bun:test";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";
import { ABERTO, LAMINAS, SAI, TOTAL as TOTAL_PERFORMANCE, vidroDaLamina } from "../video/src/performance/tempos";
import { PERFORMERS, clipeDoPerformer } from "../video/src/performance/performers";
import { CLIPES, PALCO, TRECHOS, duraDoClipe } from "../video/src/categoria/clipes";
import { dadosDaPerformance, dadosDoEncerramento } from "../video/src/cerimonia";
import { cameraEm, grade, roteiroDoEncerramento } from "../video/src/encerramento/tempos";
import { vencedores } from "../video/src/encerramento/vencedores";

describe("performance", () => {
  test("o vidro limpa do meio para as pontas e está limpo antes de a caixa abrir", () => {
    const meio = Math.floor(LAMINAS / 2);
    const q = ABERTO - 30;
    expect(vidroDaLamina(q, meio)).toBeLessThan(vidroDaLamina(q, 0));
    for (let i = 0; i < LAMINAS; i++) {
      expect(vidroDaLamina(0, i)).toBe(1);
      expect(vidroDaLamina(ABERTO, i)).toBeLessThan(0.02);
    }
    expect(SAI - ABERTO).toBeGreaterThanOrEqual(120); // o nome fica 4 s à vista
    expect(TOTAL_PERFORMANCE).toBe(360);
  });
  test("cada performer da lista tem nome, e o clipe dele é dele", () => {
    for (const p of PERFORMERS) {
      expect(p.artista.trim().length).toBeGreaterThan(0);
      const c = clipeDoPerformer(p);
      if (c) expect((PALCO[c] ?? CLIPES[TRECHOS[c]?.clipe ?? c])!.titulo.toLowerCase()).toContain(p.artista.toLowerCase());
    }
  });
  test("os doze confirmados têm clipe cortado, cada um o seu, com folga para os 12 s", () => {
    expect(PERFORMERS.map((p) => p.artista)).toEqual(["Max Gorghan", "Hayley Wonderwall", "Rayna", "Marco", "Loreena", "Cowboy Fresh", "Kyeh", "Anníbal Páris", "Clara Kant", "SA5M", "Samantha Cooper", "Eduarda Papper"]);
    const clipes = PERFORMERS.map((p) => dadosDaPerformance(p).clipe?.nome);
    expect(new Set(clipes).size).toBe(12);
    expect(clipes).not.toContain(undefined);
    for (const c of Object.keys(PALCO)) expect(duraDoClipe(c)).toBe(12);
  });
  test("sem clipe marcado, sai o da música ou o primeiro do artista", () => {
    expect(clipeDoPerformer({ artista: "Rayna" })).toStartWith("rayna-");
    expect(clipeDoPerformer({ artista: "Rayna", musica: "Boys" })).toBe("rayna-boys");
    expect(clipeDoPerformer({ artista: "Ninguém" })).toBeUndefined();
  });
});

describe("encerramento", () => {
  const v = vencedores();
  test("os prêmios são exatamente os primeiros lugares das categorias", () => {
    expect(v.reduce((s, x) => s + x.premios.length, 0)).toBe(CATEGORIAS.length);
    for (const x of v)
      for (const c of x.premios) {
        const primeiro = daCategoria(c, "Geral").itens.find((i) => i.pos === 1)!;
        expect(primeiro.rotulo.split(" - ")[0]).toBe(x.artista);
      }
  });
  test("quem levou mais fecha a noite", () => {
    const n = v.map((x) => x.premios.length);
    expect(n).toEqual([...n].sort((a, b) => a - b));
  });
  test("ninguém repete a imagem de outro", () => {
    const c = v.map((x) => x.clipe).filter(Boolean);
    expect(new Set(c).size).toBe(c.length);
  });
  test("a grade cabe os prêmios sem deixar uma linha só com sobra", () => {
    for (let n = 1; n <= 12; n++) {
      const linhas = grade(n);
      expect(linhas.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...linhas) - Math.min(...linhas)).toBeLessThanOrEqual(1);
    }
  });
  test("a câmera para em cada vencedor e termina vendo todos", () => {
    const r = roteiroDoEncerramento(v.map((x) => x.premios.length));
    r.paradas.forEach((p, i) => {
      const fim = cameraEm(p.de + p.dura - 1, r);
      expect(Math.abs(fim.x - p.x)).toBeLessThan(12);
      expect(Math.abs(fim.y - p.y)).toBeLessThan(12);
      expect(fim.zoom).toBeGreaterThan(0.98);
      if (i) expect(p.de).toBe(r.paradas[i - 1]!.de + r.paradas[i - 1]!.dura);
      expect(p.dura).toBeGreaterThanOrEqual(80);
    });
    expect(cameraEm(r.fecho, r).zoom).toBeLessThan(0.4);
    // 15 vencedores: 64 s. Cada um tem de dar para ler; acima de 65 s é hora de encurtar.
    expect(r.total).toBeLessThanOrEqual(65 * 30);
  });
  test("a última fileira fica no meio do quadro", () => {
    for (const n of [5, 6, 7, 11, 12, 13, 15]) {
      const r = roteiroDoEncerramento(Array(n).fill(1));
      const y = Math.max(...r.paradas.map((p) => p.y));
      const x = r.paradas.filter((p) => p.y === y).map((p) => p.x);
      expect((Math.min(...x) + Math.max(...x)) / 2).toBe(r.longe.x);
    }
  });

  test("o clipe de cada vencedor começa quando ele aparece, e dura até o adeus", () => {
    const { vencedores: v } = dadosDoEncerramento();
    const r = roteiroDoEncerramento(v.map((x) => x.premios.length));
    const desde = Object.fromEntries(v.map((x) => [x.artista, x.tela?.desde]));
    expect(desde).toMatchObject({ SA5M: 5.9, TED: 13.2 });
    // Passar do fim do trecho cortado deixaria o quadro final preto.
    v.forEach((x, i) => {
      expect((x.tela?.desde ?? 0) + r.paradas[i]!.toca / 30).toBeLessThan(duraDoClipe(x.clipe!) + 1.6);
    });
  });
});
