import { googleSheetsService } from "../services/googleSheetsService";
import {
  calcularAoVivoPaises,
  limparCacheAoVivoPaises,
  type ItemEmAlta,
  type LinhaAoVivoPais,
  type PlataformaAoVivo,
} from "../services/chartsD1/aoVivoPaises";
import { buscarNoCatalogo, normalizarTitulo, type MusicaCatalogo } from "../services/chartsD1/artistas";
import { fixImg, fmt } from "../services/chartsD1/formato";
import { getCatalogoDb, type D1DatabaseLike } from "../services/catalogoDbService";
import { reaproveitar } from "../services/promessaCompartilhada";
import { CHARTS, CHARTS_COM_PAIS, type ChartId } from "../services/chartsD1/tipos";
import {
  CHARTS_HOF, carregarCatalogo, carregarFotos, carregarGenerosArtistas, chartsD1Ativo, datasDoChart, generosDoChart, linhasDoChart,
  numero1DaUltimaSemana, perfilHOF, temPesosPais, type LinhaPaisApi,
} from "../services/chartsD1/repo";
import { ROTULO_PARADAS, calcularSemanaPaises, type PlataformaCountries, type SemanaPaises } from "../services/chartsD1/semanaPaises";

// Empire Charts — migrado do Apps Script (script.google.com/macros/.../exec)
// que servia isso antes. Mesma lógica, linha por linha, só trocando
// SpreadsheetApp.getDataRange().getDisplayValues() (lento, sem streaming,
// escaneia a aba inteira toda vez, cache de 10min no CacheService que não
// ajudava em nada fora da janela) por leitura direta via Sheets API
// (googleSheetsService), como o resto do app já faz. As 7 planilhas abaixo
// são as mesmas do Apps Script original (const IDS) — nada a ver com
// registrosCharts/edicaoCharts.

type Row = string[];

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function readSheet(spreadsheetKey: keyof typeof googleSheetsService, sheetName: string): Promise<Row[]> {
  const svc = googleSheetsService[spreadsheetKey] as { readValues: (s: string) => Promise<Row[]> };
  const rows = await svc.readValues(sheetName).catch(() => []);
  return rows || [];
}

// ---- D1 (5 charts semanais + COUNTRIES) ----
// Se a leitura do D1 foi ativada (chart_config.charts_d1_ativo = '1', ao fim
// da carga inicial — antes disso o D1 está pela metade) e o chart tem semanas
// lá, a leitura vem do D1; senão (banco ausente, não ativado, chart vazio ou
// erro) segue o caminho da planilha abaixo. Flag, datas por chart e
// catálogo/fotos/gêneros de artista ficam em cache por isolate com o mesmo TTL das respostas
// (limparCacheCharts zera tudo após uma ingestão).
interface ReferenciasD1 {
  cat: Map<string, MusicaCatalogo>;
  fotos: Map<string, string>;
  /** Gênero do artista (espelho de artistas) por nome_upper: gênero quando a música não tem um no catálogo. */
  generosArtistas: Map<string, string>;
}
const datasD1Cache = new Map<ChartId, { valor: Promise<string[]>; expiresAt: number }>();
let ativoD1Cache: { valor: Promise<boolean>; expiresAt: number } | null = null;

function ativoD1(db: D1DatabaseLike): Promise<boolean> {
  const guardado = ativoD1Cache;
  if (guardado && guardado.expiresAt > Date.now()) {
    return reaproveitar(guardado.valor, () => {
      if (ativoD1Cache === guardado) ativoD1Cache = null;
    }, () => ativoD1(db));
  }
  const valor = chartsD1Ativo(db);
  const entrada = { valor, expiresAt: Date.now() + CHARTS_RESPONSE_CACHE_TTL_MS };
  valor.catch(() => {
    if (ativoD1Cache === entrada) ativoD1Cache = null;
  });
  ativoD1Cache = entrada;
  return valor;
}
let referenciasD1Cache: { valor: Promise<ReferenciasD1>; expiresAt: number } | null = null;

function datasD1(db: D1DatabaseLike, chart: ChartId): Promise<string[]> {
  const c = datasD1Cache.get(chart);
  if (c && c.expiresAt > Date.now()) {
    return reaproveitar(c.valor, () => {
      if (datasD1Cache.get(chart) === c) datasD1Cache.delete(chart);
    }, () => datasD1(db, chart));
  }
  const valor = datasDoChart(db, chart);
  const entrada = { valor, expiresAt: Date.now() + CHARTS_RESPONSE_CACHE_TTL_MS };
  valor.catch(() => {
    if (datasD1Cache.get(chart) === entrada) datasD1Cache.delete(chart);
  });
  datasD1Cache.set(chart, entrada);
  return valor;
}

function referenciasD1(db: D1DatabaseLike): Promise<ReferenciasD1> {
  const guardado = referenciasD1Cache;
  if (guardado && guardado.expiresAt > Date.now()) {
    return reaproveitar(guardado.valor, () => {
      if (referenciasD1Cache === guardado) referenciasD1Cache = null;
    }, () => referenciasD1(db));
  }
  const valor = Promise.all([carregarCatalogo(db), carregarFotos(db), carregarGenerosArtistas(db)]).then(
    ([cat, fotos, generosArtistas]) => ({ cat, fotos, generosArtistas }),
  );
  const entrada = { valor, expiresAt: Date.now() + CHARTS_RESPONSE_CACHE_TTL_MS };
  valor.catch(() => {
    if (referenciasD1Cache === entrada) referenciasD1Cache = null;
  });
  referenciasD1Cache = entrada;
  return valor;
}

// Semana por país (COUNTRIES das 3 plataformas + paradas oficiais) calculada
// inteira de uma vez e guardada por data: os pedidos seguintes da mesma semana
// (outras plataformas, paradas) saem daqui. Semana passada não muda → 24 h;
// a mais recente usa o TTL das respostas (e limparCacheCharts zera após ingestão).
// Só datas que existem no Global 100 entram no cache (data inventada não acumula).
const SEMANA_PASSADA_TTL_MS = 24 * 60 * 60_000;
// LRU de no máximo SEMANA_PAISES_CACHE_MAX semanas (~2–4 MB cada): navegar pelo histórico
// não pode estourar os 128 MB do isolate. A ordem de inserção do Map é a ordem de uso.
const SEMANA_PAISES_CACHE_MAX = 6;
const semanaPaisesCache = new Map<string, { valor: Promise<SemanaPaises>; expiresAt: number }>();

/** Quantas semanas estão no cache (para testes). */
export function tamanhoCacheSemanaPaises(): number {
  return semanaPaisesCache.size;
}

/** Cache hit válido: move a semana para "mais recente" (delete + set). */
function lerSemanaPaisesCache(db: D1DatabaseLike, dataBr: string): Promise<SemanaPaises> | null {
  const c = semanaPaisesCache.get(dataBr);
  if (!c || c.expiresAt <= Date.now()) return null;
  semanaPaisesCache.delete(dataBr);
  semanaPaisesCache.set(dataBr, c);
  return reaproveitar(c.valor, () => {
    if (semanaPaisesCache.get(dataBr) === c) semanaPaisesCache.delete(dataBr);
  }, () => semanaPaises(db, dataBr));
}

/** Insere a semana: descarta vencidas e expulsa as mais antigas além do limite. */
export function gravarSemanaPaisesCache(
  dataBr: string,
  entrada: { valor: Promise<SemanaPaises>; expiresAt: number },
): void {
  semanaPaisesCache.delete(dataBr);
  semanaPaisesCache.set(dataBr, entrada);
  const agora = Date.now();
  for (const [k, e] of semanaPaisesCache) if (e.expiresAt <= agora) semanaPaisesCache.delete(k);
  while (semanaPaisesCache.size > SEMANA_PAISES_CACHE_MAX) {
    const maisAntiga = semanaPaisesCache.keys().next().value as string;
    semanaPaisesCache.delete(maisAntiga);
  }
}

async function semanaPaises(db: D1DatabaseLike, dataBr: string): Promise<SemanaPaises> {
  const hit = lerSemanaPaisesCache(db, dataBr);
  if (hit) return hit;
  const [{ cat, fotos }, datasGlobal] = await Promise.all([referenciasD1(db), datasD1(db, "BILLBOARD HOT 100")]);
  const indice = datasGlobal.indexOf(dataBr);
  if (indice < 0) return calcularSemanaPaises(db, dataBr, cat, fotos);
  // Outro pedido pode ter preenchido o cache enquanto as referências carregavam.
  const ja = lerSemanaPaisesCache(db, dataBr);
  if (ja) return ja;
  const valor = calcularSemanaPaises(db, dataBr, cat, fotos);
  const ttl = indice > 0 ? SEMANA_PASSADA_TTL_MS : CHARTS_RESPONSE_CACHE_TTL_MS;
  const entrada = { valor, expiresAt: Date.now() + ttl };
  valor.catch(() => {
    if (semanaPaisesCache.get(dataBr) === entrada) semanaPaisesCache.delete(dataBr);
  });
  gravarSemanaPaisesCache(dataBr, entrada);
  return valor;
}

/**
 * Aba de /api/charts → chart do D1 ("SPOTIFY COUNTRIES" → SPOTIFY + países;
 * "PARADAS OFICIAIS" → datas do Global 100 + paradas); null se não migrada.
 */
export function chartD1DaAba(tab: string): { chart: ChartId; paises: boolean; paradas: boolean } | null {
  if (tab === ROTULO_PARADAS) return { chart: "BILLBOARD HOT 100", paises: true, paradas: true };
  if ((CHARTS as string[]).includes(tab)) return { chart: tab as ChartId, paises: false, paradas: false };
  const base = tab.endsWith(" COUNTRIES") ? tab.slice(0, -" COUNTRIES".length) : "";
  if ((CHARTS_COM_PAIS as string[]).includes(base)) return { chart: base as ChartId, paises: true, paradas: false };
  return null;
}

/** Roda `ler` no D1 se a leitura está ativada e o chart tem dados lá; `undefined` (inclusive vindo de `ler`) = usar a planilha. */
async function viaD1<T>(
  chart: ChartId,
  ler: (db: D1DatabaseLike, datas: string[]) => Promise<T | undefined>,
): Promise<T | undefined> {
  const db = getCatalogoDb();
  if (!db) return undefined;
  try {
    if (!(await ativoD1(db))) return undefined;
    const datas = await datasD1(db, chart);
    if (!datas.length) return undefined;
    return await ler(db, datas);
  } catch (e) {
    console.warn(`[charts-d1] leitura de ${chart} no D1 falhou; usando a planilha:`, e);
    return undefined;
  }
}

// ---- FILTROS ----
async function fetchF(tab: string): Promise<{ dates: string[]; styles: string[] }> {
  const alvo = chartD1DaAba(tab);
  if (alvo?.paradas) {
    // Paradas oficiais só existem no D1 (sem planilha): fora dele, lista vazia.
    return (await viaD1(alvo.chart, async (_db, datas) => ({ dates: datas, styles: [] as string[] }))) ?? { dates: [], styles: [] };
  }
  if (alvo) {
    const d1 = await viaD1(alvo.chart, async (db, datas) => {
      if (alvo.paises) return (await temPesosPais(db, alvo.chart)) ? { dates: datas, styles: [] } : undefined;
      // Gêneros da semana mais recente (a lista do filtro acompanha o chart atual).
      const { generosArtistas } = await referenciasD1(db);
      return { dates: datas, styles: await generosDoChart(db, alvo.chart, datas[0], generosArtistas) };
    });
    if (d1) return d1;
  }

  const isA = tab === "DADOS ÁLBUNS";
  const isC = tab.includes("COUNTRIES");
  const key = isA ? "chartsAlbums" : isC ? "chartsCountries" : "chartsBase";
  const data = await readSheet(key, tab);
  if (data.length === 0) return { dates: [], styles: [] };

  if (isC) {
    // COUNTRIES: A=País, B=Posição, C=Chart, D=Música, E=Streams, F=Mês, G=Artista, H=Capa
    const months = [...new Set(data.slice(1).map((r) => r[5]).filter(Boolean))];
    return { dates: months.reverse(), styles: [] };
  }

  const dates = [...new Set(data.slice(1).map((r) => r[1]).filter(Boolean))].reverse();
  // ÁLBUNS: coluna de gênero é a L (índice 11) — usar a E (índice 4, valor
  // semanal) aqui juntava números de pontuação como se fossem "estilos".
  const styles = isA
    ? [...new Set(data.slice(1).map((r) => r[11]).filter(Boolean))].sort()
    : [...new Set(data.slice(1).map((r) => r[17]).filter(Boolean))].sort();
  return { dates, styles };
}

// ---- CHART ----
/** Preenchido por fetchC: `semanaPassada` = resposta do D1 de uma semana que não é a mais recente do chart. */
interface InfoChart {
  semanaPassada: boolean;
}

async function fetchC(tab: string, date: string, style: string, info: InfoChart = { semanaPassada: false }): Promise<unknown[]> {
  const alvo = chartD1DaAba(tab);
  if (alvo) {
    const d1 = await viaD1<unknown[]>(alvo.chart, async (db, datas) => {
      // Sem pesos de país no D1, COUNTRIES ainda é da planilha (paradas não têm planilha).
      if (alvo.paises && !alvo.paradas && !(await temPesosPais(db, alvo.chart))) return undefined;
      let linhas: unknown[];
      if (alvo.paradas) linhas = (await semanaPaises(db, date)).paradas;
      else if (alvo.paises) linhas = (await semanaPaises(db, date)).countries.get(alvo.chart as PlataformaCountries) ?? [];
      else {
        const { cat, fotos, generosArtistas } = await referenciasD1(db);
        linhas = await linhasDoChart(db, alvo.chart, date, style, cat, fotos, generosArtistas);
      }
      info.semanaPassada = datas.indexOf(date) > 0;
      return linhas;
    });
    if (d1) return d1;
    if (alvo.paradas) return [];
  }

  const isA = tab === "DADOS ÁLBUNS";
  const isC = tab.includes("COUNTRIES");
  const key = isA ? "chartsAlbums" : isC ? "chartsCountries" : "chartsBase";
  const [data, capaPorTitulo] = await Promise.all([readSheet(key, tab), buildCapaPorTituloCatalogo()]);
  if (data.length === 0) return [];

  if (isC) {
    const chartName = tab.replace(" COUNTRIES", "");
    return data
      .slice(1)
      .filter((r) => r[5] === date && (r[2] || "").toUpperCase().includes(chartName.split(" ")[0]))
      .map((r) => ({
        pais: r[0],
        pos: r[1],
        tit: r[3],
        val: fmt(r[4]),
        mes: r[5],
        art: r[6],
        capa: fixImg(r[7]) || fixImg(capaPorTitulo.get(normalizarTitulo(r[3] || ""))),
      }));
  }

  return data
    .slice(1)
    .filter((r) => r[1] == date && (style ? (isA ? r[11] == style : r[17] == style) : true))
    .map((r) =>
      isA
        ? {
            pos: r[2],
            tit: r[3],
            val: fmt(r[4]),
            valTotal: fmt(r[5]),
            st: r[7],
            capa: fixImg(r[10]) || fixImg(capaPorTitulo.get(normalizarTitulo(r[3] || ""))),
            art: r[12],
            style: r[11],
          }
        : {
            pos: r[2],
            tit: r[3],
            val: fmt(r[4]),
            valTotal: fmt(r[5]),
            art: r[7],
            st: r[13],
            capa: fixImg(r[15]) || fixImg(capaPorTitulo.get(normalizarTitulo(r[3] || ""))),
            style: r[17],
          },
    );
}

// Musicas!H guarda "Artista - Título" (não só o título) — o cruzamento por
// título puro (ex.: "EM Alta"!B, só o nome da faixa) nunca batia com isso,
// então indexa tanto a string completa quanto só a parte depois do
// "Artista - " (quando existir), cobrindo os dois formatos usados nas
// diferentes abas de origem (EM Alta, BILLBOARD HOT 100, SPOTIFY, etc.).
async function buildCapaPorTituloCatalogo(): Promise<Map<string, string>> {
  const musicas = await readSheet("principal", "Musicas").catch(() => [] as Row[]);
  // Uma mesma faixa pode existir em duas linhas da planilha Musicas: a
  // original (single) e a versão dentro de um álbum ("TRACKLIST ALBUM",
  // coluna I). Quando isso acontece, a capa do SINGLE deve vencer — senão
  // o card mostra a capa do álbum pra uma faixa que é, na verdade, single
  // (bug relatado: "Rose Thompson - Boulangerie" mostrando capa do álbum).
  const capaPorTitulo = new Map<string, string>();
  const tipoPorTitulo = new Map<string, string>();
  const registra = (chave: string, capa: string, tipoSingle: string) => {
    if (!chave || !capa) return;
    const ehFaixaDeAlbum = tipoSingle === "TRACKLIST ALBUM";
    const tipoAtual = tipoPorTitulo.get(chave);
    if (!capaPorTitulo.has(chave) || (tipoAtual === "TRACKLIST ALBUM" && !ehFaixaDeAlbum)) {
      capaPorTitulo.set(chave, capa);
      tipoPorTitulo.set(chave, tipoSingle);
    }
  };
  musicas.slice(1).forEach((r) => {
    const nomeCompleto = (r[7] || "").trim();
    const capa = (r[3] || "").trim();
    if (!nomeCompleto || !capa) return;
    const tipoSingle = (r[8] || "").trim().toUpperCase();
    registra(normalizarTitulo(nomeCompleto), capa, tipoSingle);
    const partes = nomeCompleto.split(" - ");
    if (partes.length > 1) {
      registra(normalizarTitulo(partes.slice(1).join(" - ")), capa, tipoSingle);
    }
  });
  return capaPorTitulo;
}

// ---- REAL TIME ----
// O ao vivo atualiza a cada 30 s: a leitura da EM Alta (+ capas do catálogo)
// fica em cache por isolate por esse tempo e serve tanto o mundo
// (getRealTime) quanto os países (getRealTimePaises) — uma leitura de
// planilha por 30 s, não importa quantos jogadores estejam com a tela aberta.
const AO_VIVO_TTL_MS = 30_000;

// Relógio dos caches do ao vivo (EM Alta + respostas getRealTime*). Só os
// testes trocam (definirRelogioAoVivo) para simular a passagem de 30 s.
let relogioAoVivo: () => number = () => Date.now();
const agoraAoVivo = () => relogioAoVivo();
/** Troca o relógio dos caches do ao vivo (null volta ao Date.now). Uso: testes. */
export function definirRelogioAoVivo(fn: (() => number) | null): void {
  relogioAoVivo = fn ?? (() => Date.now());
}

/** Item da EM Alta: `n` = streams brutos (col. D), `s` = os mesmos formatados como sempre, `p` = variação. */
type ItemEmAltaBruto = ItemEmAlta & { p: string; s: string };
type EmAltaBruta = Record<PlataformaAoVivo, ItemEmAltaBruto[]>;
let emAltaCache: { valor: Promise<EmAltaBruta>; expiresAt: number } | null = null;

// Capas do catálogo para a EM Alta. A cada 30 s só a aba "EM Alta" é lida:
// com o catálogo no D1 (cache `referenciasD1`, 5 min) as capas saem dele, sem
// tocar na planilha; sem D1, cai na leitura da aba Musicas, em cache de 5 min
// (promessa de módulo; falha não fica em cache).
const CAPAS_PLANILHA_TTL_MS = 5 * 60 * 1000;
let capasPlanilhaCache: { valor: Promise<Map<string, string>>; expiresAt: number } | null = null;

function capasPlanilhaCatalogo(): Promise<Map<string, string>> {
  const guardado = capasPlanilhaCache;
  if (guardado && guardado.expiresAt > agoraAoVivo()) {
    return reaproveitar(guardado.valor, () => {
      if (capasPlanilhaCache === guardado) capasPlanilhaCache = null;
    }, () => capasPlanilhaCatalogo());
  }
  const valor = buildCapaPorTituloCatalogo();
  const entrada = { valor, expiresAt: agoraAoVivo() + CAPAS_PLANILHA_TTL_MS };
  valor.catch(() => {
    if (capasPlanilhaCache === entrada) capasPlanilhaCache = null;
  });
  capasPlanilhaCache = entrada;
  return valor;
}

async function capaDoCatalogoPorTitulo(): Promise<(titulo: string) => string | undefined> {
  const db = getCatalogoDb();
  if (db) {
    try {
      if (await ativoD1(db)) {
        const { cat } = await referenciasD1(db);
        return (titulo) => buscarNoCatalogo(titulo, cat)?.capa;
      }
    } catch (e) {
      console.warn("[charts-d1] catálogo D1 indisponível para as capas do ao vivo; usando a planilha:", e);
    }
  }
  const capaPorTitulo = await capasPlanilhaCatalogo();
  return (titulo) => capaPorTitulo.get(normalizarTitulo(titulo));
}

async function lerEmAlta(): Promise<EmAltaBruta> {
  const [data, capaDoCatalogo] = await Promise.all([
    readSheet("chartsRealtime", "EM Alta"),
    // A aba "EM Alta" quase nunca vem com a própria coluna de capa (G)
    // preenchida — cruza por título com o catálogo real pra herdar a capa.
    capaDoCatalogoPorTitulo(),
  ]);

  const out: EmAltaBruta = { spotify: [], apple: [], youtube: [] };
  data.slice(1).forEach((r) => {
    if (!r[1]) return;
    const capaPlanilha = fixImg(r[6]);
    const capaCatalogo = capaDoCatalogo(r[1] || "");
    // Catálogo (capa real da música/álbum) tem prioridade sobre a coluna G
    // da própria "EM Alta": quando essa coluna vem preenchida, geralmente é
    // com a foto do ARTISTA (não da capa), o que gerava o bug relatado de
    // charts mostrando foto de artista em vez da capa do material.
    const item: ItemEmAltaBruto = {
      t: r[1],
      // Mesmo critério do `fmt` (só dígitos): "1,234,567" vale igual no mundo e nos países.
      n: Number(String(r[3] ?? "").replace(/[^\d]/g, "")) || 0,
      s: fmt(r[3]),
      p: r[5],
      c: fixImg(capaCatalogo) || capaPlanilha,
    };
    const plat = (r[4] || "").toLowerCase();
    if (plat.includes("spotify")) out.spotify.push(item);
    else if (plat.includes("apple")) out.apple.push(item);
    else out.youtube.push(item);
  });
  return out;
}

/** Leitura da EM Alta por plataforma, em cache por 30 s (falha não fica em cache). */
export function fetchRTBruto(): Promise<EmAltaBruta> {
  const guardado = emAltaCache;
  if (guardado && guardado.expiresAt > agoraAoVivo()) {
    return reaproveitar(guardado.valor, () => {
      if (emAltaCache === guardado) emAltaCache = null;
    }, () => fetchRTBruto());
  }
  const valor = lerEmAlta();
  const entrada = { valor, expiresAt: agoraAoVivo() + AO_VIVO_TTL_MS };
  valor.catch(() => {
    if (emAltaCache === entrada) emAltaCache = null;
  });
  emAltaCache = entrada;
  return valor;
}

// Ao vivo mundial: mesmo formato de sempre ({t, s, p, c} por plataforma).
async function fetchRT(): Promise<{ spotify: unknown[]; apple: unknown[]; youtube: unknown[] }> {
  const bruto = await fetchRTBruto();
  const mundo = (l: ItemEmAltaBruto[]) => l.map((i) => ({ t: i.t, s: i.s, p: i.p, c: i.c }));
  return { spotify: mundo(bruto.spotify), apple: mundo(bruto.apple), youtube: mundo(bruto.youtube) };
}

// Ao vivo por país (regra C sobre os streams da EM Alta). Sem D1, leitura do
// D1 ainda não ativada ou erro → listas vazias (o mundo segue funcionando).
const aoVivoPaisesMemo = new WeakMap<EmAltaBruta, Promise<Record<PlataformaAoVivo, LinhaAoVivoPais[]>>>();

export async function fetchRTPaises(): Promise<Record<PlataformaAoVivo, LinhaAoVivoPais[]>> {
  const vazio = (): Record<PlataformaAoVivo, LinhaAoVivoPais[]> => ({ spotify: [], apple: [], youtube: [] });
  const db = getCatalogoDb();
  if (!db) return vazio();
  try {
    if (!(await ativoD1(db))) return vazio();
    const [emAlta, { cat }] = await Promise.all([fetchRTBruto(), referenciasD1(db)]);
    // Um cálculo por leitura da EM Alta (o objeto muda a cada 30 s): pedidos
    // seguintes (tela de Charts, playlists por país) reusam o mesmo ranking.
    const memo = aoVivoPaisesMemo.get(emAlta);
    if (memo) {
      return await reaproveitar(memo, () => {
        if (aoVivoPaisesMemo.get(emAlta) === memo) aoVivoPaisesMemo.delete(emAlta);
      }, fetchRTPaises);
    }
    const valor = calcularAoVivoPaises(db, emAlta, cat);
    aoVivoPaisesMemo.set(emAlta, valor);
    const descartar = () => {
      if (aoVivoPaisesMemo.get(emAlta) === valor) aoVivoPaisesMemo.delete(emAlta);
    };
    // Vazio (sem pesos ou erro engolido por calcularAoVivoPaises) não fica guardado.
    valor.then((r) => {
      if (!r.spotify.length && !r.apple.length && !r.youtube.length) descartar();
    }, descartar);
    return await valor;
  } catch (e) {
    console.warn("[charts-d1] falha no ao vivo por país; seguindo sem ele:", e);
    return vazio();
  }
}

// Semana mais recente para as playlists do Empire Play: Global 100 (título +
// valor formatado) e paradas oficiais, pelos mesmos caminhos/caches do
// /api/charts. Sem D1 ativo ou sem dados → listas vazias. Cache com o TTL das
// respostas (limparCacheCharts zera após ingestão).
export interface SemanaPlaylistsCharts {
  global100: { titulo: string; valor: string }[];
  paradas: LinhaPaisApi[];
  /** Último chart semanal (global) de cada plataforma: título e posição, na ordem do chart. */
  plataformas: Record<PlataformaAoVivo, { titulo: string; pos: number }[]>;
  /** Recorte por país (COUNTRIES) da mesma semana do Global 100, por plataforma. */
  paises: Record<PlataformaAoVivo, LinhaPaisApi[]>;
}
/** Plataforma das playlists → chart semanal e recorte COUNTRIES do D1. */
const CHART_DA_PLATAFORMA: Record<PlataformaAoVivo, ChartId & PlataformaCountries> = {
  spotify: "SPOTIFY",
  apple: "APPLE MUSIC",
  youtube: "YOUTUBE",
};
const semanaPlaylistsVazia = (): SemanaPlaylistsCharts => ({
  global100: [],
  paradas: [],
  plataformas: { spotify: [], apple: [], youtube: [] },
  paises: { spotify: [], apple: [], youtube: [] },
});
let semanaPlaylistsCache: { valor: Promise<SemanaPlaylistsCharts>; expiresAt: number } | null = null;

async function lerSemanaPlaylists(): Promise<SemanaPlaylistsCharts> {
  const d1 = await viaD1<SemanaPlaylistsCharts>("BILLBOARD HOT 100", async (db, datas) => {
    const data = datas[0];
    const { cat, fotos, generosArtistas } = await referenciasD1(db);
    const plats = Object.keys(CHART_DA_PLATAFORMA) as PlataformaAoVivo[];
    // Último chart semanal de cada plataforma (para o destaque: subida do #1 ao vivo).
    const semanalDe = async (plat: PlataformaAoVivo) => {
      const chart = CHART_DA_PLATAFORMA[plat];
      const ultima = (await datasD1(db, chart))[0];
      if (!ultima) return [];
      const l = await linhasDoChart(db, chart, ultima, "", cat, fotos, generosArtistas);
      return l.map((x) => ({ titulo: x.tit, pos: x.pos }));
    };
    const [linhas, semana, ...semanais] = await Promise.all([
      linhasDoChart(db, "BILLBOARD HOT 100", data, "", cat, fotos, generosArtistas),
      semanaPaises(db, data),
      ...plats.map(semanalDe),
    ]);
    const saida = semanaPlaylistsVazia();
    saida.global100 = linhas.map((l) => ({ titulo: l.tit, valor: l.val }));
    saida.paradas = semana.paradas;
    plats.forEach((p, i) => {
      saida.plataformas[p] = semanais[i];
      saida.paises[p] = semana.countries.get(CHART_DA_PLATAFORMA[p]) ?? [];
    });
    return saida;
  });
  return d1 ?? semanaPlaylistsVazia();
}

export function semanaParaPlaylists(): Promise<SemanaPlaylistsCharts> {
  const guardado = semanaPlaylistsCache;
  if (guardado && guardado.expiresAt > Date.now()) {
    return reaproveitar(guardado.valor, () => {
      if (semanaPlaylistsCache === guardado) semanaPlaylistsCache = null;
    }, () => semanaParaPlaylists());
  }
  const valor = lerSemanaPlaylists();
  const entrada = { valor, expiresAt: Date.now() + CHARTS_RESPONSE_CACHE_TTL_MS };
  const descartar = () => {
    if (semanaPlaylistsCache === entrada) semanaPlaylistsCache = null;
  };
  // Falha ou semana vazia (D1 inativo, erro engolido por viaD1) não fica 5 min em cache.
  valor.then((r) => {
    if (!r.global100.length) descartar();
  }, descartar);
  semanaPlaylistsCache = entrada;
  return valor;
}

// ---- ADMIN DIAGNÓSTICO (temporário) ----
// GET /api/charts/admin/debug-realtime-covers — compara o título bruto de
// "EM Alta" com o título bruto da coluna H de Musicas, pra descobrir por que
// o cruzamento por título não está batendo (ex.: formatos diferentes,
// "Artista - Título" vs só "Título").
export async function debugRealtimeCoversController(): Promise<Response> {
  const [data, musicas, capaPorTitulo] = await Promise.all([
    readSheet("chartsRealtime", "EM Alta"),
    readSheet("principal", "Musicas").catch(() => [] as Row[]),
    buildCapaPorTituloCatalogo(),
  ]);
  const linhasEmAlta = data.slice(1).filter((r) => r[1]);
  const emAlta = linhasEmAlta.map((r) => {
    const norm = normalizarTitulo(r[1] || "");
    const achouNoCatalogo = capaPorTitulo.has(norm);
    // Pra cada título que NÃO bateu no catálogo, procura por ocorrência
    // parcial em Musicas!H (contém/é contido) pra ver se existe uma linha
    // parecida com grafia diferente.
    const parecido = achouNoCatalogo
      ? null
      : musicas
          .slice(1)
          .map((m) => (m[7] || "").trim())
          .filter(Boolean)
          .find((t) => {
            const nt = normalizarTitulo(t);
            return nt.includes(norm) || norm.includes(nt);
          }) || null;
    return {
      titulo_bruto: r[1],
      titulo_normalizado: norm,
      colG: r[6] || "",
      achou_no_catalogo: achouNoCatalogo,
      titulo_parecido_em_musicas: parecido,
    };
  });
  return jsonOk({ total_em_alta: linhasEmAlta.length, total_musicas: musicas.length - 1, emAlta });
}

// ---- HOF LIST / PROFILE ----
async function fetchHOFList(): Promise<unknown[]> {
  const data = await readSheet("chartsBase", "HALL_OF_FAME_DB");
  return data
    .slice(1)
    .map((r) => ({ name: r[0], img: fixImg(r[1]), country: r[2], style: r[3] }))
    .filter((a) => a.name !== "");
}

function parseHOFList(str: string | undefined): { t: string; v: string }[] {
  if (!str || str === "-") return [];
  return str.split(",").map((item) => {
    const parts = item.split("|");
    return { t: parts[0], v: parts[1] };
  });
}

function contarNumero1(items: { t: string; v: string }[]): number {
  return items.filter((item) => {
    const positions = String(item.v)
      .split("-")
      .map((s) => Number(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);
    return positions.length > 0 && Math.min(...positions) === 1;
  }).length;
}

// Parte dos charts semanais no HOF vinda do D1, só dos charts que já têm
// semanas lá (os outros campos seguem da HALL_OF_FAME_DB).
async function perfilHOFDoD1(artist: string): Promise<Record<string, unknown>> {
  const db = getCatalogoDb();
  if (!db) return {};
  try {
    if (!(await ativoD1(db))) return {};
    const [hot100, spotify, apple, youtube] = await Promise.all(
      CHARTS_HOF.map(async (c) => (await datasD1(db, c)).length > 0),
    );
    if (!hot100 && !spotify && !apple && !youtube) return {};
    const p = await perfilHOF(db, artist);
    return {
      ...(hot100 ? { n1_hot100: p.n1_hot100, runs: p.runs } : {}),
      ...(spotify ? { n1_spotify: p.n1_spotify, sp: p.sp } : {}),
      ...(apple ? { am: p.am } : {}),
      ...(youtube ? { n1_youtube: p.n1_youtube, yt: p.yt } : {}),
    };
  } catch (e) {
    console.warn("[charts-d1] HOF do D1 falhou; usando a planilha:", e);
    return {};
  }
}

async function fetchHOFProfile(artist: string): Promise<unknown> {
  const data = await readSheet("chartsBase", "HALL_OF_FAME_DB");
  const r = data.find((row) => (row[0] || "").trim().toUpperCase() === artist.trim().toUpperCase());
  if (!r) return {};
  const doD1 = await perfilHOFDoD1(artist);
  const runsBase = parseHOFList(r[12]);
  const runsLegado = parseHOFList(r[13]);
  const runsCombinados = [...runsBase, ...runsLegado];
  const n1BaseNumerico = Number(r[4]);
  const n1Hot100 = !isNaN(n1BaseNumerico)
    ? String(n1BaseNumerico + contarNumero1(runsLegado))
    : r[4];
  return {
    name: r[0],
    img: fixImg(r[1]),
    country: r[2],
    style: r[3],
    n1_hot100: n1Hot100,
    n1_spotify: r[5],
    n1_youtube: r[6],
    n1_bb200: r[7],
    yt: parseHOFList(r[8]),
    sp: parseHOFList(r[9]),
    am: parseHOFList(r[10]),
    alb: parseHOFList(r[11]),
    runs: runsCombinados,
    ...doD1,
    // Runs legados (col. N) seguem somando por cima do Hot 100 do D1, como
    // somavam por cima da col. M.
    ...(doD1.runs
      ? {
          runs: [...(doD1.runs as { t: string; v: string }[]), ...runsLegado],
          n1_hot100: String(Number(doD1.n1_hot100) + contarNumero1(runsLegado)),
        }
      : {}),
  };
}

// ---- MONTHLY STATS ----
async function fetchM(p: string, m: string, a: string, y: string): Promise<unknown[]> {
  const [rows, top] = await Promise.all([
    readSheet("chartsMonthly", "RESUMO MENSAL"),
    readSheet("chartsMonthly", "TOP 50 ARTISTAS"),
  ]);
  const res: { n: string; m: unknown[]; rank: string; ov?: string; capa?: string; bio?: string } = {
    n: a,
    m: [],
    rank: "-",
  };
  const rnk = top.find((r) => r[0] == y && r[1] == m && r[2] == p && r[4] == a);
  if (rnk) res.rank = rnk[3];
  rows.forEach((r) => {
    if (r[0] == y && r[1] == m && r[2] == p && r[3] == a) {
      res.ov = fmt(r[6]);
      res.capa = fixImg(r[7]);
      res.bio = r[10];
      res.m.push({ t: r[4], s: fmt(r[5]), c: fixImg(r[8]) });
    }
  });
  return [res];
}

async function fetchMY(): Promise<string[]> {
  const data = await readSheet("chartsMonthly", "RESUMO MENSAL");
  return [...new Set(data.slice(1).map((r) => r[0]).filter(Boolean))].reverse();
}

async function fetchMD(y: string): Promise<string[]> {
  const data = await readSheet("chartsMonthly", "RESUMO MENSAL");
  return [
    ...new Set(
      data
        .slice(1)
        .filter((r) => r[0] == y)
        .map((r) => r[1]),
    ),
  ].reverse();
}

async function fetchA(p: string, m: string, y: string): Promise<string[]> {
  const data = await readSheet("chartsMonthly", "RESUMO MENSAL");
  return [
    ...new Set(
      data
        .slice(1)
        .filter((r) => r[2] == p && r[1] == m && r[0] == y)
        .map((r) => r[3]),
    ),
  ].sort();
}

// ---- BANNER: #1 de cada plataforma na semana mais recente ----
function parseDateBR(s: string | undefined): Date {
  if (!s) return new Date(0);
  const p = s.split("/");
  if (p.length === 3) return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  return new Date(s);
}

function latestRow(rows: Row[]): Row | undefined {
  const valid = rows.filter((r) => r[1] && r[2]);
  let latestDate = new Date(0);
  valid.forEach((r) => {
    const d = parseDateBR(r[1]);
    if (d > latestDate) latestDate = d;
  });
  const latest = valid.filter((r) => parseDateBR(r[1]).getTime() === latestDate.getTime());
  latest.sort((a, b) => Number(a[2]) - Number(b[2]));
  return latest[0];
}

async function fetchBannerN1s(): Promise<Record<string, unknown>> {
  const platforms: { key: string; tab: string }[] = [
    { key: "hot100", tab: "BILLBOARD HOT 100" },
    { key: "spotify", tab: "SPOTIFY" },
    { key: "apple", tab: "APPLE MUSIC" },
    { key: "youtube", tab: "YOUTUBE" },
    { key: "sales", tab: "DIGITAL SALES" },
  ];
  const result: Record<string, unknown> = {};
  // Mesmo cruzamento com o catálogo (Musicas) usado em fetchRT — essas abas
  // de origem (BILLBOARD HOT 100, SPOTIFY etc.) raramente têm as colunas de
  // capa (P/Q) preenchidas, então os cards "Top por plataforma" da Início
  // ficavam sem nenhuma imagem.
  // Só lido quando algum chart realmente cai na planilha.
  let capaPorTituloP: Promise<Map<string, string>> | null = null;
  const capaPorTitulo = () => (capaPorTituloP ??= buildCapaPorTituloCatalogo());

  await Promise.all(
    platforms.map(async ({ key, tab }) => {
      const doD1 = await viaD1(tab as ChartId, async (db) => {
        const { cat, fotos } = await referenciasD1(db);
        return numero1DaUltimaSemana(db, tab as ChartId, cat, fotos);
      });
      if (doD1) {
        result[key] = doD1;
        return;
      }
      const data = await readSheet("chartsBase", tab);
      if (data.length === 0) return;
      const row = latestRow(data.slice(1));
      if (row) {
        const capaPropria = fixImg(row[15] || row[16] || "");
        const capa = capaPropria || fixImg((await capaPorTitulo()).get(normalizarTitulo(row[3] || "")));
        result[key] = { tit: row[3] || "", art: row[7] || "", capa };
      }
    }),
  );

  try {
    const data = await readSheet("chartsAlbums", "DADOS ÁLBUNS");
    if (data.length > 0) {
      const row = latestRow(data.slice(1));
      if (row) {
        const capaPropria = fixImg(row[10] || "");
        const capa = capaPropria || fixImg((await capaPorTitulo()).get(normalizarTitulo(row[3] || "")));
        result["bb200"] = { tit: row[3] || "", art: row[11] || "", capa };
      }
    }
  } catch {
    // silencioso — mesmo comportamento do original (try/catch por seção)
  }

  return result;
}

// ---- HOME COVER: artista #1 do mês mais recente ----
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

async function fetchTopArtistCover(): Promise<Record<string, unknown>> {
  const data = await readSheet("chartsTop50", "TOP_50_ARTISTAS_MENSAL");
  if (data.length === 0) return {};

  const rows = data.slice(1).filter((r) => r[0] && r[1] && (r[2] || "").toString().trim() === "1");
  if (rows.length === 0) return {};

  rows.sort((a, b) => {
    const yearDiff = Number(b[0]) - Number(a[0]);
    if (yearDiff !== 0) return yearDiff;
    const mi = MESES.indexOf((b[1] || "").trim());
    const mj = MESES.indexOf((a[1] || "").trim());
    return (mi < 0 ? 0 : mi) - (mj < 0 ? 0 : mj);
  });

  const r = rows[0];
  return {
    name: r[3] || "",
    pts: fmt(r[4]),
    month: `${r[1]} ${r[0]}`,
    author: r[5] || "",
    headline: r[6] || "",
    bio: r[7] || "",
    editorial: r[9] || "",
    img: fixImg(r[12] || ""),
  };
}

// ---- LANÇAMENTOS ----
async function fetchReleases(): Promise<unknown[]> {
  const data = await readSheet("chartsReleases", "LANÇAMENTOS");
  if (data.length === 0) return [];
  return data
    .slice(2)
    .filter((r) => r[0] && r[1])
    .map((r) => ({ data: r[0], musica: r[1], tipo: r[2] || "" }))
    .reverse();
}

/**
 * GET /api/charts?action=<action>&...
 * Mesmo contrato de query params que o Apps Script antigo servia — o
 * frontend (src/lib/charts.ts) só trocou a base da URL, nada mais.
 */
// Cache de resposta deste endpoint (por isolate) — BUG REAL confirmado em
// produção (2026-11-11, player Weuller sem conseguir enviar vídeo): o
// cache de 15s do googleSheetsService (pensado pra picos passageiros) não
// bastava porque esse endpoint é a Empire Charts pública (public/charts-app),
// com cada visita de página chamando getBannerN1s/getTopArtistCover etc. e o
// front só cacheando em memória por carregamento de página — sob tráfego
// normal (não só pico), isso já mantinha o projeto do Sheets batendo na
// cota "Read requests per minute" de forma praticamente contínua (LOGS
// mostrou o mesmo erro por ~18h direto), starvando toda a aba principal
// (inclusive escritas de Gestão, ex: Music Videos). Dado que ranking/
// capa/lançamentos não precisam de frescor ao segundo, um TTL bem mais
// longo aqui (5min) corta a maior parte dessas leituras repetidas sem
// prejuízo real pro jogador.
const CHARTS_RESPONSE_CACHE_TTL_MS = 5 * 60_000;
/** Semana passada servida do D1 não muda: o navegador/CDN pode guardar por 24 h. */
const CACHE_CONTROL_SEMANA_PASSADA = "public, max-age=86400";
export interface RespostaCharts {
  body: string;
  /** Só para semana passada do D1; semana atual e demais ações seguem sem o cabeçalho. */
  cacheControl?: string;
  /** Padrão 200. Só respostas 200 ficam em cache. */
  status?: number;
}
// Limite de respostas guardadas por isolate (algumas, como as playlists, têm
// dezenas de KB): ao inserir, as vencidas saem e, passado o limite, as mais
// antigas (ordem de inserção do Map) são expulsas. O TTL de cada uma não muda.
const CHARTS_RESPONSE_CACHE_MAX = 200;
// Teto de tamanho somado dos corpos (comprimento da string ≈ bytes): ~270
// playlists × ~300 KB passariam de 60 MB num isolate de 128 MB. Acima disso,
// as mais antigas saem até caber (a recém-inserida sempre fica).
const CHARTS_RESPONSE_CACHE_MAX_BYTES = 16 * 1024 * 1024;
let chartsResponseCacheBytes = 0;
/** `aoVivo` diz em qual relógio `expiresAt` está (ao vivo ou Date.now). */
const chartsResponseCache = new Map<string, RespostaCharts & { expiresAt: number; aoVivo: boolean }>();
const chartsResponseInFlight = new Map<string, Promise<RespostaCharts>>();
const ACOES_AO_VIVO = new Set(["getRealTime", "getRealTimePaises"]);

function respostaJson(r: RespostaCharts): Response {
  const headers: Record<string, string> = { "Content-Type": "application/json; charset=utf-8" };
  if (r.cacheControl) headers["Cache-Control"] = r.cacheControl;
  return new Response(r.body, { status: r.status ?? 200, headers });
}

/** Quantas respostas estão no cache (para testes). */
export function tamanhoCacheRespostasCharts(): number {
  return chartsResponseCache.size;
}

/** Tamanho somado dos corpos em cache (para testes). */
export function bytesCacheRespostasCharts(): number {
  return chartsResponseCacheBytes;
}

function removerRespostaCache(cacheKey: string): void {
  const e = chartsResponseCache.get(cacheKey);
  if (!e) return;
  chartsResponseCacheBytes -= e.body.length;
  chartsResponseCache.delete(cacheKey);
}

/** Insere a resposta: descarta as vencidas e expulsa as mais antigas além do limite. */
function gravarRespostaCache(cacheKey: string, entrada: RespostaCharts & { expiresAt: number; aoVivo: boolean }): void {
  const agoraVivo = agoraAoVivo();
  const agoraNormal = Date.now();
  for (const [k, e] of chartsResponseCache) {
    if (e.expiresAt <= (e.aoVivo ? agoraVivo : agoraNormal)) removerRespostaCache(k);
  }
  removerRespostaCache(cacheKey);
  chartsResponseCache.set(cacheKey, entrada);
  chartsResponseCacheBytes += entrada.body.length;
  while (
    chartsResponseCache.size > CHARTS_RESPONSE_CACHE_MAX ||
    (chartsResponseCacheBytes > CHARTS_RESPONSE_CACHE_MAX_BYTES && chartsResponseCache.size > 1)
  ) {
    removerRespostaCache(chartsResponseCache.keys().next().value as string);
  }
}

// Caches de outros módulos que dependem dos charts (ex.: catálogo das
// playlists do Empire Play). Registrados por callback pra não criar ciclo de
// import (esses módulos já importam este controller).
const limpezasDependentes = new Set<() => void>();
/** Registra uma limpeza extra que roda junto com limparCacheCharts. */
export function aoLimparCacheCharts(fn: () => void): void {
  limpezasDependentes.add(fn);
}

/** Descarta as respostas em cache deste isolate (chamado após ingerir uma semana no D1). */
export function limparCacheCharts(): void {
  chartsResponseCache.clear();
  chartsResponseCacheBytes = 0;
  datasD1Cache.clear();
  semanaPaisesCache.clear();
  semanaPlaylistsCache = null;
  referenciasD1Cache = null;
  ativoD1Cache = null;
  emAltaCache = null;
  capasPlanilhaCache = null;
  limparCacheAoVivoPaises();
  for (const fn of limpezasDependentes) fn();
}

export async function chartsApiController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const p = url.searchParams;
  const action = p.get("action") || "";
  // Ações do ao vivo: 30 s (no relógio do ao vivo); as demais seguem 5 min.
  const aoVivo = ACOES_AO_VIVO.has(action);
  return respostaJson(await respostaEmCache(url.search, aoVivo, () => computeChartsResponse(action, p)));
}

/**
 * Cache de resposta por chave (com pedidos simultâneos dividindo o cálculo).
 * Ao vivo: 30 s no relógio do ao vivo, e nunca mais que a leitura da EM Alta
 * de onde saiu (senão os dois caches de 30 s somavam até ~60 s de atraso);
 * demais: 5 min. Só respostas 200 ficam guardadas; limparCacheCharts zera.
 */
async function respostaEmCache(
  cacheKey: string,
  aoVivo: boolean,
  computar: () => Promise<RespostaCharts>,
): Promise<RespostaCharts> {
  const agora = () => (aoVivo ? agoraAoVivo() : Date.now());
  const ttl = aoVivo ? AO_VIVO_TTL_MS : CHARTS_RESPONSE_CACHE_TTL_MS;

  const cached = chartsResponseCache.get(cacheKey);
  if (cached && cached.expiresAt > agora()) return cached;
  const emAndamento = chartsResponseInFlight.get(cacheKey);
  if (emAndamento) {
    return reaproveitar(emAndamento, () => {
      if (chartsResponseInFlight.get(cacheKey) === emAndamento) chartsResponseInFlight.delete(cacheKey);
    }, () => respostaEmCache(cacheKey, aoVivo, computar));
  }

  const promise = (async () => {
    const resposta = await computar();
    if ((resposta.status ?? 200) !== 200) return resposta;
    let expiresAt = agora() + ttl;
    if (aoVivo && emAltaCache) expiresAt = Math.min(expiresAt, emAltaCache.expiresAt);
    gravarRespostaCache(cacheKey, { ...resposta, expiresAt, aoVivo });
    return resposta;
  })().finally(() => {
    chartsResponseInFlight.delete(cacheKey);
  });
  chartsResponseInFlight.set(cacheKey, promise);
  return promise;
}

/**
 * Resposta JSON com a mesma regra de cache do ao vivo (getRealTime*): 30 s,
 * limitada à validade da leitura da EM Alta. `chave` ganha um prefixo próprio
 * (não colide com as URLs do /api/charts). Usado pelas playlists do Empire Play.
 */
export async function respostaAoVivoEmCache(chave: string, computar: () => Promise<RespostaCharts>): Promise<Response> {
  return respostaJson(await respostaEmCache(`\u0000ao-vivo:${chave}`, true, computar));
}

/**
 * Resposta JSON com o TTL normal do /api/charts (5 min, Date.now), sem o teto
 * da EM Alta. Para dados da semana (só mudam numa ingestão, e
 * limparCacheCharts zera). Prefixo próprio, não colide com as outras chaves.
 */
export async function respostaSemanaEmCache(chave: string, computar: () => Promise<RespostaCharts>): Promise<Response> {
  return respostaJson(await respostaEmCache(`\u0000semana:${chave}`, false, computar));
}

async function computeChartsResponse(action: string, p: URLSearchParams): Promise<RespostaCharts> {
  if (action === "getChart") {
    const info: InfoChart = { semanaPassada: false };
    let body: string;
    try {
      body = JSON.stringify(await fetchC(p.get("tab") || "", p.get("date") || "", p.get("style") || "", info));
    } catch (err: any) {
      console.error("[chartsApiController] Erro:", err);
      return { body: JSON.stringify({ error: err.message || "Erro ao carregar Charts." }) };
    }
    return info.semanaPassada ? { body, cacheControl: CACHE_CONTROL_SEMANA_PASSADA } : { body };
  }
  return { body: await computeChartsResponseBody(action, p) };
}

async function computeChartsResponseBody(action: string, p: URLSearchParams): Promise<string> {
  const toBody = (data: unknown) => JSON.stringify(data);
  try {
    switch (action) {
      case "getRealTime":
        return toBody(await fetchRT());
      case "getRealTimePaises":
        return toBody(await fetchRTPaises());
      case "getFilters":
        return toBody(await fetchF(p.get("tab") || ""));
      case "getMonthlyStats":
        return toBody(
          await fetchM(p.get("platform") || "", p.get("month") || "", p.get("artist") || "", p.get("year") || ""),
        );
      case "getMonthlyYears":
        return toBody(await fetchMY());
      case "getMonthlyDates":
        return toBody(await fetchMD(p.get("year") || ""));
      case "getArtists":
        return toBody(await fetchA(p.get("platform") || "", p.get("month") || "", p.get("year") || ""));
      case "getHOFList":
        return toBody(await fetchHOFList());
      case "getHOFProfile":
        return toBody(await fetchHOFProfile(p.get("artist") || ""));
      case "getBannerN1s":
        return toBody(await fetchBannerN1s());
      case "getTopArtistCover":
        return toBody(await fetchTopArtistCover());
      case "getReleases":
        return toBody(await fetchReleases());
      default:
        return toBody({ error: `Ação desconhecida: ${action}` });
    }
  } catch (err: any) {
    console.error("[chartsApiController] Erro:", err);
    return toBody({ error: err.message || "Erro ao carregar Charts." });
  }
}
