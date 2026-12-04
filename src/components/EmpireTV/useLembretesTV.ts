import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type LembreteTV } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { useJogador } from "@/hooks/useJogador";
import { textoToastLembrete } from "@/lib/tv/lembretes";

const chave = (jogadorId: string | null) => ["tv", "lembretes", jogadorId] as const;

export interface LembretesTV {
  /** programaId → minutos de antecedência (só os ainda por avisar). */
  porPrograma: ReadonlyMap<string, number>;
  /** Grava (ou `null` apaga): o sino muda na hora; se o servidor recusar, volta e avisa; se aceitar, toast. Devolve se deu certo. */
  gravar: (programaId: string, antecedenciaMin: number | null) => Promise<boolean>;
}

/**
 * Lembretes da pessoa (sininho "Lembrar"). Uma leitura só, compartilhada por
 * todos os sininhos (React Query, cache de "catálogo"): SEM `refetchInterval`
 * — o plano gratuito do D1 não aguenta leitura por pessoa em intervalo. Quem
 * não tem login não lê nada.
 */
export function useLembretesTV(): LembretesTV {
  const { jogador } = useJogador();
  const id = jogador?.id ?? null;
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: chave(id),
    queryFn: async () => (await api.listarLembretesTV()) ?? [],
    enabled: !!id,
    retry: false,
    ...opcoesConsulta("catalogo"),
  });
  const porPrograma = useMemo(() => new Map((q.data ?? []).map((l) => [l.programaId, l.antecedenciaMin])), [q.data]);

  const gravar = useCallback(
    async (programaId: string, antecedenciaMin: number | null) => {
      const antes = qc.getQueryData<LembreteTV[]>(chave(id)) ?? [];
      const resto = antes.filter((l) => l.programaId !== programaId);
      qc.setQueryData<LembreteTV[]>(chave(id), antecedenciaMin == null ? resto : [...resto, { programaId, antecedenciaMin }]);
      const r = await api.gravarLembreteTV(programaId, antecedenciaMin);
      if (r.ok) toast.success(textoToastLembrete(antecedenciaMin));
      else {
        qc.setQueryData<LembreteTV[]>(chave(id), antes);
        toast.error("Não deu para salvar o lembrete. Tente de novo.");
      }
      return r.ok;
    },
    [qc, id],
  );
  return { porPrograma, gravar };
}
