// ÚNICO ponto do servidor que insere em `tv_chat_messages` (Supabase REST, chave de serviço).
// Confere as chaves do objeto contra as colunas da tabela ANTES de enviar — assim uma coluna
// que não existe (ex.: `user` em vez de `user_name`) ou sem `user_name` falha alto, em vez de o
// PostgREST recusar e o chamador só registrar um aviso (foi o I1 da revisão da fase 1d.2).
// `scripts/chat-tv-colunas.test.ts` compara estas listas com `src/integrations/supabase/types.ts`.
import type { Database } from "../../../src/integrations/supabase/types";
import { escolherCredsChat, getSupabaseCreds, getSupabaseCredsPublicas } from "./supabaseCreds";

export type LinhaChatTv = Database["public"]["Tables"]["tv_chat_messages"]["Insert"];

/** Colunas de INSERT de `tv_chat_messages` (espelho de types.ts; o teste confere). */
export const COLUNAS_CHAT_TV = {
  obrigatorias: ["programa_id", "text", "user_name"],
  opcionais: ["created_at", "id", "reply_to", "user_id", "user_photo"],
} as const;

/** Mensagem do erro, ou null se a linha está de acordo com a tabela. */
export function erroDeLinhaChatTv(linha: Record<string, unknown>): string | null {
  const validas = new Set<string>([...COLUNAS_CHAT_TV.obrigatorias, ...COLUNAS_CHAT_TV.opcionais]);
  const estranhas = Object.keys(linha).filter((k) => !validas.has(k));
  if (estranhas.length) return `coluna inexistente em tv_chat_messages: ${estranhas.join(", ")}`;
  for (const c of COLUNAS_CHAT_TV.obrigatorias) {
    const v = linha[c];
    if (typeof v !== "string" || !v.trim()) return `coluna obrigatória ausente em tv_chat_messages: ${c}`;
  }
  return null;
}

export type ResultadoInsercaoChatTv =
  | { ok: true; status: number; linhas: Array<{ id?: string; created_at?: string }> }
  | { ok: false; status: number; motivo: "sem_credenciais" | "recusado" };

/**
 * Insere uma mensagem. `devolverLinha` pede id e created_at de volta (a rota de envio do app usa).
 * Lança se a linha não bate com as colunas da tabela (erro de programação, não de rede).
 */
export async function inserirMensagemChatTv(
  linha: LinhaChatTv,
  { devolverLinha = false }: { devolverLinha?: boolean } = {},
): Promise<ResultadoInsercaoChatTv> {
  const erro = erroDeLinhaChatTv(linha as Record<string, unknown>);
  if (erro) throw new Error(erro);
  const { url, key } = escolherCredsChat(getSupabaseCreds(), getSupabaseCredsPublicas());
  if (!url || !key) return { ok: false, status: 503, motivo: "sem_credenciais" };
  const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/tv_chat_messages${devolverLinha ? "?select=id,created_at" : ""}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: devolverLinha ? "return=representation" : "return=minimal",
    },
    body: JSON.stringify(linha),
  });
  if (!res.ok) return { ok: false, status: res.status, motivo: "recusado" };
  if (!devolverLinha) return { ok: true, status: res.status, linhas: [] };
  const linhas = (await res.json().catch(() => [])) as Array<{ id?: string; created_at?: string }>;
  return { ok: true, status: res.status, linhas: Array.isArray(linhas) ? linhas : [] };
}
