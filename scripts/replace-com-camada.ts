#!/usr/bin/env bun
// Catraca do `replace: true` em arquivo que abre camada (fase D, Task 13 —
// pendência (b) da Entrega 2+3).
//
// Regra permanente do projeto (CLAUDE.md, "Voltar = tela anterior"): toda
// camada aberta por cima empurra a PRÓPRIA entrada no histórico e fecha no
// `popstate` quando essa entrada sai. `navigate({ replace: true })` TROCA a
// entrada atual em vez de empilhar — se isso acontecer com uma camada aberta, a
// entrada dela deixa de existir e o voltar do celular pula a tela, que é
// exatamente o que a regra proíbe. Ver "Limites conhecidos" em
// `docs/beta-fundacoes.md`.
//
// Não dá para provar o caso em teste de unidade (depende de QUANDO o navigate
// roda em relação ao push da camada), então a catraca congela o número POR
// ARQUIVO: pode cair, nunca subir. Arquivo que usa `replace: true` por motivo
// legítimo (trocar a URL sem empilhar um item por tópico aberto, como o
// `Forum.tsx`) continua na lista com o número que tem — o que a catraca impede
// é `replace: true` NOVO num arquivo que mexe com camada.
//
// Uso: bun scripts/replace-com-camada.ts [--conferir|--gravar]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/replace-com-camada.json", import.meta.url).pathname;
/** O arquivo mexe com camada por cima (empurra/ouve entrada de histórico)? */
const CAMADA = /useHistoryOverlay|use-back-close|history\.pushState/;
const REPLACE = /replace:\s*true/g;

function arquivos(dir = RAIZ): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(relative(RAIZ, caminho));
  }
  return out.sort();
}

/** Arquivo -> quantos `replace: true` ele tem, entre os que mexem com camada. */
export function contar(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const src = ler(rel);
    if (!CAMADA.test(src)) continue; // sem camada, `replace: true` não quebra o voltar
    const n = (src.match(REPLACE) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

export function pioras(agora: Record<string, number>, antes: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [arq, n] of Object.entries(agora)) {
    const a = antes[arq];
    if (a === undefined) out.push(`${arq}: arquivo novo com ${n} \`replace: true\` e camada por cima`);
    else if (n > a) out.push(`${arq}: ${a} -> ${n} \`replace: true\` com camada por cima`);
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
        {
          nota: "Catraca da fase D: `replace: true` em arquivo que abre camada por cima, por arquivo. Pode cair, nunca subir. Camada aberta + replace = o voltar do celular pula tela (CLAUDE.md, 'Voltar = tela anterior').",
          total,
          porArquivo: agora,
        },
        null,
        2,
      ) + "\n",
    );
    console.log(`gravado: ${total} \`replace: true\` em ${Object.keys(agora).length} arquivo(s) com camada`);
  } else if (args.includes("--conferir")) {
    const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { total: number; porArquivo: Record<string, number> };
    const ruins = pioras(agora, antes.porArquivo);
    if (ruins.length) {
      console.error(`PIOROU em ${ruins.length} arquivo(s):`);
      for (const r of ruins) console.error(`  ${r}`);
      console.error("\nCamada aberta + `replace: true` apaga a entrada da camada: o voltar pula tela.");
      console.error("Navegue sem `replace` (ou feche a camada antes) — ver 'Limites conhecidos' em docs/beta-fundacoes.md.");
      process.exit(1);
    }
    const melhorou = antes.total - total;
    console.log(
      melhorou > 0
        ? `OK: ${total} \`replace: true\` com camada (${melhorou} menos que a catraca — regrave com --gravar)`
        : `OK: ${total} \`replace: true\` com camada, nenhum novo`,
    );
  } else {
    for (const [arq, n] of Object.entries(agora).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(3)}  ${arq}`);
    console.log(`\ntotal: ${total}`);
  }
}
