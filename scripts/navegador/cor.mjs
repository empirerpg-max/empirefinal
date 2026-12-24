// Conversão de cor para medir contraste nas auditorias de navegador.
//
// Por que existe: o app pinta em oklch(), e NEM o canvas NEM getComputedStyle
// convertem para rgb — os dois devolvem a string oklch como veio. Um parser de
// números lê "oklch(0.98 0.01 250)" como [0.98, 0.01, 250] e inventa o
// contraste; foi assim que a tela do Wrapped passou numa auditoria "limpa"
// enquanto o número da medalha do 1º lugar estava em 2,96:1 no modo claro.
//
// Conferido por scripts/cor-navegador.test.ts.

/** oklch() / oklab() / rgb() / #hex → [r, g, b] de 0 a 255. */
export function paraRgb(cor) {
  const s = String(cor).trim();
  if (s.startsWith("#")) {
    const h = s.length === 4 ? [...s.slice(1)].map((c) => c + c).join("") : s.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const n = (s.match(/-?[\d.]+%?/g) ?? []).map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v)));
  if (s.startsWith("rgb")) return n.slice(0, 3).map(Math.round);
  if (!s.startsWith("okl")) return [0, 0, 0];
  let [L, A, B] = n;
  if (s.startsWith("oklch")) {
    const h = (n[2] * Math.PI) / 180;
    [A, B] = [n[1] * Math.cos(h), n[1] * Math.sin(h)];
  }
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const q = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q,
  ].map((v) => {
    const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, c * 255)));
  });
}

/** Luminância relativa (WCAG). */
export const luminancia = ([r, g, b]) => {
  const f = (v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/** Razão de contraste entre duas cores já em [r, g, b]. */
export const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
