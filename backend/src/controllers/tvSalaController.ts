// Reações do chat da Empire TV: tirar a reação pelo servidor.
// Pôr = insert direto no Supabase (cliente); tirar exige saber quem é a pessoa,
// então o servidor pega o user_id da SESSÃO e apaga com a service role.
import { extractBearerToken, verifySessionToken } from "../services/sessionService";
import { getSupabaseCreds } from "../services/supabaseCreds";

const EMOJIS = ["❤️", "🔥", "😂", "😱", "👏", "🖤"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (corpo: unknown, status: number) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

/** POST /api/tv/reacoes/tirar  body: { mensagem_id, emoji } */
export async function tirarReacaoController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre na sua conta." }, 401);
    const body = (await request.json().catch(() => ({}))) as { mensagem_id?: unknown; emoji?: unknown };
    const mensagemId = typeof body.mensagem_id === "string" ? body.mensagem_id.trim() : "";
    const emoji = typeof body.emoji === "string" ? body.emoji : "";
    if (!UUID.test(mensagemId)) return json({ ok: false, erro: "mensagem_id inválido." }, 400);
    if (!EMOJIS.includes(emoji)) return json({ ok: false, erro: "emoji inválido." }, 400);
    const { url, key } = getSupabaseCreds();
    if (!url || !key) return json({ ok: false, erro: "Supabase indisponível." }, 503);
    const alvo =
      `${url.replace(/\/$/, "")}/rest/v1/tv_chat_reacoes` +
      `?mensagem_id=eq.${encodeURIComponent(mensagemId)}` +
      `&user_id=eq.${encodeURIComponent(String(sessao.id))}` +
      `&emoji=eq.${encodeURIComponent(emoji)}`;
    const res = await fetch(alvo, {
      method: "DELETE",
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "return=minimal" },
    });
    if (!res.ok) return json({ ok: false, erro: "Não foi possível tirar a reação." }, 502);
    return json({ ok: true }, 200);
  } catch (e) {
    console.error("[tirarReacaoController]", e);
    return json({ ok: false, erro: "Erro ao tirar a reação." }, 500);
  }
}
