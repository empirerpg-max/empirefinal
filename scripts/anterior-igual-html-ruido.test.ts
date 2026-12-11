// Controle de HTML do `anterior-igual` (pendência 12): o que difere entre duas capturas do MESMO servidor é ruído, e só isso
// é normalizado. Nos dois sentidos: o ruído (opacity do framer-motion) deixa de reprovar; diferença real continua reprovando.
import { describe, expect, test } from 'bun:test';
import { ruidoEntre, htmlIgualComControle } from './navegador/html-ruido.mjs';

const card = (estilo: string, classe = 'rounded-[1.75rem] bg-white/5') =>
  `<button class="${classe}" style="transform: none; ${estilo}">Rolling</button>`;
const pagina = (...cartoes: string[]) => `<html><body><main>${cartoes.join('')}</main></body></html>`;

describe('controle de HTML', () => {
  const c1 = pagina(card('opacity: 1;'), card(''));
  const c2 = pagina(card(''), card('opacity: 1;'));

  test('o controle descobre o ruído sozinho (duas capturas do mesmo servidor)', () => {
    const r = ruidoEntre([c1, c2]);
    expect(r.size).toBeGreaterThan(0);
  });

  test('ruído de opacity deixa de reprovar', () => {
    const ruido = ruidoEntre([c1, c2]);
    const antes = pagina(card('opacity: 1;'), card(''));
    const depois = pagina(card(''), card('opacity: 1;'));
    expect(antes === depois).toBe(false);
    expect(htmlIgualComControle(antes, depois, ruido).igual).toBe(true);
  });

  test('sem controle (nenhum ruído observado) a diferença reprova', () => {
    const ruido = ruidoEntre([c1, c1]);
    expect(ruido.size).toBe(0);
    expect(htmlIgualComControle(card('opacity: 1;'), card(''), ruido).igual).toBe(false);
  });

  test('diferença REAL de classe na mesma linha do ruído continua reprovando', () => {
    const ruido = ruidoEntre([c1, c2]);
    const antes = pagina(card('opacity: 1;'), card(''));
    const depois = pagina(card('', 'rounded-[1.5rem] bg-white/5'), card('opacity: 1;'));
    expect(htmlIgualComControle(antes, depois, ruido).igual).toBe(false);
  });

  test('diferença REAL de texto continua reprovando', () => {
    const ruido = ruidoEntre([c1, c2]);
    const depois = pagina(card(''), card('opacity: 1;')).replace('Rolling', 'Rolando');
    expect(htmlIgualComControle(pagina(card('opacity: 1;'), card('')), depois, ruido).igual).toBe(false);
  });

  test('diferença em linha que o controle NÃO viu mudar reprova', () => {
    const ruido = ruidoEntre([c1, c2]);
    const antes = pagina(card('opacity: 1;'), card(''), '<p>a</p>');
    const depois = pagina(card(''), card('opacity: 1;'), '<p>b</p>');
    expect(htmlIgualComControle(antes, depois, ruido).igual).toBe(false);
  });
});
