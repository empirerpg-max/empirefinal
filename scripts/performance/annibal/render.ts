/**
 * Os comandos que montam a performance do Annibal Paris.
 *
 * A peca sai em BLOCOS, nao num grafo so. Um grafo unico com 126 `trim` do
 * mesmo arquivo faz o ffmpeg manter o video decodificado em memoria para cada
 * um deles: medido aqui, 13,6 GB de pico e morto pelo kernel em 17 segundos.
 * Cada bloco e um grafo pequeno, e o concat final junta sem recodificar, entao
 * dividir nao custa qualidade nenhuma.
 *
 * O que e desta peca e o CLIPE: cada corte passa por uma rampa de zoom, e os
 * cortes marcados pelo telao compoem com um dos dois backdrops. Os dois nao sao
 * intercambiaveis: o do rosto vai para o telao cheio, nas viradas de secao, que
 * e onde ver o artista no painel faz sentido; o abstrato vai para o fundo, onde
 * so precisa de textura.
 */
import { FPS, LUFS } from "../render";
import { montar } from "./montar";
import { filtroTelao, lacoBackdrop, modoTelao, rampaZoom } from "./telao";

/**
 * Cortes por bloco.
 *
 * Dezesseis da 5,2 GB de pico e 77 s por bloco, medido. O grafo unico, com os
 * 126 cortes de uma vez, chegava a 13,6 GB e era morto pelo kernel. Dividir
 * mais baixaria o pico; o custo e so o numero de processos, porque o concat
 * final nao recodifica.
 */
export const POR_BLOCO = 16;

const ROSTO = 1;
const ABSTRATO = 2;

/**
 * Material de sobra pedido a cada trim, antes de cortar por quadro.
 *
 * A fonte roda a 23,976 fps e a saida a 30: um `trim` por duracao fecha no
 * ultimo quadro ANTES do fim, entao o corte pode vir um quadro curto. A folga
 * no fim da fonte e de 18,5 s, bem mais do que isto pede.
 */
const SOBRA = 0.25;

/** Um corte, com zoom e, se marcado, telao. Entrada 0 e o video base. */
function clipe(i: number, c: { fonte: number; dur: number }, modo: string, q: number): string {
  // A fonte ja e 1920x1080, entao um unico scale basta — e e DEPOIS do crop,
  // que e quem muda o tamanho. Escalar antes e depois dobrava o custo por corte.
  // pede sobra, corta por QUADRO: assim o arredondamento sai do jogo e o
  // corte tem exatamente os quadros que a peca conta com ele
  const base =
    `[0:v]trim=start=${c.fonte.toFixed(4)}:duration=${(c.dur + SOBRA).toFixed(4)},` +
    `setpts=PTS-STARTPTS,${rampaZoom(c as never, FPS, i)},` +
    `fps=${FPS},trim=end_frame=${q},setpts=PTS-STARTPTS,format=yuv420p`;
  if (modo === "nenhum") return `${base}[v${i}]`;

  const qual = modo === "cheio" ? ROSTO : ABSTRATO;
  // o ponto de entrada no backdrop anda com o corte, para nao mostrar sempre
  // o mesmo segundo do mesmo clipe
  const inicio = ((i * 0.7) % Math.max(0.1, 4.011 - c.dur - SOBRA)).toFixed(3);
  const fundo =
    `[${qual}:v]trim=start=${inicio}:duration=${(c.dur + SOBRA).toFixed(4)},` +
    `setpts=PTS-STARTPTS,scale=1920:1080,fps=${FPS},` +
    `${lacoBackdrop(c.dur + SOBRA, modo === "cheio" ? 1 : 0)},` +
    `trim=end_frame=${q},setpts=PTS-STARTPTS,setsar=1`;
  return `${base}[v_${i}];${fundo}[bd_${i}];${filtroTelao(modo as never, `_${i}`)}[v${i}]`;
}

export function comandos(
  video: string,
  musica: string,
  bdRosto: string,
  bdAbstrato: string,
  saida: string,
): {
  blocos: string[][];
  concat: string[];
  partes: string[];
  lista: string;
  /** Indice do primeiro corte de cada bloco, e o total no fim. */
  fronteiras: number[];
} {
  const C = montar(FPS);
  const modos = modoTelao(C);
  const blocos: string[][] = [];
  const partes: string[] = [];
  const fronteiras: number[] = [];

  /** Fronteira de bloco: sem fusao nesta peca, e so o limite. */
  const corta = (k: number) => Math.min(k, C.length);
  /** Quadros ate o corte k, acumulados. Arredondar por bloco perderia quadros. */
  const ateQuadro = (k: number) =>
    Math.round(C.slice(0, k).reduce((s, c) => s + c.dur, 0) * FPS);

  for (let de = 0; de < C.length; de = corta(de + POR_BLOCO)) {
    const ate = corta(de + POR_BLOCO);
    fronteiras.push(de);
    const filtros: string[] = [];
    for (let i = de; i < ate; i++)
      filtros.push(clipe(i, C[i]!, modos[i]!, ateQuadro(i + 1) - ateQuadro(i)));
    filtros.push(
      `${Array.from({ length: ate - de }, (_, k) => `[v${de + k}]`).join("")}` +
        `concat=n=${ate - de}:v=1:a=0[vv]`,
    );
    const parte = `${saida}.bloco${blocos.length}.mp4`;
    partes.push(parte);
    blocos.push([
      "ffmpeg", "-nostdin", "-v", "error", "-y",
      "-i", video, "-i", bdRosto, "-i", bdAbstrato,
      "-filter_complex", filtros.join(";"),
      "-map", "[vv]", "-an",
      // CRF 20, nao 18: o material e escuro, granulado e cheio de luz
      // piscando, o pior caso para o x264. Medido num bloco: CRF 18 projeta
      // 547 MB para os 230 s, CRF 20 projeta 366 MB e CRF 22, 228 MB. 18 passa
      // do limite de 500 MiB para enviar a peca, e 22 come o detalhe justamente
      // nas sombras, que e quase toda a peca.
      "-c:v", "libx264", "-preset", "medium", "-crf", "20",
      "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", String(FPS),
      "-map_metadata", "-1", "-map_chapters", "-1",
      "-fflags", "+bitexact", "-flags:v", "+bitexact",
      "-frames:v", String(ateQuadro(ate) - ateQuadro(de)),
      parte,
    ]);
  }

  const lista = `${saida}.blocos.txt`;
  fronteiras.push(C.length);
  return {
    blocos,
    partes,
    lista,
    fronteiras,
    concat: [
      "ffmpeg", "-nostdin", "-v", "error", "-y",
      "-f", "concat", "-safe", "0", "-i", lista,
      "-i", musica,
      "-filter_complex", `[1:a]loudnorm=I=${LUFS}:TP=-1.5:LRA=11[aa]`,
      "-map", "0:v", "-map", "[aa]",
      // o video ja esta encodado: juntar sem recodificar nao perde nada
      "-c:v", "copy", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
      "-map_metadata", "-1", "-map_chapters", "-1",
      "-map_metadata:s:v", "-1", "-map_metadata:s:a", "-1",
      "-movflags", "+faststart",
      "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
      "-shortest",
      `${saida}.parte.mp4`,
    ],
  };
}

/** Monta a peca: roda os blocos, junta sem recodificar e renomeia. */
if (import.meta.main) {
  const { spawnSync } = await import("node:child_process");
  const { writeFileSync, renameSync, unlinkSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const [video, musica, bdRosto, bdAbstrato, saida] = process.argv.slice(2);
  if (!saida) {
    console.error("uso: bun annibal/render.ts <video> <musica> <bd-rosto> <bd-abstrato> <saida-sem-extensao>");
    process.exit(2);
  }
  const r = comandos(video!, musica!, bdRosto!, bdAbstrato!, saida!);
  const roda = (c: string[], o: string) => {
    const p = spawnSync(c[0]!, c.slice(1), { stdio: ["ignore", "inherit", "inherit"] });
    if (p.status !== 0) throw new Error(`${o}: ffmpeg saiu com ${p.status}`);
  };
  r.blocos.forEach((b, k) => { console.error(`bloco ${k + 1}/${r.blocos.length}`); roda(b, `bloco ${k}`); });
  writeFileSync(r.lista, r.partes.map((p) => `file '${resolve(p)}'\n`).join(""));
  roda(r.concat, "concat");
  renameSync(`${saida}.parte.mp4`, `${saida}.mp4`);
  for (const p of [...r.partes, r.lista]) unlinkSync(p);
  console.error(`pronto: ${saida}.mp4`);
}
