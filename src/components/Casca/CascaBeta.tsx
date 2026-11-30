import type { TamanhoCasca } from "@/lib/casca/abas";
import { CascaAnterior } from "./CascaAnterior";

/**
 * Casca do Beta. Por enquanto (fase 1b, task 2) é só um stub que mostra a
 * casca de hoje — as próximas tasks trocam pelo topo/abas/trilho novos.
 */
export function CascaBeta(_props: { tamanho: TamanhoCasca }) {
  return <CascaAnterior />;
}
