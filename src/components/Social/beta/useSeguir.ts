// Seguir no Beta: o artista do "Interagindo como" segue (ou deixa de seguir) o autor do post, numa rede. O botão só é
// oferecido a artista do próprio jogador (perfil de mídia não segue ninguém: a rota recusa com 400, a tela nem oferece) e
// "Seguindo" vem do servidor (`GET /api/social/seguindo`), então sobrevive ao recarregar. Só muda o cache depois do ok.
import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { haptic } from "@/lib/telegram";
import type { Post } from "@/lib/social/tipos";
import type { ContextoSocial } from "./contexto";
import { redeDeAgir } from "./useRepostar";

const norm = (s: string) => (s || "").trim().toLowerCase();
type Par = { rede: string; seguido: string };

export function useSeguir(ctx: ContextoSocial) {
  const qc = useQueryClient();
  const artista = ctx.ativo?.nome ?? "";
  const ehMeu = !!artista && ctx.meusNomes.has(artista);
  const chave = ["social", "seguindo", norm(artista)];
  const consulta = useQuery({
    queryKey: chave,
    enabled: ehMeu,
    queryFn: async () => {
      const r = await (api as any).seguindoSocial(artista);
      if (!r?.ok || !Array.isArray(r.seguindo)) throw new Error("resposta inválida");
      return r.seguindo as Par[];
    },
    ...opcoesConsulta("social"),
  });
  const [emAndamento, setEmAndamento] = useState<string | null>(null);

  /** Oferece o botão neste post? Só artista do jogador, em post de outro perfil, com o estado já lido. */
  function oferece(post: Post): boolean {
    return ehMeu && consulta.isSuccess && norm(post.autor) !== norm(artista) && !ctx.meusNomes.has(post.autor) && !!redeDeAgir(ctx, post);
  }
  function segue(post: Post): boolean {
    const rede = redeDeAgir(ctx, post);
    return !!rede && !!consulta.data?.some((p) => p.rede === norm(rede) && p.seguido === norm(post.autor));
  }

  async function alternar(post: Post) {
    const rede = redeDeAgir(ctx, post);
    if (emAndamento || !ehMeu || !rede) return;
    const querSeguir = !segue(post);
    haptic.light();
    setEmAndamento(post.id);
    try {
      const res = await (api as any).seguirSocial({ artista, rede, artistaSeguido: post.autor, tgId: ctx.myTgId, seguir: querSeguir });
      if (!res?.ok) {
        toast.error(querSeguir ? "Não deu para seguir agora. Tente de novo daqui a pouco." : "Não deu para deixar de seguir agora. Tente de novo daqui a pouco.");
        return;
      }
      const par: Par = { rede: norm(rede), seguido: norm(post.autor) };
      qc.setQueryData<Par[]>(chave, (old) => {
        const resto = (old ?? []).filter((p) => !(p.rede === par.rede && p.seguido === par.seguido));
        return res.seguindo ? [...resto, par] : resto;
      });
    } catch {
      toast.error("Não deu para completar. Confira a conexão e tente de novo.");
    } finally {
      setEmAndamento(null);
    }
  }

  return { oferece, segue, alternar, emAndamento };
}
