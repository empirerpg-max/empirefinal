// Semana Empire: quarta 00:00 até a quarta seguinte 00:00 (Brasília, UTC-3).
// Sem DOM: usada no front (cronômetro) e no back (marketController).
const BRT = 3 * 60 * 60 * 1000;
const DIA = 24 * 60 * 60 * 1000;

export const TEXTO_FECHA_SEMANA = "fecha terça 23:59";

export function limitesSemana(agoraMs: number): { inicioMs: number; fimMs: number } {
  const a = new Date(agoraMs - BRT);
  const desdeQuarta = (a.getUTCDay() - 3 + 7) % 7;
  const inicio = new Date(a);
  inicio.setUTCHours(0, 0, 0, 0);
  inicio.setUTCDate(a.getUTCDate() - desdeQuarta);
  const fim = new Date(inicio);
  fim.setUTCDate(inicio.getUTCDate() + 7);
  return { inicioMs: inicio.getTime() + BRT, fimMs: fim.getTime() + BRT };
}

const dois = (n: number) => String(n).padStart(2, "0");

/** "AAAA-MM-DD" da quarta que abre a semana vigente. */
export function semanaIso(agoraMs: number): string {
  const d = new Date(limitesSemana(agoraMs).inicioMs - BRT);
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
}

/** "Semana 25/11 – 01/12" (quarta a terça). */
export function rotuloSemana(agoraMs: number): string {
  const { inicioMs, fimMs } = limitesSemana(agoraMs);
  const dm = (ms: number) => {
    const d = new Date(ms - BRT);
    return `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}`;
  };
  return `Semana ${dm(inicioMs)} – ${dm(fimMs - 1)}`;
}

export function faltaSemana(agoraMs: number): { texto: string; urgente: boolean } {
  const r = Math.max(0, limitesSemana(agoraMs).fimMs - agoraMs);
  const d = Math.floor(r / DIA);
  const h = Math.floor((r % DIA) / 36e5);
  const m = Math.floor((r % 36e5) / 6e4);
  const s = Math.floor((r % 6e4) / 1e3);
  return {
    texto: d > 0 ? `${d}d ${dois(h)}h ${dois(m)}min` : `${dois(h)}:${dois(m)}:${dois(s)}`,
    urgente: r < DIA,
  };
}
