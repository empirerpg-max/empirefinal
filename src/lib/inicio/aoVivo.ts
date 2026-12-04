// Faixa "Ao vivo" do Início (Para você, só do Beta): o programa no ar pela
// SALA — `sala.aoVivo` + `sala.programaId`, decididos pelo servidor (Início real
// sem Término) —, a mesma regra do cartão da aba Empire TV e das Notificações
// (revisão final da 1d, M7). Nunca o `ao_vivo` da linha da grade (janela de 6 h)
// nem o canal da Kick ligado sozinho (aí a aba mostra "Próximo: …"). Espectadores
// como na sala (`mesclarKick`): os da Kick quando o canal do programa está ao vivo.
import type { ProgramaTV } from "@/lib/api";
import { canaisKickAoVivo, mesclarKick, programaDaSala, type SalaAtual } from "@/lib/tv/salaFixa";

export type AoVivo = { id: string; titulo: string; espectadores: number };

export function programaAoVivo(
  programas: ProgramaTV[],
  kick: Record<string, { live: boolean; viewers?: number }>,
  sala: SalaAtual | null,
): AoVivo | null {
  if (!sala?.aoVivo) return null;
  const p = programaDaSala(programas, sala);
  if (!p) return null;
  const [m] = mesclarKick([p], canaisKickAoVivo(kick)); // mesma mescla da sala (espectadores da Kick)
  return { id: String(m.id), titulo: m.titulo, espectadores: m.espectadores ?? 0 };
}

/** 840 → "840", 1000 → "1 mil", 1200 → "1,2 mil", 12500 → "12,5 mil". */
export function formatarEspectadores(n: number): string {
  if (n < 1000) return String(n);
  const mil = Math.round(n / 100) / 10;
  return `${String(mil).replace(".", ",")} mil`;
}
