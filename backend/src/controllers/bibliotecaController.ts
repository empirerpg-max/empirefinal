// Rotas da Biblioteca do Catálogo (Beta): GET /api/biblioteca, POST /api/biblioteca/salvar e /remover.
// O jogador é SEMPRE o da sessão (Bearer); nada do corpo ou da query diz de quem é a Biblioteca.
// Sem sessão → 401. "Vendo como" (admin) não grava: o app não chama o POST nesse caso (o token é o do
// jogador visto e o servidor não distingue; mesmo contrato de /api/beta/boas-vindas).
import { verifySessionToken, extractBearerToken } from "../services/sessionService";
import { getCatalogoDb } from "../services/catalogoDbService";
import {
  listarBiblioteca,
  salvarItem,
  removerItem,
  validarSalvar,
  validarRemover,
} from "../services/bibliotecaService";

const json = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const SEM_SESSAO = () => json({ success: false, error: "Entre na sua conta." }, 401);
const LIMITE_DIA = () =>
  json({ success: false, error: "Você chegou ao limite de alterações da Biblioteca por hoje. Tente de novo amanhã." }, 429);
const SEM_BANCO = () => json({ success: false, error: "Banco indisponível." }, 503);

async function lerCorpo(request: Request): Promise<unknown> {
  try {
    return JSON.parse(await request.text());
  } catch {
    return undefined;
  }
}

export async function listarBibliotecaController(request: Request): Promise<Response> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao?.id) return SEM_SESSAO();
  const db = getCatalogoDb();
  if (!db) return SEM_BANCO();
  try {
    return json({ success: true, data: await listarBiblioteca(db, sessao.id) });
  } catch (err) {
    console.warn("[listarBibliotecaController] Falhou:", err);
    return json({ success: false, error: "Falha ao ler a Biblioteca." }, 500);
  }
}

export async function salvarBibliotecaController(request: Request): Promise<Response> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao?.id) return SEM_SESSAO();
  const db = getCatalogoDb();
  if (!db) return SEM_BANCO();
  const entrada = validarSalvar(await lerCorpo(request));
  if (!entrada) return json({ success: false, error: "Item inválido." }, 400);
  try {
    const r = await salvarItem(db, sessao.id, entrada, Date.now());
    if (r === "cheia") return json({ success: false, error: "Biblioteca cheia" }, 409);
    if (r === "limite") return LIMITE_DIA();
    return json({ success: true });
  } catch (err) {
    console.warn("[salvarBibliotecaController] Falhou:", err);
    return json({ success: false, error: "Falha ao salvar." }, 500);
  }
}

export async function removerBibliotecaController(request: Request): Promise<Response> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao?.id) return SEM_SESSAO();
  const db = getCatalogoDb();
  if (!db) return SEM_BANCO();
  const entrada = validarRemover(await lerCorpo(request));
  if (!entrada) return json({ success: false, error: "Item inválido." }, 400);
  try {
    if ((await removerItem(db, sessao.id, entrada.tipo, entrada.ref)) === "limite") return LIMITE_DIA();
    return json({ success: true });
  } catch (err) {
    console.warn("[removerBibliotecaController] Falhou:", err);
    return json({ success: false, error: "Falha ao remover." }, 500);
  }
}
