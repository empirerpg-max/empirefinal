import { useQuery } from "@tanstack/react-query";

/**
 * Os comentários automáticos estão ligados no servidor? Só `false` quando o servidor RESPONDEU que não. Carregando
 * ou com falha na leitura vale `true`: a escolha do jogador vai como está e o servidor (que confere a chave de novo
 * em `registrarNpcDoPost`) decide. Caso da Loreena (22/12): o post saiu "sem comentários" com "fãs e haters" escolhido,
 * porque a leitura ainda não tinha chegado (ou falhou) e o app trocava a escolha sem avisar.
 */
export function useNpcLigado(): boolean {
  const q = useQuery({
    queryKey: ["social-npc-config"],
    queryFn: async () => {
      const res = await fetch("/api/social/npc/config");
      if (!res.ok) throw new Error(`config ${res.status}`);
      const j = (await res.json().catch(() => null)) as { ligado?: unknown } | null;
      if (typeof j?.ligado !== "boolean") throw new Error("config sem 'ligado'");
      return j.ligado;
    },
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: 2,
  });
  return q.data !== false;
}
