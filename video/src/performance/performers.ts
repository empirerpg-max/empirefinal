// QUEM SE APRESENTA, na ordem do programa. É só aqui que se mexe:
//
//   { artista: "Rayna", musica: "Boys" },
//
// O clipe do anúncio é escolhido entre os do artista em categoria/clipes.ts.
// Para usar outro, ponha o nome dele em `clipe`. Artista sem clipe lá entra com
// a carta até o clipe chegar.
//
// Depois: bun scripts/render-premiacao.ts performances
import { ARTISTAS, CLIPES } from "../categoria/clipes";

export interface Performer {
  artista: string;
  /** O que vai ser cantado. Pode ficar de fora, se for surpresa. */
  musica?: string;
  clipe?: string;
}

export const PERFORMERS: Performer[] = [];

export function clipeDoPerformer(p: Performer): string | undefined {
  if (p.clipe) return p.clipe;
  const dele = p.artista.toLowerCase();
  return ARTISTAS[p.artista]?.[0] ?? Object.keys(CLIPES).find((n) => CLIPES[n]!.titulo.toLowerCase().startsWith(`${dele} - `));
}
