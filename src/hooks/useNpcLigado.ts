import { useQuery } from "@tanstack/react-query";

/** A funcionalidade de curtidas/comentários automáticos está ligada no servidor? Falha = não (bloco escondido). */
export function useNpcLigado(): boolean {
  const q = useQuery({
    queryKey: ["social-npc-config"],
    queryFn: async () => {
      const res = await fetch("/api/social/npc/config");
      if (!res.ok) return false;
      const j = (await res.json().catch(() => null)) as { ligado?: unknown } | null;
      return j?.ligado === true;
    },
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return q.data === true;
}
