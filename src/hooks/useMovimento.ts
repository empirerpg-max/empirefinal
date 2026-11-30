import { useMemo } from "react";
import { useReducedMotion } from "motion/react";
import {
  entradaDesfoque,
  fundoFolha,
  itemCascata,
  saidaDesfoque,
  transicaoLayout,
  trocaNoLugar,
} from "@/lib/movimento";

/**
 * Tokens do movimento do Beta (src/lib/movimento.ts) já com o "reduzir
 * movimento" do sistema aplicado: com ele ligado, tudo vira só opacidade
 * ≤ 150 ms (sem desfoque, escala nem deslize).
 */
export function useMovimento() {
  const reduzir = useReducedMotion() ?? false;
  return useMemo(
    () => ({
      reduzir,
      entrada: entradaDesfoque(reduzir),
      saida: saidaDesfoque(reduzir),
      troca: trocaNoLugar(reduzir),
      fundo: fundoFolha(reduzir),
      layout: transicaoLayout(reduzir),
      item: (i: number) => itemCascata(i, reduzir),
    }),
    [reduzir],
  );
}
