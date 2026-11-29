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
  /** Sinal da própria programação (status "Transmitindo" ou janela de horário). */
  ao_vivo?: boolean;
  status?: string;
}

/** dd/mm/yyyy + HH:MM de Brasília (UTC−3, sem horário de verão) → ms UTC; NaN se inválido. */
function inicioMs(p: ProgramaTv): number {
  const d = p.data?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = p.horario?.match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !h) return NaN;
  return Date.UTC(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(h[1]) + 3, Number(h[2]));
}

/** Programa no ar agora; com mais de um, o de início mais recente. */
export function programaAoVivo(programas: ProgramaTv[], agoraMs: number): ProgramaTv | null {
  let melhor: ProgramaTv | null = null;
  let melhorInicio = -Infinity;
  for (const p of programas) {
    if (p.finalizado) continue;
    const ini = inicioMs(p);
    let noAr: boolean;
    if (p.ao_vivo !== undefined) {
      noAr = p.ao_vivo === true || p.status?.toLowerCase() === "transmitindo";
    } else if (p.status?.toLowerCase() === "transmitindo") {
      noAr = true;
    } else {
      // Resposta antiga, sem o sinal: janela de horário, só com duração explícita.
      const dur = p.duracao_min && p.duracao_min > 0 ? p.duracao_min : 0;
      noAr = Number.isFinite(ini) && dur > 0 && ini <= agoraMs && agoraMs < ini + dur * 60000;
    }
    if (!noAr) continue;
    const ordem = Number.isFinite(ini) ? ini : -Infinity;
    if (melhor === null || ordem > melhorInicio) {
      melhor = p;
      melhorInicio = ordem;
    }
  }
  return melhor;
}

/** Aba Premiações (Beta): o que está aberto agora. */
export const PREMIACOES_ABERTAS: readonly { rotulo: string; to: string }[] = [
  { rotulo: "Indicar", to: "/premiacoes/indicar" },
  { rotulo: "Votação", to: "/premiacoes/votacao" },
  { rotulo: "Inscrição em festival", to: "/festivais/inscricao" },
];

export const SEUS_PREMIOS: { rotulo: string; to: string } = { rotulo: "Prêmios já ganhos", to: "/premiacoes" };
