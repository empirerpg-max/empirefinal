// Semana Empire: quarta 00:00 até terça 23:59:59, horário de Brasília
// (UTC-3 fixo). Mesma regra de limitesSemanaAtual() no backend
// (marketController.ts), mas em milissegundos reais.
const BRT_MS = 3 * 3600e3;
const DIA_MS = 24 * 3600e3;

export function limitesSemanaEmpire(agoraMs: number): { inicioMs: number; fimMs: number } {
  const brt = new Date(agoraMs - BRT_MS); // campos UTC = relógio de Brasília
  const diasDesdeQuarta = (brt.getUTCDay() - 3 + 7) % 7;
  const meiaNoiteBrt = Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate());
  const inicioMs = meiaNoiteBrt - diasDesdeQuarta * DIA_MS + BRT_MS;
  return { inicioMs, fimMs: inicioMs + 7 * DIA_MS };
}

const dm = (ms: number) => {
  const d = new Date(ms - BRT_MS);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export function rotuloSemana(agoraMs: number): string {
  const { inicioMs, fimMs } = limitesSemanaEmpire(agoraMs);
  return `Semana ${dm(inicioMs)} – ${dm(fimMs - 1)}`;
}

export function textoFechaEm(restanteMs: number): { texto: string; urgente: boolean } {
  const s = Math.max(0, Math.floor(restanteMs / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  if (s > 24 * 3600) {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return { texto: `${d}d ${p(h)}h ${p(m)}min`, urgente: false };
  }
  const h = Math.floor(s / 3600);
  return { texto: `${p(h)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`, urgente: true };
}

let diferencaMs = 0;

export function ajustarRelogio(dateHeader: string | null, agoraLocalMs: number): void {
  if (!dateHeader) return;
  const servidor = Date.parse(dateHeader);
  if (!Number.isFinite(servidor)) return;
  diferencaMs = servidor - agoraLocalMs;
}

export function agoraCorrigido(): number {
  return Date.now() + diferencaMs;
}
