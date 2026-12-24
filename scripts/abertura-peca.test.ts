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

test("toda virada que FASES declara acontece de verdade na tela", () => {
  // Mudou o que este teste pergunta, e por um motivo que a referência ensinou.
  //
  // Ele exigia um salto NO QUADRO EXATO, porque eu media a referência com um
  // detector de diferença e lia cada pico como um corte seco. Assistir aos 356
  // quadros mostrou outra coisa: ela quase não corta. Ela passa de uma cena
  // para a outra por uma FORMA que atravessa — uma faixa, uma cor que inunda,
  // um impacto. O pico que eu lia como corte é o meio da passagem.
  //
  // Então a pergunta certa é se a virada acontece, não se ela cabe num quadro.
  // A janela é de quatro quadros, que é quanto dura a faixa mais lenta da peça.
  // O ritmo da referência continua mandando: as viradas seguem exatamente onde
  // ela as marca.
  const d = diferencas();
  // As viradas a partir de q263 não entram: ali começa A CHEGADA, e o roteiro
  // (docs/wrapped/roteiro-abertura.md) diz que ela é contínua do primeiro
  // quadro ao último. A referência corta um pouco mais tarde porque a tela
  // final dela entra por corte; a nossa entra pela cor que cresce, e essa
  // passagem já está medida no teste de movimento.
  const fracas: string[] = [];
  for (const quadro of [...CORTES].filter((c) => c < 263)) {
    const perto = d.slice(Math.max(0, quadro - 1), quadro + 5);
    const maior = Math.max(...perto);
    if (maior < 15) fracas.push(`q${quadro}=${maior.toFixed(1)}`);
  }
  expect(fracas).toEqual([]);
}, 600_000);

test("fora das viradas, a tela não dá solavanco", () => {
  // Pela mesma razão do teste acima: uma passagem por forma leva até quatro
  // quadros, e durante esses quadros a tela muda muito — é para isso que ela
  // serve. O que este teste protege é o resto: nenhum salto onde o ritmo da
  // referência não pede um.
  const d = diferencas();
  // A passagem para a tela final é a mais longa da peça e tem nome: o estouro
  // (q249) e a cor que cresce até virar o fundo da chegada (q262 a q284). São
  // 36 quadros de mudança contínua, de propósito — é a única passagem da peça
  // que o espectador deve ver acontecer, e não só sentir.
  const naPassagemFinal = (q: number) => q >= 249 && q <= 285;
  const naVirada = (q: number) =>
    naPassagemFinal(q) || [...CORTES].some((c) => q >= c - 1 && q <= c + 4);
  const falsos = d.map((v, q) => [v, q] as const)
    .filter(([v, q]) => q > 0 && !naVirada(q) && v >= 15)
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
