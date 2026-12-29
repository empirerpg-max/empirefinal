// Renderiza a premiação, um arquivo por peça.
//
//   bun scripts/render-premiacao.ts                     todas as categorias, pulando as prontas
//   bun scripts/render-premiacao.ts "Artista do Ano"    só essa, de novo
//   bun scripts/render-premiacao.ts performances        um anúncio por nome de performers.ts
//   bun scripts/render-premiacao.ts performance-3-rayna só um deles, pelo nome do arquivo
//   bun scripts/render-premiacao.ts relampagos          os prêmios sem vídeo completo, só com o vencedor
//   bun scripts/render-premiacao.ts encerramento        o quadro dos vencedores
//   bun scripts/render-premiacao.ts caminho             a entrada da Música do Ano: salto alto, luzes apagando e o telão
//   bun scripts/render-premiacao.ts corredor            a versão antiga: o corredor com todos os clipes
//   bun scripts/render-premiacao.ts abertura            a abertura da noite
//   bun scripts/render-premiacao.ts explica             o vídeo em pé que explica o Wrapped
//   ... --quadros 60,300                                só imagens, para conferir
//
// Sai em saida/premiacao/: NN-categoria.mp4, performance-N-artista.mp4 e encerramento.mp4.
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";
import { dadosDaPerformance, dadosDoCaminho, dadosDoCorredor, dadosDoEncerramento } from "../video/src/cerimonia";
import { BLOCOS, dadosDoRelampago } from "../video/src/relampago/blocos";
import { PERFORMERS } from "../video/src/performance/performers";

const RAIZ = join(import.meta.dir, "..");
const VIDEO = join(RAIZ, "video");
const SAIDA = join(RAIZ, "saida", "premiacao");
const args = process.argv.slice(2);
const iq = args.indexOf("--quadros");
const quadros = iq >= 0 ? args.splice(iq, 2)[1]!.split(",") : [];
const pedidas = new Set(args);
mkdirSync(SAIDA, { recursive: true });

// Sem teto, o cache de quadros de vídeo passa de 5 GB na abertura e o sistema mata o render.
const CACHE = "--offthreadvideo-cache-size-in-bytes=1000000000";
async function remotion(...a: string[]): Promise<void> {
  const p = Bun.spawn(["npx", "remotion", ...a, "--log=error", ...(a[0] === "render" ? ["--timeout=120000"] : [])], { cwd: VIDEO, stdout: "ignore", stderr: "pipe" });
  const erro = await new Response(p.stderr).text();
  if ((await p.exited) !== 0) throw new Error(erro.slice(-800));
}

const arquivo = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
interface Peca { composicao: string; dados: unknown; base: string; q: string }
const categorias = CATEGORIAS.map((c, i) => ({ grupo: c.categoria, composicao: "Categoria", dados: daCategoria(c.categoria, "Geral"), base: `${String(i + 1).padStart(2, "0")}-${arquivo(c.categoria)}` }));
const performances = PERFORMERS.map((p, i) => ({ grupo: "performances", composicao: "Performance", dados: dadosDaPerformance(p), base: `performance-${i + 1}-${arquivo(p.artista)}` }));
const relampagos = Object.keys(BLOCOS).map((n) => ({ grupo: "relampagos", composicao: "Relampago", dados: dadosDoRelampago(n), base: `relampago-${n}` }));
const final = { grupo: "encerramento", composicao: "Encerramento", dados: dadosDoEncerramento(), base: "encerramento" };
const corredor = { grupo: "corredor", composicao: "Corredor", dados: dadosDoCorredor(), base: "corredor" };
const caminho = { grupo: "caminho", composicao: "Caminho", dados: dadosDoCaminho(), base: "caminho" };
const explica = { grupo: "explica", composicao: "Explica", dados: null, base: "explica-wrapped-9x16" };
const abertura = { grupo: "abertura", composicao: "Despertar", dados: null, base: "abertura" };
const modelo = { grupo: "modelo-performance", composicao: "Performance", dados: dadosDaPerformance({ artista: "Rayna", musica: "Girls Night Out" }), base: "modelo-performance" };
const todas = [...categorias, ...performances, ...relampagos, final, caminho, corredor, abertura, explica, modelo];
const escolhidas = pedidas.size ? todas.filter((c) => pedidas.has(c.grupo) || pedidas.has(c.base)) : categorias;
const semPeca = [...pedidas].filter((p) => !todas.some((c) => c.grupo === p || c.base === p));
if (semPeca.length) {
  console.log(semPeca[0] === "performances" ? "Nenhum nome em video/src/performance/performers.ts ainda." : `Não existe: ${semPeca.join(", ")}`);
  process.exit(1);
}
const fila: Peca[] = escolhidas
  .map((c) => ({ ...c, base: join(SAIDA, c.base) }))
  .flatMap((c) => (quadros.length ? quadros.map((q) => ({ ...c, q })) : [{ ...c, q: "" }]))
  .filter((c) => c.q || pedidas.size || !existsSync(`${c.base}.mp4`));

const pacote = join(tmpdir(), `premiacao-${process.pid}`);
// Os clipes entram por atalho (hard link): copiar os quase 6 GB deles a cada rodada enche o disco.
const vazio = `${pacote}-vazio`;
mkdirSync(vazio, { recursive: true });
await remotion("bundle", "src/index.ts", "--out-dir", pacote, `--public-dir=${vazio}`);
rmSync(vazio, { recursive: true, force: true });
rmSync(join(pacote, "public"), { recursive: true, force: true });
if (Bun.spawnSync(["cp", "-al", join(VIDEO, "public"), join(pacote, "public")]).exitCode !== 0) throw new Error("não deu para ligar os clipes ao pacote");

// Imagem parada: quatro por vez. Vídeo: um por vez, que já usa a máquina toda.
await Promise.all(
  Array.from({ length: quadros.length ? 4 : 1 }, async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const props = `${pacote}-${basename(c.base)}${c.q}.json`;
      writeFileSync(props, JSON.stringify({ dados: c.dados }));
      if (c.q) await remotion("still", pacote, c.composicao, `${c.base}-${c.q}.jpeg`, `--props=${props}`, `--frame=${c.q}`, "--scale=0.5", "--image-format=jpeg");
      else {
        // Só ganha o nome final quando termina: arquivo pela metade não conta como pronto.
        await remotion("render", pacote, c.composicao, `${c.base}.parte.mp4`, `--props=${props}`, "--concurrency=4", "--crf=20", CACHE);
        renameSync(`${c.base}.parte.mp4`, `${c.base}.mp4`);
      }
      rmSync(props, { force: true });
      console.log(`pronto  ${c.base.replace(`${RAIZ}/`, "")}${c.q && `-${c.q}`}`);
    }
  }),
);
rmSync(pacote, { recursive: true, force: true });
