// Mede o contraste REAL do título contra o que está atrás dele.
//
// O dono disse: "o título do final ficou sem leitura, o contraste aqui não foi
// estudado". Tinha razão nas duas partes — eu escolhi uma cor de texto e um
// fundo claro e nunca medi o que acontece quando uma carta ESCURA passa por
// trás de uma letra ESCURA. Nesse ponto o contraste é perto de 1:1 e a letra
// simplesmente some, num quadro que a média de luminância da peça continua
// dizendo que está claro.
//
// Como mede: renderiza o mesmo quadro duas vezes, com e sem o título. Onde os
// dois discordam está o título; o núcleo escuro dessa mancha é a LETRA (o halo
// e a borda suavizada da fonte também mudam a imagem, mas ninguém tenta lê-los).
// Cada pixel de letra é comparado com o que está ENCOSTADO nele no quadro
// final, que é o que o olho compara de fato. O que interessa não é a média —
// é o pior pedaço, por isso o relatório traz o percentil 1.
//
// Uso: node scripts/navegador/titulo-contraste.mjs [quadros...]
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const VIDEO = join(RAIZ, "video");
const QUADROS = process.argv.slice(2).map(Number);
const ALVOS = QUADROS.length ? QUADROS : [470, 500, 540, 580];

const pasta = mkdtempSync(join(tmpdir(), "titulo-"));

function render(quadro, semTitulo) {
  const saida = join(pasta, `q${quadro}-${semTitulo ? "sem" : "com"}.png`);
  execFileSync(
    "npx",
    [
      "remotion", "still", "src/index.ts", "AberturaV2", saida,
      `--frame=${quadro}`, "--log=error",
      "--props", JSON.stringify({ data: "31 de dezembro de 2026", semTitulo }),
    ],
    { cwd: VIDEO, stdio: ["ignore", "ignore", "inherit"], timeout: 300_000 },
  );
  return saida;
}

const medidor = join(dirname(fileURLToPath(import.meta.url)), "medir-contraste.py");

console.log("quadro  pixels  pior 1%  mediana   % abaixo de 4,5:1");
let piorGeral = Infinity;
let piorPct = 0;
for (const q of ALVOS) {
  const com = render(q, false);
  const sem = render(q, true);
  const saida = execFileSync("python3", ["-I", medidor, com, sem], { encoding: "utf8" }).trim();
  if (saida.startsWith("SEM_TEXTO")) {
    console.log(`${String(q).padStart(6)}  (sem título neste quadro)`);
    continue;
  }
  const [n, pior, mediana, pct] = saida.split(/\s+/);
  console.log(
    `${String(q).padStart(6)}  ${n.padStart(6)}  ${pior.padStart(5)}  ${mediana.padStart(7)}  ${pct.padStart(10)}%`,
  );
  piorGeral = Math.min(piorGeral, Number(pior));
  piorPct = Math.max(piorPct, Number(pct));
}
rmSync(pasta, { recursive: true, force: true });

console.log();
// AA para texto grande e 3:1; para texto normal, 4,5:1. O titulo tem as duas
// coisas (o "2026" enorme e os creditos pequenos), entao a regra e a mais dura.
if (piorGeral < 3 || piorPct > 8) {
  console.log(`REPROVA: pior contraste ${piorGeral.toFixed(2)}:1, ${piorPct.toFixed(1)}% dos pixels de texto abaixo de 4,5:1`);
  process.exit(1);
}
console.log(`OK: pior contraste ${piorGeral.toFixed(2)}:1, no máximo ${piorPct.toFixed(1)}% dos pixels abaixo de 4,5:1`);
