// Cruza títulos de linhas de chart com o catálogo tocável (POST /api/empire-play/tocaveis).
// Nunca lança: qualquer falha vira `null` (a lista aparece igual, só sem tocar).
import { toPlayableTrack } from "@/components/EmpirePlay/mappers";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

const LOTE = 200;
const cache = new Map<string, PlayableTrack | null>();
/**
 * Títulos com pedido em andamento: trocar de semana/parada e voltar antes da
 * resposta reaproveita o mesmo pedido em vez de refazer o POST. Sai daqui
 * quando o pedido termina (falha não fica guardada: o próximo tenta de novo).
 */
const emVoo = new Map<string, Promise<unknown>>();

/** Zera o cache em memória (testes). */
export function limparCacheTocaveis(): void {
  cache.clear();
  emVoo.clear();
}

async function buscarLote(titulos: string[]): Promise<(PlayableTrack | null)[]> {
  try {
    const r = await fetch("/api/empire-play/tocaveis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titulos }),
    });
    if (!r.ok) return titulos.map(() => null);
    const faixas = (await r.json())?.faixas;
    if (!Array.isArray(faixas)) return titulos.map(() => null);
    const out = titulos.map((_, i) => {
      const f = faixas[i];
      return f && f.tocavel && f.musica ? toPlayableTrack(f.musica) : null;
    });
    titulos.forEach((t, i) => cache.set(t, out[i]));
    return out;
  } catch {
    return titulos.map(() => null);
  }
}

async function buscarEmLotes(titulos: string[]): Promise<void> {
  for (let i = 0; i < titulos.length; i += LOTE) await buscarLote(titulos.slice(i, i + LOTE));
}

export async function ligarTitulosNoCatalogo(titulos: string[]): Promise<(PlayableTrack | null)[]> {
  const unicos = [...new Set(titulos.filter((t) => !cache.has(t)))];
  const esperar = new Set<Promise<unknown>>();
  const faltam: string[] = [];
  for (const t of unicos) {
    const p = emVoo.get(t);
    if (p) esperar.add(p);
    else faltam.push(t);
  }
  if (faltam.length) {
    // buscarLote nunca lança, então o pedido nunca rejeita.
    const p = buscarEmLotes(faltam).finally(() => {
      for (const t of faltam) if (emVoo.get(t) === p) emVoo.delete(t);
    });
    for (const t of faltam) emVoo.set(t, p);
    esperar.add(p);
  }
  await Promise.all(esperar);
  return titulos.map((t) => cache.get(t) ?? null);
}
