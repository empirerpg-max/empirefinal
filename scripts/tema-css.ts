// Leitura de src/styles.css e matemática de cor, compartilhadas pelos testes do modo claro
// (contraste da paleta e catraca do tokenizar-cores). Nada de navegador.
import { readFileSync } from "node:fs";

export const CSS = readFileSync(new URL("../src/styles.css", import.meta.url).pathname, "utf8");

export function bloco(seletor: string): Record<string, string> {
  const ini = CSS.indexOf(`\n${seletor} {`);
  if (ini < 0) return {};
  const fim = CSS.indexOf("\n}", ini);
  const corpo = CSS.slice(ini, fim).replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Record<string, string> = {};
  for (const m of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
export const temaClaro = () => bloco(".tema-claro");
export const raiz = () => bloco(":root");

export type Rgb = [number, number, number];
export function rgb(valor: string): Rgb {
  const v = valor.trim();
  const h = /^#([0-9a-f]{6})$/i.exec(v);
  if (!h) throw new Error(`cor opaca em #rrggbb esperada, veio: ${v}`);
  const n = parseInt(h[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: Rgb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
/** Contraste WCAG entre duas cores opacas `#rrggbb`. */
export function contraste(a: string, b: string): number {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `#rrggbb` ou `rgba(r, g, b, a)`; devolve o canal alfa (1 se opaca). */
export function alfaDe(valor: string): number {
  const m = /^rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)$/.exec(valor.trim());
  return m ? Number(m[1]) : 1;
}
/** Cor com alfa (`#rrggbb` ou `rgba()`) composta sobre um fundo opaco `#rrggbb`; devolve `#rrggbb`. */
export function sobre(cor: string, fundo: string): string {
  const m = /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/.exec(cor.trim());
  if (!m) return cor.trim();
  const a = Number(m[4]);
  const f = rgb(fundo);
  const c = [Number(m[1]), Number(m[2]), Number(m[3])].map((v, i) => Math.round(v * a + f[i]! * (1 - a)));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// ---- Normalização de cor (para comparar "o mesmo pixel" entre notações) ----------------------------
type Oklab = { L: number; a: number; b: number; alfa: number };
const srgbParaOklab = (r: number, g: number, b: number): [number, number, number] => {
  const [lr, lg, lb] = [r, g, b].map((c) => lin(c));
  const l = Math.cbrt(0.4122214708 * lr! + 0.5363325363 * lg! + 0.0514459929 * lb!);
  const m = Math.cbrt(0.2119034982 * lr! + 0.6806995451 * lg! + 0.1073969566 * lb!);
  const s = Math.cbrt(0.0883024619 * lr! + 0.2817188376 * lg! + 0.6299787005 * lb!);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
function dividirArgs(s: string): string[] {
  const out: string[] = [];
  let prof = 0;
  let atual = "";
  for (const ch of s) {
    if (ch === "(") prof++;
    if (ch === ")") prof--;
    if (ch === "," && prof === 0) {
      out.push(atual.trim());
      atual = "";
    } else atual += ch;
  }
  out.push(atual.trim());
  return out;
}
function lerOklab(valor: string): Oklab {
  const v = valor.trim();
  if (v === "white") return lerOklab("#ffffff");
  if (v === "black") return lerOklab("#000000");
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (m) {
    const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
    const n = parseInt(h, 16);
    const [L, a, b] = srgbParaOklab((n >> 16) & 255, (n >> 8) & 255, n & 255);
    return { L, a, b, alfa: 1 };
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(v);
  if (m) {
    const [L, a, b] = srgbParaOklab(Number(m[1]), Number(m[2]), Number(m[3]));
    return { L, a, b, alfa: m[4] === undefined ? 1 : Number(m[4]) };
  }
  m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+(none|[\d.]+)\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/.exec(v);
  if (m) {
    const L = m[2] ? Number(m[1]) / 100 : Number(m[1]);
    const C = Number(m[3]);
    const h = ((m[4] === "none" ? 0 : Number(m[4])) * Math.PI) / 180;
    const alfa = m[5] === undefined ? 1 : m[6] ? Number(m[5]) / 100 : Number(m[5]);
    return { L, a: C * Math.cos(h), b: C * Math.sin(h), alfa };
  }
  m = /^color-mix\((.*)\)$/.exec(v);
  if (m) {
    const [espaco, cor, vazio] = dividirArgs(m[1]!);
    const p = /^(.*)\s+([\d.]+)%$/.exec(cor ?? "");
    if (espaco !== "in oklab" || vazio !== "transparent" || !p) throw new Error(`color-mix não suportado: ${v}`);
    const base = lerOklab(p[1]!);
    return { ...base, alfa: base.alfa * (Number(p[2]) / 100) };
  }
  throw new Error(`cor não reconhecida: ${v}`);
}
/** Mesma cor em qualquer notação (hex, rgba, oklch, color-mix com transparent) -> a mesma string. */
export function normalizar(valor: string): string {
  const { L, a, b, alfa } = lerOklab(valor);
  // Sem alfa, um preto "transparente" não tem cor própria; aqui toda cor tem, então comparamos tudo.
  return [L, a, b, alfa].map((n) => n.toFixed(4)).join(" ");
}

// O tema que o app MOSTRA não é o :root: o shadcn põe .dark por cima (32 tokens), e o app
// marca `dark` no <html> e no <body>. No claro a classe `dark` sai e entra `tema-claro`, então
// o que vale é :root sobrescrito por .tema-claro. Medir contra o :root puro engana: foi o que
// escondeu o --primary verde (1,71:1 no claro) atrás de um .dark que o pinta quase-branco.
export function efetivoEscuro(): Record<string, string> {
  return { ...bloco(":root"), ...bloco(".dark") };
}
export function efetivoClaro(): Record<string, string> {
  return { ...bloco(":root"), ...bloco(".tema-claro") };
}
