// Puxa do catálogo só o trecho de cada clipe da premiação e deixa pronto para o
// vídeo: sem tarja preta, volume igualado e com uma imagem parada para a
// caixinha. O que já foi cortado com os mesmos números é pulado.
//
// Uso: bun scripts/cortar-clipes.ts [--refazer]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { CLIPES } from "../video/src/categoria/clipes";

const PASTA = new URL("../video/public/categorias/", import.meta.url).pathname;
const REGISTRO = `${PASTA}cortes.json`;
const TELAS = new URL("../video/src/categoria/clipes-cortados.json", import.meta.url).pathname;
const MIDIA = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/media/video?id=";
// A cor do clipe como luz: borrado até sobrar só a mancha, com um grão fino para
// o degradê não riscar em faixas.
const LUZ = "scale=48:27,gblur=sigma=5,scale=1280:720:flags=bicubic,gblur=sigma=40,noise=alls=3:allf=t";
const refazer = process.argv.includes("--refazer");
mkdirSync(PASTA, { recursive: true });
const ler = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const feitos: Record<string, string> = ler(REGISTRO);
const telas: Record<string, { w: number; h: number }> = ler(TELAS);

async function ff(...args: string[]): Promise<string> {
  const p = Bun.spawn(["ffmpeg", "-nostdin", "-y", ...args], { stderr: "pipe", stdout: "ignore" });
  const err = await new Response(p.stderr).text();
  if ((await p.exited) !== 0) throw new Error(err.slice(-500));
  return err;
}

async function cortar(chave: string) {
  const { nome, id, de } = CLIPES[chave];
  // Sobra 1,5 s: o clipe continua tocando enquanto a caixa dele sai de cena.
  const dura = (chave.endsWith("|1") ? 30 : 10) + 1.5;
  const marca = `${id}@${de}+${dura}`;
  if (!refazer && feitos[nome] === marca && existsSync(`${PASTA}${nome}.mp4`)) return `pulado   ${nome}`;
  const bruto = `${PASTA}${nome}.bruto.mp4`;
  // Baixa inteiro e corta aqui. Cortar pela rede levava minutos: o ffmpeg pula
  // entre som e imagem, e cada pulo é um pedido novo. Inteiro leva segundos.
  const inteiro = `${tmpdir()}/clipe-${id}.mp4`;
  const baixa = Bun.spawn(["curl", "-sSf", "--retry", "3", "-o", inteiro, MIDIA + id]);
  if ((await baixa.exited) !== 0) throw new Error(`não baixou o clipe ${id}`);
  await ff("-v", "error", "-ss", String(de), "-i", inteiro, "-t", String(dura), "-r", "30",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-c:a", "aac", "-b:a", "192k", bruto);
  await Bun.file(inteiro).delete();
  // A tarja é a maior área com imagem ao longo do trecho inteiro, não de um
  // quadro só: uma cena escura sozinha pareceria tarja.
  const log = await ff("-i", bruto, "-vf", "cropdetect=24:2:0", "-an", "-f", "null", "-");
  const corte = [...log.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].pop()!;
  const [, w, h, x, y] = corte.map(Number);
  await ff("-v", "error", "-i", bruto, "-vf", `crop=${w}:${h}:${x}:${y}`, "-af", "loudnorm=I=-16:TP=-1.5",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-g", "15",
    "-c:a", "aac", "-ar", "48000", "-b:a", "192k", "-movflags", "+faststart", `${PASTA}${nome}.mp4`);
  await ff("-v", "error", "-ss", "4", "-i", `${PASTA}${nome}.mp4`, "-frames:v", "1", "-vf", "scale=720:-2", `${PASTA}${nome}.jpg`);
  await ff("-v", "error", "-i", `${PASTA}${nome}.jpg`, "-vf", LUZ, "-q:v", "2", `${PASTA}${nome}-luz.jpg`);
  await Bun.file(bruto).delete();
  feitos[nome] = marca;
  telas[nome] = { w, h };
  // Grava a cada clipe: se um demorar ou cair, os outros não se perdem.
  writeFileSync(REGISTRO, JSON.stringify(feitos, null, 2));
  writeFileSync(TELAS, JSON.stringify(telas, null, 2) + "\n");
  return `cortado  ${nome}  ${w}x${h}`;
}

const chaves = Object.keys(CLIPES);
const saidas = await Promise.allSettled(chaves.map(cortar));
saidas.forEach((s, i) => console.log(s.status === "fulfilled" ? s.value : `FALHOU   ${chaves[i]}: ${s.reason}`));
if (saidas.some((s) => s.status === "rejected")) process.exit(1);
