// Quem é o dono de uma requisição: SEMPRE o id da sessão (token Bearer), nunca
// um `tgId` de corpo/URL sozinho. O `tgId` pedido só vale se for o da sessão
// ou se a sessão for de admin (ex.: "Ver como" outro jogador).
import { verifySessionToken, extractBearerToken, requestProvesAdminOuFalha, ADMIN_TG_ID } from "./sessionService";

/** Confirmação "é admin pela planilha" por id de sessão (por isolate), 10 min. */
const CACHE_ADMIN_MS = 10 * 60 * 1000;
const ESPERA_APOS_FALHA_MS = 60 * 1000;
const cacheAdmin = new Map<string, { admin: boolean; em: number }>();

/** Zera o cache de admin (testes). */
export function _zerarCacheAdmin(): void {
  cacheAdmin.clear();
}

/**
 * Admin = id antigo (ADMIN_TG_ID) ou "Tipo de Perfil = Admin" na planilha. O token não carrega o
 * tipo de perfil, então o Beta manda a dica `X-Empire-Admin: 1` e só então o servidor confirma na
 * planilha (cacheado 10 min); `exigeDica = false` confirma sem a dica (também com cache).
 */
export async function confirmarAdmin(request: Request, sessao: { id: string }, exigeDica = true): Promise<boolean> {
  const id = sessao.id.trim();
  if (id === ADMIN_TG_ID) return true;
  if (exigeDica && request.headers.get("X-Empire-Admin") !== "1") return false;
  const agora = Date.now();
  const guardado = cacheAdmin.get(id);
  if (guardado && agora - guardado.em < CACHE_ADMIN_MS) return guardado.admin;
  try {
    const admin = await requestProvesAdminOuFalha(request);
    cacheAdmin.set(id, { admin, em: agora });
    return admin;
  } catch {
    // Leitura falhou (cota do Google, demora): não guarda "não é admin" por 10 min. Responde
    // não-admin agora e só tenta ler de novo daqui a 1 min, para não insistir na planilha.
    cacheAdmin.set(id, { admin: false, em: agora - CACHE_ADMIN_MS + ESPERA_APOS_FALHA_MS });
    return false;
  }
}

/**
 * - sem sessão válida → 401;
 * - `tgIdPedido` vazio ou igual ao da sessão → ok, com o id da sessão;
 * - `tgIdPedido` de outra pessoa → ok só se a sessão for de admin; senão 403.
 */
export async function donoDaRequisicao(
  request: Request,
  tgIdPedido: string | null,
): Promise<{ ok: true; tgId: string } | { ok: false; status: 401 | 403 }> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao) return { ok: false, status: 401 };
  const meu = sessao.id.trim();
  const pedido = (tgIdPedido ?? "").trim();
  if (!pedido || pedido === meu) return { ok: true, tgId: meu };
  // Sem exigir a dica: a tela de notificações usa `fetch` simples (sem X-Empire-Admin) e só
  // chega aqui quem pede o id de outro; a planilha é lida no máximo 1 vez por 10 min por admin.
  if (await confirmarAdmin(request, sessao, false)) return { ok: true, tgId: pedido };
  return { ok: false, status: 403 };
}
