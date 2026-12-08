#!/usr/bin/env bun
// Catraca das leituras SEM faixa de células (fase D, Task 13).
//
// `readValues("Aba")` e `readSheetObjects("Aba")` sem faixa leem a aba do começo
// ao fim, todas as colunas — é o padrão que a fase D inteira está desfazendo. Em
// vez de proibir de uma vez (são 200+ hoje, de anos de app), isto congela o
// número POR ARQUIVO: pode cair, nunca subir. Arquivo novo com leitura sem faixa
// reprova; leitura nova num arquivo existente reprova.
//
// Uso:
//   bun scripts/leituras-sem-faixa.ts            lista por arquivo
//   bun scripts/leituras-sem-faixa.ts --conferir reprova se subiu (vai no conferir-tv.sh)
//   bun scripts/leituras-sem-faixa.ts --gravar   regrava a catraca (só para BAIXAR o número)
//
// Arquivos de admin/cron ficam fora: não estão no caminho do jogador (ver a
// tabela de exclusões em docs/superpowers/specs/2026-12-08-inventario-leituras.md).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../backend/src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/leituras-sem-faixa.json", import.meta.url).pathname;
const PASTAS = ["controllers", "services"];
/** Fora da conta: admin e cron não são caminho de jogador. */
const FORA = [/\/admin[A-Z]/, /adminController\.ts$/, /\/cron/i, /Migracao|Migrar/i, /Diag/i, /Reparar|Recuperar|Reconcilia/i];
/** Uma leitura sem faixa: só o nome da aba entre parênteses, nada depois. */
const SEM_FAIXA = /\b(readValues|readSheetObjects|readValuesRaw|readValuesFresh)\(\s*("[^"]*"|'[^']*'|`[^`]*`|[A-Za-z_$][\w.$]*)\s*\)/g;

function arquivos(): string[] {
  const out: string[] = [];
  for (const pasta of PASTAS) {
    const dir = join(RAIZ, pasta);
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome);
      if (!nome.endsWith(".ts") || statSync(caminho).isDirectory()) continue;
      const rel = `${pasta}/${nome}`;
      if (FORA.some((r) => r.test(rel) || r.test(nome))) continue;
      out.push(rel);
    }
  }
  return out.sort();
}

/**
 * Mapa arquivo -> quantas leituras sem faixa ele tem. Só arquivos com 1+.
 * `texto` e `lista` existem para o teste da própria catraca rodar sobre
 * arquivos inventados, sem tocar no disco.
 */
export function contar(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const n = (ler(rel).match(SEM_FAIXA) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

/** Compara com a catraca: devolve as pioras em texto (vazio = nada piorou). */
export function pioras(agora: Record<string, number>, antes: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [arq, n] of Object.entries(agora)) {
    const a = antes[arq];
    if (a === undefined) out.push(`${arq}: arquivo novo com ${n} leitura(s) sem faixa de células`);
    else if (n > a) out.push(`${arq}: ${a} -> ${n} leitura(s) sem faixa de células`);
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
      JSON.stringify(
        { nota: "Catraca da fase D: leituras sem faixa de células por arquivo de caminho de jogador. Pode cair, nunca subir. Regravar só depois de BAIXAR (bun scripts/leituras-sem-faixa.ts --gravar).", total, porArquivo: agora },
        null,
        2,
      ) + "\n",
    );
    console.log(`gravado: ${total} leitura(s) sem faixa em ${Object.keys(agora).length} arquivo(s)`);
  } else if (args.includes("--conferir")) {
    const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { total: number; porArquivo: Record<string, number> };
    const ruins = pioras(agora, antes.porArquivo);
    if (ruins.length) {
      console.error(`PIOROU em ${ruins.length} arquivo(s):`);
      for (const r of ruins) console.error(`  ${r}`);
      console.error("\nLeitura nova tem de pedir faixa de células: readValues(aba, \"A:G\").");
      process.exit(1);
    }
    const melhorou = antes.total - total;
    console.log(
      melhorou > 0
        ? `OK: ${total} leitura(s) sem faixa (${melhorou} menos que a catraca — regrave com --gravar)`
        : `OK: ${total} leitura(s) sem faixa, nenhuma nova`,
    );
  } else {
    for (const [arq, n] of Object.entries(agora).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(3)}  ${arq}`);
    console.log(`\ntotal: ${total}`);
  }
}
