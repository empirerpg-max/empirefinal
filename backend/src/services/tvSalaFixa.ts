// Sala fixa da Empire TV (fase 1d, G1).
//
// A TV tem uma sala só: o chat usa a chave fixa CHAVE_CHAT_SALA em
// `programa_id`, e presença/enquetes/Red Carpet continuam presos ao id do
// PROGRAMA ATUAL, que o servidor decide aqui (o cliente não escolhe).
//
// "No ar" (spec 1d, seção 8): grupo da grade (data|título, ver
// agruparTransmissoes) com Início real no KV `tv-eventos-reais` e sem
// Término; com vários, vence o de Início mais recente. Sem nenhum, ainda vale
// o status "Transmitindo" da planilha (jeito de hoje para quem não usa a
// barra do admin). A janela de 6 h por linha NÃO põe a sala fixa no ar — era
// ela que deixava vários segmentos do mesmo programa "ao vivo" juntos.
// Nada no ar: aoVivo false, e programaId é o do próximo (só para o nome no
// topo — o cliente não manda presença sem aoVivo).
import {
  agruparTransmissoes,
  lerEventosReais,
  parseDataHorario,
  type BroadcastGroup,
  type EventoRealTV,
  type FlagsKvLike,
  type ProgramaRow,
} from "../controllers/tvController";

export const CHAVE_CHAT_SALA = "sala-empire-tv";

export interface SalaAtual {
  /** id do programa atual (presença/enquetes/Red Carpet); null = nada no ar e nada na grade */
  programaId: string | null;
  grupoChave: string | null;
  /** true só com Início real sem Término, ou status "Transmitindo" na planilha */
  aoVivo: boolean;
  proximo: { programaId: string; titulo: string; data: string; horario: string } | null;
}

const STATUS_AO_VIVO = new Set(["transmitindo", "ao vivo", "ao_vivo"]);
const STATUS_FINALIZADO = new Set(["finalizado", "concluido", "concluído"]);

interface GrupoComInicio {
  grupo: BroadcastGroup;
  /** linha de menor Data/Horario do grupo (para data/horário do "próximo") */
  primeira: ProgramaRow | null;
  inicioMs: number | null;
}

export function escolherSalaAtual(
  programas: ProgramaRow[],
  eventosReais: Record<string, EventoRealTV>,
  agoraMs: number,
): SalaAtual {
  const grupos = agruparTransmissoes(programas);
  if (grupos.length === 0) return { programaId: null, grupoChave: null, aoVivo: false, proximo: null };

  const porId = new Map(programas.map((p) => [p.id, p]));
  const comInicio: GrupoComInicio[] = grupos.map((grupo) => {
    let primeira: ProgramaRow | null = null;
    let inicioMs: number | null = null;
    for (const id of grupo.rowIds) {
      const p = porId.get(id);
      if (!p) continue;
      const ms = parseDataHorario(p.data, p.horario);
      if (ms !== null && (inicioMs === null || ms < inicioMs)) {
        inicioMs = ms;
        primeira = p;
      }
    }
    return { grupo, primeira, inicioMs };
  });

  // 1) Início real sem Término: o de Início mais recente.
  let noAr: BroadcastGroup | null = null;
  let noArInicio = -Infinity;
  for (const { grupo } of comInicio) {
    const real = eventosReais[grupo.chave];
    if (real?.inicioTs && !real.fimTs && real.inicioTs > noArInicio) {
      noAr = grupo;
      noArInicio = real.inicioTs;
    }
  }

  // 2) Sem Início real: status "Transmitindo" na planilha (e sem Término
  //    real / "Finalizado"). Com vários, o de horário mais recente.
  if (!noAr) {
    let melhorInicio = -Infinity;
    for (const { grupo, inicioMs } of comInicio) {
      if (eventosReais[grupo.chave]?.fimTs) continue;
      const transmitindo = grupo.rowIds.some((id) => {
        const s = (porId.get(id)?.statusRaw || "").toLowerCase();
        return STATUS_AO_VIVO.has(s) && !STATUS_FINALIZADO.has(s);
      });
      const ordem = inicioMs ?? -Infinity;
      if (transmitindo && (noAr === null || ordem > melhorInicio)) {
        noAr = grupo;
        melhorInicio = ordem;
      }
    }
  }

  // Próximo: menor início ≥ agora; se não houver, o último que passou.
  const candidatos = comInicio.filter((g) => g.inicioMs !== null && g.grupo !== noAr && g.primeira);
  let prox: GrupoComInicio | null = null;
  for (const g of candidatos) {
    if (g.inicioMs! >= agoraMs && (!prox || g.inicioMs! < prox.inicioMs!)) prox = g;
  }
  if (!prox) {
    for (const g of candidatos) {
      if (g.inicioMs! < agoraMs && (!prox || g.inicioMs! > prox.inicioMs!)) prox = g;
    }
  }
  const proximo = prox
    ? {
        programaId: prox.grupo.rowIds[0],
        titulo: prox.grupo.programa,
        data: prox.primeira!.data,
        horario: prox.primeira!.horario,
      }
    : null;

  if (noAr) return { programaId: noAr.rowIds[0], grupoChave: noAr.chave, aoVivo: true, proximo };
  return {
    programaId: proximo?.programaId ?? null,
    grupoChave: prox?.grupo.chave ?? null,
    aoVivo: false,
    proximo,
  };
}

// Memória do isolate (≥ 30 s, plano gratuito): a grade é pedida a cada
// 12 s/60 s por pessoa; sem isso cada pedido leria o KV de novo.
const MEMORIA_MS = 30_000;
let memoria: { valor: Record<string, EventoRealTV>; lidoEm: number } | null = null;

export async function eventosReaisComMemoria(
  flags: FlagsKvLike | undefined,
  agoraMs: number,
): Promise<Record<string, EventoRealTV>> {
  if (memoria && agoraMs - memoria.lidoEm >= 0 && agoraMs - memoria.lidoEm < MEMORIA_MS) return memoria.valor;
  const valor = await lerEventosReais(flags);
  memoria = { valor, lidoEm: agoraMs };
  return valor;
}

/** Chamar sempre que este isolate gravar `tv-eventos-reais` (Início/Término). */
export function esquecerEventosReais(): void {
  memoria = null;
}
