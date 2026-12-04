// Sininho "Lembrar" da Empire TV (fase 1d, G7): textos e contas puras do cliente.
// O servidor decide o início do programa (grade); aqui só rótulos.

/** Antecedências da folha, na ordem do protótipo; `min` vai ao servidor (backend/src/services/tvLembretes.ts). */
export const OPCOES_LEMBRETE_TV = [
  { min: 0, rotulo: "Quando começar" },
  { min: 10, rotulo: "10 minutos antes" },
  { min: 30, rotulo: "30 minutos antes" },
  { min: 60, rotulo: "1 hora antes" },
  { min: 1440, rotulo: "1 dia antes" },
] as const;

export function rotuloLembrete(min: number): string {
  return OPCOES_LEMBRETE_TV.find((o) => o.min === min)?.rotulo ?? "";
}

/** Toast do protótipo: "Combinado: aviso 30 minutos antes" / "Lembrete removido". */
export function textoToastLembrete(min: number | null): string {
  return min == null ? "Lembrete removido" : `Combinado: aviso ${rotuloLembrete(min).toLowerCase()}`;
}

/**
 * Linha de apoio da folha e dos Próximos eventos: "Empire TV · hoje 20:00" (ou
 * "· 05/12 20:00"). "Hoje" pelo dia de Brasília (UTC−3) de `agoraMs`; a data vem
 * "DD/MM/AAAA" da planilha.
 */
export function quandoPrograma(data: string | undefined, horario: string | undefined, agoraMs: number): string {
  const brt = new Date(agoraMs - 3 * 3600 * 1000);
  const hoje = `${String(brt.getUTCDate()).padStart(2, "0")}/${String(brt.getUTCMonth() + 1).padStart(2, "0")}`;
  const ddmm = (data ?? "").match(/^(\d{1,2})\/(\d{1,2})/);
  const dia = ddmm ? `${ddmm[1].padStart(2, "0")}/${ddmm[2].padStart(2, "0")}` : "";
  const quando = [dia === hoje ? "hoje" : dia, horario].filter(Boolean).join(" ");
  return quando ? `Empire TV · ${quando}` : "Empire TV";
}

/** Início na grade (Brasília, UTC−3, sem horário de verão), igual ao servidor; `null` se Data/Horario não valem. */
export function inicioDoPrograma(data: string | undefined, horario: string | undefined): number | null {
  const d = (data ?? "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = (horario ?? "").match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !h) return null;
  return Date.UTC(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(h[1]) + 3, Number(h[2]));
}

/** Só faz sentido lembrar de programa que ainda não começou (o que já começou é "Ao vivo", sem sino). */
export function podeLembrar(data: string | undefined, horario: string | undefined, agoraMs: number): boolean {
  const ini = inicioDoPrograma(data, horario);
  return ini != null && ini > agoraMs;
}

/**
 * Programa do lembrete: vários segmentos com o mesmo id valem como UM programa, que começa no
 * segmento mais cedo (Data/Horario válidos). Mesma regra do servidor (`inicioDosProgramas` em
 * backend/src/services/tvGrade.ts); devolve essa linha, ou `null` se nenhuma tem início válido.
 */
export function linhaDoLembrete<T extends { id: string | number; data?: string; horario?: string }>(programas: T[], id: string): T | null {
  let melhor: T | null = null;
  let melhorMs = Infinity;
  for (const p of programas) {
    if (String(p.id) !== id) continue;
    const ms = inicioDoPrograma(p.data, p.horario);
    if (ms != null && ms < melhorMs) {
      melhor = p;
      melhorMs = ms;
    }
  }
  return melhor;
}

/** O sino aparece só se o programa (pelo segmento mais cedo) ainda não começou. */
export function programaLembravel<T extends { id: string | number; data?: string; horario?: string }>(programas: T[], id: string, agoraMs: number): T | null {
  const p = linhaDoLembrete(programas, id);
  return p && podeLembrar(p.data, p.horario, agoraMs) ? p : null;
}
