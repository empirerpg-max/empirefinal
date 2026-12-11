// O contexto do Social no Beta que tanto a tela (SocialBeta) quanto a página de perfil precisam: quem é o jogador, os
// artistas dele, todos os perfis e "Interagindo como" (a escolha salva no aparelho). Mesma consulta e mesma chave nas duas
// telas, então o que uma carregou a outra já tem.
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { useJogador, useIsAdmin } from "@/hooks/useJogador";
import { escolherInteragirComo, interagirComoOpcoes, interagirComoSalvo, salvarInteragirComo } from "@/lib/social/interagirComo";
import type { OpcaoComo } from "./FolhaInteragirComo";
import type { PerfilSocialRede } from "./contexto";

export function useContextoSocial() {
  const { jogador } = useJogador();
  const admin = useIsAdmin();
  const myTgId = jogador?.id ?? "";
  // Lida no cliente: o 1º desenho é o esqueleto, nunca um pedido com valor errado.
  const [salvoComo, setSalvoComo] = useState<string | null>(null);
  useEffect(() => setSalvoComo(interagirComoSalvo()), []);

  const contexto = useQuery({
    queryKey: ["social", "contexto", myTgId],
    enabled: !!myTgId,
    queryFn: async () => {
      const [arts, profiles] = await Promise.all([api.meusArtistas(myTgId), (api as any).listarPerfisSocial()]);
      return { arts: arts as { nome: string; foto?: string }[], profiles: profiles as any[] };
    },
    ...opcoesConsulta("social"),
  });
  const opcoes = useMemo(() => (contexto.data ? (interagirComoOpcoes(contexto.data.arts, contexto.data.profiles) as OpcaoComo[]) : []), [contexto.data]);
  const meusNomes = useMemo(() => new Set((contexto.data?.arts ?? []).map((a) => a.nome)), [contexto.data]);
  const ativo = salvoComo === null ? null : escolherInteragirComo(opcoes, salvoComo);
  const profiles = (contexto.data?.profiles ?? []) as PerfilSocialRede[];

  return {
    myTgId,
    admin,
    contexto,
    opcoes,
    meusNomes,
    ativo,
    salvoComo,
    profiles,
    escolherComo: (nome: string) => {
      salvarInteragirComo(nome);
      setSalvoComo(nome);
    },
  };
}
