// Fila de reprodução de uma lista de chart: ordem do chart, só as linhas que têm áudio no catálogo.
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

/**
 * `achar(l)` devolve a faixa tocável da linha, ou `null` sem áudio no catálogo. A linha sem áudio continua na
 * tela igual; Tocar/Aleatório pulam ela (`semAudio` = índices dessas linhas) e tocar nela mostra "Sem áudio
 * no catálogo" (sem erro).
 */
export function filaTocavel<T extends { tit: string; art: string }>(
  linhas: T[],
  achar: (l: T) => PlayableTrack | null,
): { fila: PlayableTrack[]; semAudio: Set<number> } {
  const fila: PlayableTrack[] = [];
  const semAudio = new Set<number>();
  linhas.forEach((l, i) => {
    const t = achar(l);
    if (t) fila.push(t);
    else semAudio.add(i);
  });
  return { fila, semAudio };
}
