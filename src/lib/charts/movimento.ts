// Movimento de uma música no chart, a partir do `st` que a API já devolve (nenhum cálculo novo).
//
// Formatos reais de `st`/`status`/`variacao`:
//  - D1 (chartsD1/movimento.ts, paradas.ts, paises.ts): "↑", "↓", "=", "NEW" (só a direção, sem número);
//  - planilha (legado, `chartsController`): o que estiver na coluna, em geral os mesmos; aceita também
//    "+3", "-2", "−2" (sinal de menos tipográfico), "0", "" e "NEW" em qualquer caixa.
// O que não for reconhecido vira "igual" (é o que a tela de hoje faz: qualquer outra coisa mostra "=").

export type TipoMovimento = "new" | "up" | "down" | "igual";
export interface Movimento {
  tipo: TipoMovimento;
  /** Posições subidas/descidas, quando o `st` traz o número. */
  n?: number;
  /** Texto curto da linha: "NEW", "▲3", "▼2", "▲", "▼", "=". */
  rotulo: string;
}

export function movimentoDoSt(st: string | null | undefined): Movimento {
  const s = String(st ?? "").trim().replace(/−/g, "-");
  if (s === "" || s.toUpperCase() === "NEW") return { tipo: "new", rotulo: "NEW" };
  if (s === "↑" || s === "▲") return { tipo: "up", rotulo: "▲" };
  if (s === "↓" || s === "▼") return { tipo: "down", rotulo: "▼" };
  const m = s.match(/^([+-])\s*(\d+)$/);
  if (m) {
    const n = Number(m[2]);
    if (n === 0) return { tipo: "igual", rotulo: "=" };
    return m[1] === "+" ? { tipo: "up", n, rotulo: `▲${n}` } : { tipo: "down", n, rotulo: `▼${n}` };
  }
  return { tipo: "igual", rotulo: "=" };
}
