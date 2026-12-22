// Tópico de música/álbum cujo comentário NÃO entrou no D1.
//
// O caminho rápido do Fórum (getEmpirePlayForumTopicController) lê os
// comentários de música/álbum só do D1 quando o D1 já tem 1+ comentário
// daquele tópico. Se o espelho de UM comentário falhar (D1 fora do ar,
// música ainda sem Código único etc.), o D1 continua com os outros e o
// caminho rápido mostrava o tópico SEM esse comentário — o dono recebia a
// notificação e não achava o comentário (2026-12-02).
//
// Quando o espelho falha, marca o tópico aqui (KV FLAGS, independente do
// D1); o caminho rápido pula tópicos marcados e lê da planilha, que tem
// todos. A marca expira sozinha em 30 dias (até lá a sincronização das abas
// já trouxe o comentário pro D1). Nunca lança.

interface FlagsKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

function flagsKv(): FlagsKvLike | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;
}

const TTL_SEGUNDOS = 30 * 24 * 60 * 60;

function chave(tipo: "musica" | "album", topicId: string): string {
  return `forum:d1-incompleto:${tipo}:${topicId.trim().toLowerCase()}`;
}

export async function marcarTopicoD1Incompleto(tipo: "musica" | "album", topicId: string): Promise<void> {
  const kv = flagsKv();
  if (!kv || !topicId.trim()) return;
  await kv.put(chave(tipo, topicId), new Date().toISOString(), { expirationTtl: TTL_SEGUNDOS }).catch((err) => {
    console.warn("[forumD1Incompleto] Não consegui marcar o tópico:", err);
  });
}

/** true = não confiar só no D1 pra esse tópico (ler da planilha). */
export async function topicoD1Incompleto(tipo: "musica" | "album", topicId: string): Promise<boolean> {
  const kv = flagsKv();
  if (!kv || !topicId.trim()) return false;
  try {
    return !!(await kv.get(chave(tipo, topicId)));
  } catch {
    return false;
  }
}
