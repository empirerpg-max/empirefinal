// Sala fixa da Empire TV (fase 1d, G1) — lado do cliente.
//
// A TV tem uma sala só, no endereço `/tv?sala=ao-vivo`. Quem decide qual
// programa está no ar (ou o próximo) é o servidor: `GET /api/tv/programas`
// devolve `sala` (ver backend/src/services/tvSalaFixa.ts). O chat usa a
// chave fixa CHAVE_CHAT_SALA em `programa_id` e continua de um programa para
// o outro; presença, enquetes e Red Carpet continuam com o id do programa
// atual. Sem nada no ar (`aoVivo: false`), `programaId` é o do próximo — só
// para o nome no topo: o cliente não manda presença.
import type { ProgramaTV } from "@/lib/api";
import { kickChannelFromUrl } from "@/lib/tvEmbed";

/** Canais da Kick ao vivo agora (slug em minúsculas), como a grade (`kick`) traz. */
export type CanaisKick = Record<string, { viewers?: number; title?: string; playbackUrl?: string }>;

/** Só os canais com `live` da resposta `kick` da grade. */
export function canaisKickAoVivo(kick: Record<string, { live: boolean; viewers?: number; title?: string; playbackUrl?: string }>): CanaisKick {
  const out: CanaisKick = {};
  for (const [ch, k] of Object.entries(kick || {}))
    if (k?.live) out[ch.toLowerCase()] = { viewers: k.viewers, title: k.title, playbackUrl: k.playbackUrl || undefined };
  return out;
}

/**
 * Endereço do vídeo (HLS) por canal, ao vivo OU não. A API da Kick é
 * bloqueada por anti-bot com frequência; o servidor guarda o `playback_url`
 * no KV e devolve o guardado quando ela não responde (ver
 * `backend/src/services/kickStatus.ts`). Ter o endereço NÃO quer dizer que
 * está ao vivo — quem decide isso é a janela real do evento (`sala.aoVivo`)
 * e o `canaisKickAoVivo` abaixo.
 */
export function enderecosKick(
  kick: Record<string, { live: boolean; playbackUrl?: string }>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [ch, k] of Object.entries(kick || {})) if (k?.playbackUrl) out[ch.toLowerCase()] = k.playbackUrl;
  return out;
}

/** O canal da Kick deste programa está ao vivo agora? */
export function canalKickAoVivo(p: Pick<ProgramaTV, "stream_url"> | null | undefined, canais: CanaisKick): boolean {
  const slug = kickChannelFromUrl(p?.stream_url);
  return !!slug && !!canais[slug.toLowerCase()];
}

/**
 * Força ao_vivo=true (e tira finalizado) em todo programa cujo canal da Kick
 * está ao vivo agora, e preenche `kick_hls` em todo programa cujo canal tem
 * endereço conhecido — ao vivo ou não (`enderecos`). As duas coisas são
 * separadas de propósito: o endereço guardado no KV sobrevive ao bloqueio da
 * Kick, mas não é prova de que a transmissão começou.
 */
export function mesclarKick(
  programas: ProgramaTV[],
  canais: CanaisKick,
  enderecos: Record<string, string> = {},
): ProgramaTV[] {
  return programas.map((p) => {
    const slug = kickChannelFromUrl(p.stream_url)?.toLowerCase();
    const live = slug ? canais[slug] : undefined;
    const endereco = (slug ? enderecos[slug] : undefined) || live?.playbackUrl;
    if (!live && !endereco) return p;
    return {
      ...p,
      ...(live ? { ao_vivo: true, finalizado: false, espectadores: live.viewers ?? p.espectadores } : {}),
      ...(endereco ? { kick_hls: endereco } : {}),
    };
  });
}

/**
 * O programa em exibição precisa ser trocado/atualizado? Outro programa (a
 * sala mudou), status ao vivo, espectadores, ou o vídeo do player do app
 * chegando pela 1ª vez (o link muda a cada checagem e o player não precisa
 * de cada versão).
 */
export function precisaAtualizar(atual: ProgramaTV, novo: ProgramaTV): boolean {
  return (
    novo.id !== atual.id ||
    novo.ao_vivo !== atual.ao_vivo ||
    novo.espectadores !== atual.espectadores ||
    (!!novo.kick_hls && !atual.kick_hls)
  );
}

/** Mesmo valor de `CHAVE_CHAT_SALA` em backend/src/services/tvSalaFixa.ts (um teste confere). */
export const CHAVE_CHAT_SALA = "sala-empire-tv";

/** Valor do `?sala=` da sala fixa. */
export const SALA_PARAM = "ao-vivo";

/** Igual à `SalaAtual` do servidor (backend/src/services/tvSalaFixa.ts). */
export interface SalaAtual {
  programaId: string | null;
  grupoChave: string | null;
  aoVivo: boolean;
  proximo: { programaId: string; titulo: string; data: string; horario: string } | null;
}

/** Programa da grade que a sala mostra agora (no ar, ou o próximo). */
export function programaDaSala(programas: ProgramaTV[], sala: SalaAtual | null): ProgramaTV | null {
  const id = sala?.programaId;
  if (!id) return null;
  return programas.find((p) => String(p.id) === id) ?? null;
}

/** Links antigos (`?sala=7`, `?sala=row_12`) levam para a sala fixa; sem valor, nenhuma sala. */
export function normalizarSalaDaUrl(sala: string | undefined | null): "ao-vivo" | null {
  if (sala == null) return null;
  return String(sala).trim() ? SALA_PARAM : null;
}

/** Lê a `sala` da resposta da grade (null se faltar ou vier quebrada). */
export function lerSalaAtual(v: unknown): SalaAtual | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const p = o.proximo as Record<string, unknown> | null | undefined;
  return {
    programaId: o.programaId != null && o.programaId !== "" ? String(o.programaId) : null,
    grupoChave: o.grupoChave != null && o.grupoChave !== "" ? String(o.grupoChave) : null,
    aoVivo: o.aoVivo === true,
    proximo:
      p && typeof p === "object" && p.programaId
        ? { programaId: String(p.programaId), titulo: String(p.titulo ?? ""), data: String(p.data ?? ""), horario: String(p.horario ?? "") }
        : null,
  };
}

/** "Próximo: {titulo} · {dia} {hora}" — dia "DD/MM" (a data vem "DD/MM/AAAA" da planilha). */
export function textoProximo(proximo: NonNullable<SalaAtual["proximo"]>): string {
  const dia = proximo.data.match(/^(\d{1,2}\/\d{1,2})/)?.[1] ?? proximo.data;
  const quando = [dia, proximo.horario].filter(Boolean).join(" ");
  return quando ? `Próximo: ${proximo.titulo} · ${quando}` : `Próximo: ${proximo.titulo}`;
}
