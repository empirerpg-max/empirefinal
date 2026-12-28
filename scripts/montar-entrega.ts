// Junta os vídeos prontos da cerimônia em saida/entrega, com nome na ordem de
// exibição, e escreve o índice em docs/wrapped/entrega.md.
//
// Uso: bun scripts/montar-entrega.ts
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { CATEGORIAS } from "../video/src/categoria/dados";

const RAIZ = new URL("..", import.meta.url).pathname;
const DE = `${RAIZ}saida/premiacao/`;
const PARA = `${RAIZ}saida/entrega/`;

const arquivos = existsSync(DE) ? readdirSync(DE).filter((a) => /\.mp4$/.test(a) && !a.includes(".parte.")) : [];
const linhas: string[] = [];
rmSync(PARA, { recursive: true, force: true });
mkdirSync(PARA, { recursive: true });
let n = 0;
function peca(titulo: string, comeco: string, nome: string) {
  const origem = arquivos.find((a) => a.startsWith(comeco));
  const destino = `${nome}.mp4`;
  if (origem) copyFileSync(DE + origem, PARA + destino);
  const estado = !origem ? "falta renderizar" : "pronto";
  linhas.push(`| ${++n} | ${titulo} | \`${destino}\` | ${estado} | ${origem ? `${Math.round(statSync(DE + origem).size / 1e6)} MB` : ""} |`);
}
const bloco = (titulo: string) => linhas.push("", `## ${titulo}`, "", "| # | Vídeo | Arquivo | Situação | Tamanho |", "|---|---|---|---|---|");

bloco("1. Abertura");
peca("Grande abertura: Lado A, Lado B e abertura emendada (6 min)", "grande-abertura.", "0-grande-abertura");
peca("Abertura sozinha (28 s, já está dentro da grande abertura)", "abertura.", "1-abertura");
bloco("2. Categorias");
CATEGORIAS.forEach((c, i) => {
  const num = String(i + 1).padStart(2, "0");
  const origem = arquivos.find((a) => a.startsWith(`${num}-`));
  const slug = c.categoria.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  peca(`${num}. ${c.categoria}`, origem ?? `${num}-`, `2-categoria-${num}-${slug}`);
});
bloco("3. Performances");
peca("Modelo do anúncio (Rayna, só exemplo)", "modelo-performance.", "3-performance-modelo");
arquivos.filter((a) => a.startsWith("performance-")).forEach((a) => peca(`Performance: ${a.replace(/^performance-\d+-|\.mp4$/g, "").split("-").map((p) => p[0]!.toUpperCase() + p.slice(1)).join(" ")}`, a, `3-${a.replace(".mp4", "")}`));
bloco("4. Fechamento");
peca("Encerramento", "encerramento.", "4-encerramento");
peca("Corredor com todos os clipes", "corredor.", "5-corredor-final");
bloco("5. Divulgação (em pé, 9:16)");
peca("O que é o Wrapped", "explica-wrapped-9x16.", "6-divulgacao-9x16");

writeFileSync(
  `${RAIZ}docs/wrapped/entrega.md`,
  `# Wrapped Empire 2026: tudo o que foi entregue\n\nNa ordem em que passa na cerimônia. O número no começo do nome do arquivo é o bloco.\nGerado por \`bun scripts/montar-entrega.ts\`.\n${linhas.join("\n")}\n`,
);
console.log(linhas.filter((l) => /^\| \d/.test(l)).join("\n"));
