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
