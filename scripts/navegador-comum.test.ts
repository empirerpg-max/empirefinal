import { expect, test } from "bun:test";
import { normalizarHtml } from "./navegador/comum.mjs";

test("normalizarHtml tira hashes e build id", () => {
  const a = '<script src="/assets/main-AbC123.js"></script><p>build 20261201-abcd</p><div id=":r3:"></div>';
  const b = '<script src="/assets/main-ZzZ999.js"></script><p>build 20261202-ffff</p><div id=":r9:"></div>';
  expect(normalizarHtml(a, { buildId: "20261201-abcd" })).toBe(normalizarHtml(b, { buildId: "20261202-ffff" }));
});

test("normalizarHtml mantém diferença de verdade", () => {
  expect(normalizarHtml("<p>Feed</p>", {})).not.toBe(normalizarHtml("<p>Imprensa</p>", {}));
});

test("normalizarHtml: hash com hífen e nome de arquivo diferente", () => {
  const h = (n: string, hash: string) => `<link href="/assets/${n}-${hash}.css"><script src="/assets/${n}-${hash}.js">`;
  expect(normalizarHtml(h("AwardBadge", "C3-JAuTa"), {})).toBe(normalizarHtml(h("AwardBadge", "x_9Qz-Lm"), {}));
  expect(normalizarHtml(h("Gestao", "BWKMf0qc"), {})).not.toBe(normalizarHtml(h("Social", "BWKMf0qc"), {}));
});
