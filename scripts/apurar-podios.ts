// Refaz docs/wrapped/wrapped-2026-podios.md com o apurador do app, sobre os
// charts que o próprio app publica. É como se confere que cada categoria da
// cerimônia bate com o chart que o jogador abre.
//
//   bun scripts/apurar-podios.ts            confere e mostra o que mudou
//   bun scripts/apurar-podios.ts --gravar   regrava o documento e o TS do vídeo
//
// As semanas baixadas ficam em .cache/charts-2026 (fora do git); para puxar uma
// semana corrigida, apague o arquivo dela.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chaveMusica } from "../backend/src/services/chartsD1/artistas";
import { linhasValidas, type LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { CATEGORIAS, rotuloDoRecorte } from "../backend/src/services/wrapped/categorias";
import { apurarTudo, carregarCadastro, linhasDeAlbuns } from "../backend/src/services/wrapped/edicao";
import { valorNoDocumento } from "../video/src/categoria/ler-podios";
import { nomesTrocados } from "./wrapped/nomes-trocados";

const ANO = 2026;
const RAIZ = join(import.meta.dir, "..");
const CACHE = join(RAIZ, ".cache", `charts-${ANO}`);
const DOC = join(RAIZ, "docs", "wrapped", `wrapped-${ANO}-podios.md`);
const API = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/charts";
const ALBUNS = "DADOS ÁLBUNS";
const ABAS = ["BILLBOARD HOT 100", "SPOTIFY", "APPLE MUSIC", "YOUTUBE", "DIGITAL SALES", ALBUNS];

interface Semana {
  t: string;
  d: string;
  j: Array<{ pos: number | string; tit: string; val: string }>;
}

const pedir = async (p: Record<string, string>): Promise<unknown> =>
  (await fetch(`${API}?${new URLSearchParams(p)}`, { signal: AbortSignal.timeout(25_000) })).json();

async function baixar(): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  const fila: Array<[string, string]> = [];
  await Promise.all(
    ABAS.map(async (tab) => {
      const { dates } = (await pedir({ action: "getFilters", tab })) as { dates: string[] };
      for (const d of dates) if (d.endsWith(`/${ANO}`)) fila.push([tab, d]);
    }),
  );
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let par = fila.shift(); par; par = fila.shift()) {
        const [t, d] = par;
        const arquivo = join(CACHE, `${t}_${d}`.replace(/[/ ]/g, "-") + ".json");
        if (existsSync(arquivo)) continue;
        const j = await pedir({ action: "getChart", tab: t, date: d });
        if (!Array.isArray(j) || !j.length) throw new Error(`${t} de ${d} veio vazio`);
        writeFileSync(arquivo, JSON.stringify({ t, d, j }));
      }
    }),
  );
}

await baixar();
const dados = JSON.parse(readFileSync(join(RAIZ, "scripts", "dados", `wrapped-${ANO}.json`), "utf8")) as {
  artistas: string[][];
  info: string[][];
  generos: Record<string, string>;
  veteranos: string[];
};
const generos = Object.entries(dados.generos).map(([g, t]) => [g, `,${t},`] as const);
const generoDe = (titulo: string): string | null =>
  generos.find(([, t]) => t.includes(`,${chaveMusica(titulo)},`))?.[0] ?? null;

const linhas: LinhaAno[] = [];
const albuns: unknown[][] = [];
for (const f of readdirSync(CACHE).sort()) {
  const { t, d, j } = JSON.parse(readFileSync(join(CACHE, f), "utf8")) as Semana;
  for (const r of j) {
    if (t === ALBUNS) albuns.push([t, d, String(r.pos), r.tit, r.val]);
    else
      linhas.push({
        chart: t as LinhaAno["chart"],
        data: d,
        pos: Number(r.pos),
        titulo: r.tit,
        valor: Number(r.val.replace(/\./g, "").replace(",", ".")) || 0,
        genero: generoDe(r.tit),
      });
  }
}
linhas.push(...linhasDeAlbuns(albuns, ANO));

const tabela = (sql: string) =>
  /FROM artistas/.test(sql)
    ? dados.artistas.map(([nome, sexo, genero_principal]) => ({ nome, sexo, genero_principal }))
    : dados.info.map(([nome, genero]) => ({ nome, genero }));
const { cadastrados, info } = await carregarCadastro({
  prepare: (sql: string) => ({ bind: () => ({ all: async () => ({ results: tabela(sql) }) }) }),
} as never);
const resultado = apurarTudo(linhas, cadastrados, info, new Set(dados.veteranos));
const trocados = nomesTrocados(linhasValidas(linhas, cadastrados));
if (trocados.length) console.log(`ATENÇÃO, parecem a mesma obra com dois nomes (ver NOME_ATUAL na apuração):\n  ${trocados.join("\n  ")}`);

// Troca as linhas de pódio e a frase do critério, que é a do app; o resto do texto fica como está.
let cat = "";
let recorte = "";
const mudou: string[] = [];
const novo = readFileSync(DOC, "utf8").split("\n").flatMap((l) => {
  const c = l.match(/^## (.+?)\s*$/);
  if (c) cat = CATEGORIAS.find((x) => x.rotulo === c[1])?.id ?? "";
  const r = l.match(/^\*\*(.+?)\*\*\s*$/);
  if (r) recorte = r[1]!;
  if (cat && /^\*[^*].+\*\s*$/.test(l)) {
    const frase = `*${CATEGORIAS.find((x) => x.id === cat)!.explica}*`;
    if (frase !== l) mudou.push(`${cat}\n  - ${l}\n  + ${frase}`);
    return [frase];
  }
  const pos = Number(l.match(/^\| (\d+) \|/)?.[1]);
  if (!cat || !pos) return [l];
  const colocados = resultado.filter((x) => x.categoria === cat && rotuloDoRecorte(x.recorte) === recorte);
  const i = colocados[pos - 1];
  if (!i) return [];
  const volume = ["volume", "estreia", "semana"].includes(CATEGORIAS.find((x) => x.id === cat)!.medida);
  const aoLado = [colocados[pos - 2], colocados.slice(0, 5)[pos]].flatMap((x) => (x ? [x.valor] : []));
  const nota = i.detalhe ? ` · ${(JSON.parse(i.detalhe) as { nota: string }).nota}` : "";
  const nova = `| ${pos} | ${i.rotulo} | ${volume ? valorNoDocumento(i.valor, ...aoLado) : i.valor.toLocaleString("pt-BR")}${nota} |`;
  if (nova !== l) mudou.push(`${cat}/${recorte}\n  - ${l}\n  + ${nova}`);
  return [nova];
});
console.log(`${linhas.length} linhas de chart; ${mudou.length} linhas do documento diferentes`);
if (process.argv.includes("--gravar")) {
  writeFileSync(DOC, novo.join("\n"));
  await import("./gerar-categorias");
} else console.log(mudou.slice(0, 30).join("\n"));
