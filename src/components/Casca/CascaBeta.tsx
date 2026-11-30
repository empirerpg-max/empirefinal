import type { TamanhoCasca } from "@/lib/casca/abas";
import { TopoBeta } from "./TopoBeta";

/**
 * Casca do Beta. Por enquanto só o topo novo (fase 1b, task 4); a task 5 traz
 * barra de baixo, barra lateral, faixas e o `aoCriar` de verdade.
 */
export function CascaBeta({ tamanho }: { tamanho: TamanhoCasca }) {
  return <TopoBeta tamanho={tamanho} aoCriar={() => {}} />;
}
