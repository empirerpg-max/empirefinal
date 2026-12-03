// Reações do chat da Empire TV: funções puras (resumo e eventos em tempo real).
export const EMOJIS_REACAO = ["❤️", "🔥", "😂", "😱", "👏", "🖤"] as const;

export type LinhaReacao = { mensagem_id: string; user_id: string; emoji: string };
export type ResumoReacoes = Record<string, { emoji: string; total: number; minha: boolean }[]>;

type Contagem = Map<string, { total: number; minha: boolean }>;

function montar(porMsg: Map<string, Contagem>): ResumoReacoes {
  const out: ResumoReacoes = {};
  for (const [id, mapa] of porMsg) {
    const itens = EMOJIS_REACAO.flatMap((emoji) => {
      const c = mapa.get(emoji);
      return c && c.total > 0 ? [{ emoji, total: c.total, minha: c.minha }] : [];
    });
    if (itens.length) out[id] = itens;
  }
  return out;
}

export function resumirReacoes(linhas: LinhaReacao[], eu: string | null): ResumoReacoes {
  const vistos = new Set<string>();
  const porMsg = new Map<string, Contagem>();
  for (const l of linhas) {
    if (!(EMOJIS_REACAO as readonly string[]).includes(l.emoji)) continue;
    const chave = `${l.mensagem_id}|${l.user_id}|${l.emoji}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const mapa = porMsg.get(l.mensagem_id) ?? new Map();
    const c = mapa.get(l.emoji) ?? { total: 0, minha: false };
    c.total += 1;
    if (eu && l.user_id === eu) c.minha = true;
    mapa.set(l.emoji, c);
    porMsg.set(l.mensagem_id, mapa);
  }
  return montar(porMsg);
}

/**
 * Aplica um evento INSERT/DELETE ao resumo. Como o resumo guarda só totais,
 * o INSERT repetido da própria pessoa (eco do insert otimista) não conta duas
 * vezes: se já está como `minha`, ignora.
 */
export function aplicarEvento(
  resumo: ResumoReacoes,
  ev: { tipo: "INSERT" | "DELETE"; linha: LinhaReacao },
  eu: string | null,
): ResumoReacoes {
  const { mensagem_id: id, user_id, emoji } = ev.linha;
  if (!(EMOJIS_REACAO as readonly string[]).includes(emoji)) return resumo;
  const meu = !!eu && user_id === eu;
  const atual = resumo[id] ?? [];
  const existente = atual.find((r) => r.emoji === emoji);
  let total = existente?.total ?? 0;
  let minha = existente?.minha ?? false;
  if (ev.tipo === "INSERT") {
    if (meu && minha) return resumo;
    total += 1;
    if (meu) minha = true;
  } else {
    if (meu && !minha) return resumo;
    if (total <= 0) return resumo;
    total -= 1;
    if (meu) minha = false;
  }
  const mapa: Contagem = new Map(atual.map((r) => [r.emoji, { total: r.total, minha: r.minha }]));
  mapa.set(emoji, { total, minha });
  const novo = { ...resumo };
  const itens = montar(new Map([[id, mapa]]))[id];
  if (itens) novo[id] = itens;
  else delete novo[id];
  return novo;
}
