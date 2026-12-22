import { describe, expect, test } from "bun:test";
import {
  CASCATA,
  CASCATA_MAX,
  CLASSE_TOQUE,
  CURVA_SAIDA,
  DURACAO,
  ESCALA_TOQUE,
  MOLA,
  entradaDesfoque,
  entradaFaixa,
  entradaTela,
  itemCascata,
  saidaDesfoque,
  transicaoLayout,
} from "../src/lib/movimento";

function duracaoDe(alvo: any): number {
  const t = alvo?.transition ?? {};
  const ds = [t.duration ?? 0, t.opacity?.duration ?? 0, t.filter?.duration ?? 0];
  return Math.max(...ds);
}

describe("movimento: tokens (spec 6.23)", () => {
  test("valores", () => {
    expect(DURACAO).toEqual({ micro: 0.12, rapido: 0.18, folha: 0.26, tela: 0.3, fundo: 0.6 });
    expect([...CURVA_SAIDA]).toEqual([0.22, 1, 0.36, 1]);
    expect(MOLA).toEqual({ type: "spring", stiffness: 420, damping: 38, mass: 0.9 });
    expect(CASCATA).toBe(0.03);
    expect(CASCATA_MAX).toBe(8);
    expect(ESCALA_TOQUE).toBe(0.97);
  });

  test("mola sem quique (amortecimento ≥ 0,95 do crítico)", () => {
    const zeta = MOLA.damping / (2 * Math.sqrt(MOLA.stiffness * MOLA.mass));
    expect(zeta).toBeGreaterThanOrEqual(0.95);
  });

  test("cascata curta", () => {
    expect(CASCATA * CASCATA_MAX).toBeLessThanOrEqual(0.25);
  });

  test("entrada com desfoque, opacidade e escala pequena", () => {
    const e = entradaDesfoque(false);
    expect(e.initial).toEqual({ opacity: 0, filter: "blur(8px)", scale: 0.96 });
    expect(e.animate).toMatchObject({ opacity: 1, filter: "blur(0px)", scale: 1 });
    const d = duracaoDe(e.animate);
    expect(d).toBeGreaterThanOrEqual(0.18);
    expect(d).toBeLessThanOrEqual(0.3);
  });

  test("saída ~30% mais rápida que a entrada", () => {
    for (const r of [false, true]) {
      const ent = duracaoDe(entradaDesfoque(r).animate);
      const sai = duracaoDe(saidaDesfoque(r));
      expect(sai).toBeLessThan(ent);
      expect(sai).toBeCloseTo(ent * 0.7, 3);
    }
    expect(saidaDesfoque(false)).toMatchObject({ opacity: 0, filter: "blur(8px)", scale: 0.96 });
  });

  test("reduzir movimento: só opacidade, ≤ 150 ms", () => {
    const e = entradaDesfoque(true);
    for (const alvo of [e.initial, e.animate, saidaDesfoque(true)] as Record<string, unknown>[]) {
      expect(alvo).not.toHaveProperty("filter");
      expect(alvo).not.toHaveProperty("scale");
      expect(alvo).not.toHaveProperty("y");
    }
    expect(duracaoDe(e.animate)).toBeLessThanOrEqual(0.15);
    const t = entradaTela(true);
    expect(t.keyframes).not.toHaveProperty("filter");
    expect(t.opcoes.duration).toBeLessThanOrEqual(0.15);
    const it = itemCascata(3, true);
    expect(it.initial).toEqual({ opacity: 0 });
    expect(duracaoDe(it.animate)).toBeLessThanOrEqual(0.15);
    expect((it.animate as any).transition.delay ?? 0).toBe(0);
    expect(transicaoLayout(true)).toEqual({ duration: 0 });
  });

  test("troca de tela: só opacidade (nunca filter/transform no wrapper do Outlet), curta", () => {
    for (const r of [false, true]) {
      const t = entradaTela(r);
      expect(Object.keys(t.keyframes)).toEqual(["opacity"]);
      expect(t.keyframes.opacity).toEqual([0, 1]);
      expect(t.opcoes.duration).toBeLessThanOrEqual(DURACAO.tela);
    }
  });

  test("sem filter sobrando no fim (transitionEnd)", () => {
    expect((entradaDesfoque(false).animate as any).transitionEnd).toEqual({ filter: "none" });
    expect((itemCascata(1, false).animate as any).transitionEnd).toEqual({ filter: "none" });
  });

  test("faixa de largura total: desfoque e opacidade, sem escala", () => {
    const f = entradaFaixa(false);
    expect(f.initial).toEqual({ opacity: 0, filter: "blur(8px)" });
    expect(f.animate).not.toHaveProperty("scale");
    expect((f.animate as any).transitionEnd).toEqual({ filter: "none" });
    expect(entradaFaixa(true).initial).toEqual({ opacity: 0 });
  });

  test("cascata: 30 ms entre itens, no máximo 8 animados", () => {
    expect((itemCascata(0, false).animate as any).transition.delay).toBe(0);
    expect((itemCascata(2, false).animate as any).transition.delay).toBeCloseTo(0.06, 5);
    expect((itemCascata(7, false).animate as any).transition.delay).toBeCloseTo(0.21, 5);
    expect(itemCascata(8, false).initial).toBe(false);
    expect(itemCascata(20, false).initial).toBe(false);
  });

  test("layout (indicador da aba) usa a mola", () => {
    expect(transicaoLayout(false)).toEqual(MOLA);
  });

  test("classe de toque: 0,97, curva sem quique, nada com reduzir", () => {
    expect(CLASSE_TOQUE).toContain("active:scale-[0.97]");
    expect(CLASSE_TOQUE).toContain("cubic-bezier(0.22,1,0.36,1)");
    expect(CLASSE_TOQUE).toContain("motion-reduce:active:scale-100");
    // nunca transiciona o que o motion anima a cada quadro
    const prop = CLASSE_TOQUE.match(/transition-\[([^\]]+)\]/)?.[1] ?? "";
    expect(prop.split(",")).not.toContain("transform");
    expect(prop.split(",")).not.toContain("opacity");
  });
});

describe("movimento: origem no gatilho", () => {
  test("px relativos à folha", async () => {
    const { origemNoGatilho } = await import("../src/lib/movimento");
    expect(origemNoGatilho({ x: 350, y: 30 }, { left: 0, top: 400 })).toBe("350px -370px");
  });
});
