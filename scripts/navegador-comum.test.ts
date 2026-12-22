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

test("normalizarHtml: semPreload ignora a lista de <link rel=\"modulepreload\"> (ordem e pedaços)", () => {
  const pre = (ns: string[]) => ns.map((n) => `<link rel="modulepreload" as="script" crossorigin="" href="/assets/${n}-AbC123.js">`).join("");
  const a = `<head><title>x</title>${pre(["shuffle", "pen-line"])}</head><body><p>Feed</p></body>`;
  const b = `<head><title>x</title>${pre(["useVoltarPara", "shuffle", "pen-line"])}</head><body><p>Feed</p></body>`;
  expect(normalizarHtml(a, { semPreload: true })).toBe(normalizarHtml(b, { semPreload: true }));
  // Sem a opção, continua acusando; e o resto do HTML continua comparado.
  expect(normalizarHtml(a, {})).not.toBe(normalizarHtml(b, {}));
  expect(normalizarHtml(a, { semPreload: true })).not.toBe(normalizarHtml(b.replace("Feed", "News"), { semPreload: true }));
  // Outros <link> (CSS, ícone) não saem.
  expect(normalizarHtml('<link rel="stylesheet" href="/assets/a-AbC123.css">', { semPreload: true })).toContain("stylesheet");
});

// 14/12: espaço a mais dentro de `class` não é diferença (um `${cond ? "x" : ""}` que sai do className deixa o
// espaço da interpolação vazia no lado antigo). CLASSE a mais continua sendo diferença — é o que a 2ª parte prova.
test("normalizarHtml ignora espaço a mais dentro de class, não classe a mais", () => {
  expect(normalizarHtml('<div class="x y "></div>', {})).toBe(normalizarHtml('<div class="x y"></div>', {}));
  expect(normalizarHtml('<div class=" x   y "></div>', {})).toBe(normalizarHtml('<div class="x y"></div>', {}));
  expect(normalizarHtml('<div class="x y z"></div>', {})).not.toBe(normalizarHtml('<div class="x y"></div>', {}));
  expect(normalizarHtml('<div class="x z"></div>', {})).not.toBe(normalizarHtml('<div class="x y"></div>', {}));
  // Fora do class, espaço continua contando (texto da tela).
  expect(normalizarHtml("<p>a  b</p>", {})).not.toBe(normalizarHtml("<p>a b</p>", {}));
});
