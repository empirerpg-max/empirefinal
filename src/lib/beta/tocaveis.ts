// Cruza títulos de linhas de chart com o catálogo tocável (POST /api/empire-play/tocaveis).
// Nunca lança: qualquer falha vira `null` (a lista aparece igual, só sem tocar).
import { toPlayableTrack } from "@/components/EmpirePlay/mappers";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

const LOTE = 200;
const cache = new Map<string, PlayableTrack | null>();

/** Zera o cache em memória (testes). */
export function limparCacheTocaveis(): void {
  cache.clear();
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

export async function ligarTitulosNoCatalogo(titulos: string[]): Promise<(PlayableTrack | null)[]> {
  const faltam = [...new Set(titulos.filter((t) => !cache.has(t)))];
  for (let i = 0; i < faltam.length; i += LOTE) await buscarLote(faltam.slice(i, i + LOTE));
  return titulos.map((t) => cache.get(t) ?? null);
}
