// Calendário da aba Empire TV do Beta (fase 1d, G6) — só para visualizar.
//
// Mês inteiro em semanas que começam no domingo (35 ou 42 quadrados), a partir
// da grade da Agenda_TV (sem limite de dias: o que estiver na planilha aparece).
// Cada dia lista "hora · nome" com o estado: "ao-vivo" só para o programa que
// a sala fixa diz estar no ar (`sala.aoVivo` + `sala.programaId`: Início real
// sem Término, decidido pelo servidor; nunca o `ao_vivo` da linha da grade,
// que liga sozinho por 6 h e com a Kick), "passou" (finalizado ou já terminou)
// ou "vem". Data e hora da Agenda em horário de Brasília (UTC−3), como o
// servidor (`parseDataHorario` em backend/src/services/tvGrade.ts), em
// qualquer fuso do aparelho. Data inválida é ignorada.
import type { ProgramaTV } from "@/lib/api";
import type { SalaAtual } from "./salaFixa";

export type EstadoPrograma = "passou" | "ao-vivo" | "vem";

export interface ProgramaDoDia {
  id: string;
  titulo: string;
  /** "HH:mm" (vazio quando a Agenda não tem hora). */
  horario: string;
  estado: EstadoPrograma;
}

export interface DiaCalendario {
  /** AAAA-MM-DD */
  data: string;
  doMes: boolean;
  hoje: boolean;
  programas: ProgramaDoDia[];
}

/** Duração usada para "já terminou" quando a Agenda não traz a duração. */
const DURACAO_PADRAO_MIN = 60;

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const dois = (n: number) => String(n).padStart(2, "0");

/** Brasília: UTC−3 (sem horário de verão desde 2019). */
const BRASILIA_MS = 3 * 3_600_000;

/** AAAA-MM-DD de um dia "de calendário" guardado em UTC (getUTC*). */
const chaveUtc = (d: Date) => `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;

/** AAAA-MM-DD do dia em Brasília no instante `d`. */
export function chaveDoDia(d: Date): string {
  return chaveUtc(new Date(d.getTime() - BRASILIA_MS));
}

/** Ano e mês (0 = janeiro) de hoje em Brasília. */
export function mesDeHoje(agora: Date): { ano: number; mes0: number } {
  const b = new Date(agora.getTime() - BRASILIA_MS);
  return { ano: b.getUTCFullYear(), mes0: b.getUTCMonth() };
}

/** "Dezembro de 2026". */
export function nomeDoMes(ano: number, mes0: number): string {
  return `${MESES[mes0]} de ${ano}`;
}

/** Mês anterior/seguinte (atravessa o ano). */
export function mudarMes(ano: number, mes0: number, delta: number): { ano: number; mes0: number } {
  const d = new Date(Date.UTC(ano, mes0 + delta, 1));
  return { ano: d.getUTCFullYear(), mes0: d.getUTCMonth() };
}

interface Quando {
  /** AAAA-MM-DD do dia na Agenda. */
  chave: string;
  /** Instante do início (Brasília); sem hora, o começo do dia. */
  inicioMs: number;
  /** Minutos desde a meia-noite (null sem hora). */
  minutos: number | null;
  /** Fim do dia em Brasília (para programa sem hora). */
  fimDoDiaMs: number;
}

/** Data e hora de um programa da Agenda (Brasília); null se a data for inválida. */
function quandoDoPrograma(p: ProgramaTV): Quando | null {
  const m = (p.data || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const base = new Date(Date.UTC(ano, mes - 1, dia));
  // 31/02 vira 03/03 no Date: confere que o dia existe.
  if (base.getUTCFullYear() !== ano || base.getUTCMonth() !== mes - 1 || base.getUTCDate() !== dia) return null;
  const chave = chaveUtc(base);
  const meiaNoite = base.getTime() + BRASILIA_MS;
  const fimDoDiaMs = meiaNoite + 24 * 3_600_000;
  const hm = (p.horario || "").trim();
  if (!hm) return { chave, inicioMs: meiaNoite, minutos: null, fimDoDiaMs };
  const h = hm.match(/^(\d{1,2}):(\d{2})$/);
  if (!h || Number(h[1]) > 23 || Number(h[2]) > 59) return null;
  const minutos = Number(h[1]) * 60 + Number(h[2]);
  return { chave, inicioMs: meiaNoite + minutos * 60_000, minutos, fimDoDiaMs };
}

function estadoDoPrograma(p: ProgramaTV, q: Quando, sala: SalaAtual | null, agora: Date): EstadoPrograma {
  if (sala?.aoVivo && sala.programaId === String(p.id)) return "ao-vivo";
  if (p.finalizado) return "passou";
  // Sem hora: passou quando o dia acabou.
  const fim = q.minutos != null ? q.inicioMs + (p.duracao_min && p.duracao_min > 0 ? p.duracao_min : DURACAO_PADRAO_MIN) * 60_000 : q.fimDoDiaMs;
  return fim <= agora.getTime() ? "passou" : "vem";
}

/**
 * Os dias do mês `mes0` (0 = janeiro) de `ano`, em semanas que começam no
 * domingo: os dias do mês anterior/seguinte completam a 1ª e a última semana
 * (35 ou 42 quadrados). Cada dia traz os programas dele em ordem de horário.
 */
export function montarMes(ano: number, mes0: number, programas: ProgramaTV[], sala: SalaAtual | null, agora: Date): DiaCalendario[] {
  const primeiro = new Date(Date.UTC(ano, mes0, 1));
  const diasNoMes = new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate();
  const antes = primeiro.getUTCDay();
  const total = antes + diasNoMes <= 35 ? 35 : 42;
  const hoje = chaveDoDia(agora);

  const porDia = new Map<string, { p: ProgramaDoDia; ordem: number }[]>();
  for (const p of programas) {
    const q = quandoDoPrograma(p);
    if (!q) continue;
    const lista = porDia.get(q.chave) ?? [];
    lista.push({
      p: {
        id: String(p.id),
        titulo: p.titulo,
        horario: q.minutos != null ? `${dois(Math.floor(q.minutos / 60))}:${dois(q.minutos % 60)}` : "",
        estado: estadoDoPrograma(p, q, sala, agora),
      },
      // Sem hora vai para o fim do dia.
      ordem: q.minutos ?? 24 * 60,
    });
    porDia.set(q.chave, lista);
  }

  const dias: DiaCalendario[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(Date.UTC(ano, mes0, 1 - antes + i));
    const data = chaveUtc(d);
    dias.push({
      data,
      doMes: d.getUTCMonth() === mes0,
      hoje: data === hoje,
      programas: (porDia.get(data) ?? []).sort((a, b) => a.ordem - b.ordem).map((x) => x.p),
    });
  }
  return dias;
}
