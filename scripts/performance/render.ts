#!/usr/bin/env bun
// Transforma a lista de cortes em folha de contato e em MP4.
//
//   bun scripts/performance/render.ts folha  VIDEO SAIDA.jpg
//   bun scripts/performance/render.ts video  VIDEO MUSICA SAIDA.mp4
//   bun scripts/performance/render.ts cortes SAIDA.json
//
// Os arquivos de origem vivem fora do repositorio: todo caminho e argumento.
//
// Um render por vez, e sempre em `.parte.mp4`, renomeado so no fim — arquivo
// pela metade nao pode passar por pronto.

import { spawnSync } from "node:child_process";
import { renameSync } from "node:fs";
import planosJson from "./dados/planos.json";
import frasesJson from "./dados/frases.json";
import { pedacos, PLANOS } from "./catalogo";
import { montar, type Corte, type Frases } from "./montar";

export const FPS = 30;
export const LUFS = -15;

/** A lista de cortes da peca da Clara Kant. O nome diz de qual peca e. */
export const cortesClaraKant = (): Corte[] =>
  montar(frasesJson as Frases, pedacos(planosJson as number[][]), FPS);

/** Um trecho do video base, normalizado para a grade de saida. */
function clipe(i: number, fonte: number, dur: number): string {
  return (
    `[0:v]trim=start=${fonte.toFixed(4)}:duration=${dur.toFixed(4)},setpts=PTS-STARTPTS,` +
    `scale=1920:1080:in_range=tv:out_range=tv,fps=${FPS},setsar=1,format=yuv420p[v${i}]`
  );
}

/**
 * Agrupa os cortes: um corte com fusao continua o grupo do anterior.
 *
 * Dentro de um grupo, cada clipe menos o ultimo e esticado em FUSAO quadros e
 * o xfade consome exatamente esses quadros a mais. E o que mantem a duracao
 * total igual a da musica — xfade sozinho encurta, e video mais curto do que o
 * audio e dessincronia que cresce ate o fim.
 */
function grupos(C: Corte[]): number[][] {
  const g: number[][] = [];
  C.forEach((c, i) => {
    if (i > 0 && c.fusao > 0) g.at(-1)!.push(i);
    else g.push([i]);
  });
  return g;
}

export function comandoFfmpeg(C: Corte[], video: string, musica: string, saida: string): string[] {
  const filtros: string[] = [];
  const entradas: string[] = [];
  for (const g of grupos(C)) {
    const extra = (k: number) => (k < g.length - 1 ? g[k + 1] !== undefined ? C[g[k + 1]!]!.fusao / FPS : 0 : 0);
    g.forEach((i, k) => filtros.push(clipe(i, C[i]!.fonte, C[i]!.dur + extra(k))));
    let rotulo = `v${g[0]}`;
    let len = C[g[0]!]!.dur + extra(0);
    for (let k = 1; k < g.length; k++) {
      const i = g[k]!;
      const d = C[i]!.fusao / FPS;
      const alvo = `x${i}`;
      filtros.push(
        `[${rotulo}][v${i}]xfade=transition=fade:duration=${d.toFixed(4)}:` +
          `offset=${(len - d).toFixed(4)}[${alvo}]`,
      );
      len = len + C[i]!.dur + extra(k) - d;
      rotulo = alvo;
    }
    entradas.push(`[${rotulo}]`);
  }
  filtros.push(`${entradas.join("")}concat=n=${entradas.length}:v=1:a=0[vv]`);
  filtros.push(`[1:a]loudnorm=I=${LUFS}:TP=-1.5:LRA=11[aa]`);
  // A fonte roda a 25 fps e a saida a 30: cada clipe erra ate um quadro na
  // conversao. O erro nao acumula (130 clipes deram +1 no total), mas o
  // comprimento do arquivo tem de bater com a musica, entao fica fixo aqui.
  const quadros = Math.round(C.reduce((s, c) => s + c.dur, 0) * FPS);
  return [
    "ffmpeg", "-nostdin", "-v", "error", "-y",
    "-i", video,
    "-i", musica,
    "-filter_complex", filtros.join(";"),
    "-map", "[vv]", "-map", "[aa]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "192k",
    // Nada de titulo, autor, comentario ou software herdados da origem.
    "-map_metadata", "-1", "-map_chapters", "-1",
    "-map_metadata:s:v", "-1", "-map_metadata:s:a", "-1",
    "-movflags", "+faststart",
    // Sem isto o arquivo sai com a tag de quem encodou.
    "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
    "-frames:v", String(quadros),
    "-shortest",
    `${saida}.parte.mp4`,
  ];
}

/** Um quadro do meio de cada corte, numerado, em folhas de 64. */
function comandoFolha(C: Corte[], video: string, saida: string, de: number, ate: number): string[] {
  const filtros: string[] = [];
  const rot: string[] = [];
  C.slice(de, ate).forEach((c, k) => {
    const i = de + k;
    const p = PLANOS.find((x) => x.i === c.plano)!;
    filtros.push(
      `[0:v]trim=start=${(c.fonte + c.dur / 2).toFixed(4)}:duration=0.04,setpts=PTS-STARTPTS,` +
        `scale=480:270:in_range=tv:out_range=tv,` +
        `drawtext=text='${i} p${c.plano} ${p.tipo === "canto" ? "C" : "a"}':x=6:y=4:` +
        `fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.75:boxborderw=4[f${i}]`,
    );
    rot.push(`[f${i}]`);
  });
  filtros.push(`${rot.join("")}xstack=inputs=${rot.length}:layout=${layout(rot.length)}[s]`);
  return ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", video,
    "-filter_complex", filtros.join(";"), "-map", "[s]", "-frames:v", "1", "-q:v", "2", saida];
}

const layout = (n: number) =>
  Array.from({ length: n }, (_, i) => `${(i % 8) * 480}_${Math.floor(i / 8) * 270}`).join("|");

function roda(args: string[]) {
  const r = spawnSync(args[0]!, args.slice(1), { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg saiu com ${r.status}`);
}

if (import.meta.main) {
  const [qual, ...a] = process.argv.slice(2);
  const C = cortesClaraKant();
  if (qual === "cortes") {
    await Bun.write(a[0]!, JSON.stringify(C));
    console.log(`${C.length} cortes -> ${a[0]}`);
  } else if (qual === "folha") {
    const [video, saida] = a as [string, string];
    for (let de = 0, n = 0; de < C.length; de += 64, n++) {
      const arq = saida.replace(/\.jpg$/, `-${n + 1}.jpg`);
      roda(comandoFolha(C, video, arq, de, Math.min(de + 64, C.length)));
      console.log(arq);
    }
  } else if (qual === "video") {
    const [video, musica, saida] = a as [string, string, string];
    roda(comandoFfmpeg(C, video, musica, saida));
    renameSync(`${saida}.parte.mp4`, saida);
    console.log(saida);
  } else {
    console.error("use: folha | video | cortes");
    process.exit(2);
  }
}
