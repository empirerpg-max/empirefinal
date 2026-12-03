import { getSupabaseCreds } from "./supabaseCreds";

const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
const CRON_A_CADA_10_MIN = "*/10 * * * *";
const BRASILIA_UTC_OFFSET_H = -3; // sem horário de verão

// Apaga do Supabase as mensagens do chat da sala com mais de 7 dias.
// Seguro para a participação: ela conta o chat dentro da janela de cada
// transmissão logo depois que termina, muito antes de 7 dias. Só mexe em
// tv_chat_messages (Red Carpet e enquetes não são tocados).
export async function limparChatAntigo(
  agoraMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number }> {
  const { url, key } = getSupabaseCreds();
  if (!url || !key) return { ok: false, status: 0 };
  const corte = new Date(agoraMs - SETE_DIAS_MS).toISOString();
  const res = await fetchImpl(`${url}/rest/v1/tv_chat_messages?created_at=lt.${corte}`, {
    method: "DELETE",
    headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "return=minimal" },
  });
  return { ok: res.ok, status: res.status };
}

// Uma vez por dia: no cron de 10 min, entre 03:00 e 03:09 de Brasília.
export function deveLimparAgora(cron: string | undefined, agoraMs: number): boolean {
  if (cron !== CRON_A_CADA_10_MIN) return false;
  const d = new Date(agoraMs + BRASILIA_UTC_OFFSET_H * 3600_000);
  return d.getUTCHours() === 3 && d.getUTCMinutes() < 10;
}
