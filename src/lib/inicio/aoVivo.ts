// Faixa "Ao vivo" do Início: o primeiro programa no ar, com a mesma mescla
// da sala da TV (tv.tsx): canal da Kick ao vivo agora força ao_vivo e usa o
// número de espectadores da Kick.
import type { ProgramaTV } from "@/lib/api";
import { kickChannelFromUrl } from "@/lib/tvEmbed";

export type AoVivo = { id: string; titulo: string; espectadores: number };

export function programaAoVivo(
  programas: ProgramaTV[],
  kick: Record<string, { live: boolean; viewers?: number }>,
): AoVivo | null {
  const vivos: Record<string, { viewers?: number }> = {};
  for (const [canal, k] of Object.entries(kick)) if (k?.live) vivos[canal.toLowerCase()] = { viewers: k.viewers };
  for (const p of programas) {
    const slug = kickChannelFromUrl(p.stream_url);
    const live = slug ? vivos[slug.toLowerCase()] : undefined;
    if (live) return { id: p.id, titulo: p.titulo, espectadores: live.viewers ?? p.espectadores ?? 0 };
    if (p.ao_vivo) return { id: p.id, titulo: p.titulo, espectadores: p.espectadores ?? 0 };
  }
  return null;
}

/** 840 → "840", 1000 → "1 mil", 1200 → "1,2 mil", 12500 → "12,5 mil". */
export function formatarEspectadores(n: number): string {
  if (n < 1000) return String(n);
  const mil = Math.round(n / 100) / 10;
  return `${String(mil).replace(".", ",")} mil`;
}
