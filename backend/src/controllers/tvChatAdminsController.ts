// Quem é "equipe" no chat da Empire TV (fase 1d, Task 10).
import { ADMIN_TG_ID } from "../services/sessionService";
import {
  dedupeHeaders,
  googleSheetsService,
  normalizeComparison,
  normalizeHeader,
} from "../services/googleSheetsService";

// Ids dos admins (o id histórico + "tipo_de_perfil = Admin" na aba Usuários), para o chat do
// Beta pintar o nome de âmbar com o selo "equipe". Memória do isolate por 5 min: a planilha é
// lida no máximo uma vez a cada 5 min por isolate; falha de leitura guarda só o id histórico por 1 min.
const CACHE_ADMINS_MS = 5 * 60_000;
const ESPERA_FALHA_ADMINS_MS = 60_000;
let cacheAdmins: { ids: string[]; expira: number; parcial: boolean } | null = null;

/** Esvazia o cache (testes). */
export function _zerarCacheAdminsChat(): void {
  cacheAdmins = null;
}

/** Ids de admin da aba Usuários (colunas `id` e `tipo_de_perfil`), com o id histórico sempre incluído. */
export function idsDeAdmin(rows: string[][]): string[] {
  const ids = new Set<string>([ADMIN_TG_ID]);
  if (!rows || rows.length < 2) return [...ids];
  const headers = dedupeHeaders(
    "Usuários",
    rows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const iId = headers.indexOf("id");
  const iTipo = headers.indexOf("tipo_de_perfil");
  if (iId === -1 || iTipo === -1) return [...ids];
  for (const r of rows.slice(1)) {
    const id = String(r[iId] || "").trim();
    if (id && normalizeComparison(r[iTipo] || "") === normalizeComparison("Admin")) ids.add(id);
  }
  return [...ids];
}

/** GET /api/tv/chat/admins → { ok, ids, parcial } (`parcial`: a planilha falhou, só o id histórico; não guardar). */
export async function adminsDoChatController(): Promise<Response> {
  const agora = Date.now();
  if (!cacheAdmins || cacheAdmins.expira <= agora) {
    try {
      const rows = await googleSheetsService.usuarios.readValues("Usuários");
      cacheAdmins = {
        ids: idsDeAdmin(rows as string[][]),
        expira: agora + CACHE_ADMINS_MS,
        parcial: false,
      };
    } catch (e) {
      console.warn("[adminsDoChat] leitura da aba Usuários falhou:", e);
      cacheAdmins = { ids: [ADMIN_TG_ID], expira: agora + ESPERA_FALHA_ADMINS_MS, parcial: true };
    }
  }
  const { ids, parcial } = cacheAdmins;
  return new Response(JSON.stringify({ ok: true, ids, parcial }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": parcial ? "no-store" : "public, max-age=300",
    },
  });
}
