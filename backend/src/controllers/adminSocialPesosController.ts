// Pesos dos seguidores calculados do Social (fase 4, Task 6). Só admin (a prova é feita em routes/api.ts).
//
// GET  /api/admin/social-pesos  { pesos, perfis: [{ artista, rede, midia, posts, curtidas, comentarios, reposts }] }
//                               os perfis servem para a prévia "antes → depois" da tela, calculada no aparelho
// POST /api/admin/social-pesos  { P, C, M, R } grava em `socialPesos` do KV `home-config`
import { getCatalogoDb } from "../services/catalogoDbService";
import { garantirTabelasSocial } from "../services/socialDbService";
import { definirPesos, lerPesos } from "../services/socialSeguidores";

const json = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const CAMPOS = ["P", "C", "M", "R"] as const;

export async function adminSocialPesosController(request: Request): Promise<Response> {
  try {
    if (request.method === "GET") {
      const pesos = await lerPesos();
      let perfis: unknown[] = [];
      if (getCatalogoDb()) {
        await garantirTabelasSocial();
        const r = await getCatalogoDb()!
          .prepare(
            `SELECT p.artista, p.rede, CASE WHEN p.telegram_id = 'Todos' THEN 1 ELSE 0 END AS midia,
                    COALESCE(c.posts, 0) AS posts, COALESCE(c.curtidas, 0) AS curtidas,
                    COALESCE(c.comentarios, 0) AS comentarios, COALESCE(c.reposts, 0) AS reposts
               FROM social_perfil p LEFT JOIN social_contador c ON c.artista = p.artista_norm AND c.rede = p.rede_norm
              ORDER BY p.linha`,
          )
          .all<Record<string, unknown>>();
        perfis = (r.results ?? []).map((p) => ({ ...p, midia: Number(p.midia) === 1 }));
      }
      return json({ success: true, data: { pesos, perfis } });
    }
    if (request.method !== "POST") return json({ success: false, error: "Use GET ou POST." }, 405);
    const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    // Aqui o admin está digitando: valor torto é erro dele, não "cai no padrão" em silêncio.
    for (const c of CAMPOS) {
      const v = corpo?.[c];
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100_000) {
        return json({ success: false, error: `Peso '${c}' inválido: use um número de 0 a 100000.` }, 400);
      }
    }
    const pesos = { P: corpo!.P as number, C: corpo!.C as number, M: corpo!.M as number, R: corpo!.R as number };
    await definirPesos(pesos);
    return json({ success: true, data: { pesos } });
  } catch (err) {
    return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
}
