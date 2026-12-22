// Base de seguidores pelos charts (desenho de 22/12/2026): a tabela que o retroativo e o cron preenchem e a
// chave que liga a soma na leitura do perfil. A conta em si é pura, em `src/lib/social/seguidoresCharts.ts`.
import type { D1DatabaseLike } from "./catalogoDbService";
import { cachedRead, invalidateCache } from "./shortCache";
import type { Rede } from "../../../src/lib/social/seguidoresCharts";

const CHAVE_CONFIG = "seguidores-charts-config";

type KvLike = {
  get(k: string): Promise<string | null>;
  put?(k: string, v: string): Promise<void>;
};
function kv(): KvLike | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;
}

/** `artista_norm`/`rede_norm` = `normalizeComparison`, os mesmos de `social_perfil`. */
export async function garantirTabelasSeguidoresBase(d: D1DatabaseLike): Promise<void> {
  await d
    .prepare(
      `CREATE TABLE IF NOT EXISTS social_seguidores_base (
        artista_norm TEXT NOT NULL,
        rede_norm TEXT NOT NULL,
        base INTEGER NOT NULL,
        fator REAL NOT NULL DEFAULT 1,
        atualizado_em TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (artista_norm, rede_norm)
      ) WITHOUT ROWID`,
    )
    .run();
}

/** `rede_norm` → a rede da conta; rede desconhecida = sem base. */
export function redeCurta(redeNorm: string): Rede | null {
  if (redeNorm === "instagram") return "ig";
  if (redeNorm === "tiktok") return "tt";
  if (redeNorm === "twitter") return "tw";
  return null;
}

/**
 * A chave. Padrão desligada; nunca lança (KV fora do ar ou valor torto = desligada, sem guardar a falha).
 * Cache só no isolate, por 1 min: a leitura do perfil não gasta um `get` por pedido, não gasta gravação de KV,
 * e ligar ou desligar vale para todos em até 1 min.
 */
export async function lerConfigSeguidoresCharts(): Promise<{ ligado: boolean }> {
  try {
    return await cachedRead(CHAVE_CONFIG, 60_000, async () => {
      const cru = await kv()?.get(CHAVE_CONFIG);
      return { ligado: !!cru && JSON.parse(cru)?.ligado === true };
    });
  } catch {
    return { ligado: false };
  }
}

export async function definirConfigSeguidoresCharts(c: { ligado: boolean }): Promise<void> {
  const k = kv();
  if (!k?.put) throw new Error("KV indisponível: não foi possível salvar a chave dos seguidores.");
  await k.put(CHAVE_CONFIG, JSON.stringify({ ligado: c.ligado === true }));
  invalidateCache(CHAVE_CONFIG);
}
