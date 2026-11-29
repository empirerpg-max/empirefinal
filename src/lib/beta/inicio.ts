// Início do Beta ("Para você"): regras puras usadas pela tela.

/** Campos do programa da Empire TV (/api/tv/programas) que a Início usa. */
export interface ProgramaTv {
  id?: string;
  titulo: string;
  /** dd/mm/yyyy, horário de Brasília */
  data?: string;
  /** HH:MM, horário de Brasília */
  horario?: string;
  duracao_min?: number;
  finalizado?: boolean;
}

/** Sem duração cadastrada, considera 2h no ar. */
const DURACAO_PADRAO_MIN = 120;

/** dd/mm/yyyy + HH:MM de Brasília (UTC−3, sem horário de verão) → ms UTC; NaN se inválido. */
function inicioMs(p: ProgramaTv): number {
  const d = p.data?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = p.horario?.match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !h) return NaN;
  return Date.UTC(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(h[1]) + 3, Number(h[2]));
}

/** Programa no ar agora (início ≤ agora < fim); com dois, o de início mais recente. */
export function programaAoVivo(programas: ProgramaTv[], agoraMs: number): ProgramaTv | null {
  let melhor: ProgramaTv | null = null;
  let melhorInicio = -Infinity;
  for (const p of programas) {
    if (p.finalizado) continue;
    const ini = inicioMs(p);
    if (!Number.isFinite(ini)) continue;
    const dur = p.duracao_min && p.duracao_min > 0 ? p.duracao_min : DURACAO_PADRAO_MIN;
    if (ini <= agoraMs && agoraMs < ini + dur * 60000 && ini > melhorInicio) {
      melhor = p;
      melhorInicio = ini;
    }
  }
  return melhor;
}
