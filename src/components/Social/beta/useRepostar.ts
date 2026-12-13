// Repostar no Beta: o artista do "Interagindo como" reposta (ou desfaz) numa rede. O servidor decide (tocar de novo desfaz);
// aqui só se atualiza o cache: repostar sobe o post para o topo da lista por atividade, desfazer pede a lista de novo (a posição
// de volta é a que o servidor calcula).
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import type { Post } from "@/lib/social/tipos";
import { atualizarPostNoCache, perfilNaRede, type ContextoSocial } from "./contexto";
import { invalidarPerfis } from "@/lib/social/perfil";

const norm = (s: string) => (s || "").trim().toLowerCase();

/** A rede em que o artista reposta este post: a do post (se ele tem perfil lá), senão a primeira rede dele. */
export function redeDeAgir(ctx: ContextoSocial, post: Post): string | null {
  if (!ctx.ativo) return null;
  if (perfilNaRede(ctx.profiles, ctx.ativo.nome, post.tipo)) return post.tipo;
  return ctx.profiles.find((p) => norm(p.artista) === norm(ctx.ativo!.nome))?.rede ?? null;
}

export function useRepostar(ctx: ContextoSocial) {
  const qc = useQueryClient();
  const [emAndamento, setEmAndamento] = useState<string | null>(null);

  function repostou(post: Post): boolean {
    const rede = redeDeAgir(ctx, post);
    if (!ctx.ativo || !rede) return false;
    return !!post.reposts?.some((r) => norm(r.artista) === norm(ctx.ativo!.nome) && norm(r.rede) === norm(rede));
  }

  async function alternar(post: Post) {
    if (emAndamento) return;
    const rede = redeDeAgir(ctx, post);
    if (!ctx.ativo) {
      toast.error("Escolha um artista em “Interagindo como” para repostar.");
      return;
    }
    // Artista ESCOLHIDO mas sem perfil em rede nenhuma: o servidor recusa (`agenteDaAcao` exige
    // `perfilParaAgir`). Antes caía na mesma frase de cima, que mandava escolher um artista já escolhido —
    // o dono passou por isso em 13/12 ("só consigo repostar com o Matthew"). Agora diz o que resolve.
    if (!rede) {
      toast.error(`${ctx.ativo.nome} ainda não tem perfil de rede. Crie um em Social › Perfis para repostar.`);
      return;
    }
    haptic.light();
    setEmAndamento(post.id);
    try {
      const res = await (api as any).repostarPostSocial({ postId: post.id, artista: ctx.ativo.nome, rede, tgId: ctx.myTgId });
      if (!res?.ok) {
        toast.error(res?.error || "Não deu para repostar agora.");
        return;
      }
      const artista = ctx.ativo.nome;
      if (res.repostou) {
        atualizarPostNoCache(qc, post.id, (p) => ({ ...p, reposts: [{ artista, rede, data_ms: Date.now() }, ...(p.reposts ?? []).filter((r) => !(norm(r.artista) === norm(artista) && norm(r.rede) === norm(rede)))] }));
        // sobe para o topo da lista por atividade (a ordem que o servidor devolve); as páginas seguintes não repetem o post (junta por id)
        qc.setQueriesData({ queryKey: ["social", "feed", "feed"] }, (old: any) => {
          if (!old?.pages?.length) return old;
          const item = old.pages.flatMap((pg: any) => pg.itens).find((p: Post) => p.id === post.id);
          if (!item) return old;
          const pages = old.pages.map((pg: any, i: number) => {
            const itens = pg.itens.filter((p: Post) => p.id !== post.id);
            return i === 0 ? { ...pg, itens: [item, ...itens] } : { ...pg, itens };
          });
          return { ...old, pages };
        });
      } else {
        atualizarPostNoCache(qc, post.id, (p) => {
          const resto = (p.reposts ?? []).filter((r) => !(norm(r.artista) === norm(artista) && norm(r.rede) === norm(rede)));
          const { reposts: _tira, ...semReposts } = p;
          return resto.length ? { ...p, reposts: resto } : (semReposts as Post);
        });
        invalidarPerfis(qc);
        void qc.invalidateQueries({ queryKey: ["social", "feed"] }); // o post volta à posição da atividade anterior
      }
    } catch {
      toast.error("Não deu para repostar agora.");
    } finally {
      setEmAndamento(null);
    }
  }

  return { alternar, repostou, emAndamento };
}
