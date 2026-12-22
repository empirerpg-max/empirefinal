// Prazo para trocar o título de uma música (pedido do dono, 20/12/2026): só na
// PRIMEIRA SEMANA do lançamento — o dia do lançamento e os 6 seguintes, no
// horário de Brasília (UTC-3, como em semana.ts). Depois disso o título fica.
// Sem DOM: usada na tela (EditorCampos) e no servidor (editController), que é
// quem de fato barra — a tela só avisa antes.
const BRT = 3 * 60 * 60 * 1000;
const DIA = 24 * 60 * 60 * 1000;

export const DIAS_PARA_TROCAR_TITULO = 7;

/** "DD/MM/AAAA" → dia em ms (meia-noite UTC daquela data); null se não for uma data. */
function diaDaDataBr(dataBr: string | null | undefined): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec((dataBr ?? "").trim());
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(a, mes - 1, d);
  const x = new Date(ms);
  return x.getUTCFullYear() === a && x.getUTCMonth() === mes - 1 && x.getUTCDate() === d ? ms : null;
}

/** Hoje em Brasília, como meia-noite UTC do dia. */
function hojeBrasilia(agoraMs: number): number {
  const a = new Date(agoraMs - BRT);
  return Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
}

/**
 * Pode trocar o título? Sim do dia do lançamento até 6 dias depois. Sem data
 * legível (linha antiga, faixa ainda sem data) não há como medir a semana: não
 * bloqueia. Data no futuro (lançamento agendado) também pode.
 */
export function podeTrocarTitulo(dataLancamentoBr: string | null | undefined, agoraMs: number = Date.now()): boolean {
  const dia = diaDaDataBr(dataLancamentoBr);
  if (dia === null) return true;
  return (hojeBrasilia(agoraMs) - dia) / DIA < DIAS_PARA_TROCAR_TITULO;
}

/** Último dia em que ainda dá para trocar, "DD/MM" (null sem data legível). */
export function ultimoDiaParaTrocarTitulo(dataLancamentoBr: string | null | undefined): string | null {
  const dia = diaDaDataBr(dataLancamentoBr);
  if (dia === null) return null;
  const u = new Date(dia + (DIAS_PARA_TROCAR_TITULO - 1) * DIA);
  return `${String(u.getUTCDate()).padStart(2, "0")}/${String(u.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Texto do aviso/recusa quando o prazo já passou. */
export function textoPrazoTituloEncerrado(dataLancamentoBr: string | null | undefined): string {
  const ultimo = ultimoDiaParaTrocarTitulo(dataLancamentoBr);
  return `O título só pode ser trocado na primeira semana do lançamento${ultimo ? ` (foi até ${ultimo})` : ""}.`;
}
