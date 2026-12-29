// O programa da cerimônia: a ordem oficial, o arquivo de cada momento e o
// horário calculado pela duração real. Junta tudo, numerado, em saida/programa
// e escreve docs/wrapped/programa.md.
//
//   bun scripts/montar-programa.ts
import { existsSync, linkSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIAS } from "../video/src/categoria/dados";
import { PERFORMERS } from "../video/src/performance/performers";
import { BLOCOS } from "../video/src/relampago/blocos";

const RAIZ = join(import.meta.dir, "..");
const ENTREGA = join(RAIZ, "saida/entrega");
const PROGRAMA = join(RAIZ, "saida/programa");
/** Entre um vídeo e outro, o tempo de trocar de arquivo. */
export const RESPIRO = 3;
/** Quanto reservar para a performance que ainda não chegou, com o anúncio junto. */
export const RESERVA = 252;

type Item = { titulo: string; tipo: "abertura" | "completa" | "relampago" | "performance" | "entrada" | "encerramento"; n?: number; bloco?: string };
const cat = (n: number): Item => ({ titulo: CATEGORIAS[n - 1]!.categoria, tipo: "completa", n });
const raio = (bloco: string): Item => ({ titulo: `Relâmpago ${BLOCOS[bloco]!.titulo}`, tipo: "relampago", bloco });
const palco = (artista: string): Item => {
  const n = PERFORMERS.findIndex((p) => p.artista === artista) + 1;
  if (!n) throw new Error(`${artista} não está em performers.ts`);
  return { titulo: `Performance ${artista}`, tipo: "performance", n };
};

export const ORDEM: Item[] = [
  { titulo: "Grande abertura", tipo: "abertura" },
  raio("lado-a"), cat(28), palco("Max Gorghan"),
  cat(29), palco("Hayley Wonderwall"),
  raio("lado-b"), cat(39), palco("Rayna"),
  cat(40), palco("Marco"),
  raio("estreias"), cat(50), palco("Loreena"),
  cat(51), palco("Samantha Cooper"),
  raio("recordes"), palco("Eduarda Papper"),
  cat(27), palco("Cowboy Fresh"),
  cat(54), palco("Kyeh"),
  raio("plataformas"), palco("Anníbal Páris"),
  cat(7), palco("Clara Kant"),
  cat(11), palco("SA5M"),
  cat(2),
  { titulo: "As luzes apagam", tipo: "entrada" },
  cat(1),
  { titulo: "Encerramento", tipo: "encerramento" },
];

const acha = (pasta: string, comeca: string) => {
  const f = existsSync(pasta) ? readdirSync(pasta).find((x) => x.startsWith(comeca)) : undefined;
  return f && join(pasta, f);
};
const dois = (n: number) => String(n).padStart(2, "0");
export function arquivoDe(i: Item): string | undefined {
  if (i.tipo === "abertura") return acha(ENTREGA, "0-grande-abertura");
  if (i.tipo === "completa") return acha(ENTREGA, i.n === 1 ? "5-categoria-01" : `2-categoria-${dois(i.n!)}`);
  if (i.tipo === "relampago") return acha(join(RAIZ, "saida/premiacao"), `relampago-${i.bloco}.mp4`);
  if (i.tipo === "performance") return acha(join(PROGRAMA, "emendas"), `performance-${dois(i.n!)}.mp4`);
  return acha(ENTREGA, i.tipo === "entrada" ? "4-entrada" : "6-encerramento");
}
export const nomeNaPasta = (i: Item, k: number) => `${dois(k + 1)} - ${i.titulo.replace(/[/\\:]/g, "-")}.mp4`;

async function dura(arq: string): Promise<number> {
  return Number(await Bun.$`ffprobe -v error -show_entries format=duration -of csv=p=0 ${arq}`.text());
}

if (import.meta.main) {
  mkdirSync(PROGRAMA, { recursive: true });
  for (const f of readdirSync(PROGRAMA)) if (/^\d\d - .*\.mp4$/.test(f)) rmSync(join(PROGRAMA, f));
  const relogio = (s: number) => `${Math.floor(s / 3600)}h${dois(Math.floor((s % 3600) / 60))}`;
  const curta = (s: number) => `${Math.floor(Math.round(s) / 60)}:${dois(Math.round(s) % 60)}`;
  let t = 0;
  const linhas: string[] = [];
  const faltam: string[] = [];
  for (const [k, i] of ORDEM.entries()) {
    const arq = arquivoDe(i);
    const d = arq ? await dura(arq) : RESERVA;
    if (arq) linkSync(arq, join(PROGRAMA, nomeNaPasta(i, k)));
    else faltam.push(i.titulo);
    linhas.push(`| ${dois(k + 1)} | ${relogio(t)} | ${i.titulo} | ${curta(d)} | ${arq ? "pronto" : "**falta o arquivo**"} |`);
    t += d + RESPIRO;
  }
  const texto = `# Programa da cerimônia

Feito por \`bun scripts/montar-programa.ts\`; não editar à mão. A ordem mora em \`scripts/montar-programa.ts\`.

- Duração total: **${relogio(t - RESPIRO)}**, com ${RESPIRO} s de troca entre os vídeos.
- As 54 categorias são entregues: 12 com o top 5 inteiro e 42 em cinco relâmpagos.
- As ${PERFORMERS.length} performances têm o anúncio emendado na frente.
- Antes de tudo, enquanto o pessoal chega: \`00 - Tapete vermelho.mp4\` (15:00, em \`saida/entrega/\`), feito por \`scripts/tapete-vermelho.py\`. Só toca música que não está na premiação.
${faltam.length ? `- Faltam: ${faltam.join(", ")}. O horário reserva ${curta(RESERVA)} para cada uma.\n` : ""}
| Nº | Começa | Momento | Duração | Situação |
|---|---|---|---|---|
${linhas.join("\n")}
`;
  writeFileSync(join(RAIZ, "docs/wrapped/programa.md"), texto);
  console.log(texto);
}
