import { useEffect, useState } from "react";
import { ANO_DO_WRAPPED, abaWrappedVisivel, wrappedLiberado } from "@/lib/wrapped";
import { useIsAdmin } from "./useJogador";

/** Se a entrada do Wrapped aparece para quem está olhando, nas duas versões do app. */
export function useAbaWrapped(): boolean {
  const ehAdmin = useIsAdmin();
  const [liberado, setLiberado] = useState(false);
  useEffect(() => {
    let vivo = true;
    void wrappedLiberado(ANO_DO_WRAPPED).then((l) => vivo && setLiberado(l));
    return () => {
      vivo = false;
    };
  }, []);
  return abaWrappedVisivel(ehAdmin, liberado);
}
