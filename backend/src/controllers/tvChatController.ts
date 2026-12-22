// Envio de mensagens do chat da Empire TV pelo servidor (fase 1d.2, Task 5).
// O navegador não grava mais direto em `tv_chat_messages`: o servidor exige a
// sessão e grava com a chave de serviço, sempre com `user_id = sessao.id`
// (qualquer `user_id` do corpo é ignorado). Assim o selo "equipe" (papel pelo
// `user_id` do admin) não pode ser imitado por quem manda o POST na mão.
import { extractBearerToken, verifySessionToken } from "../services/sessionService";
import { inserirMensagemChatTv } from "../services/chatTvInsert";
import { CHAVE_CHAT_SALA } from "../services/tvSalaFixa";
import { ENQRES_PREFIX_CHAT, ENQ_PREFIX_CHAT, RC_ARRIVAL_PREFIX } from "../../../src/lib/tv/chatTexto";

const TEXTO_MAX = 500;
const NOME_MAX = 60;
const FOTO_MAX = 500;
const CITACAO_TEXTO_MAX = 80;

const json = (corpo: unknown, status: number) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const ehTextoDeBot = (t: string) => [RC_ARRIVAL_PREFIX, ENQ_PREFIX_CHAT, ENQRES_PREFIX_CHAT].some((p) => t.startsWith(p));

/** `reply_to` só com a forma que o chat usa ({ id, user, text }); qualquer outra coisa vira null. */
function citacaoValida(v: unknown): { id: string; user: string; text: string } | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  return {
    id: o.id.slice(0, 80),
    user: typeof o.user === "string" ? o.user.slice(0, NOME_MAX) : "",
    text: typeof o.text === "string" ? o.text.slice(0, CITACAO_TEXTO_MAX) : "",
  };
}

/**
 * POST /api/tv/chat/enviar
 * `{ text, reply_to?, user_name, user_photo? }` → `{ ok: true, id, created_at }`.
 * - sem sessão: 401; texto vazio ou > 500, nome > 60: 400;
 * - não existe mais `tipo` (o aviso de chegada do Red Carpet é gravado pelo servidor em
 *   `createRedCarpetPostController`, sem passar por aqui): qualquer `tipo` → 400;
 * - mensagem comum não pode começar com os marcadores do bot (`RC_ARRIVAL::`, `ENQ::`, `ENQRES::`).
 */
export async function enviarMensagemChatController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre de novo para comentar." }, 401);
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    const text = typeof b.text === "string" ? b.text : "";
    if (!text.trim()) return json({ ok: false, erro: "Escreva uma mensagem." }, 400);
    if (text.length > TEXTO_MAX) return json({ ok: false, erro: `A mensagem passa de ${TEXTO_MAX} caracteres.` }, 400);
    const nomeCorpo = typeof b.user_name === "string" ? b.user_name.trim() : "";
    if (nomeCorpo.length > NOME_MAX) return json({ ok: false, erro: "Nome grande demais." }, 400);
    const userName = nomeCorpo || String(sessao.usuario || "").slice(0, NOME_MAX);
    const foto = typeof b.user_photo === "string" && /^https?:\/\//i.test(b.user_photo) ? b.user_photo.slice(0, FOTO_MAX) : null;

    if (b.tipo !== undefined && b.tipo !== null) return json({ ok: false, erro: "Tipo inválido." }, 400);
    if (ehTextoDeBot(text)) return json({ ok: false, erro: "Mensagem não permitida." }, 400);
    if (!userName) return json({ ok: false, erro: "Nome obrigatório." }, 400);

    const r = await inserirMensagemChatTv(
      {
        programa_id: CHAVE_CHAT_SALA,
        user_name: userName,
        user_id: String(sessao.id).trim(),
        user_photo: foto,
        text,
        reply_to: citacaoValida(b.reply_to),
      },
      { devolverLinha: true },
    );
    if (!r.ok && r.motivo === "sem_credenciais") return json({ ok: false, erro: "Chat indisponível." }, 503);
    if (!r.ok) {
      console.warn("[tvChat] Supabase recusou a mensagem:", r.status);
      return json({ ok: false, erro: "Não foi possível enviar agora." }, 502);
    }
    const linha = r.linhas[0];
    if (!linha?.id || !linha.created_at) return json({ ok: false, erro: "Resposta inesperada do chat." }, 502);
    return json({ ok: true, id: linha.id, created_at: linha.created_at }, 200);
  } catch (e) {
    console.error("[enviarMensagemChatController]", e);
    return json({ ok: false, erro: "Erro ao enviar a mensagem." }, 500);
  }
}
