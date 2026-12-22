import { useRouter } from "@tanstack/react-router";
import type { MouseEvent } from "react";
import { useBeta } from "@/hooks/useBeta";
import { anteriorE } from "@/lib/casca/abas";
import { lerTelas } from "@/lib/casca/telasPorEntrada";

/**
 * "Voltar" de uma subtela que hoje navega para `alvo` (ex.: `<Link to="/ponto">`).
 * No Beta, se a entrada de antes do histórico é o `alvo`, volta UMA entrada
 * (voltar = tela anterior; não empilha outro `alvo`) e devolve true; senão
 * (chegou direto pela URL, ou versão anterior) devolve false e a navegação de
 * hoje segue. `aoClicar` serve de `onClick` do Link (undefined fora do Beta).
 */
export function useVoltarPara(alvo: string) {
  const router = useRouter();
  const beta = useBeta().estado.versao === "beta";
  const voltar = (): boolean => {
    if (!beta) return false;
    const i = (router.state.location.state as unknown as Record<string, unknown> | undefined)?.__TSR_index;
    if (typeof i !== "number" || !anteriorE(lerTelas(), i, alvo)) return false;
    router.history.back();
    return true;
  };
  const aoClicar = beta
    ? (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (voltar()) e.preventDefault();
      }
    : undefined;
  return { voltar, aoClicar };
}
