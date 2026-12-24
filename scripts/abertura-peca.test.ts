// Mede a abertura pronta com ffmpeg e compara contra o que FASES declara.
//
// É o teste que fecha o círculo: a tabela diz onde a peça corta, e a medida diz
// onde ela corta de verdade. Se os dois não baterem, ou a tabela mente ou a
// montagem não a seguiu.
//
// A medida é a diferença entre quadros vizinhos, e não o que
// `select='gt(scene,0.25)'` detecta. O detector tem histerese: não marca dois
// cortes seguidos de um quadro, que é justo o ritmo do susto e da rajada — nos
// quadros que ele deixava passar, a tela muda 45 pontos, que é um corte
// inegável. (CRF 14 dá o mesmo, então não era compressão.) Medida direta, a
// separação é limpa: nos cortes o mínimo é 16,9 e a mediana 32,0; fora deles o
// máximo é 12,5.
//
// Uso: bun test scripts/abertura-peca.test.ts          (usa o MP4 que existe)
//      REFAZER=1 bun test scripts/abertura-peca.test.ts  (renderiza de novo)
import { test, expect, beforeAll } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { FASES, TOTAL } from "../video/src/abertura/fases";

const RAIZ = join(import.meta.dir, "..");
const MP4 = join(RAIZ, "saida", "abertura.mp4");
const CORTES = new Set(FASES.flatMap((f) => f.cortes));

beforeAll(() => {
  mkdirSync(join(RAIZ, "saida"), { recursive: true });
  if (!existsSync(MP4) || process.env.REFAZER === "1") {
    execFileSync("npx", ["remotion", "render", "src/index.ts", "Abertura", MP4],
      { cwd: join(RAIZ, "video"), stdio: "pipe" });
  }
}, 2_400_000);

/** O csv do ffprobe sai com vírgula no fim; sem tirá-la, Number() dá NaN. */
const ffprobe = (campo: string, extra: string[] = []) =>
  execFileSync("ffprobe", ["-v", "error", ...extra, "-select_streams", "v:0",
    "-show_entries", `stream=${campo}`, "-of", "csv=p=0", MP4]).toString().trim().replace(/,$/, "");

/**
 * Quanto a tela muda do quadro q−1 para o q, de 0 a 255.
 *
 * O `tblend` grava a diferença no índice do quadro ANTERIOR, por isso o −1.
 */
let cacheDif: number[] | null = null;
function diferencas(): number[] {
  if (cacheDif) return cacheDif;
  const saida = execFileSync("ffmpeg", ["-nostdin", "-i", MP4,
    "-vf", "tblend=all_mode=difference,signalstats,metadata=print:file=-", "-f", "null", "-"],
    { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }).toString();
  const v = [...saida.matchAll(/YAVG=([0-9.]+)/g)].map((m) => Number(m[1]));
  cacheDif = [0, ...v];
  return cacheDif;
}

test("a peça tem 465 quadros, 1920x1080, a 30 fps", () => {
  expect(ffprobe("width")).toBe("1920");
  expect(ffprobe("height")).toBe("1080");
  expect(ffprobe("r_frame_rate")).toBe("30/1");
  expect(Number(ffprobe("nb_read_frames", ["-count_frames"]))).toBe(TOTAL);
}, 600_000);

test("todo corte que FASES declara muda a tela de verdade", () => {
  const d = diferencas();
  const fracos = [...CORTES].filter((q) => q < d.length && d[q] < 15)
    .map((q) => `q${q}=${d[q].toFixed(1)}`);
  expect(fracos).toEqual([]);
}, 600_000);

test("fora dos cortes, nada muda tanto quanto um corte", () => {
  const d = diferencas();
  const falsos = d.map((v, q) => [v, q] as const)
    .filter(([v, q]) => q > 0 && !CORTES.has(q) && v >= 15)
    .map(([v, q]) => `q${q}=${v.toFixed(1)}`);
  expect(falsos).toEqual([]);
}, 600_000);

test("o primeiro ato é contínuo: o cenário muda por movimento, não por corte", () => {
  const d = diferencas();
  const maior = Math.max(...d.slice(1, 146));
  expect(maior).toBeLessThan(5);
}, 600_000);

test("a chegada é contínua: a Fama desliza, não corta", () => {
  const d = diferencas();
  const maior = Math.max(...d.slice(280));
  expect(maior).toBeLessThan(12);
}, 600_000);

test("o brilho abre escuro e termina travado numa tela clara e estável", () => {
  const saida = execFileSync("ffmpeg", ["-nostdin", "-i", MP4,
    "-vf", "signalstats,metadata=print:file=-", "-f", "null", "-"],
    { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }).toString();
  const y = [...saida.matchAll(/YAVG=([0-9.]+)/g)].map((m) => Number(m[1]));
  expect(y.length).toBeGreaterThan(400);
  expect(y[0]).toBeLessThan(60);
  // A tela final é clara e NÃO se mexe: nem pisca nem deriva. A faixa é larga
  // porque o valor exato é o da cor — a referência fecha em 173 com o
  // verde-limão dela (#b0f000) e a nossa fecha mais alto com o verde da
  // paleta do app. Onde a referência e a identidade divergem num valor de cor,
  // a identidade manda; o ritmo continua sendo da referência.
  const fim = y.slice(-60);
  for (const v of fim) {
    expect(v).toBeGreaterThan(170);
    expect(v).toBeLessThan(200);
  }
  expect(Math.max(...fim) - Math.min(...fim)).toBeLessThan(3);
}, 600_000);
