import { describe, expect, it } from "bun:test";
import {
  FOLGA_RODAPE_PX,
  Z_MINI_PADRAO,
  Z_MINI_SOBRE_TELA_CHEIA,
  espacoParaMiniPx,
  posicaoMiniPlayer,
  zExpandido,
  zVideoDoPlayer,
} from "./sobreposicao";

const Z_TELA_CHEIA = 140; // PaginaLancamento, TelaPlaylist, VitrineClipes
const Z_EDITOR = 150;
const Z_FOLHA = 300; // Folha / ActionSheet do Beta

describe("posicaoMiniPlayer", () => {
  it("sem tela cheia: nada muda (apoiado na barra de abas, z de hoje)", () => {
    expect(posicaoMiniPlayer({ barra: false, sobreAbas: true, sobreTelaCheia: false })).toEqual({
      bottom: "calc(var(--casca-baixo) + 6px)",
      zIndex: Z_MINI_PADRAO,
    });
    expect(posicaoMiniPlayer({ barra: false, sobreAbas: false, sobreTelaCheia: false }).bottom).toBe("var(--casca-baixo)");
  });

  it("sobre tela cheia: sobe de camada E desce pro rodapé (a barra de abas não está lá)", () => {
    const p = posicaoMiniPlayer({ barra: false, sobreAbas: true, sobreTelaCheia: true });
    expect(p.zIndex).toBe(Z_MINI_SOBRE_TELA_CHEIA);
    expect(p.bottom).not.toContain("--casca-baixo");
    expect(p.bottom).toContain("safe-area-inset-bottom");
  });

  it("computador (barra): tela cheia só muda o z, o rodapé já é o lugar dele", () => {
    expect(posicaoMiniPlayer({ barra: true, sobreAbas: false, sobreTelaCheia: false })).toEqual({ bottom: "0", zIndex: Z_MINI_PADRAO });
    expect(posicaoMiniPlayer({ barra: true, sobreAbas: false, sobreTelaCheia: true })).toEqual({ bottom: "0", zIndex: Z_MINI_SOBRE_TELA_CHEIA });
  });
});

describe("camadas (a ordem não pode quebrar o resto do app)", () => {
  it("sobre tela cheia o player fica ACIMA da tela cheia", () => {
    for (const z of [posicaoMiniPlayer({ barra: false, sobreAbas: false, sobreTelaCheia: true }).zIndex, zExpandido(true), zVideoDoPlayer(true)]) {
      expect(z).toBeGreaterThan(Z_TELA_CHEIA);
    }
  });

  it("...e ABAIXO do editor, das folhas e do ActionSheet (eles continuam cobrindo o player)", () => {
    for (const z of [posicaoMiniPlayer({ barra: false, sobreAbas: false, sobreTelaCheia: true }).zIndex, zExpandido(true), zVideoDoPlayer(true)]) {
      expect(z).toBeLessThan(Z_EDITOR);
      expect(z).toBeLessThan(Z_FOLHA);
    }
  });

  it("o 'Tocando agora' cobre o mini, e o vídeo aparece por cima do 'Tocando agora'", () => {
    for (const cheia of [false, true]) {
      const mini = posicaoMiniPlayer({ barra: false, sobreAbas: false, sobreTelaCheia: cheia }).zIndex;
      expect(zExpandido(cheia)).toBeGreaterThan(mini);
      expect(zVideoDoPlayer(cheia)).toBeGreaterThan(zExpandido(cheia));
    }
  });
});

describe("espacoParaMiniPx", () => {
  it("reserva a altura do mini mais folga em cima e embaixo", () => {
    expect(espacoParaMiniPx(54)).toBe(54 + FOLGA_RODAPE_PX * 2);
  });
});
