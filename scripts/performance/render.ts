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
import { resolve } from "node:path";
import { renameSync, writeFileSync, unlinkSync } from "node:fs";
import planosJson from "./dados/planos.json";
// frases-v2: medidas sobre o audio novo, cuja voz foi refeita. As frases
// caem nos mesmos lugares (desvio medido: 0,00 s) mas sairam menos
// fragmentadas — 33 frases continuas no lugar de 37 com pausas curtas.
import frasesJson from "./dados/frases-v2.json";
import { pedacos, PLANOS } from "./catalogo";
import { montar, type Corte, type Frases } from "./montar";
import { rampaZoom, ZOOM_MAX } from "./zoom";

export const FPS = 30;
export const LUFS = -15;

/** A lista de cortes da peca da Clara Kant. O nome diz de qual peca e. */
export const cortesClaraKant = (): Corte[] =>
  montar(frasesJson as Frases, pedacos(planosJson as number[][]), FPS);

/**
 * Ganchos de uma peca, para o que nao e igual entre elas.
 *
 * `antes` roda em cada corte, ANTES da rampa de zoom: e onde entra o que tem
 * de acertar a imagem filmada enquanto ela ainda esta parada (apagar um logo,
 * por exemplo — depois do zoom o alvo anda). `depois` roda na peca montada,
 * uma vez: e onde entra o que e do jogo e nao da imagem (letreiro, tarja),
 * que justamente nao pode receber zoom.
 */
export interface Pecas {
  antes?: string;
  depois?: string;
  zoomMax?: number;
}

/** Um trecho do video base, normalizado para a grade de saida. */
function clipe(i: number, fonte: number, dur: number, p: Pecas = {}): string {
  return (
    `[0:v]trim=start=${fonte.toFixed(4)}:duration=${dur.toFixed(4)},setpts=PTS-STARTPTS,` +
    (p.antes ? `${p.antes},` : "") +
    // A rampa entra no lugar do `scale` fixo: ela ja entrega 1920x1080 pelo
    // crop central, e o indice do corte faz o sentido alternar.
    `${rampaZoom(dur, i, p.zoomMax ?? ZOOM_MAX)},fps=${FPS},format=yuv420p[v${i}]`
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

/**
 * Quantos grupos de cortes cabem num grafo so.
 *
 * Com a rampa de zoom, `scale` com eval=frame guarda estado por clipe: os 133
 * cortes de uma vez chegaram a 13,4 GB e o kernel matou o processo. Vinte
 * grupos cabem com folga.
 */
export const GRUPOS_POR_BLOCO = 20;

/**
 * Os comandos que produzem a peca: um por bloco de video, depois o que junta
 * tudo sem recodificar e poe a musica por cima.
 */
export function comandosEmBlocos(
  C: Corte[],
  video: string,
  musica: string,
  saida: string,
  pecas: Pecas = {},
) {
  const gs = grupos(C);
  const blocos: string[][] = [];
  const partes: string[] = [];
  const fronteiras: number[] = [];
  for (let k = 0; k < gs.length; k += GRUPOS_POR_BLOCO) {
    const fatia = gs.slice(k, k + GRUPOS_POR_BLOCO);
    // A fatia comeca no primeiro corte do seu primeiro grupo: cortar por
    // GRUPO, e nao por corte, e o que mantem cada fusao inteira num grafo.
    const de = fatia[0]![0]!;
    if (k > 0) fronteiras.push(de);
    const ate = (gs[k + GRUPOS_POR_BLOCO]?.[0] ?? C.length) as number;
    const parte = `${saida}.b${blocos.length}.mp4`;
    partes.push(parte);
    blocos.push(comandoFfmpeg(C.slice(de, ate), video, musica, parte, true, pecas));
  }
  const lista = `${saida}.lista.txt`;
  const concat = [
    "ffmpeg", "-nostdin", "-v", "error", "-y",
    "-f", "concat", "-safe", "0", "-i", lista,
    "-i", musica,
    "-filter_complex", `[1:a]loudnorm=I=${LUFS}:TP=-1.5:LRA=11[aa]`,
    "-map", "0:v", "-map", "[aa]",
    // -ar fixo: `loudnorm` reamostra por dentro e deixa a saida na taxa dele.
    // Sem isto o AAC sai a 96 kHz, o dobro da fonte, sem ganho e fora do que
    // alguns tocadores aceitam. As duas pecas entregues antes tem esse defeito.
    "-c:v", "copy", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
    "-map_metadata", "-1", "-map_chapters", "-1",
    "-map_metadata:s:v", "-1", "-map_metadata:s:a", "-1",
    "-movflags", "+faststart",
    "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
    "-shortest",
    `${saida}.parte.mp4`,
  ];
  return { blocos, concat, partes, lista, fronteiras };
}

export function comandoFfmpeg(
  C: Corte[],
  video: string,
  musica: string,
  saida: string,
  soVideo = false,
  pecas: Pecas = {},
): string[] {
  const filtros: string[] = [];
  const entradas: string[] = [];
  for (const g of grupos(C)) {
    const extra = (k: number) => (k < g.length - 1 ? g[k + 1] !== undefined ? C[g[k + 1]!]!.fusao / FPS : 0 : 0);
    g.forEach((i, k) => filtros.push(clipe(i, C[i]!.fonte, C[i]!.dur + extra(k), pecas)));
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
  const alvo = pecas.depois ? "[cc]" : "[vv]";
  filtros.push(`${entradas.join("")}concat=n=${entradas.length}:v=1:a=0${alvo}`);
  if (pecas.depois) filtros.push(`[cc]${pecas.depois}[vv]`);
  if (!soVideo) filtros.push(`[1:a]loudnorm=I=${LUFS}:TP=-1.5:LRA=11[aa]`);
  // A fonte roda a 25 fps e a saida a 30: cada clipe erra ate um quadro na
  // conversao. O erro nao acumula (130 clipes deram +1 no total), mas o
  // comprimento do arquivo tem de bater com a musica, entao fica fixo aqui.
  const quadros = Math.round(C.reduce((s, c) => s + c.dur, 0) * FPS);
  return [
    "ffmpeg", "-nostdin", "-v", "error", "-y",
    "-i", video,
    ...(soVideo ? [] : ["-i", musica]),
    "-filter_complex", filtros.join(";"),
    "-map", "[vv]", ...(soVideo ? [] : ["-map", "[aa]"]),
    "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", String(FPS),
    ...(soVideo ? [] : ["-ar", "48000", "-c:a", "aac", "-b:a", "192k"]),
    // Nada de titulo, autor, comentario ou software herdados da origem.
    "-map_metadata", "-1", "-map_chapters", "-1",
    "-map_metadata:s:v", "-1", "-map_metadata:s:a", "-1",
    "-movflags", "+faststart",
    // Sem isto o arquivo sai com a tag de quem encodou.
    "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
    "-frames:v", String(quadros),
    ...(soVideo ? [] : ["-shortest"]),
    soVideo ? saida : `${saida}.parte.mp4`,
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
    const r = comandosEmBlocos(C, video, musica, saida);
    r.blocos.forEach((b, k) => {
      console.log(`bloco ${k + 1}/${r.blocos.length}`);
      roda(b);
    });
    writeFileSync(r.lista, r.partes.map((x) => `file '${resolve(x)}'\n`).join(""));
    roda(r.concat);
    renameSync(`${saida}.parte.mp4`, saida);
    for (const x of [...r.partes, r.lista]) unlinkSync(x);
    console.log(saida);
  } else {
    console.error("use: folha | video | cortes");
    process.exit(2);
  }
}
