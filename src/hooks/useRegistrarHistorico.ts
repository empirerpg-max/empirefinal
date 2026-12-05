// "Continue ouvindo" (Beta): guarda no aparelho (localStorage, sem pedido) o álbum ou a playlist que a pessoa
// começou a tocar. Na versão anterior não faz nada.
import { useCallback } from "react";
import { useBeta } from "@/hooks/useBeta";
import { registrarTocado, type ItemHistorico } from "@/lib/catalogo/historico";

export function useRegistrarHistorico(): (i: Pick<ItemHistorico, "tipo" | "id" | "titulo" | "capa">) => void {
  const beta = useBeta().estado.versao === "beta";
  return useCallback((i) => void (beta && registrarTocado(i)), [beta]);
}
