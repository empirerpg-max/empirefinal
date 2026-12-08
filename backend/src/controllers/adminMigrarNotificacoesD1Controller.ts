// Carga única da aba `Notificacoes` para o D1 e virada da leitura do sino
// (fase D, Task 2, achado A1 — plano
// docs/superpowers/plans/2026-12-08-fase-d-desempenho.md).
//
// POST /api/admin/notificacoes-d1/migrar   carrega a aba inteira e confere
// POST /api/admin/notificacoes-d1/ligar    vira a leitura do sino para o D1
// POST /api/admin/notificacoes-d1/desligar volta a leitura para a planilha
// GET  /api/admin/notificacoes-d1/status   estado e contagens dos dois lados
//
// Nada é apagado da aba (P5 do plano). A carga é idempotente (upsert por id),
// então pode rodar de novo sem duplicar: é o jeito de reconciliar depois.
//
// A virada NÃO acontece sozinha com o deploy: só `ligar` muda a leitura, e
// `ligar` recusa se a conferência de contagem não bater. `desligar` volta
// atrás na hora, sem perder nada (a planilha continua cheia).
import { googleSheetsService } from "../services/googleSheetsService";
import { getCatalogoDb } from "../services/catalogoDbService";
import {
  NOTIF_ABA,
  definirLeituraNoD1,
  garantirTabelaNotificacao,
  leituraNoD1,
  migrarDaAba,
  _zerarCacheEstadoParaTeste,
} from "../services/notificacoesDbService";

const json = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

async function contagensNoD1(): Promise<{ total: number; naoLidas: number }> {
  const db = getCatalogoDb()!;
  const r = await db
    .prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN lida = 0 THEN 1 ELSE 0 END) AS nao FROM notificacao")
    .all<{ total: number; nao: number | null }>();
  return { total: r.results?.[0]?.total ?? 0, naoLidas: r.results?.[0]?.nao ?? 0 };
}

export async function adminMigrarNotificacoesD1Controller(request: Request, acao: string): Promise<Response> {
  if (!getCatalogoDb()) return json({ success: false, error: "Binding CATALOGO_DB não disponível." }, 500);
  try {
    await garantirTabelaNotificacao();

    if (acao === "status") {
      const noD1 = await contagensNoD1();
      return json({ success: true, data: { lendoDoD1: await leituraNoD1(), noD1 } });
    }

    if (acao === "migrar") {
      // Leitura FRESCA: a carga não pode sair de um cache de 15 s.
      const linhas = await googleSheetsService.principal.readValuesFresh(NOTIF_ABA);
      const r = await migrarDaAba(linhas ?? []);
      return json({
        success: r.conferido,
        mensagem: r.conferido
          ? `Aba '${NOTIF_ABA}' carregada no D1: ${r.total} linha(s), ${r.naoLidas} não lida(s). Contagem confere.`
          : "Contagem NÃO confere — não ligue a leitura pelo D1. Rode de novo e, se insistir, investigue antes.",
        data: r,
      });
    }

    if (acao === "ligar") {
      const linhas = await googleSheetsService.principal.readValuesFresh(NOTIF_ABA);
      const naAba = (linhas ?? []).slice(1).filter((l) => (l?.[0] || "").trim());
      const noD1 = await contagensNoD1();
      if (naAba.length !== noD1.total) {
        return json(
          {
            success: false,
            error: `Recusado: a aba tem ${naAba.length} linha(s) e o D1 tem ${noD1.total}. Rode 'migrar' primeiro.`,
            data: { naAba: naAba.length, noD1 },
          },
          409,
        );
      }
      await definirLeituraNoD1(true);
      return json({ success: true, mensagem: `Sino lendo do D1 (${noD1.total} linha(s)). A aba segue recebendo cópia.` });
    }

    if (acao === "desligar") {
      await definirLeituraNoD1(false);
      _zerarCacheEstadoParaTeste();
      return json({ success: true, mensagem: "Sino voltou a ler da planilha." });
    }

    return json({ success: false, error: `Ação desconhecida: '${acao}'. Use migrar, ligar, desligar ou status.` }, 404);
  } catch (err) {
    return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
}
