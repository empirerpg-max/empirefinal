// Reconciliação planilha -> D1 da aba Musicas, sob demanda (o cron roda a mesma coisa).
// Ver backend/src/services/musicasReconciliacaoD1.ts.
//
// GET /api/empire-play/admin/reconciliar-musicas-d1              -> simulação (nada grava)
// GET /api/empire-play/admin/reconciliar-musicas-d1?confirmar=1  -> aplica
// GET ...&forcar=1                                               -> libera exclusão acima do teto
import { getCatalogoDb } from "../services/catalogoDbService";
import { reconciliarMusicasD1 } from "../services/musicasReconciliacaoD1";
import { registrarLogSistema } from "../services/logSistemaService";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
}

export async function adminReconciliarMusicasD1Controller(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const confirmar = url.searchParams.get("confirmar") === "1";
  const forcar = url.searchParams.get("forcar") === "1";
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "sem D1" }, 500);
  try {
    const r = await reconciliarMusicasD1(db, { confirmar, forcar });
    if (confirmar && (r.apagar.length || r.gravadas)) {
      await registrarLogSistema({
        categoria: r.erro ? "Falha de escrita" : "Ação concluída",
        oQueAconteceu: `Reconciliação D1 de músicas: ${r.gravadas} linha(s) diferentes gravadas (${r.inalteradas} já iguais, sem custo), ${r.bloqueado ? 0 : r.apagar.length} apagadas do D1 (${r.apagar.length} candidatas${r.bloqueado ? ', bloqueadas pelo teto' : ''}).`,
        onde: "adminReconciliarMusicasD1Controller",
        detalheTecnico: JSON.stringify(r).slice(0, 45000),
      }).catch(() => {});
    }
    return json({ success: !r.erro, simulacao: !confirmar, ...r });
  } catch (err) {
    return json({ success: false, error: (err as Error).message }, 500);
  }
}
