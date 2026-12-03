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
