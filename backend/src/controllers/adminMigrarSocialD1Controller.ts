// Carga das abas do Social para o D1 e virada da leitura (fase 4, Task 2).
//
// POST /api/admin/social-d1/migrar   lê SOCIAL_POSTS/COMMENTS/PERFIS/NEWS e carrega tudo no D1
// POST /api/admin/social-d1/ligar    vira a leitura do Social para o D1 (409 se não conferir)
// POST /api/admin/social-d1/desligar volta a leitura para a planilha
// POST /api/admin/social-d1/contadores monta os contadores de seguidores "desde sempre" (Task 6; antes de ligar)
// GET  /api/admin/social-d1/status   estado e contagens dos dois lados
//
// A prova de admin é feita em routes/api.ts (requestProvesAdmin), antes de chegar aqui.
// Nada é apagado das abas; a carga é idempotente. A planilha é a `usuarios`.
import { googleSheetsService } from "../services/googleSheetsService";
import { getCatalogoDb } from "../services/catalogoDbService";
import { montarContadoresDesdeSempre } from "../services/socialSeguidores";
import {
  contagensDasAbas,
  contagemContadores,
  contagensSocialNoD1,
  definirLeituraSocialNoD1,
  estadoSocial,
  garantirTabelasSocial,
  migrarSocialDasAbas,
  _zerarCacheSocialParaTeste,
  type AbasSocial,
} from "../services/socialDbService";

const json = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const abaInexistente = (err: unknown): boolean =>
  /unable to parse range|n[aã]o encontrada/i.test(err instanceof Error ? err.message : String(err));

/** Leitura FRESCA das 4 abas (a carga não pode sair de um cache de 15 s). */
async function lerAbas(): Promise<AbasSocial> {
  const u = googleSheetsService.usuarios;
  const [posts, comentarios, perfis, news, banners] = await Promise.all([
    u.readValuesFresh("SOCIAL_POSTS", "A:M"),
    u.readValuesFresh("SOCIAL_COMMENTS", "A:E"),
    u.readValuesFresh("SOCIAL_PERFIS", "A:H"),
    u.readValuesFresh("SOCIAL_NEWS", "A:J"),
    // a aba de banners pode nem existir na planilha real (ela só é criada no 1º cadastro): aba inexistente = vazia.
    // Qualquer OUTRO erro (rede, cota, permissão) aborta a carga: banners "vazios" por falha apagariam os do D1.
    u.readValuesFresh("SOCIAL_BANNERS", "A:H").catch((err: unknown) => {
      if (abaInexistente(err)) return [];
      throw err;
    }),
  ]);
  return { posts: posts ?? [], comentarios: comentarios ?? [], perfis: perfis ?? [], news: news ?? [], banners: banners ?? [] };
}

export async function adminMigrarSocialD1Controller(_request: Request, acao: string): Promise<Response> {
  if (!getCatalogoDb()) return json({ success: false, error: "Binding CATALOGO_DB não disponível." }, 500);
  try {
    await garantirTabelasSocial();

    if (acao === "status") {
      return json({
        success: true,
        data: { estado: await estadoSocial(), noD1: await contagensSocialNoD1(), contadores: await contagemContadores() },
      });
    }

    if (acao === "migrar") {
      // A carga regrava ultima_atividade_ms e analytics_json pela aba: com a leitura já ligada isso
      // desfaria repost e curtida que só existem no D1 ("nada some"). Quem recarrega desliga antes.
      if ((await estadoSocial()) === "on") {
        return json(
          {
            success: false,
            error: "Recusado: desligue a leitura no D1 antes de recarregar (a carga sobrescreveria curtidas e reposts que só existem no D1).",
          },
          409,
        );
      }
      const r = await migrarSocialDasAbas(await lerAbas());
      return json({
        success: r.conferido,
        mensagem: r.conferido
          ? `Social carregado no D1: ${r.posts} post(s), ${r.comentarios} comentário(s), ${r.perfis} perfil(is), ${r.news} matéria(s), ${r.banners} banner(s). Contagem confere.` +
            (r.ignoradas.length ? ` Linhas de SOCIAL_POSTS ou SOCIAL_BANNERS que ficaram de fora (sem id na coluna A): ${r.ignoradas.join(", ")}.` : "")
          : "Contagem NÃO confere — não ligue a leitura pelo D1. Veja 'duplicadas' e 'noD1' e investigue antes.",
        data: r,
      });
    }

    if (acao === "contadores") {
      // Recalcular com a leitura ligada apagaria o que só os contadores lembram (post excluído não baixa).
      if ((await estadoSocial()) === "on") {
        return json(
          { success: false, error: "Recusado: os contadores só se montam com a leitura desligada, antes de ligar (eles só crescem; remontar depois perderia posts excluídos)." },
          409,
        );
      }
      const r = await montarContadoresDesdeSempre();
      return json({
        success: true,
        mensagem: `Contadores montados para ${r.perfis} perfil(is) a partir do que está no D1.`,
        data: { ...r, contadores: await contagemContadores() },
      });
    }

    if (acao === "ligar") {
      const daAba = contagensDasAbas(await lerAbas());
      const noD1 = await contagensSocialNoD1();
      if (JSON.stringify(daAba) !== JSON.stringify(noD1)) {
        return json(
          {
            success: false,
            error: "Recusado: a planilha e o D1 têm contagens diferentes. Rode 'migrar' primeiro.",
            data: { daAba, noD1 },
          },
          409,
        );
      }
      // R16: com a tabela de contadores vazia o seguidor de todo mundo sairia 0 ao ligar. Recusa e manda montar antes.
      const cont = await contagemContadores();
      if (cont.perfis === 0 && (noD1.posts > 0 || noD1.perfis > 0)) {
        return json(
          { success: false, error: "Recusado: os contadores de seguidores ainda não foram montados (social_contador vazia). Rode 'contadores' primeiro, depois 'ligar'." },
          409,
        );
      }
      try {
        await definirLeituraSocialNoD1(true);
      } catch (err) {
        return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 409);
      }
      return json({ success: true, mensagem: `Social lendo do D1 (${noD1.posts} post(s)). As abas seguem como cópia.` });
    }

    if (acao === "desligar") {
      await definirLeituraSocialNoD1(false);
      _zerarCacheSocialParaTeste();
      return json({ success: true, mensagem: "Social voltou a ler da planilha." });
    }

    return json({ success: false, error: `Ação desconhecida: '${acao}'. Use migrar, contadores, ligar, desligar ou status.` }, 404);
  } catch (err) {
    return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
}
