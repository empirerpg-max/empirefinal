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

// --- Aurora ---------------------------------------------------------------
//
// O plano pedia um teste de loop. A aurora não desliza (ver o ruling no
// ledger), então o que se prova é a propriedade que o loop existia para
// garantir: nada salta entre dois quadros vizinhos. E que a família de cor
// realmente muda a cor, que é como cada corte da abertura se faz.

function renderizarQuadros(composicao: string, quadros: number[]) {
  const dir = mkdtempSync(join(tmpdir(), "aurora-"));
  return quadros.map((q) => {
    const saida = join(dir, `q${q}.png`);
    execFileSync("npx", ["remotion", "still", "src/index.ts", composicao, saida, "--frame", String(q)],
      { cwd: VIDEO, stdio: "pipe" });
    return execFileSync("ffmpeg", ["-v", "error", "-i", saida, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
      { maxBuffer: 1 << 28 });
  });
}

const distancia = (a: Buffer, b: Buffer) => {
  let s = 0;
  for (let i = 0; i < a.length; i += 999) s += Math.abs(a[i] - b[i]);
  return s / Math.ceil(a.length / 999);
};

test("a aurora pinta cor, não um retângulo escuro", async () => {
  const [q] = renderizarQuadros("SondaAurora", [30]);
  let vivos = 0;
  for (let i = 0; i < q.length; i += 300) {
    const [r, g, b] = [q[i], q[i + 1], q[i + 2]];
    if (Math.max(r, g, b) - Math.min(r, g, b) > 40) vivos++;
  }
  expect(vivos / Math.ceil(q.length / 300)).toBeGreaterThan(0.3);
}, 300_000);

test("a família de cor muda a cor do fundo", async () => {
  const [coral, verde] = renderizarQuadros("SondaAuroraComparada", [0, 1]);
  expect(distancia(coral, verde)).toBeGreaterThan(8);
}, 300_000);

test("nenhum par de quadros vizinhos salta", async () => {
  const [a, b, c] = renderizarQuadros("SondaAurora", [30, 31, 32]);
  // Uma deriva lenta mexe pouco de um quadro para o outro. Um salto — emenda
  // de loop, troca de imagem — passaria de longe destes valores.
  expect(distancia(a, b)).toBeLessThan(2);
  expect(distancia(b, c)).toBeLessThan(2);
}, 300_000);

// --- Fama -----------------------------------------------------------------
//
// A prova que mais importa de todas: que a Fama tem fundo transparente.
// Os nove .webm do pacote do mascote não têm canal alfa — nem os chamados
// "_transparente" — e montar com eles poria a Fama num retângulo preto sobre a
// aurora, visível só com a peça pronta.

test("a Fama tem fundo transparente, não um retângulo", async () => {
  const [q] = renderizarQuadros("SondaFama", [10]);
  // O fundo da sonda é magenta puro. Se a sequência trouxer fundo próprio, os
  // cantos de cima deixam de ser magenta.
  expect(cor(q, 0)).toBe("#ff00ff");
  const ultimoDaPrimeiraLinha = (1920 - 1) * 3;
  expect(cor(q, ultimoDaPrimeiraLinha)).toBe("#ff00ff");
  // E a Fama precisa estar lá: algum pixel não-magenta no meio do quadro.
  let achou = false;
  const meio = Math.floor(1080 / 2) * 1920 * 3;
  for (let i = meio; i < meio + 1920 * 3 && !achou; i += 3) if (cor(q, i) !== "#ff00ff") achou = true;
  expect(achou).toBe(true);
}, 300_000);

test("altura é a altura do símbolo, igual em qualquer sequência", async () => {
  // O quadro de uma ação é 514×857 com o símbolo a 752px; o de líquido é
  // 540×960 com ele a 251px, porque ali o quadro reserva o espaço do esticão.
  // Se `altura` valesse para a imagem, a mesma altura daria um símbolo de 526px
  // numa e de 65px na outra — a Fama encolheria ao mudar de ação.
  const [acao, liquido] = renderizarQuadros("SondaAlturas", [0, 1]);
  const medir = (q: Buffer) => {
    let cima = -1, baixo = -1;
    for (let y = 0; y < 1080; y++) {
      let tem = false;
      for (let x = 0; x < 1920 && !tem; x += 4) if (cor(q, (y * 1920 + x) * 3) !== "#ff00ff") tem = true;
      if (tem) { if (cima < 0) cima = y; baixo = y; }
    }
    return baixo - cima;
  };
  const a = medir(acao), b = medir(liquido);
  // 200 px: cabe nas duas sem ampliar nenhuma. (Pedir 300 é recusado pelo
  // próprio componente, porque o líquido só tem 251 px de símbolo — a
  // validação pegou este teste quando ele pedia demais.)
  expect(a).toBeGreaterThan(185);
  expect(a).toBeLessThan(215);
  expect(Math.abs(a - b)).toBeLessThan(18);
}, 300_000);
