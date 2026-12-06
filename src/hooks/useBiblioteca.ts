// Biblioteca do Catálogo no Beta (P2): o que o jogador guardou com o ♡. Leitura: 1 pedido por abertura (cache de
// 5 min, sem intervalo). Escrita: 1 POST por toque, com atualização otimista e desfeita se o servidor recusar.
// O servidor decide o jogador pela sessão; aqui nunca se manda id de jogador.
import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authHeaders } from "@/lib/api";
import { getStoredSessionToken, isImpersonating } from "@/components/LoginScreen";
import { opcoesConsulta } from "@/lib/consultas";
import { useJogador } from "@/hooks/useJogador";
import { aparar, entradaAparada } from "@/lib/biblioteca";

export type TipoItemBiblioteca = "album" | "video" | "playlist" | "artista";
export type ItemBiblioteca = { tipo: TipoItemBiblioteca; ref: string; titulo: string; capa: string | null; em: number };
export type EntradaBiblioteca = Pick<ItemBiblioteca, "tipo" | "ref" | "titulo" | "capa">;

const chaveDe = (jogadorId: string | null) => ["biblioteca", jogadorId] as const;

export async function lerBiblioteca(): Promise<ItemBiblioteca[]> {
  const r = await fetch("/api/biblioteca", { headers: authHeaders() });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.success || !Array.isArray(j.data)) throw new Error("Falha ao ler a Biblioteca");
  return j.data as ItemBiblioteca[];
}

async function enviar(caminho: "salvar" | "remover", corpo: Record<string, unknown>): Promise<void> {
  const r = await fetch(`/api/biblioteca/${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(corpo),
  });
  if (r.ok) return;
  const j = await r.json().catch(() => null);
  const e = new Error(j?.error || "Não deu para guardar agora.") as Error & { status?: number };
  e.status = r.status;
  throw e;
}

export function useBiblioteca(): {
  itens: ItemBiblioteca[];
  carregando: boolean;
  erro: boolean;
  salvo(tipo: TipoItemBiblioteca, ref: string): boolean;
  alternar(item: EntradaBiblioteca): Promise<void>;
  recarregar(): void;
} {
  const { jogador } = useJogador();
  const qc = useQueryClient();
  const chave = chaveDe(jogador?.id ?? null);
  const logado = !!jogador && !!getStoredSessionToken();
  const q = useQuery({ queryKey: chave, queryFn: lerBiblioteca, enabled: logado, ...opcoesConsulta("catalogo"), retry: false });
  const itens = q.data ?? [];

  const salvo = useCallback((tipo: TipoItemBiblioteca, ref: string) => itens.some((i) => i.tipo === tipo && i.ref === aparar(ref)), [itens]);

  const m = useMutation({
    mutationFn: async ({ item, remover }: { item: EntradaBiblioteca; remover: boolean }) =>
      remover ? enviar("remover", { tipo: item.tipo, ref: item.ref }) : enviar("salvar", item),
    onMutate: async ({ item, remover }) => {
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<ItemBiblioteca[]>(chave) ?? [];
      const sem = antes.filter((i) => !(i.tipo === item.tipo && i.ref === item.ref));
      qc.setQueryData<ItemBiblioteca[]>(chave, remover ? sem : [{ ...item, em: Date.now() }, ...sem]);
      return { antes };
    },
    onError: (e: Error & { status?: number }, _v, ctx) => {
      if (ctx) qc.setQueryData(chave, ctx.antes);
      toast.error(
        e.status === 409
          ? "Biblioteca cheia: remova algum item para guardar outro."
          : e.status === 401
            ? "Entre na sua conta para guardar."
            : e.status === 429
              ? e.message // "Você chegou ao limite de alterações da Biblioteca por hoje. Tente de novo amanhã."
              : "Não deu para guardar agora. Tente de novo.",
      );
    },
  });

  const alternar = useCallback(
    async (bruto: EntradaBiblioteca) => {
      const item = entradaAparada(bruto);
      if (!logado) {
        toast("Entre na sua conta para guardar na Biblioteca.");
        return;
      }
      // "Vendo como": o token é o do jogador visto e o servidor não distingue o admin; então não grava.
      if (isImpersonating()) {
        toast("Você está vendo como outra pessoa: guardar fica desligado.");
        return;
      }
      await m.mutateAsync({ item, remover: salvo(item.tipo, item.ref) }).catch(() => {});
    },
    [logado, m, salvo],
  );

  return useMemo(
    () => ({ itens, carregando: q.isLoading, erro: q.isError, salvo, alternar, recarregar: () => void q.refetch() }),
    [itens, q.isLoading, q.isError, salvo, alternar, q],
  );
}
