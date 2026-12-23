// Seguir na página de perfil (Task 13): o artista do "Interagindo como" segue (ou deixa de seguir) o perfil que está na
// tela, numa rede. Mesma consulta e mesma chave de `useSeguir` (`["social","seguindo",artista]`), então o "Seguindo" do Feed
// e o do perfil são o mesmo dado. Só muda o cache depois do ok do servidor.
import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { haptic } from "@/lib/telegram";
import { ehPerfilDeMidia } from "@/lib/social/perfil";
import { perfilNaRede, type ContextoSocial } from "./contexto";

const norm = (s: string) => (s || "").trim().toLowerCase();
type Par = { rede: string; seguido: string };

export function useSeguirPerfil(ctx: ContextoSocial) {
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

  /** A rede em que o artista segue: a do perfil visto, se ele tem perfil lá; senão a primeira rede dele. */
  function redeDeSeguir(rede: string): string | null {
    if (!ctx.ativo) return null;
    if (perfilNaRede(ctx.profiles, ctx.ativo.nome, rede)) return rede;
    return ctx.profiles.find((p) => norm(p.artista) === norm(ctx.ativo!.nome))?.rede ?? null;
  }
  /** Oferece o botão? Só artista do jogador, perfil de outro artista (não de mídia), com o estado já lido. */
  function oferece(alvo: string, telegramIdDoAlvo?: string): boolean {
    return ehMeu && consulta.isSuccess && norm(alvo) !== norm(artista) && !ctx.meusNomes.has(alvo) && !ehPerfilDeMidia({ telegramId: telegramIdDoAlvo }) && !!redeDeSeguir("Instagram");
  }
  /**
   * Quando o botão Seguir não pode agir, o porquê em uma frase (para mostrar em vez de sumir com o botão).
   * \`null\` = não há botão nenhum a explicar (perfil de mídia, o próprio artista do jogador) ou o botão funciona.
   * Caso da Vicky (22/12): no computador o "Interagindo como" estava em outro perfil e o botão sumia sem aviso.
   */
  function motivoSemSeguir(alvo: string, telegramIdDoAlvo?: string): { texto: string; tentarDeNovo?: () => void } | null {
    if (ehPerfilDeMidia({ telegramId: telegramIdDoAlvo }) || ctx.meusNomes.has(alvo)) return null;
    if (!ctx.ativo) return { texto: "Para seguir, escolha um artista seu em Interagindo como, na tela do Social." };
    if (norm(alvo) === norm(artista)) return null;
    if (!ehMeu) return { texto: `Você está interagindo como ${ctx.ativo.nome}, que não segue artistas. Troque para um artista seu em Interagindo como, na tela do Social.` };
    if (!redeDeSeguir("Instagram")) return { texto: `${artista} ainda não tem perfil nas redes. Configure um perfil para poder seguir.` };
    if (consulta.isError) return { texto: "Não deu para carregar quem você segue. Toque em Seguir para tentar de novo.", tentarDeNovo: () => void consulta.refetch() };
    return null;
  }
  function segue(alvo: string, rede: string): boolean {
    const r = redeDeSeguir(rede);
    return !!r && !!consulta.data?.some((p) => p.rede === norm(r) && p.seguido === norm(alvo));
  }
  async function alternar(alvo: string, rede: string) {
    const r = redeDeSeguir(rede);
    if (emAndamento || !ehMeu || !r) return;
    const querSeguir = !segue(alvo, rede);
    haptic.light();
    setEmAndamento(`${alvo}|${rede}`);
    try {
      const res = await (api as any).seguirSocial({ artista, rede: r, artistaSeguido: alvo, tgId: ctx.myTgId, seguir: querSeguir });
      if (!res?.ok) {
        toast.error(querSeguir ? "Não deu para seguir agora. Tente de novo daqui a pouco." : "Não deu para deixar de seguir agora. Tente de novo daqui a pouco.");
        return;
      }
      const par: Par = { rede: norm(r), seguido: norm(alvo) };
      qc.setQueryData<Par[]>(chave, (old) => {
        const resto = (old ?? []).filter((p) => !(p.rede === par.rede && p.seguido === par.seguido));
        return res.seguindo ? [...resto, par] : resto;
      });
      // o número de "seguidores" do perfil visto e o "seguindo" do artista mudam no servidor
      void qc.invalidateQueries({ queryKey: ["social", "perfil"] });
    } catch {
      toast.error("Não deu para completar. Confira a conexão e tente de novo.");
    } finally {
      setEmAndamento(null);
    }
  }
  return { oferece, segue, alternar, emAndamento, motivoSemSeguir };
}
