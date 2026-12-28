/**
 * O que cobre a tela do programa.
 *
 * O risco aqui nao e estetico: o selo do programa traz o nome real da musica e
 * da cantora, e a caixa de votacao traz nomes de outros artistas. A regra
 * permanente do dono e que nada disso entra. E o selo novo e desenhado DEPOIS
 * do zoom, enquanto o original viaja com a imagem — entao "cobre no quadro
 * parado" nao basta: tem de cobrir em todo ponto da rampa.
 */
import { expect, test } from "bun:test";
import {
  CANAL,
  LOGO_MARCA,
  MUSICA,
  NOME,
  RODAPE_SUJO,
  SELO_ORIGINAL,
  ZOOM_MAX,
  canal,
  letreiro,
  passeio,
  selo,
  tarjaDe,
} from "./performance/sa5m/letreiro";

/** Onde um ponto do video base cai, para um zoom dado da rampa. */
function comZoom(x: number, y: number, z: number): [number, number] {
  const bx = (1920 - 1920 / z) / 2;
  const by = (1080 - 1080 / z) / 2;
  return [(x - bx) * z, (y - by) * z];
}

test("o selo novo cobre o do programa em todo ponto da rampa", () => {
  const s = selo();
  for (let k = 0; k <= 20; k++) {
    const z = 1 + ((ZOOM_MAX - 1) * k) / 20;
    for (const [px, py] of [
      [SELO_ORIGINAL.x, SELO_ORIGINAL.y],
      [SELO_ORIGINAL.x + SELO_ORIGINAL.w, SELO_ORIGINAL.y],
      [SELO_ORIGINAL.x, SELO_ORIGINAL.y + SELO_ORIGINAL.h],
      [SELO_ORIGINAL.x + SELO_ORIGINAL.w, SELO_ORIGINAL.y + SELO_ORIGINAL.h],
    ]) {
      const [x, y] = comZoom(px!, py!, z);
      expect(x).toBeGreaterThanOrEqual(s.x);
      expect(x).toBeLessThanOrEqual(s.x + s.w);
      expect(y).toBeGreaterThanOrEqual(s.y);
      expect(y).toBeLessThanOrEqual(s.y + s.h);
    }
  }
});

test("a tarja cobre legendas e votacao em todo ponto da rampa", () => {
  const ty = tarjaDe();
  for (let k = 0; k <= 20; k++) {
    const z = 1 + ((ZOOM_MAX - 1) * k) / 20;
    const [, topo] = comZoom(0, RODAPE_SUJO.y, z);
    const [, base] = comZoom(0, RODAPE_SUJO.ate, z);
    expect(topo).toBeGreaterThanOrEqual(ty);
    // A tarja desce ate a borda de baixo, entao basta o topo estar coberto.
    expect(base).toBeLessThanOrEqual(1080);
  }
});

test("a tarja nao come mais do que um rodape de transmissao", () => {
  const ty = tarjaDe();
  expect(1080 - ty).toBeLessThan(0.25 * 1080);
  expect(ty).toBeGreaterThan(820);
});

test("o selo cabe no canto, sem virar um bloco no meio da tela", () => {
  const s = selo();
  expect(s.x).toBeGreaterThanOrEqual(0);
  expect(s.y).toBeGreaterThanOrEqual(0);
  expect(s.w).toBeLessThan(420);
  expect(s.h).toBeLessThan(220);
});

test("o canto direito cobre o logo da emissora em todo ponto da rampa", () => {
  const c = canal();
  for (let k = 0; k <= 20; k++) {
    const z = 1 + ((ZOOM_MAX - 1) * k) / 20;
    for (const [px, py] of [
      [LOGO_MARCA.x, LOGO_MARCA.y],
      [LOGO_MARCA.x + LOGO_MARCA.w, LOGO_MARCA.y],
      [LOGO_MARCA.x, LOGO_MARCA.y + LOGO_MARCA.h],
      [LOGO_MARCA.x + LOGO_MARCA.w, LOGO_MARCA.y + LOGO_MARCA.h],
    ]) {
      const [x, y] = comZoom(px!, py!, z);
      expect(x).toBeGreaterThanOrEqual(c.x);
      expect(x).toBeLessThanOrEqual(c.x + c.w);
      expect(y).toBeGreaterThanOrEqual(c.y);
      expect(y).toBeLessThanOrEqual(c.y + c.h);
    }
  }
  expect(c.x + c.w).toBeLessThanOrEqual(1920);
});

test("tudo o que cobre texto do programa e opaco", () => {
  const f = letreiro();
  // A 90% o selo do programa vazava por baixo e o nome original continuava
  // legivel. Qualquer caixa a menos de 100% aqui e esse bug de volta.
  const caixas = [...f.matchAll(/drawbox=[^,]*color=\w+@([\d.]+)/g)].map((m) => Number(m[1]));
  expect(caixas.length).toBeGreaterThanOrEqual(5);
  for (const a of caixas) expect(a).toBe(1);
});

test("o letreiro traz o nome do jogo e nenhum texto vindo do video base", () => {
  const f = letreiro();
  expect(f).toContain(NOME);
  expect(f).toContain(MUSICA);
  // Protetor invertido: em vez de listar os nomes proibidos — o que exigiria
  // escreve-los — exige que todo texto desenhado venha das duas constantes.
  const textos = [...f.matchAll(/text='([^']*)'/g)].map((m) => m[1]!);
  expect(textos.length).toBeGreaterThan(0);
  for (const t of textos) expect([NOME, MUSICA, CANAL]).toContain(t);
});

test("passeio devolve o quadro parado quando nao ha zoom", () => {
  const r = { x: 100, y: 200, w: 300, h: 50 };
  const p = passeio(r, 1);
  expect(p.x).toBeCloseTo(r.x, 6);
  expect(p.y).toBeCloseTo(r.y, 6);
  expect(p.w).toBeCloseTo(r.w, 6);
  expect(p.h).toBeCloseTo(r.h, 6);
});
