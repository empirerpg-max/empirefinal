// Confere a chegada da abertura: o texto legível, com margem, e no lado certo.
//
// Mede no quadro renderizado. Para texto FIXO como este, "cortado" quer dizer
// "cresceu além da coluna e perdeu a margem", e isso o pixel vê. Quando os
// modelos de categoria chegarem, com nome de artista de tamanho variável, aí a
// medição de truncamento tem de ser no DOM — um nome com reticências é
// indistinguível, num quadro, de um nome que acaba ali.
//
// Uso:   node scripts/navegador/abertura-conferencia.mjs
//        CONTROLE=1 node scripts/navegador/abertura-conferencia.mjs   (precisa acusar)
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const VIDEO = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "video");
const L = 1920, A = 1080;
const CONTROLE = process.env.CONTROLE === "1";

const props = JSON.stringify({
  data: CONTROLE ? "31 de dezembro de 2026 ".repeat(24).trim() : "31 de dezembro de 2026",
});

const saida = join(mkdtempSync(join(tmpdir(), "chegada-")), "q.png");
// Quadro 60: a chegada já formada. No quadro 0 o texto ainda está entrando, em
// opacidade 0 — medir ali seria conferir o meio da transição, não a peça.
execFileSync("npx", ["remotion", "still", "src/index.ts", "Chegada", saida, "--frame", "60", "--props", props],
  { cwd: VIDEO, stdio: "pipe" });

const d = execFileSync("ffmpeg", ["-v", "error", "-i", saida, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
  { maxBuffer: 1 << 28 });

const px = (x, y) => { const i = (y * L + x) * 3; return [d[i], d[i + 1], d[i + 2]]; };
const lum = ([r, g, b]) => {
  const c = [r, g, b].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const fundo = px(0, 0);
const difere = (x, y) => { const p = px(x, y); return Math.abs(p[0] - fundo[0]) + Math.abs(p[1] - fundo[1]) + Math.abs(p[2] - fundo[2]) > 24; };

const falhas = [];

// A caixa do que está desenhado, por metade do quadro.
function caixa(x0, x1) {
  let minX = L, maxX = -1, minY = A, maxY = -1;
  for (let y = 0; y < A; y += 2) for (let x = x0; x < x1; x += 2) if (difere(x, y)) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return maxX < 0 ? null : { minX, maxX, minY, maxY };
}

const esquerda = caixa(0, L / 2);
const direita = caixa(L / 2, L);

if (!esquerda) falhas.push("nada desenhado na metade esquerda — a Fama sumiu");
if (!direita) falhas.push("nada desenhado na metade direita — o nome sumiu");

// A margem é a regra: o texto não pode chegar perto da borda do quadro.
const MARGEM = 60;
if (direita && direita.maxX > L - MARGEM) {
  falhas.push(`o texto chega a ${L - direita.maxX}px da borda direita (mínimo ${MARGEM}) — estourou a coluna`);
}
if (direita && (direita.minY < MARGEM || direita.maxY > A - MARGEM)) {
  falhas.push("o texto encosta na borda de cima ou de baixo");
}

// Contraste do NÚCLEO da letra contra o fundo.
//
// Não do pior pixel que difere: a borda antialiased de qualquer letra fica a
// meio caminho entre o texto e o fundo, então o pior pixel dá ~1,1:1 mesmo num
// texto perfeitamente legível. É o erro que a auditoria do app já cometeu uma
// vez. Núcleo = pixel que difere MUITO do fundo (>100 somado nos três canais);
// esses são o corpo da letra.
if (direita) {
  const dist = (x, y) => {
    const p = px(x, y);
    return Math.abs(p[0] - fundo[0]) + Math.abs(p[1] - fundo[1]) + Math.abs(p[2] - fundo[2]);
  };
  // O núcleo é definido por proporção, não por um número fixo: um limiar
  // absoluto (100, digamos) deixa passar a borda de um texto esmaecido, cuja
  // distância é pouco maior. Aqui, núcleo é o que está a 70% ou mais da maior
  // distância vista — o corpo da letra, qualquer que seja o par de cores.
  let maior = 0;
  for (let y = direita.minY; y <= direita.maxY; y += 2)
    for (let x = direita.minX; x <= direita.maxX; x += 2) { const v = dist(x, y); if (v > maior) maior = v; }
  const nucleo = (x, y) => dist(x, y) >= maior * 0.7;
  let pior = Infinity, quantos = 0;
  for (let y = direita.minY; y <= direita.maxY; y += 2) {
    for (let x = direita.minX; x <= direita.maxX; x += 2) {
      if (nucleo(x, y)) { quantos++; const c = contraste(px(x, y), fundo); if (c < pior) pior = c; }
    }
  }
  if (quantos === 0) falhas.push("o texto não tem corpo: só bordas, ou cor quase igual ao fundo");
  else if (pior < 4.5) falhas.push(`contraste do texto ${pior.toFixed(2)}:1 (precisa 4,5)`);
}

if (falhas.length) {
  console.log(`${falhas.length} falha(s):`);
  for (const f of falhas) console.log("  - " + f);
  process.exit(1);
}
console.log("chegada OK: a Fama à esquerda, o nome à direita com margem e contraste.");
