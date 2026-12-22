// Passo semanal da base de seguidores pelos charts (desenho de 22/12/2026), rodado pelo cron: lê só a semana
// nova (data > marca no KV, ou a data mais nova da base se o KV estiver vazio), uma por chamada, e nunca o passado. No máximo 8 consultas ao D1.
import { getCatalogoDb } from "./catalogoDbService";
import { CHARTS } from "./chartsD1/tipos";
import { normalizeComparison } from "./googleSheetsService";
import {
  garantirTabelasSeguidoresBase,
  lerConfigSeguidoresCharts,
  redeCurta,
} from "./socialSeguidoresBase";
import {
  chaveNome,
  creditosDoTitulo,
  criarCanonizador,
  fatiasDaMusica,
  fatorSocial,
  forcaDoMes,
  ganhoDaRede,
  passoSemanal,
  PERDA_SEM_POST,
  type Rede,
} from "../../../src/lib/social/seguidoresCharts";

const CHAVE_SEMANA = "seguidores-charts-semana";
const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
const PONTOS_DA_SEMANA_BILLBOARD = 5050;
// `chart IN (...)` faz a busca ir pela chave (chart, data) em vez de varrer o histórico
const FILTRO_CHARTS = `chart IN (${CHARTS.map(() => "?").join(", ")})`;
const REDES: [Rede, string][] = [
  ["ig", "instagram"],
  ["tt", "tiktok"],
  ["tw", "twitter"],
];

type KvLike = { get(k: string): Promise<string | null>; put(k: string, v: string): Promise<void> };
type LinhaSemana = {
  chart: string;
  pos: number;
  titulo: string | null;
  artistas: string | null;
  valor: number | null;
};
type LinhaBase = { artista_norm: string; rede_norm: string; base: number; atualizado_em: string };
type Social = { posts: number; curtidas: number; comentarios: number };
type Artista = {
  nome: string;
  norm: string;
  redesComPerfil: Set<Rede>;
  base: Partial<Record<Rede, number>>;
  porChart: Record<string, number>;
  /** Charts em que é 1º na semana (principal ou feat): o mesmo bônus por música em #1 do retroativo. */
  chartsEm1: Set<string>;
  social: Social;
};
type Passo = { feito: "nada" | "aplicado"; data?: string };

function lerArtistas(cru: string | null): string[] {
  try {
    const v = JSON.parse(cru || "[]");
    return Array.isArray(v) ? v.filter((n): n is string => typeof n === "string") : [];
  } catch {
    return [];
  }
}

async function passo(): Promise<Passo> {
  if (!(await lerConfigSeguidoresCharts()).ligado) return { feito: "nada" };
  const kv = (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;
  const d = getCatalogoDb();
  if (!kv || !d) return { feito: "nada" };
  // Sem marca no KV (ninguém gravou à mão): a semana mais nova já contada é a data mais nova
  // gravada na própria base pelo retroativo. Base vazia = retroativo ainda não aplicado.
  let marca = await kv.get(CHAVE_SEMANA);
  if (!marca) {
    const { results: r } = await d
      .prepare(
        "SELECT MAX(atualizado_em) AS m FROM social_seguidores_base WHERE atualizado_em <> ''",
      )
      .all<{ m: string | null }>();
    marca = r[0]?.m ?? null;
    if (!marca) return { feito: "nada" };
  }

  const { results: nova } = await d
    .prepare(`SELECT MIN(data) AS data FROM chart_datas WHERE ${FILTRO_CHARTS} AND data > ?`)
    .bind(...CHARTS, marca)
    .all<{ data: string | null }>();
  const data = nova[0]?.data;
  if (!data) return { feito: "nada" };

  const { results: linhas } = await d
    .prepare(
      `SELECT chart, pos, titulo, artistas, valor FROM chart_semana WHERE ${FILTRO_CHARTS} AND data = ?`,
    )
    .bind(...CHARTS, data)
    .all<LinhaSemana>();
  await garantirTabelasSeguidoresBase(d);
  const { results: bases } = await d
    .prepare("SELECT artista_norm, rede_norm, base, atualizado_em FROM social_seguidores_base")
    .all<LinhaBase>();
  const { results: perfis } = await d
    .prepare("SELECT artista, rede_norm FROM social_perfil WHERE telegram_id <> 'Todos'")
    .all<{ artista: string; rede_norm: string }>();
  const fim = Date.parse(`${data}T00:00:00-03:00`);
  // só gente: comentário e curtida de NPC ficam em outras tabelas
  const { results: doApp } = await d
    .prepare(
      `SELECT p.autor AS autor, COUNT(*) AS posts,
         SUM(CASE WHEN json_valid(p.analytics_json) THEN CAST(json_extract(p.analytics_json, '$.likes') AS INTEGER) ELSE 0 END) AS curtidas,
         SUM((SELECT COUNT(*) FROM social_comentario c WHERE c.post_id = p.id)) AS comentarios
       FROM social_post p WHERE p.data_ms >= ? AND p.data_ms < ? GROUP BY p.autor`,
    )
    .bind(fim - SETE_DIAS_MS, fim)
    .all<{ autor: string; posts: number; curtidas: number | null; comentarios: number | null }>();

  // Grafia: perfil > apelido > a que já está na base (assim o upsert cai na linha que existe).
  const canonizar = criarCanonizador(
    perfis.map((p) => p.artista),
    bases.map((b) => b.artista_norm),
  );
  const artistas = new Map<string, Artista>();
  const artista = (nomeCru: string): Artista => {
    const nome = canonizar(nomeCru);
    const chave = chaveNome(nome);
    let a = artistas.get(chave);
    if (!a) {
      a = {
        nome,
        norm: normalizeComparison(nome),
        redesComPerfil: new Set(),
        base: {},
        porChart: {},
        chartsEm1: new Set(),
        social: { posts: 0, curtidas: 0, comentarios: 0 },
      };
      artistas.set(chave, a);
    }
    return a;
  };
  const chaveDoPerfil = new Map<Artista, string>();
  for (const p of perfis) {
    const a = artista(p.artista);
    // a chave do perfil é por onde a leitura junta
    chaveDoPerfil.set(a, normalizeComparison(p.artista));
    const rede = redeCurta(p.rede_norm);
    if (rede) a.redesComPerfil.add(rede);
  }
  // Grafias que caem no mesmo artista: vale a linha da chave final; senão a mais nova (empate: pela chave).
  const linhasDoArtista = new Map<Artista, LinhaBase[]>();
  for (const b of bases) {
    const a = artista(b.artista_norm);
    const dele = linhasDoArtista.get(a);
    if (dele) dele.push(b);
    else linhasDoArtista.set(a, [b]);
  }
  const maisNovaPrimeiro = (x: LinhaBase, y: LinhaBase) =>
    y.atualizado_em.localeCompare(x.atualizado_em) || x.artista_norm.localeCompare(y.artista_norm);
  for (const [a, dele] of linhasDoArtista) {
    dele.sort(maisNovaPrimeiro);
    a.norm = chaveDoPerfil.get(a) ?? dele[0].artista_norm;
    dele.sort((x, y) => Number(y.artista_norm === a.norm) - Number(x.artista_norm === a.norm));
    for (const b of dele) {
      const rede = redeCurta(b.rede_norm);
      if (rede) a.base[rede] ??= b.base;
    }
  }
  for (const [a, chave] of chaveDoPerfil) a.norm = chave;

  const total: Record<string, number> = {};
  for (const l of linhas) total[l.chart] = (total[l.chart] ?? 0) + (l.valor ?? 0);
  for (const l of linhas) {
    const creditos = creditosDoTitulo(l.titulo ?? "", lerArtistas(l.artistas), canonizar);
    if (creditos.principais.length === 0) continue;
    const fatia =
      l.chart === "BILLBOARD HOT 100"
        ? (101 - l.pos) / PONTOS_DA_SEMANA_BILLBOARD
        : (l.valor ?? 0) / (total[l.chart] || 1);
    for (const [nome, parte] of fatiasDaMusica(creditos, fatia)) {
      const a = artista(nome);
      a.porChart[l.chart] = (a.porChart[l.chart] ?? 0) + parte;
      if (l.pos === 1) a.chartsEm1.add(l.chart);
    }
  }
  for (const s of doApp) {
    const a = artistas.get(chaveNome(canonizar(s.autor)));
    if (!a) continue;
    a.social.posts += s.posts;
    a.social.curtidas += s.curtidas ?? 0;
    a.social.comentarios += s.comentarios ?? 0;
  }

  const presentes = Object.keys(total);
  const mes = data.slice(0, 7);
  const gravar: [string, string, number, number][] = [];
  for (const a of artistas.values()) {
    const forca = forcaDoMes(a.porChart, presentes) ?? 0;
    if (forca <= 0 && Object.keys(a.base).length === 0) continue;
    const forcaYt = presentes.includes("YOUTUBE") ? (a.porChart.YOUTUBE ?? 0) : forca;
    const fator = fatorSocial(a.social.posts, a.social.curtidas, a.social.comentarios);
    for (const [rede, redeNorm] of REDES) {
      const extra = a.redesComPerfil.has(rede) && a.social.posts === 0 ? PERDA_SEM_POST : 0;
      const ganho = ganhoDaRede(rede, forca, forcaYt, a.chartsEm1.size, mes) * fator;
      const base = passoSemanal(a.base[rede] ?? 0, rede, ganho, extra);
      gravar.push([a.norm, redeNorm, Math.round(base), fator]);
    }
  }

  // Um comando só (atômico). `atualizado_em < data` impede a semana de entrar duas vezes se a marca não andar.
  await d
    .prepare(
      `INSERT INTO social_seguidores_base (artista_norm, rede_norm, base, fator, atualizado_em)
       SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]'), ?
       FROM json_each(?) WHERE true
       ON CONFLICT (artista_norm, rede_norm) DO UPDATE SET
         base = excluded.base, fator = excluded.fator, atualizado_em = excluded.atualizado_em
       WHERE social_seguidores_base.atualizado_em < excluded.atualizado_em`,
    )
    .bind(data, JSON.stringify(gravar))
    .run();
  await kv.put(CHAVE_SEMANA, data);
  return { feito: "aplicado", data };
}

/** Uma semana por chamada (atrasadas vão uma por rodada). Nunca lança. */
export async function rodarPassoSeguidoresCharts(_agoraMs: number): Promise<Passo> {
  try {
    return await passo();
  } catch (e) {
    console.error("[seguidores-charts] erro no passo semanal:", e);
    return { feito: "nada" };
  }
}
