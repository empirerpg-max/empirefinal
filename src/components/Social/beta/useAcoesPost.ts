// Ações dos posts no Beta: curtir (como o artista do "Interagindo como"), excluir e copiar o link. As chamadas e as
// regras são as da tela antiga (`handleLike`, `handleDeletePost`); o que muda é o cache (React Query) no lugar do estado.
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import type { Post } from "@/lib/social/tipos";
import { linkDoPost } from "@/lib/social/feed";
import { atualizarPostNoCache, perfilNaRede, type ContextoSocial } from "./contexto";
import { invalidarPerfis } from "@/lib/social/perfil";

export function useAcoesPost(ctx: ContextoSocial, achar: (id: string) => Post | undefined) {
  const qc = useQueryClient();
  const [likedPulse, setLikedPulse] = useState<string | null>(null);

  async function curtir(postId: string) {
    haptic.light();
    setLikedPulse(postId);
    window.setTimeout(() => setLikedPulse((cur) => (cur === postId ? null : cur)), 350);
    // Nome de quem curtiu (vai na notificação do dono do post): o @ do meu artista na rede do post, ou o nome dele.
    const alvo = achar(postId);
    const perfil = ctx.ativo ? perfilNaRede(ctx.profiles, ctx.ativo.nome, alvo?.tipo || "") : undefined;
    const autor = perfil?.handle || ctx.ativo?.nome || "";
    try {
      const res = await (api as any).curtirPostSocial(postId, ctx.myTgId, autor);
      if (res?.ok) {
        atualizarPostNoCache(qc, postId, (p) => ({
          ...p,
          analytics: {
            ...p.analytics,
            likes: typeof res.likes === "number" ? res.likes : (p.analytics.likes || 0) + (p.analytics.likedBy?.includes(ctx.myTgId) ? 0 : 1),
            likedBy: p.analytics.likedBy?.includes(ctx.myTgId) ? p.analytics.likedBy : [...(p.analytics.likedBy || []), ctx.myTgId],
          },
        }));
      } else {
        toast.error("Não deu para curtir agora. Tente de novo.");
      }
    } catch {
      toast.error("Não deu para curtir agora. Confira a conexão e tente de novo.");
    }
  }

  async function excluir(post: Post) {
    haptic.selection();
    if (!confirm("Excluir este post? Não dá pra desfazer.")) return;
    const res: any = await api.deletarPostSocial(post.id, ctx.userId);
    if (res.ok) {
      haptic.success();
      void qc.invalidateQueries({ queryKey: ["social", "feed"] });
      invalidarPerfis(qc);
    } else {
      alert(res.error || res.erro || "Não deu pra excluir o post.");
    }
  }

  /** Copia o link `?postId=` do post e avisa com o mesmo toast do resto do app. */
  async function copiarLink(post: Post) {
    const url = linkDoPost(window.location.origin, post.id);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copiado");
    } catch {
      toast.error("Não deu para copiar o link. Copie pela barra do navegador.");
    }
  }

  return { curtir, excluir, copiarLink, likedPulse };
}
