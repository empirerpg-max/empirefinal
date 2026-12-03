import type { ProgramaTV } from "@/lib/api";

const dois = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const mesmoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Quando o programa passa, no formato do protótipo (folha Sobre: "Hoje · 20:00
 * às 22:00"): "Hoje · hh:mm", "Amanhã · hh:mm" ou "dd/mm · hh:mm"; "às hh:mm"
 * só quando o fim é conhecido (`duracao_min`). Sem data reconhecível: "".
 */
export function quandoPrograma(
  p: Pick<ProgramaTV, "data" | "horario" | "data_inicio" | "duracao_min">,
  agora: Date = new Date(),
): string {
  const s = (p.data_inicio || `${p.data || ""} ${p.horario || ""}`).trim();
  const m = s.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return "";
  const inicio = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]));
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  const dia = mesmoDia(inicio, agora) ? "Hoje" : mesmoDia(inicio, amanha) ? "Amanhã" : `${m[1]}/${m[2]}`;
  const fim = p.duracao_min && p.duracao_min > 0 ? new Date(inicio.getTime() + p.duracao_min * 60_000) : null;
  return `${dia} · ${hhmm(inicio)}${fim ? ` às ${hhmm(fim)}` : ""}`;
}
