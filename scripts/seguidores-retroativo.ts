// Retroativo dos seguidores pelos charts (uma vez), sobre os dados já extraídos do D1: não usa rede, wrangler
// nem segredo. `--previa` imprime a tabela; `--sql saida.sql` grava o SQL de `social_seguidores_base`
// (a tabela precisa existir; o SQL não é aplicado por este script).
//
//   bun scripts/seguidores-retroativo.ts --charts A --semanas B --perfis C --social D [--albuns E] [--previa] [--sql saida.sql]
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { normalizeComparison } from "../backend/src/services/googleSheetsService";
import {
  chaveNome,
  criarCanonizador,
  fatorSocial,
  linhasDosAlbuns,
  simularHistorico,
  type LinhaChartMes,
  type LinhaCruaAlbum,
  type Rede,
} from "../src/lib/social/seguidoresCharts";

const MES_INICIO = "2020-05";
const MES_FIM = "2026-12";
const ATE = "2026-12-16"; // última semana de chart lida
const REDES: [Rede, string][] = [
  ["ig", "Instagram"],
  ["tt", "TikTok"],
  ["tw", "Twitter"],
];

const { values } = parseArgs({
  options: {
    charts: { type: "string" },
    semanas: { type: "string" },
    perfis: { type: "string" },
    social: { type: "string" },
    albuns: { type: "string" },
    previa: { type: "boolean" },
    sql: { type: "string" },
  },
});
const { charts, semanas, perfis, social, albuns, previa, sql } = values;
if (!charts || !semanas || !perfis || !social || (!previa && !sql)) {
  console.error(
    "uso: --charts A --semanas B --perfis C --social D [--albuns E] [--previa] [--sql saida.sql]",
  );
  process.exit(1);
}

// entradas guardadas comprimidas em scripts/dados/seguidores-retro/: `.gz` abre direto
const ler = (caminho: string): string => {
  const cru = readFileSync(caminho);
  return new TextDecoder().decode(caminho.endsWith(".gz") ? Bun.gunzipSync(cru) : cru);
};
const lerJson = (caminho: string) => JSON.parse(ler(caminho));

type LinhaCrua = {
  c: string;
  m: string;
  t: string;
  r: string | null;
  sh: number | null;
  pp: number | null;
  w: number;
  p: number;
};
const linhas: LinhaChartMes[] = (lerJson(charts)[0].results as LinhaCrua[]).map((l) => ({
  chart: l.c,
  mes: l.m,
  titulo: l.t,
  artistas: JSON.parse(l.r || "[]"),
  fatia: l.sh ?? 0,
  pontos: l.pp ?? 0,
  semanas: l.w,
  semanasEm1: l.p === 1 ? 1 : 0,
}));
const semanasPorChartMes = Object.fromEntries(
  (lerJson(semanas)[0].results as { c: string; m: string; sem: number }[]).map((s) => [
    `${s.c}|${s.m}`,
    s.sem,
  ]),
);
// álbuns (Billboard 200) vêm da planilha, baixados por scripts/albuns-planilha-baixar.ts
if (albuns) {
  const doAlbum = linhasDosAlbuns(lerJson(albuns) as LinhaCruaAlbum[]);
  linhas.push(...doAlbum.linhas);
  Object.assign(semanasPorChartMes, doAlbum.semanas);
}
const nomesPerfis = Object.keys(lerJson(perfis));

// a grafia da base com mais semanas vence (o canonizador fica com a primeira que vir)
const semanasPorGrafia = new Map<string, number>();
for (const l of linhas) {
  for (const n of l.artistas) semanasPorGrafia.set(n, (semanasPorGrafia.get(n) ?? 0) + l.semanas);
}
const nomesBase = [...semanasPorGrafia].sort((x, y) => y[1] - x[1]).map(([n]) => n);
const canonizar = criarCanonizador(nomesPerfis, nomesBase);

const bases = simularHistorico({
  linhas,
  semanasPorChartMes,
  mesInicio: MES_INICIO,
  mesFim: MES_FIM,
  canonizar,
});

// postagens do app: "artista|rede|MM|posts|curtidas|comentarios;..." (só gente), somadas por artista
const doApp = new Map<string, { posts: number; curtidas: number; comentarios: number }>();
for (const item of ler(social).trim().split(";").filter(Boolean)) {
  const [artista, , , posts, curtidas, comentarios] = item.split("|");
  const chave = chaveNome(canonizar(artista));
  const soma = doApp.get(chave) ?? { posts: 0, curtidas: 0, comentarios: 0 };
  soma.posts += Number(posts);
  soma.curtidas += Number(curtidas);
  soma.comentarios += Number(comentarios);
  doApp.set(chave, soma);
}

const resultado = [...bases]
  .map(([nome, valor]) => {
    const s = doApp.get(chaveNome(nome));
    const fator = fatorSocial(s?.posts ?? 0, s?.curtidas ?? 0, s?.comentarios ?? 0);
    const base = {
      ig: Math.round(valor.ig * fator),
      tt: Math.round(valor.tt * fator),
      tw: Math.round(valor.tw * fator),
    };
    return { nome, base, fator };
  })
  .sort((x, y) => y.base.ig - x.base.ig || x.nome.localeCompare(y.nome));

if (previa) {
  const numero = (v: number) =>
    v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mi` : `${Math.round(v / 1e3)} mil`;
  const comPerfil = new Set(nomesPerfis.map(chaveNome));
  const tabela = (titulo: string, itens: typeof resultado) => {
    console.log(`\n${titulo} (${itens.length})`);
    console.log(
      `${"Artista".padEnd(32)}${"Instagram".padStart(11)}${"TikTok".padStart(11)}${"Twitter".padStart(11)}  Fator`,
    );
    for (const { nome, base, fator } of itens) {
      console.log(
        nome.padEnd(32) +
          [base.ig, base.tt, base.tw].map((v) => numero(v).padStart(11)).join("") +
          `  ${fator.toFixed(3)}`,
      );
    }
  };
  tabela(
    "Com perfil no app",
    resultado.filter((r) => comPerfil.has(chaveNome(r.nome))),
  );
  tabela(
    "Sem perfil no app",
    resultado.filter((r) => !comPerfil.has(chaveNome(r.nome))),
  );
  const semChart = nomesPerfis.filter((n) => !bases.has(n));
  console.log(`\nPerfis sem histórico de chart (${semChart.length}): ${semChart.join(", ")}`);
}

if (sql) {
  const texto = (v: string) => `'${v.replace(/'/g, "''")}'`;
  const valores = resultado.flatMap(({ nome, base, fator }) =>
    REDES.map(
      ([rede, nomeRede]) =>
        `(${texto(normalizeComparison(nome))}, ${texto(normalizeComparison(nomeRede))}, ${base[rede]}, ${fator}, ${texto(ATE)})`,
    ),
  );
  // a chave do D1 não é a `chaveNome`: conferir antes de gravar, para o INSERT não quebrar no meio
  const chaves = resultado.map(({ nome }) => normalizeComparison(nome));
  const repetidas = chaves.filter((c, i) => chaves.indexOf(c) !== i);
  if (repetidas.length) {
    console.error(`chave (artista_norm, rede_norm) repetida: ${repetidas.join(", ")}`);
    process.exit(1);
  }
  const comandos = ["DELETE FROM social_seguidores_base;"];
  for (let i = 0; i < valores.length; i += 50) {
    comandos.push(
      `INSERT INTO social_seguidores_base (artista_norm, rede_norm, base, fator, atualizado_em) VALUES\n${valores.slice(i, i + 50).join(",\n")};`,
    );
  }
  writeFileSync(sql, comandos.join("\n") + "\n");
  console.error(`${sql}: ${valores.length} linhas de ${resultado.length} artistas`);
}
