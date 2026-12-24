// Prova que o projeto de vídeo enxerga a fonte e as cores do app.
//
// É o risco que o direcionamento manda provar antes de qualquer prazo: o
// Remotion tem empacotador próprio, e ninguém tinha verificado se o Tailwind v4
// e os tokens `--wrapped-*` de src/styles.css atravessam ele.
//
// A largura da palavra é o que pega a falha silenciosa. Se a fonte não carregar,
// o Chromium desenha em sans-serif do sistema e nada quebra — a peça só fica
// descaracterizada, e isso ninguém percebe olhando um teste verde.
//
// Uso: bun test scripts/abertura-render.test.ts
import { test, expect } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VIDEO = join(import.meta.dir, "..", "video");

function renderizarQuadro(composicao: string): { dados: Buffer; largura: number; altura: number } {
  const saida = join(mkdtempSync(join(tmpdir(), "abertura-")), "quadro.png");
  execFileSync("npx", ["remotion", "still", "src/index.ts", composicao, saida], {
    cwd: VIDEO,
    stdio: "pipe",
  });
  const dim = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height", "-of", "csv=p=0", saida]).toString().trim();
  const [largura, altura] = dim.split(",").map(Number);
  const dados = execFileSync("ffmpeg", ["-v", "error", "-i", saida, "-pix_fmt", "rgb24",
    "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
  return { dados, largura, altura };
}

const cor = (d: Buffer, i: number) =>
  "#" + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");

test("o fundo da sonda usa o token --wrapped-palco do app", async () => {
  const { dados } = renderizarQuadro("Sonda");
  expect(cor(dados, 0)).toBe("#0c0e14");
}, 300_000);

test("a palavra usa o token --wrapped-coral do app", async () => {
  const { dados } = renderizarQuadro("Sonda");
  let achou = false;
  for (let i = 0; i < dados.length && !achou; i += 3) if (cor(dados, i) === "#ed957f") achou = true;
  expect(achou).toBe(true);
}, 300_000);

test("a palavra é desenhada em Geist, não na fonte do sistema", async () => {
  const { dados, largura, altura } = renderizarQuadro("Sonda");
  let min = largura, max = -1;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (cor(dados, (y * largura + x) * 3) !== "#0c0e14") {
        if (x < min) min = x;
        if (x > max) max = x;
      }
    }
  }
  // "Empire" em Geist a 200px mede ~600px. A sans-serif do sistema cai fora
  // desta faixa, que é como a falha silenciosa vira falha barulhenta.
  expect(max - min + 1).toBeGreaterThan(520);
  expect(max - min + 1).toBeLessThan(700);
}, 300_000);
