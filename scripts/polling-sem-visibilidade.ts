#!/usr/bin/env bun
// Catraca dos intervalos que correm com a aba ESCONDIDA (fase D, Task 12/13).
//
// `setInterval` sem olhar `visibilityState` continua correndo com o app em
// segundo plano: celular no bolso, outra aba na frente. Quando o intervalo pede
// ao servidor (o sino pedia a cada 60 s, o Charts em tempo real a cada 30 s), é
// pedido pago sem ninguém olhando — o que mais pesa na leitura gratuita.
//
// Mesma catraca das leituras sem faixa: congela o número POR ARQUIVO, pode cair,
// nunca subir. Arquivo que precisa de intervalo de verdade (tocador: a música
// não pode parar porque o jogador trocou de aba) continua na lista com o número
// que tem — o que a catraca impede é intervalo NOVO sem guarda.
//
// Uso: bun scripts/polling-sem-visibilidade.ts [--conferir|--gravar]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/polling-sem-visibilidade.json", import.meta.url).pathname;
const GUARDAS = /visibilityState|visibilitychange|document\.hidden|agendarVisivel/;
const INTERVALO = /\bsetInterval\s*\(/g;

function arquivos(dir = RAIZ): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(relative(RAIZ, caminho));
  }
  return out.sort();
}

/** Arquivo -> quantos `setInterval` ele tem SEM nenhuma guarda de visibilidade. */
export function contar(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const src = ler(rel);
    if (GUARDAS.test(src)) continue; // o arquivo cuida da visibilidade
    const n = (src.match(INTERVALO) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

export function pioras(agora: Record<string, number>, antes: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [arq, n] of Object.entries(agora)) {
    const a = antes[arq];
    if (a === undefined) out.push(`${arq}: arquivo novo com ${n} setInterval sem guarda de visibilidade`);
    else if (n > a) out.push(`${arq}: ${a} -> ${n} setInterval sem guarda de visibilidade`);
  }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const agora = contar();
  const total = Object.values(agora).reduce((s, n) => s + n, 0);
  if (args.includes("--gravar")) {
    await Bun.write(
      ARQUIVO_CATRACA,
      JSON.stringify({ nota: "Catraca da fase D: setInterval sem guarda de visibilidade, por arquivo. Pode cair, nunca subir. Use agendarVisivel (src/lib/intervaloVisivel.ts) em intervalo novo.", total, porArquivo: agora }, null, 2) + "\n",
    );
    console.log(`gravado: ${total} intervalo(s) sem guarda em ${Object.keys(agora).length} arquivo(s)`);
  } else if (args.includes("--conferir")) {
    const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { total: number; porArquivo: Record<string, number> };
    const ruins = pioras(agora, antes.porArquivo);
    if (ruins.length) {
      console.error(`PIOROU em ${ruins.length} arquivo(s):`);
      for (const r of ruins) console.error(`  ${r}`);
      console.error("\nIntervalo novo usa `agendarVisivel` (src/lib/intervaloVisivel.ts): só corre com a aba visível.");
      process.exit(1);
    }
    const melhorou = antes.total - total;
    console.log(
      melhorou > 0
        ? `OK: ${total} intervalo(s) sem guarda (${melhorou} menos que a catraca — regrave com --gravar)`
        : `OK: ${total} intervalo(s) sem guarda, nenhum novo`,
    );
  } else {
    for (const [arq, n] of Object.entries(agora).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(3)}  ${arq}`);
    console.log(`\ntotal: ${total}`);
  }
}
