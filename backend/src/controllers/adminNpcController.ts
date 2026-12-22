// Rotas /api/admin/npc/* (parte B dos comentários de NPC). Só admin, pela sessão; os POSTs são ações da
// pessoa (a medição de uso vê só o caminho, nunca o conteúdo). Respostas: { ok, ... } ou { ok: false, erro }.
import { confirmarAdmin } from "../services/donoDaRequisicao";
import { verifySessionToken, extractBearerToken } from "../services/sessionService";
import { lerConfigNpc } from "../services/socialNpcDb";
import {
  ErroAdminNpc,
  ativarNpc,
  ativarTodosNpcs,
  carregarElenco,
  gerarLoteNpcs,
  gravarConfigNpc,
  listarDenuncias,
  historicoNpcDaSemana,
  memoriasDoNpc,
  apagarMemoriaNpc,
  listarNpcs,
  reprocessarItem,
  resumoDaFila,
  salvarNpc,
} from "../services/socialNpcAdmin";

type Corpo = Record<string, unknown>;

const json = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

/** Confere o admin e o método, lê o corpo do POST e transforma a recusa em resposta. */
function rota(a: { get?: () => Promise<Corpo>; post?: (corpo: Corpo) => Promise<Corpo> }) {
  return async (request: Request): Promise<Response> => {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao || !(await confirmarAdmin(request, sessao, false))) return json({ ok: false, erro: "Só o admin." }, 403);
    const acao = request.method === "GET" ? a.get : request.method === "POST" ? a.post : undefined;
    if (!acao) return json({ ok: false, erro: "Método não aceito." }, 405);
    let corpo: Corpo = {};
    if (request.method === "POST") {
      const o = await request.json().catch(() => null);
      if (!o || typeof o !== "object" || Array.isArray(o)) return json({ ok: false, erro: "Pedido inválido." }, 400);
      corpo = o as Corpo;
    }
    try {
      return json({ ok: true, ...(await acao(corpo)) });
    } catch (err) {
      if (err instanceof ErroAdminNpc) return json({ ok: false, erro: err.message }, err.status);
      console.error("[adminNpc] Falhou:", err instanceof Error ? err.message : err);
      return json({ ok: false, erro: "Algo deu errado. Tente de novo." }, 500);
    }
  };
}

export const adminNpcElencoController = rota({
  get: async () => ({ npcs: await listarNpcs() }),
  post: async (c) => {
    if (c.acao === "salvar") return { id: await salvarNpc(c.npc) };
    if (c.acao === "ativar") {
      await ativarNpc(c.id, c.ativo);
      return {};
    }
    if (c.acao === "ativar-todos") return ativarTodosNpcs();
    if (c.acao === "gerar") return gerarLoteNpcs();
    if (c.acao === "carregar-elenco") return carregarElenco(Date.now());
    if (c.acao === "memorias") return { memorias: await memoriasDoNpc(c.id) };
    if (c.acao === "apagar-memoria") {
      await apagarMemoriaNpc(c.id, c.artista);
      return {};
    }
    throw new ErroAdminNpc("Ação desconhecida.");
  },
});

export const adminNpcFilaController = rota({ get: () => resumoDaFila() });

export const adminNpcReprocessarController = rota({
  post: async (c) => {
    await reprocessarItem(c.id);
    return {};
  },
});

export const adminNpcDenunciasController = rota({ get: async () => ({ denuncias: await listarDenuncias() }) });

export const adminNpcHistoricoController = rota({ post: async (c) => historicoNpcDaSemana(c.de) });

export const adminNpcConfigController = rota({
  get: async () => ({ config: await lerConfigNpc() }),
  post: async (c) => ({ config: await gravarConfigNpc(c) }),
});
