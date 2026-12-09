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

/** Álbum dentro dos primeiros 28 dias (dia do lançamento = dia 1). */
export function dentroDoPrimeiroMes(dataLancamento: string, agora: Date = new Date()): boolean {
  const dia = diaDaData(dataLancamento);
  if (dia === null) return false;
  const passados = Math.round((hojeBrasilia(agora) - dia) / DIA_MS);
  return passados >= 0 && passados < DIAS_JANELA;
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
    if (!p.jogador || !p.codigoUnico || !dentroDoPrimeiroMes(p.dataLancamento)) return;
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
