// Seguidores calculados do Empire Social (fase 4, Task 6; spec 5.6.6).
//
// Seguidores de um artista = P·posts + C·curtidas + M·comentários + R·reposts, com os contadores
// de `social_contador` (que SÓ CRESCEM: excluir post, descurtir ou apagar comentário não baixam).
// Perfil de mídia (telegram_id "Todos") continua com o número digitado na planilha.
//
// Os pesos ficam no KV `home-config`, campo `socialPesos`, e o admin muda em /beta-admin sem publicar.
// Ficam num cache de valor pronto (`lerOuMontar`), então a lista de perfis não gasta um `get` do KV por
// pedido; `definirPesos` invalida a chave.
import { getCatalogoDb } from "./catalogoDbService";
import { invalidarNoKv, lerOuMontar, TTL_CACHE_COMPARTILHADO_S } from "./cacheKv";
import { normalizeComparison } from "./googleSheetsService";
import { garantirTabelasSocial } from "./socialDbService";
import { PESOS_PADRAO, type Contadores, type Pesos } from "../../../src/lib/social/seguidores";

export { PESOS_PADRAO, seguidoresDoPerfil, formatarSeguidores, seguindoDoPerfil } from "../../../src/lib/social/seguidores";
export type { Pesos, Contadores } from "../../../src/lib/social/seguidores";

const CHAVE_CONFIG = "home-config";
const CHAVE_CACHE = "social:pesos";

type KvLike = {
  get(k: string): Promise<string | null>;
  put?(k: string, v: string): Promise<void>;
};
function kv(): KvLike | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;
}

/** Peso válido: número finito, não negativo. Qualquer outra coisa cai no padrão do campo (R12). */
function pesoOuPadrao(v: unknown, padrao: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return padrao;
  return v;
}

export function pesosDe(bruto: unknown): Pesos {
  const o = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  return {
    P: pesoOuPadrao(o.P, PESOS_PADRAO.P),
    C: pesoOuPadrao(o.C, PESOS_PADRAO.C),
    M: pesoOuPadrao(o.M, PESOS_PADRAO.M),
    R: pesoOuPadrao(o.R, PESOS_PADRAO.R),
  };
}

/** Lê o `home-config`. Erro do KV LANÇA (falha passageira não pode virar valor guardado); config ilegível = `{}`. */
async function lerConfigBruta(): Promise<Record<string, unknown>> {
  const k = kv();
  if (!k) return {};
  const cru = await k.get(CHAVE_CONFIG); // se falhar, quem chamou decide
  try {
    const o = cru ? JSON.parse(cru) : {};
    return o && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Pesos em vigor. Nunca lança: KV fora do ar ou config estragada = padrão. Mas o padrão de uma FALHA do KV
 * não vai para o cache (nem o do KV, por 30 min, nem o do isolate): `montar` lança e o `lerOuMontar` não guarda
 * nada; o próximo pedido tenta o KV de novo.
 */
export async function lerPesos(): Promise<Pesos> {
  try {
    return await lerOuMontar(CHAVE_CACHE, TTL_CACHE_COMPARTILHADO_S, async () => pesosDe((await lerConfigBruta()).socialPesos));
  } catch {
    return { ...PESOS_PADRAO };
  }
}

/** Grava os pesos no `socialPesos` do `home-config` (sem tocar nos outros campos) e invalida o cache. */
export async function definirPesos(p: Pesos): Promise<void> {
  const k = kv();
  if (!k?.put) throw new Error("KV indisponível: não foi possível salvar os pesos.");
  const cru = await k.get(CHAVE_CONFIG);
  let config: Record<string, unknown> = {};
  if (cru) {
    // Config ilegível NÃO é sobrescrita: perderia as outras flags da Home.
    const o = JSON.parse(cru);
    if (o && typeof o === "object" && !Array.isArray(o)) config = o as Record<string, unknown>;
  }
  config.socialPesos = pesosDe(p);
  await k.put(CHAVE_CONFIG, JSON.stringify(config));
  await invalidarNoKv(CHAVE_CACHE);
}

/**
 * Monta `social_contador` "desde sempre" do que já está no D1: posts por (autor, rede), `analytics.likes`
 * de cada post para o DONO do post, e comentários para o dono do post comentado. Reposts começam em 0
 * (não existiam). Regrava posts, curtidas e comentários de cada par (reposts ficam): rodar de novo dá o mesmo resultado,
 * mas desfaz o que só existia nos contadores — por isso o `contadores` só roda antes de ligar a leitura.
 */
export async function montarContadoresDesdeSempre(): Promise<{ perfis: number }> {
  await garantirTabelasSocial();
  const d = getCatalogoDb();
  if (!d) throw new Error("Binding CATALOGO_DB não disponível.");
  const posts = await d
    .prepare(
      `SELECT p.autor AS autor, p.tipo AS tipo,
              COALESCE(CAST(json_extract(CASE WHEN json_valid(p.analytics_json) THEN p.analytics_json ELSE '{}' END, '$.likes') AS REAL), 0) AS likes,
              (SELECT COUNT(*) FROM social_comentario c WHERE c.post_id = p.id) AS comentarios
         FROM social_post p`,
    )
    .all<{ autor: string; tipo: string; likes: number; comentarios: number }>();
  const mapa = new Map<string, { artista: string; rede: string } & Contadores>();
  for (const r of posts.results ?? []) {
    const artista = normalizeComparison(r.autor);
    const rede = normalizeComparison(r.tipo);
    const chave = `${artista}\u0000${rede}`;
    const c = mapa.get(chave) ?? { artista, rede, posts: 0, curtidas: 0, comentarios: 0, reposts: 0 };
    c.posts += 1;
    c.curtidas += Math.max(0, Math.floor(Number(r.likes) || 0));
    c.comentarios += Number(r.comentarios) || 0;
    mapa.set(chave, c);
  }
  const itens = [...mapa.values()];
  for (let i = 0; i < itens.length; i += 100) {
    await d.batch(
      itens.slice(i, i + 100).map((c) =>
        d
          .prepare(
            `INSERT INTO social_contador (artista, rede, posts, curtidas, comentarios, reposts) VALUES (?, ?, ?, ?, ?, 0)
             ON CONFLICT(artista, rede) DO UPDATE SET posts = excluded.posts, curtidas = excluded.curtidas,
               comentarios = excluded.comentarios`,
          )
          .bind(c.artista, c.rede, c.posts, c.curtidas, c.comentarios),
      ),
    );
  }
  return { perfis: itens.length };
}
