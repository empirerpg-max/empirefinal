// Prova do veredito de pixels do `anterior-igual` (ruído de rasterização vs diferença real).
// Nos DOIS sentidos: o que tem de passar passa, e o que tem de reprovar reprova — inclusive
// os casos em que o controle NÃO pode mascarar nada.
import { describe, expect, test } from 'bun:test';
import { vereditoDePixels } from './navegador/veredito-pixels.mjs';

const px = (n: number, motivo?: string) => ({ n, motivo });
const ctrl = (...amostras: number[]) => ({ n: Math.max(...amostras), amostras });

describe('vereditoDePixels', () => {
  test('igual: HTML igual e 0 px', () => {
    expect(vereditoDePixels({ htmlIgual: true, px: px(0) }).ok).toBe(true);
  });

  test('HTML diferente reprova, mesmo com 0 px', () => {
    const v = vereditoDePixels({ htmlIgual: false, px: px(0) });
    expect(v.ok).toBe(false);
    expect(v.motivo).toBe('html');
  });

  test('ruído PROVADO passa: o mesmo servidor difere de si mesmo em >= pixels', () => {
    const v = vereditoDePixels({ htmlIgual: true, px: px(9), controle: ctrl(9) });
    expect(v.ok).toBe(true);
    expect(v.motivo).toContain('ruído de rasterização provado');
  });

  test('controle de 0 px NÃO mascara: diferença real reprova', () => {
    const v = vereditoDePixels({ htmlIgual: true, px: px(9), controle: ctrl(0, 0, 0, 0, 0) });
    expect(v.ok).toBe(false);
    expect(v.motivo).toContain('diferença real');
  });

  test('controle MENOR que a diferença não mascara (2 px de ruído não absolvem 40 px)', () => {
    expect(vereditoDePixels({ htmlIgual: true, px: px(40), controle: ctrl(0, 2, 1, 0, 2) }).ok).toBe(false);
  });

  test('diferença acima do teto de ruído reprova mesmo com controle ruidoso', () => {
    expect(vereditoDePixels({ htmlIgual: true, px: px(80), controle: ctrl(999), ruidoMaxPx: 50 }).ok).toBe(false);
  });

  test('tamanho diferente (n < 0) reprova e mantém o motivo', () => {
    const v = vereditoDePixels({ htmlIgual: true, px: px(-1, 'tamanho 390x900 vs 390x1200'), controle: ctrl(999) });
    expect(v.ok).toBe(false);
    expect(v.motivo).toBe('tamanho 390x900 vs 390x1200');
  });

  test('sem controle medido, diferença de pixels reprova (não passa por omissão)', () => {
    expect(vereditoDePixels({ htmlIgual: true, px: px(9) }).ok).toBe(false);
    expect(vereditoDePixels({ htmlIgual: true, px: px(9), controle: { n: 0, amostras: [] } }).ok).toBe(false);
  });

  test('um par limpo entre pares ruidosos ainda absolve (vale o PIOR par, não o último)', () => {
    const v = vereditoDePixels({ htmlIgual: true, px: px(9), controle: ctrl(0, 0, 9) });
    expect(v.ok).toBe(true);
    expect(v.motivo).toContain('3 pares: 0/0/9 px');
  });

  test('cinco pares limpos reprovam: a página está determinística agora', () => {
    const v = vereditoDePixels({ htmlIgual: true, px: px(9), controle: ctrl(0, 0, 0, 0, 0) });
    expect(v.ok).toBe(false);
    expect(v.motivo).toContain('5 pares: 0/0/0/0/0 px');
  });
});
