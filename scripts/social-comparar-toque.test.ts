// Comparador de toque do `social-pecas-antigas` (pendência 4 / Importante 3): roubar o toque do vizinho é PROBLEMA,
// não ganho; ampliar para área que não era de controle continua sendo ganho. Nos dois sentidos.
import { describe, expect, test } from 'bun:test';
import { compararToque } from './navegador/comparar-toque.mjs';

const um = (...pontos: string[]) => [['button#b', pontos]] as [string, string[]][];

describe('compararToque', () => {
  test('o meu botão passou a receber o toque que era do vizinho: PROBLEMA, não ampliado', () => {
    const r = compararToque(um('EU', 'CTL:button#vizinho', 'EU', 'EU', 'EU'), um('EU', 'EU', 'EU', 'EU', 'EU'));
    expect(r.ampliados).toBe(0);
    expect(r.problemas).toHaveLength(1);
    expect(r.problemas[0]).toContain('roubou o toque do vizinho');
  });

  test('o toque que era de fora (não controle) e agora é meu: ganho, sem problema', () => {
    const r = compararToque(um('EU', 'div#fundo', 'EU', 'EU', 'EU'), um('EU', 'EU', 'EU', 'EU', 'EU'));
    expect(r).toEqual({ problemas: [], ampliados: 1 });
  });

  test('idêntico: nada', () => {
    expect(compararToque(um('EU', 'EU', 'EU', 'EU', 'EU'), um('EU', 'EU', 'EU', 'EU', 'EU'))).toEqual({ problemas: [], ampliados: 0 });
  });

  test('perder o toque continua reprovando', () => {
    expect(compararToque(um('EU', 'EU', 'EU', 'EU', 'EU'), um('CTL:button#vizinho', 'EU', 'EU', 'EU', 'EU')).problemas).toHaveLength(1);
  });
});
