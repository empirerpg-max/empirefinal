// O corredor do encerramento: quem está nele, a ordem e o casamento com a música.
// Uso: bun test ./scripts/corredor.test.ts
import { expect, test } from "bun:test";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";
import { TRECHOS, clipeDe } from "../video/src/categoria/clipes";
import { elenco } from "../video/src/corredor/elenco";
import * as P from "../video/src/corredor/planta";

const { paredes, fundo } = elenco();
const n = paredes.length;

test("todo clipe que apareceu está no corredor, uma vez só", () => {
  const apareceram = new Set(CATEGORIAS.flatMap((c) => daCategoria(c.categoria, "Geral").itens.map((i) => clipeDe(c.categoria, i.rotulo)!)));
  const nomes = [...paredes, fundo].map((q) => q.nome);
  expect(new Set(nomes).size).toBe(nomes.length);
  for (const a of apareceram) expect(nomes).toContain(a);
  // O corte feito para o anúncio do palco não vira uma segunda parede do mesmo clipe.
  for (const q of nomes) expect(TRECHOS[q]?.categoria).not.toBe("Performance");
  expect(fundo.nome).toBe("ted-prize-of-the-year");
  for (const q of paredes) expect(q.titulo).not.toMatch(/official|short film|starring/i);
});
test("ninguém fica de vizinho de si mesmo", () => {
  for (let i = 1; i < n; i++) expect(paredes[i]!.artista).not.toBe(paredes[i - 1]!.artista);
});
test("os clipes acendem em ordem, à frente da câmera, antes de a música sumir", () => {
  for (let i = 0; i < n; i++) {
    const t = P.acendeEm(i, n);
    if (i) expect(t).toBeGreaterThan(P.acendeEm(i - 1, n));
    expect(t).toBeLessThan(P.APAGA);
    const longe = P.zDoClipe(i) - P.olhoEm(t, n).z;
    expect(longe).toBeGreaterThan(1900);
    expect(longe).toBeLessThan(8200);
  }
});
test("a câmera só anda para a frente até entrar no clipe, e volta à entrada", () => {
  for (let q = 1; q < P.TOTAL; q++) {
    const d = P.olhoEm(q / 30, n).z - P.olhoEm((q - 1) / 30, n).z;
    if (q / 30 < P.RECUA - 0.1) expect(d).toBeGreaterThanOrEqual(0);
    else if (q / 30 > P.RECUA + 0.1) expect(d).toBeLessThanOrEqual(0.001);
  }
  expect(P.olhoEm(P.ADEUS + 2, n).z).toBeLessThan(100);
});
test("no silêncio está tudo apagado, e o fundo acende no refrão", () => {
  const meio = (P.APAGA + P.ESTOURO) / 2;
  for (let i = 0; i < n; i++) expect(P.luzDoClipe(meio, i, n)).toBe(0);
  expect(P.luzDoFundo(P.ESTOURO - 0.03)).toBe(0);
  expect(P.luzDoFundo(P.ESTOURO + 0.1)).toBeGreaterThan(1);
  expect(P.luzDoFundo(P.TOTAL / 30)).toBe(0);
});
