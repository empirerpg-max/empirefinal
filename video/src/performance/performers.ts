// QUEM SE APRESENTA, na ordem do programa. É só aqui que se mexe:
//
//   { artista: "Rayna", musica: "Boys" },
//
// O clipe do anúncio sai de categoria/clipes.ts: o da música, se estiver lá, ou
// outro do artista.
// Para usar outro, ponha o nome dele em `clipe`. Artista sem clipe lá entra com
// a carta até o clipe chegar.
//
// Depois: bun scripts/render-premiacao.ts performances
import { ARTISTAS, CLIPES, chave } from "../categoria/clipes";

export interface Performer {
  artista: string;
  /** Só para achar o clipe. Não aparece na tela: é surpresa (dono, 27/12). */
  musica?: string;
  clipe?: string;
}

export const PERFORMERS: Performer[] = [
  // Aprovado pelo dono em 27/12. É o padrão dos outros (docs/wrapped/roteiro-performance-e-encerramento.md).
  { artista: "Max Gorghan", clipe: "max-gorghan-follia-palco" },
  // Lista fechada pelo dono em 29/12, na ordem em que ele mandou.
  { artista: "Hayley Wonderwall", clipe: "palco-hayley-wonderwall" },
  { artista: "Rayna", clipe: "palco-rayna" },
  { artista: "Marco", clipe: "palco-marco" },
  { artista: "Loreena", clipe: "palco-loreena" },
  { artista: "Cowboy Fresh", clipe: "palco-cowboy-fresh" },
  { artista: "Kyeh", clipe: "palco-kyeh" },
  { artista: "Anníbal Páris", clipe: "palco-annibal-paris" },
  { artista: "Clara Kant", clipe: "palco-clara-kant" },
  { artista: "SA5M", clipe: "palco-sa5m" },
  { artista: "Samantha Cooper", clipe: "palco-samantha-cooper" },
  { artista: "Eduarda Papper", clipe: "palco-eduarda-papper" },
];

export function clipeDoPerformer(p: Performer): string | undefined {
  if (p.clipe) return p.clipe;
  const dele = p.artista.toLowerCase();
  const titulo = (n: string) => chave(CLIPES[n]!.titulo);
  const daMusica = p.musica && Object.keys(CLIPES).find((n) => titulo(n) === chave(`${p.artista} - ${p.musica}`));
  return daMusica || ARTISTAS[p.artista]?.[0] || Object.keys(CLIPES).find((n) => titulo(n).startsWith(`${dele} - `));
}
