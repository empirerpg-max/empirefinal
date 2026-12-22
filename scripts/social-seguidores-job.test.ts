import { test, expect, beforeEach } from "bun:test";
// Passo semanal dos seguidores pelos charts no cron (desenho de 22/12): só a semana nova, uma vez.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-seguidores-job.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
import { CHARTS } from "../backend/src/services/chartsD1/tipos";
import {
  PERDA,
  PERDA_SEM_POST,
  ganhoDaRede,
  passoMensal,
  passoSemanal,
} from "../src/lib/social/seguidoresCharts";
const R = new URL("../backend/src/", import.meta.url).pathname;
const S = await import(R + "services/socialDbService.ts");
const B = await import(R + "services/socialSeguidoresBase.ts");
const C = await import(R + "services/chartsD1/repo.ts");
const J = await import(R + "services/seguidoresChartsJob.ts");
const { invalidateCache } = await import(R + "services/shortCache.ts");

const MARCA = "seguidores-charts-semana";
const AGORA = Date.parse("2026-12-23T12:00:00Z");
let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let consultas: number;
let sqls: string[];

/** Conta idas ao D1: cada run/all/first e cada batch valem 1. */
function contarConsultas() {
  const d = (globalThis as any).__CATALOGO_DB__;
  const { prepare, batch } = d;
  const contar = (st: any): any => ({
    bind: (...v: unknown[]) => contar(st.bind(...v)),
    run: () => (consultas++, st.run()),
    all: () => (consultas++, st.all()),
    first: () => (consultas++, st.first()),
    cru: st,
  });
  d.prepare = (s: string) => (sqls.push(s), contar(prepare(s)));
  d.batch = (st: any[]) => (consultas++, batch(st.map((x) => x.cru ?? x)));
}

beforeEach(async () => {
  sqlite = instalarFakeD1();
  kv = new Map();
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => void kv.set(k, v),
    delete: async (k: string) => void kv.delete(k),
  };
  invalidateCache("seguidores-charts-config");
  const d = (globalThis as any).__CATALOGO_DB__;
  await C.garantirSchemaCharts(d);
  await S.garantirTabelasSocial(d);
  await B.garantirTabelasSeguidoresBase(d);
  contarConsultas();
  consultas = 0;
  sqls = [];
});

const ligar = async (marca: string | null = "2026-12-16") => {
  await B.definirConfigSeguidoresCharts({ ligado: true });
  if (marca) kv.set(MARCA, marca);
};
const base = (artista: string, valor: number, rede = "instagram") =>
  sqlite
    .query(
      "INSERT INTO social_seguidores_base (artista_norm, rede_norm, base, atualizado_em) VALUES (?, ?, ?, '2026-12-16')",
    )
    .run(artista, rede, valor);
const lerBase = (artista: string, rede = "instagram") =>
  (
    sqlite
      .query("SELECT base FROM social_seguidores_base WHERE artista_norm = ? AND rede_norm = ?")
      .get(artista, rede) as { base: number } | null
  )?.base;
const perfil = (artista: string, rede: string, tg = "88") =>
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES (?, ?, ?, ?, ?, 2)",
    )
    .run(
      artista,
      rede,
      artista.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
      rede.toLowerCase(),
      tg,
    );
const semana = (data: string, titulos: [string, number][], chart = "SPOTIFY") => {
  sqlite.query("INSERT OR IGNORE INTO chart_datas (chart, data) VALUES (?, ?)").run(chart, data);
  titulos.forEach(([titulo, valor], i) =>
    sqlite
      .query(
        "INSERT INTO chart_semana (chart, data, pos, titulo, titulo_norm, valor, artistas) VALUES (?, ?, ?, ?, ?, ?, '[]')",
      )
      .run(chart, data, i + 1, titulo, titulo.toLowerCase(), valor),
  );
};
const posts = (autor: string, n: number, likes: number, data = "2026-12-20T12:00:00Z") => {
  for (let i = 0; i < n; i++)
    sqlite
      .query(
        "INSERT INTO social_post (id, tipo, autor, analytics_json, data_ms, linha) VALUES (?, 'Instagram', ?, ?, ?, 2)",
      )
      .run(`${autor}-${data}-${i}`, autor, JSON.stringify({ likes }), Date.parse(data));
};
// Planilha de álbuns falsa: por padrão só tem uma semana bem no futuro (= nenhum álbum na data, aplica sem esperar).
type Leitor = (inicio: number) => Promise<string[][]>;
const albumLinha = (data: string, pos: number, titulo: string, vendas: string, artista: string) => [
  "BILLBOARD 200",
  data,
  String(pos),
  titulo,
  vendas,
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  artista,
];
let planilha: string[][] = [albumLinha("01/01/2099", 1, "X - Y", "1", "X")];
let leituras: number[] = [];
const leitor: Leitor = async (inicio) => (leituras.push(inicio), planilha);
const rodar = (agora = AGORA, ler: Leitor = leitor) => J.rodarPassoSeguidoresCharts(agora, ler);
beforeEach(() => {
  planilha = [albumLinha("01/01/2099", 1, "X - Y", "1", "X")];
  leituras = [];
});

test("chave desligada: nada, sem nenhuma consulta ao D1", async () => {
  kv.set(MARCA, "2026-12-16");
  semana("2026-12-23", [["TED - A", 100]]);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(consultas).toBe(0);
});

test("sem marca no KV e base vazia: nada (o retroativo ainda não foi gravado)", async () => {
  await ligar(null);
  semana("2026-12-23", [["TED - A", 100]]);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(consultas).toBe(1);
  expect(kv.has(MARCA)).toBe(false);
});

test("sem marca no KV: usa a data mais nova da base, aplica a semana seguinte e grava a marca", async () => {
  await ligar(null);
  base("ted", 1_000_000);
  semana("2026-12-16", [["TED - A", 100]]);
  semana("2026-12-23", [["TED - A", 100]]);
  expect(await rodar()).toEqual({ feito: "aplicado", data: "2026-12-23" });
  expect(consultas).toBeLessThanOrEqual(8);
  expect(kv.get(MARCA)).toBe("2026-12-23");
  expect(await rodar()).toEqual({ feito: "nada" });
});

test("sem semana nova: nada", async () => {
  await ligar();
  semana("2026-12-16", [["TED - A", 100]]);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(consultas).toBe(1);
});

test("semana nova aplica uma vez só, grava a marca e cabe em 8 consultas", async () => {
  await ligar();
  base("ted", 1_000_000);
  perfil("Têd", "Instagram");
  posts("Têd", 2, 9);
  semana("2026-12-23", [
    ["TED - A", 100],
    ["Outra - B (feat. Nova)", 100],
  ]);
  expect(await rodar()).toEqual({ feito: "aplicado", data: "2026-12-23" });
  expect(consultas).toBeLessThanOrEqual(8);
  const depois = lerBase("ted")!;
  expect(depois).toBeGreaterThan(1_000_000);
  expect(kv.get(MARCA)).toBe("2026-12-23");
  expect(lerBase("outra")).toBeGreaterThan(lerBase("nova")!);
  expect(lerBase("ted", "tiktok")).toBeGreaterThan(0);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(lerBase("ted")).toBe(depois);
});

test("marca que não andou (KV atrasado) não aplica a semana duas vezes", async () => {
  await ligar();
  base("ted", 1_000_000);
  semana("2026-12-23", [["TED - A", 100]]);
  await rodar();
  const depois = lerBase("ted")!;
  kv.set(MARCA, "2026-12-16");
  await rodar();
  expect(lerBase("ted")).toBe(depois);
  expect(kv.get(MARCA)).toBe("2026-12-23");
});

test("mesma data regravada por ingerirSemana e semana antiga fora de ordem não são aplicadas", async () => {
  await ligar();
  const linhas = (data: string) =>
    CHARTS.flatMap((c) => [[c, data, "1", "TED - A", "100", "", "", "TED"]]);
  const d = (globalThis as any).__CATALOGO_DB__;
  expect((await C.ingerirSemana(d, { linhas: linhas("23/12/2026") })).ok).toBe(true);
  expect((await rodar()).feito).toBe("aplicado");
  const depois = lerBase("ted")!;
  expect((await C.ingerirSemana(d, { linhas: linhas("23/12/2026") })).ok).toBe(true);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect((await C.ingerirSemana(d, { linhas: linhas("01/11/2026") })).ok).toBe(true);
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(lerBase("ted")).toBe(depois);
  expect(kv.get(MARCA)).toBe("2026-12-23");
});

test("semanas atrasadas vão uma por chamada, da mais antiga", async () => {
  await ligar();
  semana("2026-12-30", [["TED - A", 100]]);
  semana("2026-12-23", [["TED - A", 100]]);
  expect(await rodar()).toEqual({ feito: "aplicado", data: "2026-12-23" });
  expect(await rodar()).toEqual({ feito: "aplicado", data: "2026-12-30" });
});

test("bônus de 1º lugar no Twitter conta cada chart em que é #1, também como participação", async () => {
  await ligar();
  for (const chart of ["SPOTIFY", "YOUTUBE"])
    semana("2026-12-23", [["Ana - Y (feat. Zeca)", 100]], chart);
  await rodar();
  // sem posts: fator 0,9
  const esperado = (forca: number) =>
    Math.round(passoSemanal(0, "tw", ganhoDaRede("tw", forca, forca, 2, "2026-12") * 0.9, 0));
  expect(lerBase("ana", "twitter")).toBe(esperado(0.7));
  expect(lerBase("zeca", "twitter")).toBe(esperado(0.3));
});

test("sem música na semana: só perda, com extra para quem tem perfil e não postou", async () => {
  await ligar();
  for (const nome of ["calada", "falante", "semperfil"]) base(nome, 10_000_000);
  perfil("Calada", "Instagram");
  perfil("Falante", "Instagram");
  posts("Falante", 1, 0);
  posts("Calada", 5, 50, "2026-12-01T12:00:00Z"); // fora dos 7 dias
  semana("2026-12-23", [["TED - A", 100]]);
  await rodar();
  const perde = (extra: number) => Math.round(10_000_000 * (1 - PERDA.ig - extra) ** (12 / 52));
  expect(lerBase("calada")).toBe(perde(PERDA_SEM_POST));
  expect(lerBase("falante")).toBe(perde(0));
  expect(lerBase("semperfil")).toBe(perde(0));
});

test("posts com muito engajamento nos 7 dias ganham mais; perfil de mídia não entra como perfil", async () => {
  await ligar();
  base("calada", 1_000_000);
  base("falante", 1_000_000);
  base("revista", 1_000_000);
  perfil("Calada", "Instagram");
  perfil("Falante", "Instagram");
  perfil("Revista", "Instagram", "Todos");
  posts("Falante", 9, 40);
  sqlite
    .query(
      "INSERT INTO social_comentario (id, post_id, linha) VALUES ('c1', 'Falante-2026-12-20T12:00:00Z-0', 2)",
    )
    .run();
  semana("2026-12-23", [
    ["Calada - A", 100],
    ["Falante - B", 100],
  ]);
  await rodar();
  expect(lerBase("falante")!).toBeGreaterThan(lerBase("calada")!);
  expect(lerBase("revista")).toBe(Math.round(1_000_000 * (1 - PERDA.ig) ** (12 / 52)));
});

test("grafia já gravada na base é reaproveitada, sem linha duplicada", async () => {
  await ligar();
  base("tainted / ratchet", 1_000_000);
  semana("2026-12-23", [["tainted/ratchet - A", 100]]);
  await rodar();
  const nomes = sqlite.query("SELECT DISTINCT artista_norm FROM social_seguidores_base").all();
  expect(nomes).toEqual([{ artista_norm: "tainted / ratchet" }]);
  expect(lerBase("tainted / ratchet")).toBeGreaterThan(1_000_000);
});

test("leituras de chart buscam pela chave (chart, data), sem varrer a tabela", async () => {
  await ligar();
  semana("2026-12-23", [["TED - A", 100]]);
  await rodar();
  const lidas = sqls.filter((q) => /FROM chart_(semana|datas)\b/.test(q));
  expect(lidas).toHaveLength(2);
  for (const q of lidas) {
    expect(q).toContain("chart IN (?, ?, ?, ?, ?)");
    const plano = sqlite.query(`EXPLAIN QUERY PLAN ${q}`).all(...CHARTS, "2026-12-16") as {
      detail: string;
    }[];
    expect(plano.map((p) => p.detail).join(" | ")).not.toContain("SCAN chart_");
  }
});

test("várias linhas do mesmo artista: vale a da chave final, senão a mais nova", async () => {
  await ligar();
  const linha = (artista: string, valor: number, em: string) => {
    base(artista, valor);
    sqlite
      .query("UPDATE social_seguidores_base SET atualizado_em = ? WHERE artista_norm = ?")
      .run(em, artista);
  };
  // sem perfil: a mais nova, qualquer que seja a ordem da chave
  linha("a/b", 9_000_000, "2026-12-16");
  linha("a / b", 1_000_000, "2026-12-09");
  linha("c / d", 9_000_000, "2026-12-16");
  linha("c/d", 1_000_000, "2026-12-09");
  // com perfil: a da chave do perfil, mesmo mais antiga
  linha("e/f", 1_000_000, "2026-12-09");
  linha("e / f", 9_000_000, "2026-12-16");
  perfil("E/F", "Instagram");
  posts("E/F", 1, 0);
  semana("2026-12-23", [["TED - A", 100]]);
  await rodar();
  const perde = (v: number) => Math.round(v * (1 - PERDA.ig) ** (12 / 52));
  expect(lerBase("a/b")).toBe(perde(9_000_000));
  expect(lerBase("a / b")).toBe(1_000_000);
  expect(lerBase("c / d")).toBe(perde(9_000_000));
  expect(lerBase("c/d")).toBe(1_000_000);
  expect(lerBase("e/f")).toBe(perde(1_000_000));
  expect(lerBase("e / f")).toBe(9_000_000);
});

test("erro no D1 não lança e não anda a marca", async () => {
  await ligar();
  semana("2026-12-23", [["TED - A", 100]]);
  sqlite.exec("DROP TABLE social_post");
  const antes = console.error;
  console.error = () => {};
  expect(await rodar()).toEqual({ feito: "nada" });
  console.error = antes;
  expect(kv.get(MARCA)).toBe("2026-12-16");
});

test("52 passos semanais ≈ 12 mensais", () => {
  let s = 50_000_000;
  let m = 50_000_000;
  for (let i = 0; i < 52; i++) s = passoSemanal(s, "ig", 0.02, 0.003);
  for (let i = 0; i < 12; i++) m = passoMensal(m, "ig", 0.02, 0.003);
  expect(Math.abs(s - m) / m).toBeLessThan(0.02);
});

const ALBUNS_LINHA = "seguidores-albuns-linha";
const ALBUNS_TENTOU = "seguidores-albuns-tentou";

test("álbum da mesma data entra na semana (Billboard 200) e a linha lida fica guardada", async () => {
  await ligar();
  base("sa5m", 1_000_000);
  base("samantha cooper", 1_000_000);
  semana("2026-12-23", [["Outro - Som", 100]]);
  planilha = [
    albumLinha("16/12/2026", 1, "Velho - Disco", "9.999", "Velho"),
    albumLinha("23/12/2026", 1, "SA5M - Geisha", "900", "SA5M"),
    albumLinha("23/12/2026", 2, "Samantha Cooper - eve/lilith", "100", "Samantha Cooper"),
    albumLinha("23/12/2026", 3, "Various Artists - Trilha", "500", "Various Artists"),
  ];
  kv.set(ALBUNS_LINHA, "500");
  expect(await rodar()).toEqual({ feito: "aplicado", data: "2026-12-23" });
  expect(leituras).toEqual([500]);
  expect(lerBase("sa5m")!).toBeGreaterThan(lerBase("samantha cooper")!);
  expect(lerBase("various artists")).toBeUndefined();
  expect(kv.get(ALBUNS_LINHA)).toBe("501");
  expect(consultas).toBeLessThanOrEqual(8);
});

test("álbum ainda não lançado na planilha: espera, tenta no máximo 1× por hora e aplica sem álbum após 3 dias", async () => {
  await ligar();
  base("ted", 1_000_000);
  semana("2026-12-23", [["TED - A", 100]]);
  planilha = [albumLinha("16/12/2026", 1, "Velho - Disco", "1", "Velho")];
  expect(await rodar()).toEqual({ feito: "nada" });
  expect(leituras.length).toBe(1);
  expect(kv.get(ALBUNS_TENTOU)).toBe(String(AGORA));
  expect(await rodar(AGORA + 30 * 60_000)).toEqual({ feito: "nada" });
  expect(leituras.length).toBe(1);
  expect(await rodar(AGORA + 61 * 60_000)).toEqual({ feito: "nada" });
  expect(leituras.length).toBe(2);
  expect(lerBase("ted")).toBe(1_000_000);
  const tresDias = Date.parse("2026-12-26T03:00:00Z");
  expect(await rodar(tresDias)).toEqual({ feito: "aplicado", data: "2026-12-23" });
  expect(lerBase("ted")!).toBeGreaterThan(1_000_000);
});

test("planilha de álbuns com erro conta como espera, nunca quebra o passo", async () => {
  await ligar();
  semana("2026-12-23", [["TED - A", 100]]);
  const quebrado: Leitor = async () => {
    throw new Error("Sheets fora do ar");
  };
  expect(await rodar(AGORA, quebrado)).toEqual({ feito: "nada" });
  expect(await rodar(Date.parse("2026-12-26T03:00:00Z"), quebrado)).toEqual({
    feito: "aplicado",
    data: "2026-12-23",
  });
});
