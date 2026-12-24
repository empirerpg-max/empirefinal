// Renderiza as categorias da premiação, uma atrás da outra, do pódio apurado.
//
//   bun scripts/render-categorias.ts                    as 21, pulando as prontas
//   bun scripts/render-categorias.ts "Artista do Ano"   só essa, de novo
//   bun scripts/render-categorias.ts --quadros 60,300   só imagens, para conferir
//
// Sai em saida/premiacao/NN-nome.mp4, na ordem do documento de pódios.
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";

const RAIZ = join(import.meta.dir, "..");
const VIDEO = join(RAIZ, "video");
const SAIDA = join(RAIZ, "saida", "premiacao");
const args = process.argv.slice(2);
const iq = args.indexOf("--quadros");
const quadros = iq >= 0 ? args.splice(iq, 2)[1]!.split(",") : [];
const pedidas = new Set(args);
mkdirSync(SAIDA, { recursive: true });

async function remotion(...a: string[]): Promise<void> {
  const p = Bun.spawn(["npx", "remotion", ...a, "--log=error"], { cwd: VIDEO, stdout: "ignore", stderr: "pipe" });
  const erro = await new Response(p.stderr).text();
  if ((await p.exited) !== 0) throw new Error(erro.slice(-800));
}

const pacote = join(tmpdir(), `premiacao-${process.pid}`);
await remotion("bundle", "src/index.ts", "--out-dir", pacote);

const nome = (c: string, i: number) =>
  `${String(i + 1).padStart(2, "0")}-${c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
const fila = CATEGORIAS.map((c, i) => ({ categoria: c.categoria, base: join(SAIDA, nome(c.categoria, i)) }))
  .filter((c) => !pedidas.size || pedidas.has(c.categoria))
  .flatMap((c) => (quadros.length ? quadros.map((q) => ({ ...c, q })) : [{ ...c, q: "" }]))
  .filter((c) => c.q || pedidas.size || !existsSync(`${c.base}.mp4`));

// Imagem parada: quatro por vez. Vídeo: um por vez, que já usa a máquina toda.
await Promise.all(
  Array.from({ length: quadros.length ? 4 : 1 }, async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const props = `${pacote}-${nome(c.categoria, 0)}.json`;
      writeFileSync(props, JSON.stringify({ dados: daCategoria(c.categoria, "Geral") }));
      if (c.q) await remotion("still", pacote, "Categoria", `${c.base}-${c.q}.jpeg`, `--props=${props}`, `--frame=${c.q}`, "--scale=0.5", "--image-format=jpeg");
      else {
        // Só ganha o nome final quando termina: arquivo pela metade não conta como pronto.
        await remotion("render", pacote, "Categoria", `${c.base}.parte.mp4`, `--props=${props}`, "--concurrency=4", "--crf=20");
        renameSync(`${c.base}.parte.mp4`, `${c.base}.mp4`);
      }
      console.log(`pronto  ${c.base.replace(`${RAIZ}/`, "")}${c.q && `-${c.q}`}`);
    }
  }),
);
