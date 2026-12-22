// Admin: pendências da linha extra de álbum em REGISTRO (ver
// services/registroAlbumFaixas.ts). GET lista; POST { id, acao: "reenviar" |
// "descartar" }. Só admin.
import { requestProvesAdmin } from "../services/sessionService";
import {
  estadoFilaSemanal,
  gravarRetroativo,
  listarPendencias,
  previaRetroativo,
  reenviarPendencia,
  removerPendencia,
} from "../services/registroAlbumFaixas";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function registroAlbumFaixasAdminController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request)))
    return json({ success: false, error: "Só admin." }, 403);
  if (request.method === "GET") {
    const [pendencias, retroativo, fila] = await Promise.all([
      listarPendencias(),
      previaRetroativo().catch(() => []),
      estadoFilaSemanal().catch(() => []),
    ]);
    return json({ success: true, pendencias, retroativo, fila });
  }
  if (request.method !== "POST") return json({ success: false, error: "Use GET ou POST." }, 405);

  const body = (await request.json().catch(() => null)) as { id?: string; acao?: string } | null;
  if (body?.acao === "retroativo") return json({ success: true, ...(await gravarRetroativo()) });
  const id = String(body?.id || "").trim();
  if (!id) return json({ success: false, error: "Faltou o id." }, 400);
  if (body?.acao === "descartar") {
    await removerPendencia(id);
    return json({ success: true });
  }
  if (body?.acao === "reenviar") {
    const ok = await reenviarPendencia(id);
    return ok
      ? json({ success: true })
      : json({ success: false, error: "Não consegui gravar em REGISTRO. Tente de novo." }, 500);
  }
  return json({ success: false, error: "Ação inválida." }, 400);
}
