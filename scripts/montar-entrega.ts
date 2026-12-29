// Junta os vídeos prontos da cerimônia em saida/entrega, com nome na ordem de
// exibição, e escreve o índice em docs/wrapped/entrega.md.
//
// Uso: bun scripts/montar-entrega.ts
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { ULTIMA } from "../video/src/caminho/categorias";
import { CATEGORIAS } from "../video/src/categoria/dados";
import { PERFORMERS } from "../video/src/performance/performers";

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
const categoria = (nome: string, bloco: string) => {
  const num = String(CATEGORIAS.findIndex((c) => c.categoria === nome) + 1).padStart(2, "0");
  const origem = arquivos.find((a) => a.startsWith(`${num}-`));
  const slug = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  peca(`${num}. ${nome}`, origem ?? `${num}-`, `${bloco}-categoria-${num}-${slug}`);
};
// A Música do Ano fica para o fim: a entrada dela conta com as outras 53 já entregues.
CATEGORIAS.filter((c) => c.categoria !== ULTIMA).forEach((c) => categoria(c.categoria, "2"));
bloco("3. Performances");
PERFORMERS.forEach((p, i) => {
  const slug = arquivos.find((a) => a.startsWith(`performance-${i + 1}-`))?.replace(/^performance-\d+-|\.mp4$/g, "") ?? "";
  peca(`Performance: ${p.artista}`, `performance-${i + 1}-`, `3-performance-${String(i + 1).padStart(2, "0")}-${slug}`);
});
bloco("4. O último prêmio");
peca("Entrada da Música do Ano: salto alto, luzes apagando e o telão", "caminho.", "4-entrada-musica-do-ano");
categoria(ULTIMA, "5");
bloco("5. Fechamento");
peca("Encerramento", "encerramento.", "6-encerramento");
bloco("Fora da cerimônia");
peca("Divulgação em pé: o que é o Wrapped", "explica-wrapped-9x16.", "8-divulgacao-9x16");
peca("Corredor antigo, com todos os clipes (revela a Música do Ano)", "corredor.", "9-reserva-corredor");

writeFileSync(
  `${RAIZ}docs/wrapped/entrega.md`,
  `# Wrapped Empire 2026: tudo o que foi entregue\n\nNa ordem em que passa na cerimônia. O número no começo do nome do arquivo é o bloco.\nGerado por \`bun scripts/montar-entrega.ts\`.\n${linhas.join("\n")}\n`,
);
console.log(linhas.filter((l) => /^\| \d/.test(l)).join("\n"));
