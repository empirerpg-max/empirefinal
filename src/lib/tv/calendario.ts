// Calendário da aba Empire TV do Beta (fase 1d, G6) — só para visualizar.
//
// Mês inteiro em semanas que começam no domingo (35 ou 42 quadrados), a partir
// da grade da Agenda_TV (sem limite de dias: o que estiver na planilha aparece).
// Cada dia lista "hora · nome" com o estado: "ao-vivo" (o programa que a sala
// fixa diz estar no ar, ou o que a grade marca ao vivo), "passou" (finalizado
// ou já terminou) ou "vem". Datas da Agenda na hora do aparelho, como o resto
// da tela da TV (`parseProgramDate` em tv.tsx). Data inválida é ignorada.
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

/** AAAA-MM-DD do dia (hora do aparelho). */
export function chaveDoDia(d: Date): string {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** "Dezembro de 2026". */
export function nomeDoMes(ano: number, mes0: number): string {
  return `${MESES[mes0]} de ${ano}`;
}

/** Mês anterior/seguinte (atravessa o ano). */
export function mudarMes(ano: number, mes0: number, delta: number): { ano: number; mes0: number } {
  const d = new Date(ano, mes0 + delta, 1);
  return { ano: d.getFullYear(), mes0: d.getMonth() };
}

/** Data e hora de um programa da Agenda; null se a data for inválida. `temHora` = a hora veio certa. */
function quandoDoPrograma(p: ProgramaTV): { inicio: Date; temHora: boolean } | null {
  const m = (p.data || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const base = new Date(ano, mes - 1, dia);
  // 31/02 vira 03/03 no Date: confere que o dia existe.
  if (base.getFullYear() !== ano || base.getMonth() !== mes - 1 || base.getDate() !== dia) return null;
  const hm = (p.horario || "").trim();
  if (!hm) return { inicio: base, temHora: false };
  const h = hm.match(/^(\d{1,2}):(\d{2})$/);
  if (!h || Number(h[1]) > 23 || Number(h[2]) > 59) return null;
  return { inicio: new Date(ano, mes - 1, dia, Number(h[1]), Number(h[2])), temHora: true };
}

function estadoDoPrograma(p: ProgramaTV, inicio: Date, temHora: boolean, sala: SalaAtual | null, agora: Date): EstadoPrograma {
  if ((sala?.aoVivo && sala.programaId === String(p.id)) || p.ao_vivo) return "ao-vivo";
  if (p.finalizado) return "passou";
  // Sem hora: passou quando o dia acabou.
  const fim = temHora
    ? inicio.getTime() + (p.duracao_min && p.duracao_min > 0 ? p.duracao_min : DURACAO_PADRAO_MIN) * 60_000
    : new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 1).getTime();
  return fim <= agora.getTime() ? "passou" : "vem";
}

/**
 * Os dias do mês `mes0` (0 = janeiro) de `ano`, em semanas que começam no
 * domingo: os dias do mês anterior/seguinte completam a 1ª e a última semana
 * (35 ou 42 quadrados). Cada dia traz os programas dele em ordem de horário.
 */
export function montarMes(ano: number, mes0: number, programas: ProgramaTV[], sala: SalaAtual | null, agora: Date): DiaCalendario[] {
  const primeiro = new Date(ano, mes0, 1);
  const diasNoMes = new Date(ano, mes0 + 1, 0).getDate();
  const antes = primeiro.getDay();
  const total = antes + diasNoMes <= 35 ? 35 : 42;
  const hoje = chaveDoDia(agora);

  const porDia = new Map<string, { p: ProgramaDoDia; ordem: number }[]>();
  for (const p of programas) {
    const q = quandoDoPrograma(p);
    if (!q) continue;
    const chave = chaveDoDia(q.inicio);
    const lista = porDia.get(chave) ?? [];
    lista.push({
      p: {
        id: String(p.id),
        titulo: p.titulo,
        horario: q.temHora ? `${dois(q.inicio.getHours())}:${dois(q.inicio.getMinutes())}` : "",
        estado: estadoDoPrograma(p, q.inicio, q.temHora, sala, agora),
      },
      // Sem hora vai para o fim do dia.
      ordem: q.temHora ? q.inicio.getHours() * 60 + q.inicio.getMinutes() : 24 * 60,
    });
    porDia.set(chave, lista);
  }

  const dias: DiaCalendario[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(ano, mes0, 1 - antes + i);
    const data = chaveDoDia(d);
    dias.push({
      data,
      doMes: d.getMonth() === mes0,
      hoje: data === hoje,
      programas: (porDia.get(data) ?? []).sort((a, b) => a.ordem - b.ordem).map((x) => x.p),
    });
  }
  return dias;
}
