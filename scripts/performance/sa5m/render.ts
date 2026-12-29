#!/usr/bin/env bun
/**
 * Produz a peca da SA5M.
 *
 *   bun scripts/performance/sa5m/render.ts cortes
 *   bun scripts/performance/sa5m/render.ts folha  VIDEO SAIDA.jpg
 *   bun scripts/performance/sa5m/render.ts video  VIDEO MUSICA SAIDA.mp4
 *
 * Os arquivos de origem vivem fora do repositorio: todo caminho e argumento.
 * O audio do video base e descartado inteiro — a peca toca so a musica.
 *
 * O motor de blocos e o mesmo das pecas anteriores (render.ts), com os dois
 * ganchos que esta peca precisa: `antes` apaga o logo da emissora em cada
 * corte, antes da rampa de zoom; `depois` desenha a tarja e o letreiro sobre
 * a peca montada, onde nao recebem zoom.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { pedacos } from "./catalogo";
import { letreiro, ZOOM_MAX } from "./letreiro";
import { montar, type Corte, type Frases, type Ritmo } from "./montar";
import { comandosEmBlocos, FPS, type Pecas } from "../render";

const frases = JSON.parse(
  readFileSync(join(import.meta.dir, "dados/frases.json"), "utf8"),
) as Frases;

const ritmo = JSON.parse(
  readFileSync(join(import.meta.dir, "dados/ritmo.json"), "utf8"),
) as Ritmo;

/** A lista de cortes da peca da SA5M. */
export const cortesSa5m = (): Corte[] => montar(frases, pedacos(), FPS, ritmo);

/** Os ganchos desta peca. */
export const PECAS: Pecas = { depois: letreiro(), zoomMax: ZOOM_MAX };

function roda(args: string[]) {
  const r = spawnSync(args[0]!, args.slice(1), { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`falhou (${r.status}): ${args[0]} ...`);
}

function video(entrada: string, musica: string, saida: string) {
  const C = cortesSa5m();
  const { blocos, concat, partes, lista } = comandosEmBlocos(C, entrada, musica, saida, PECAS);
  console.log(`${C.length} cortes em ${blocos.length} blocos`);
  blocos.forEach((b, i) => {
    console.log(`  bloco ${i + 1}/${blocos.length}`);
    roda(b);
  });
  // Caminho ABSOLUTO: o demuxer concat resolve o que esta na lista relativo
  // ao diretorio da propria lista, entao `saida/x.mp4` numa lista dentro de
  // `saida/` vira `saida/saida/x.mp4` e o render morre depois dos blocos.
  writeFileSync(lista, partes.map((p) => `file '${resolve(p)}'`).join("\n") + "\n");
  roda(concat);
  roda(["mv", `${saida}.parte.mp4`, saida]);
  for (const p of [...partes, lista]) {
    try {
      unlinkSync(p);
    } catch {
      /* ja foi */
    }
  }
  console.log(`pronto: ${saida}`);
}

// So quando chamado direto: importar este arquivo nao pode disparar o CLI.
if (import.meta.main) {
  const [cmd, ...resto] = process.argv.slice(2);
  if (cmd === "cortes") {
    const C = cortesSa5m();
    console.log(JSON.stringify(C.map((c) => [c.t, c.dur, c.plano, c.fonte, c.fusao])));
  } else if (cmd === "video") {
    video(resto[0]!, resto[1]!, resto[2]!);
  } else {
    console.error("uso: cortes | video VIDEO MUSICA SAIDA.mp4");
    process.exit(2);
  }
}
