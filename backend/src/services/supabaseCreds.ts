// Credenciais do Supabase no servidor (Workers: injetadas em globalThis;
// Node/bun: process.env). Compartilhado pela TV e pela limpeza do chat.
export function getSupabaseCreds(): { url: string; key: string } {
  const url =
    (typeof process !== "undefined" && process.env?.SUPABASE_URL) ||
    (globalThis as any).__SUPABASE_URL__ ||
    "";
  const key =
    (typeof process !== "undefined" && process.env?.SUPABASE_SERVICE_ROLE_KEY) ||
    (globalThis as any).__SUPABASE_SERVICE_ROLE_KEY__ ||
    "";
  return { url, key };
}

type Creds = { url: string; key: string };

/**
 * Credenciais PÚBLICAS do app (as mesmas que o navegador já usa: URL do projeto e
 * chave anon/publishable, embutidas no build a partir do `.env`). Não são segredo.
 */
export function getSupabaseCredsPublicas(): Creds {
  const env = (typeof import.meta !== "undefined" ? (import.meta as any).env : undefined) || {};
  const proc = typeof process !== "undefined" ? process.env || {} : {};
  return {
    url: env.VITE_SUPABASE_URL || proc.VITE_SUPABASE_URL || proc.SUPABASE_URL || "",
    key:
      env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      env.VITE_SUPABASE_ANON_KEY ||
      proc.VITE_SUPABASE_PUBLISHABLE_KEY ||
      proc.SUPABASE_PUBLISHABLE_KEY ||
      proc.VITE_SUPABASE_ANON_KEY ||
      "",
  };
}

/**
 * Chat da TV: usa a chave de serviço quando o Worker tem `SUPABASE_SERVICE_ROLE_KEY`;
 * sem ela, cai para a chave pública (grava pela política pública de INSERT, como antes da
 * 1d.2). O selo "equipe" só fica imune a imitação quando a chave de serviço estiver no
 * Worker E o SQL `20261204_tv_chat_insercao_servidor.sql` tiver rodado — rodar o SQL sem a
 * chave derruba o chat (ver manual §6.1).
 */
export function escolherCredsChat(servico: Creds, publica: Creds): Creds & { modo: "servico" | "publica" } {
  if (servico.url && servico.key) return { ...servico, modo: "servico" };
  return { url: servico.url || publica.url, key: publica.key, modo: "publica" };
}
