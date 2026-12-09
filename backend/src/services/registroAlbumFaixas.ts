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
import { gravarLinhaRegistro } from "../controllers/registroLogController";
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
export const RETROATIVO: { codigo: string; jogador: string }[] = [
  ...["Justino", "Hugo", "Wesley", "Lucas B.", "Gilson"].map((j) => ({
    codigo: "empalbm061",
    jogador: j,
  })),
  ...["Wesley", "Justino", "Filipe"].map((j) => ({ codigo: "empalbm063", jogador: j })),
  ...["Wesley", "Dani", "Justino"].map((j) => ({ codigo: "empalbm089", jogador: j })),
  ...["Justino", "Chris", "Daniel", "Lucas B."].map((j) => ({ codigo: "empalbm090", jogador: j })),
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

/** Grava o retroativo (só o que ainda não foi). Falha vira pendência. */
export async function gravarRetroativo(): Promise<{
  gravados: number;
  pendentes: number;
  semCategoria: number;
}> {
  const itens = await previaRetroativo();
  const feitos = await retroFeito();
  let gravados = 0;
  let pendentes = 0;
  let semCategoria = 0;
  for (const it of itens) {
    if (it.jaGravado) continue;
    if (!it.categoria) {
      semCategoria++;
      continue;
    }
    const ok = await gravarLinhaRegistro([it.jogador, "", it.categoria]).catch(() => false);
    if (ok) gravados++;
    else {
      pendentes++;
      await adicionarPendencia({
        jogador: it.jogador,
        categoria: it.categoria,
        album: `${it.album} (retroativo)`,
      }).catch(() => {});
    }
    // Marca nos dois casos: a pendência cuida do reenvio, e rodar de novo não duplica.
    feitos.push(it.chave);
    await kv()?.put?.(CHAVE_RETRO_FEITO, JSON.stringify(feitos));
  }
  return { gravados, pendentes, semCategoria };
}
