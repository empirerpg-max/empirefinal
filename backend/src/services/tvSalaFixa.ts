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
// barra do admin), mas só para um grupo sem Término e que começa entre
// 12 h atrás e daqui a 1 h — um "Transmitindo" esquecido de outro dia não
// põe a sala no ar. A janela de 6 h por linha NÃO põe a sala fixa no ar —
// era ela que deixava vários segmentos do mesmo programa "ao vivo" juntos.
// Nada no ar: aoVivo false, e programaId é o do próximo (só para o nome no
// topo — o cliente não manda presença sem aoVivo).
//
// O id do programa de um grupo é o do seu segmento mais cedo (menor
// Data/Horario), não o da posição na planilha.
import {
  agruparTransmissoes,
  eventoRealDoGrupo,
  lerEventosReaisComErro,
  parseDataHorario,
  type BroadcastGroup,
  type EventoRealTV,
  type FlagsKvLike,
  type ProgramaRow,
} from "./tvGrade";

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
const HORA = 3_600_000;
/** "Transmitindo" sem Início real só vale se o grupo começa em [agora − 12 h, agora + 1 h]. */
const TRANSMITINDO_ANTES_MS = 12 * HORA;
const TRANSMITINDO_DEPOIS_MS = 1 * HORA;
/** Próximo: grupo sem Término que começou há no máximo 3 h ainda é "o próximo/atual". */
const PROXIMO_TOLERANCIA_MS = 3 * HORA;

interface GrupoComInicio {
  grupo: BroadcastGroup;
  /** segmento de menor Data/Horario do grupo */
  primeira: ProgramaRow | null;
  inicioMs: number | null;
}

const idDoGrupo = (g: GrupoComInicio) => g.primeira?.id ?? g.grupo.rowIds[0];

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
  // Pela chave do grupo E pelo Topico_ID (ver eventoRealDoGrupo): o aviso de
  // Início/Término do transmissao.py vem pelo Topico_ID, e ler só por
  // data|titulo fazia a sala ignorar o que o robô avisou.
  const terminou = (g: GrupoComInicio) => !!eventoRealDoGrupo(g.grupo, eventosReais).fimTs;

  // 1) Início real sem Término: o de Início mais recente.
  let noAr: GrupoComInicio | null = null;
  let noArInicio = -Infinity;
  for (const g of comInicio) {
    const real = eventoRealDoGrupo(g.grupo, eventosReais);
    if (real.inicioTs && !real.fimTs && real.inicioTs > noArInicio) {
      noAr = g;
      noArInicio = real.inicioTs;
    }
  }

  // 2) Sem Início real: status "Transmitindo" na planilha, sem Término real e
  //    começando em [agora − 12 h, agora + 1 h]. Com vários, o mais recente.
  if (!noAr) {
    for (const g of comInicio) {
      if (terminou(g) || g.inicioMs === null) continue;
      if (g.inicioMs < agoraMs - TRANSMITINDO_ANTES_MS || g.inicioMs > agoraMs + TRANSMITINDO_DEPOIS_MS) continue;
      const transmitindo = g.grupo.rowIds.some((id) =>
        STATUS_AO_VIVO.has((porId.get(id)?.statusRaw || "").toLowerCase()),
      );
      if (transmitindo && (noAr === null || g.inicioMs > noAr.inicioMs!)) noAr = g;
    }
  }

  // Próximo: o primeiro grupo (por horário) sem Término que começa a partir
  // de agora − 3 h; senão o primeiro futuro; senão o último que passou.
  const candidatos = comInicio
    .filter((g) => g.inicioMs !== null && g !== noAr)
    .sort((a, b) => a.inicioMs! - b.inicioMs!);
  const prox =
    candidatos.find((g) => !terminou(g) && g.inicioMs! >= agoraMs - PROXIMO_TOLERANCIA_MS) ??
    candidatos.find((g) => g.inicioMs! >= agoraMs) ??
    [...candidatos].reverse().find((g) => g.inicioMs! < agoraMs) ??
    null;
  const proximo = prox
    ? {
        programaId: idDoGrupo(prox),
        titulo: prox.grupo.programa,
        data: prox.primeira!.data,
        horario: prox.primeira!.horario,
      }
    : null;

  if (noAr) return { programaId: idDoGrupo(noAr), grupoChave: noAr.grupo.chave, aoVivo: true, proximo };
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
  const { mapa, erro } = await lerEventosReaisComErro(flags);
  // Falha do KV não fica guardada: o próximo pedido tenta de novo.
  if (!erro) memoria = { valor: mapa, lidoEm: agoraMs };
  return mapa;
}

/** Chamar sempre que este isolate gravar `tv-eventos-reais` (Início/Término). */
export function esquecerEventosReais(): void {
  memoria = null;
}
