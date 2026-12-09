// Linha extra em REGISTRO para comentário em álbum no primeiro mês (pedido do
// dono, 09/12/2026).
//
// Regra: quando um jogador comenta (com nota) num álbum lançado há menos de 28
// dias, além da linha de sempre ("(ALBUM) - Nome" / "COMENTÁRIOS (TODOS OS
// TIPOS DE ÁLBUM)"), entra mais UMA linha em REGISTRO, sem o título do álbum:
//   B = jogador · C = (vazio) · D = categoria pelo nº de faixas
//     6 a 10 faixas  → "ÁLBUNS - 6 E 10"
//     11 a 15 faixas → "ÁLBUNS - 11 E 15"
//     16 ou mais     → "ÁLBUNS - +15"
//     5 ou menos     → nenhuma linha extra
//
// Nº de faixas: EDIÇÃO CHARTS ÁLBUMS, coluna E, achado pelo Código único
// (coluna R = Albuns!L). Lido só em 2 colunas e guardado pronto no KV (mesmo
// esquema de "semanas no chart" das músicas), e só quando o álbum está nos 28
// dias — comentário em álbum antigo não lê nada a mais.
//
// Segurança: a linha extra é bônus. Se falhar, o comentário NÃO é desfeito; a
// linha vai para uma lista de pendências (KV) que o admin reenvia com um
// toque no app (Meu Império → "Registro de álbuns pendente").
import { googleSheetsService, normalizeComparison, normalizeText } from "./googleSheetsService";
import { lerOuMontar, TTL_CACHE_COMPARTILHADO_S } from "./cacheKv";
import { acharProximaLinhaLivre, gravarLinhaRegistro } from "../controllers/registroLogController";
import { registrarLogSistema } from "./logSistemaService";

export const CHAVE_CACHE_FAIXAS_ALBUNS = "edicaoChartsAlbuns:faixas-por-codigo";
const CHAVE_PENDENTES = "registro:album-faixas:pendentes";
const DIAS_JANELA = 28;
const DIA_MS = 24 * 60 * 60 * 1000;

/** Categoria de REGISTRO pelo nº de faixas (null = não gera linha extra). */
export function categoriaPorFaixas(faixas: number | null | undefined): string | null {
  if (faixas == null || !Number.isFinite(faixas)) return null;
  if (faixas >= 16) return "ÁLBUNS - +15";
  if (faixas >= 11) return "ÁLBUNS - 11 E 15";
  if (faixas >= 6) return "ÁLBUNS - 6 E 10";
  return null;
}

/** Dia (UTC 00:00, em ms) de uma data "dd/mm/aaaa" ou número de série do Sheets. */
export function diaDaData(valor: string): number | null {
  const t = normalizeText(valor);
  if (!t) return null;
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (mes < 1 || mes > 12 || d < 1 || d > 31) return null;
    return Date.UTC(a, mes - 1, d);
  }
  // Série do Sheets: dias desde 30/12/1899.
  if (/^\d{5}(\.\d+)?$/.test(t)) return Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * DIA_MS;
  return null;
}

/** Hoje em Brasília, como dia UTC 00:00 (ms). */
export function hojeBrasilia(agora: Date = new Date()): number {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora); // aaaa-mm-dd
  const [a, m, d] = p.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

/**
 * Exceções pedidas pelo dono (09/12/2026), por Código único (Albuns!L):
 * - álbuns lançados antes da regra existir: valem até 21/01/2027 (dia 22 já
 *   não conta), qualquer que seja a data de lançamento;
 * - Clara Kant - pré-flourish: janela de 49 dias (28 + 3 semanas).
 */
export const EXCECOES_JANELA: Record<string, { ateDia?: number; dias?: number; nome: string }> = {
  empalbm061: { ateDia: Date.UTC(2027, 0, 21), nome: "Emma - SANTISSIMA" },
  empalbm063: { ateDia: Date.UTC(2027, 0, 21), nome: "Rayna - In Honor of Music and Life Itself" },
  empalbm089: { ateDia: Date.UTC(2027, 0, 21), nome: "Rayna - AFTERPARTY" },
  empalbm090: { ateDia: Date.UTC(2027, 0, 21), nome: "Max Gorghan - FOLLIA" },
  empalbm093: { ateDia: Date.UTC(2027, 0, 21), nome: "Cowboy Fresh - DERBY" },
  empalbm094: { ateDia: Date.UTC(2027, 0, 21), nome: "Samantha Cooper - WELL, IT’S OVER" },
  empalbm095: {
    ateDia: Date.UTC(2027, 0, 21),
    nome: "Amanda Brokne - TRAINWRECK (The 13th Anniversary Edition)",
  },
  empalbm099: { dias: 49, nome: "Clara Kant - pré-flourish" },
};

/** Álbum dentro dos primeiros 28 dias (dia do lançamento = dia 1). */
export function dentroDoPrimeiroMes(
  dataLancamento: string,
  agora: Date = new Date(),
  dias: number = DIAS_JANELA,
): boolean {
  const dia = diaDaData(dataLancamento);
  if (dia === null) return false;
  const passados = Math.round((hojeBrasilia(agora) - dia) / DIA_MS);
  return passados >= 0 && passados < dias;
}

/** Regra normal (28 dias) ou a exceção do álbum, se houver. */
export function dentroDaJanela(
  codigoUnico: string,
  dataLancamento: string,
  agora: Date = new Date(),
): boolean {
  const exc = EXCECOES_JANELA[normalizeComparison(codigoUnico)];
  if (exc?.ateDia !== undefined && hojeBrasilia(agora) <= exc.ateDia) return true;
  return dentroDoPrimeiroMes(dataLancamento, agora, exc?.dias ?? DIAS_JANELA);
}

/** Parte pura: colunas E (faixas) e R (código) viram o mapa código → faixas. */
export function faixasPorCodigoDeColunas(
  colE: string[][],
  colR: string[][],
): Record<string, number> {
  const mapa: Record<string, number> = {};
  const total = Math.max(colE.length, colR.length);
  for (let i = 0; i < total; i++) {
    const codigo = normalizeComparison(colR[i]?.[0] || "");
    const bruto = normalizeText(colE[i]?.[0] || "");
    const faixas = Number(bruto);
    if (codigo && bruto && Number.isFinite(faixas)) mapa[codigo] = faixas;
  }
  return mapa;
}

export async function faixasDoAlbum(codigoUnico: string): Promise<number | null> {
  const codigo = normalizeComparison(codigoUnico);
  if (!codigo) return null;
  const mapa = await lerOuMontar(CHAVE_CACHE_FAIXAS_ALBUNS, TTL_CACHE_COMPARTILHADO_S, async () => {
    const [colE, colR] = await Promise.all([
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "E2:E5000"),
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "R2:R5000"),
    ]);
    return faixasPorCodigoDeColunas(colE, colR);
  });
  const v = mapa[codigo];
  return v === undefined ? null : v;
}

// ---- Pendências (KV) ----

export interface PendenciaAlbumFaixas {
  id: string;
  jogador: string;
  categoria: string;
  album: string;
  criadoEm: string;
}

function kv():
  | {
      get(k: string): Promise<string | null>;
      put?(k: string, v: string): Promise<void>;
    }
  | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as never;
}

export async function listarPendencias(): Promise<PendenciaAlbumFaixas[]> {
  const bruto = await kv()
    ?.get(CHAVE_PENDENTES)
    .catch(() => null);
  if (!bruto) return [];
  try {
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

async function salvarPendencias(lista: PendenciaAlbumFaixas[]): Promise<void> {
  const k = kv();
  if (!k?.put) throw new Error("KV indisponível.");
  await k.put(CHAVE_PENDENTES, JSON.stringify(lista));
}

async function adicionarPendencia(p: Omit<PendenciaAlbumFaixas, "id" | "criadoEm">): Promise<void> {
  const lista = await listarPendencias();
  lista.push({
    ...p,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    criadoEm: new Date().toISOString(),
  });
  await salvarPendencias(lista);
}

export async function removerPendencia(id: string): Promise<PendenciaAlbumFaixas | null> {
  const lista = await listarPendencias();
  const achada = lista.find((p) => p.id === id) || null;
  if (achada) await salvarPendencias(lista.filter((p) => p.id !== id));
  return achada;
}

/** Reenvia uma pendência: grava em REGISTRO e, se deu certo, tira da lista. */
export async function reenviarPendencia(id: string): Promise<boolean> {
  const p = (await listarPendencias()).find((x) => x.id === id);
  if (!p) return false;
  const ok = await gravarLinhaRegistro([p.jogador, "", p.categoria]).catch(() => false);
  if (ok) await removerPendencia(id);
  return ok;
}

/**
 * Chamado depois que a linha normal do comentário em álbum já foi gravada.
 * Nunca lança. Fora dos 28 dias, sem código ou com ≤5 faixas: não faz nada.
 */
export async function registrarLinhaCategoriaAlbum(p: {
  jogador: string;
  album: string;
  codigoUnico: string;
  dataLancamento: string;
}): Promise<void> {
  let categoria: string | null = null;
  try {
    if (!p.jogador || !p.codigoUnico || !dentroDaJanela(p.codigoUnico, p.dataLancamento)) return;
    categoria = categoriaPorFaixas(await faixasDoAlbum(p.codigoUnico));
    if (!categoria) return;
    const ok = await gravarLinhaRegistro([p.jogador, "", categoria]);
    if (ok) return;
  } catch (err) {
    console.warn("[registroAlbumFaixas] Falha:", err);
    // Se nem a categoria saiu (erro lendo faixas), não há o que reenviar.
    if (!categoria) {
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Não consegui calcular a categoria de faixas do álbum "${p.album}" (comentário de "${p.jogador}").`,
        onde: "registroAlbumFaixas.registrarLinhaCategoriaAlbum",
        detalheTecnico: err instanceof Error ? err.message : String(err),
      }).catch(() => {});
      return;
    }
  }
  await adicionarPendencia({ jogador: p.jogador, categoria, album: p.album }).catch((err) =>
    registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `Linha "${categoria}" de "${p.jogador}" (álbum "${p.album}") não entrou em REGISTRO nem na lista de pendências.`,
      onde: "registroAlbumFaixas.registrarLinhaCategoriaAlbum",
      detalheTecnico: err instanceof Error ? err.message : String(err),
    }).catch(() => {}),
  );
}

// ---- Retroativo (pedido do dono, 09/12/2026) ----
// Quem já tinha comentado (com nota, 1 por jogador) nos álbuns da exceção
// antes dela existir. Lista fixa, tirada do D1 (comentarios_albuns, sem
// respostas) cruzada com as notas de Albuns!H em 09/12/2026 — quem comentar
// daqui pra frente já ganha a linha na hora, então não entra aqui.
// 1ª rodada (09/12/2026) gravou 14 das 17 (conferido em REGISTRO, linhas
// 16 a 29) e parou no limite de chamadas do Worker. Ficam só as 3 que faltaram,
// agora gravadas de uma vez (gravarLinhasRegistroEmLote).
export const RETROATIVO: { codigo: string; jogador: string }[] = [
  { codigo: "empalbm090", jogador: "Lucas B." },
  { codigo: "empalbm093", jogador: "Wesley" },
  { codigo: "empalbm094", jogador: "Wesley" },
];
const CHAVE_RETRO_FEITO = "registro:album-faixas:retro-feito";

export interface ItemRetroativo {
  chave: string;
  album: string;
  jogador: string;
  faixas: number | null;
  categoria: string | null;
  jaGravado: boolean;
}

async function retroFeito(): Promise<string[]> {
  const bruto = await kv()
    ?.get(CHAVE_RETRO_FEITO)
    .catch(() => null);
  try {
    const l = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

/** Prévia do retroativo (não grava nada). */
export async function previaRetroativo(): Promise<ItemRetroativo[]> {
  const feitos = new Set(await retroFeito());
  const itens: ItemRetroativo[] = [];
  for (const r of RETROATIVO) {
    const faixas = await faixasDoAlbum(r.codigo);
    const chave = `${r.codigo}|${normalizeComparison(r.jogador)}`;
    itens.push({
      chave,
      album: EXCECOES_JANELA[r.codigo]?.nome || r.codigo,
      jogador: r.jogador,
      faixas,
      categoria: categoriaPorFaixas(faixas),
      jaGravado: feitos.has(chave),
    });
  }
  return itens;
}

/**
 * Várias linhas em REGISTRO numa ida só: 1 leitura, 1 escrita, 1 conferência
 * (linha a linha estourava o limite de chamadas externas do Worker).
 */
async function gravarLinhasRegistroEmLote(linhas: string[][]): Promise<boolean> {
  if (linhas.length === 0) return true;
  const rows = await googleSheetsService.registrosCharts.readValues("REGISTRO");
  const ini = acharProximaLinhaLivre(rows);
  const fim = ini + linhas.length - 1;
  await googleSheetsService.registrosCharts.updateValues("REGISTRO", `B${ini}:D${fim}`, linhas);
  const conf = await googleSheetsService.registrosCharts.readValues("REGISTRO", `B${ini}:D${fim}`);
  return linhas.every((l, k) =>
    l.every((v, c) => normalizeText(conf?.[k]?.[c]) === normalizeText(v)),
  );
}

/** Grava o retroativo (só o que ainda não foi). Falha vira pendência. */
export async function gravarRetroativo(): Promise<{
  gravados: number;
  pendentes: number;
  semCategoria: number;
}> {
  const itens = await previaRetroativo();
  const aGravar = itens.filter((it) => !it.jaGravado && it.categoria);
  const semCategoria = itens.filter((it) => !it.jaGravado && !it.categoria).length;
  if (aGravar.length === 0) return { gravados: 0, pendentes: 0, semCategoria };
  const ok = await gravarLinhasRegistroEmLote(
    aGravar.map((it) => [it.jogador, "", it.categoria as string]),
  ).catch(() => false);
  // Marca antes das pendências: rodar de novo nunca duplica.
  const feitos = await retroFeito();
  await kv()?.put?.(
    CHAVE_RETRO_FEITO,
    JSON.stringify([...feitos, ...aGravar.map((it) => it.chave)]),
  );
  if (ok) return { gravados: aGravar.length, pendentes: 0, semCategoria };
  // Não deu pra confirmar o lote: tudo vira pendência (reenvio 1 a 1 no painel).
  const lista = await listarPendencias();
  for (const it of aGravar)
    lista.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      jogador: it.jogador,
      categoria: it.categoria as string,
      album: `${it.album} (retroativo — conferir em REGISTRO antes de reenviar)`,
      criadoEm: new Date().toISOString(),
    });
  await salvarPendencias(lista).catch(() => {});
  return { gravados: 0, pendentes: aGravar.length, semCategoria };
}

// ---- Fila semanal (pedido do dono, 09/12/2026) ----
// O retroativo deu tudo de uma vez a quem comentou em vários álbuns. O dono
// manteve 1 linha por jogador (a do álbum mais antigo) e apagou as outras 8 à
// mão; elas voltam 1 por jogador a cada sexta, 12h de Brasília, do álbum mais
// antigo pro mais novo, a partir de 18/12 (pedido do dono). Quem libera é o cron (src/server.ts, ciclo da hora).
const SEXTA_12H = (aaaa: number, mm: number, dd: number) => Date.UTC(aaaa, mm - 1, dd, 15); // 12h BRT = 15h UTC
export const FILA_SEMANAL: {
  chave: string;
  quando: number;
  jogador: string;
  album: string;
  categoria: string;
}[] = [
  {
    chave: "f1-wesley",
    quando: SEXTA_12H(2026, 12, 18),
    jogador: "Wesley",
    album: "Rayna - In Honor of Music and Life Itself",
    categoria: "ÁLBUNS - +15",
  },
  {
    chave: "f1-justino",
    quando: SEXTA_12H(2026, 12, 18),
    jogador: "Justino",
    album: "Rayna - In Honor of Music and Life Itself",
    categoria: "ÁLBUNS - +15",
  },
  {
    chave: "f1-lucas",
    quando: SEXTA_12H(2026, 12, 18),
    jogador: "Lucas B.",
    album: "Max Gorghan - FOLLIA",
    categoria: "ÁLBUNS - 11 E 15",
  },
  {
    chave: "f2-wesley",
    quando: SEXTA_12H(2026, 12, 25),
    jogador: "Wesley",
    album: "Rayna - AFTERPARTY",
    categoria: "ÁLBUNS - +15",
  },
  {
    chave: "f2-justino",
    quando: SEXTA_12H(2026, 12, 25),
    jogador: "Justino",
    album: "Rayna - AFTERPARTY",
    categoria: "ÁLBUNS - +15",
  },
  {
    chave: "f3-wesley",
    quando: SEXTA_12H(2027, 1, 1),
    jogador: "Wesley",
    album: "Cowboy Fresh - DERBY",
    categoria: "ÁLBUNS - 11 E 15",
  },
  {
    chave: "f3-justino",
    quando: SEXTA_12H(2027, 1, 1),
    jogador: "Justino",
    album: "Max Gorghan - FOLLIA",
    categoria: "ÁLBUNS - 11 E 15",
  },
  {
    chave: "f4-wesley",
    quando: SEXTA_12H(2027, 1, 8),
    jogador: "Wesley",
    album: "Samantha Cooper - WELL, IT’S OVER",
    categoria: "ÁLBUNS - 11 E 15",
  },
];
const CHAVE_FILA_FEITO = "registro:album-faixas:fila-feito";

async function filaFeita(): Promise<string[]> {
  const bruto = await kv()
    ?.get(CHAVE_FILA_FEITO)
    .catch(() => null);
  try {
    const l = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

/** Itens da fila com o estado de cada um (pro painel). */
export async function estadoFilaSemanal(): Promise<
  {
    chave: string;
    quando: string;
    jogador: string;
    album: string;
    categoria: string;
    liberado: boolean;
  }[]
> {
  const feitos = new Set(await filaFeita());
  return FILA_SEMANAL.map((f) => ({
    ...f,
    quando: new Date(f.quando).toISOString(),
    liberado: feitos.has(f.chave),
  }));
}

/** Itens vencidos e ainda não liberados (parte pura, pra teste). */
export function itensVencidos(agoraMs: number, feitos: Set<string>) {
  return FILA_SEMANAL.filter((f) => f.quando <= agoraMs && !feitos.has(f.chave));
}

/**
 * Chamado pelo cron. Sem nada vencido não lê nem grava nada. Marca antes de
 * qualquer falha virar pendência: nunca libera a mesma linha duas vezes.
 */
export async function liberarFilaSemanal(agoraMs: number = Date.now()): Promise<number> {
  if (!FILA_SEMANAL.some((f) => f.quando <= agoraMs)) return 0;
  const feitos = await filaFeita();
  const vencidos = itensVencidos(agoraMs, new Set(feitos));
  if (vencidos.length === 0) return 0;
  const k = kv();
  if (!k?.put) return 0;
  await k.put(CHAVE_FILA_FEITO, JSON.stringify([...feitos, ...vencidos.map((f) => f.chave)]));
  const ok = await gravarLinhasRegistroEmLote(
    vencidos.map((f) => [f.jogador, "", f.categoria]),
  ).catch(() => false);
  if (ok) return vencidos.length;
  const lista = await listarPendencias();
  for (const f of vencidos)
    lista.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      jogador: f.jogador,
      categoria: f.categoria,
      album: `${f.album} (fila semanal — conferir em REGISTRO antes de reenviar)`,
      criadoEm: new Date().toISOString(),
    });
  await salvarPendencias(lista).catch(() => {});
  registrarLogSistema({
    categoria: "Falha de escrita",
    oQueAconteceu: `Fila semanal de álbuns: ${vencidos.length} linha(s) não confirmada(s) em REGISTRO; foram para as pendências.`,
    onde: "registroAlbumFaixas.liberarFilaSemanal",
  }).catch(() => {});
  return 0;
}
