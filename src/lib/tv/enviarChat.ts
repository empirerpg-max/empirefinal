// Envio de mensagem do chat da Empire TV pelo servidor (POST /api/tv/chat/enviar).
// O navegador não grava mais direto no Supabase: o servidor exige a sessão e
// grava com `user_id` da sessão (selo "equipe" não imitável). Usado pelas duas
// versões do chat (anterior e Beta) e pelo aviso de chegada do Red Carpet.
import { authHeaders } from "@/lib/api";

export type PayloadEnviarChat = {
  text: string;
  user_name: string;
  user_photo?: string | null;
  reply_to?: { id: string; user: string; text: string } | null;
  /** Só admin: aviso de look publicado no Red Carpet (grava sem `user_id`). */
  tipo?: "rc_chegada";
};

export const ERRO_SESSAO_CHAT = "Entre de novo para comentar";

/** Erro de envio; `status` 401 = sessão vencida (a tela mostra "Entre de novo para comentar"). */
export class ErroEnviarChat extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

type Deps = { fetchImpl?: typeof fetch; cabecalhos?: () => Record<string, string>; avisar?: (msg: string) => void };

/**
 * Envia e devolve o id e a hora definitivos. Rejeita se não gravou (quem chama
 * tira a bolha otimista). 401 avisa "Entre de novo para comentar".
 */
export async function enviarMensagemChat(
  payload: PayloadEnviarChat,
  { fetchImpl = fetch, cabecalhos = authHeaders, avisar }: Deps = {},
): Promise<{ id: string; created_at: string }> {
  const res = await fetchImpl("/api/tv/chat/enviar", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...cabecalhos() },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; created_at?: string; erro?: string } | null;
  if (res.status === 401) {
    avisar?.(ERRO_SESSAO_CHAT);
    throw new ErroEnviarChat(ERRO_SESSAO_CHAT, 401);
  }
  if (!res.ok || !json?.ok || !json.id || !json.created_at) {
    throw new ErroEnviarChat(json?.erro || "Falha ao enviar mensagem.", res.status);
  }
  return { id: json.id, created_at: json.created_at };
}
