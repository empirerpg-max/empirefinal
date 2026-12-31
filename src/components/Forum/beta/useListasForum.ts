// Leituras da lista do Fórum no Beta (fase 2+3, Task 12): as MESMAS rotas do Fórum de hoje (músicas, vídeos, álbuns,
// meus comentários, premiações) + o resumo (`useResumoForum`). Cache de 5 min, nenhum intervalo, nenhuma rota nova.
// Resumo ou premiações falhando não derrubam a lista; meus comentários falhando = "não sabemos" (`null`).
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { useResumoForum } from "@/hooks/useResumoForum";
import { useJogador } from "@/hooks/useJogador";
import { montarLista, presaveIdsAtivos, type PremioCru, type TopicoLista } from "@/lib/forum/lista";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

type Aba = "musicas" | "videos" | "albuns";

/**
 * Como hoje: `{ success, data: [] }` ou o próprio array; resposta ruim = erro (nunca "lista vazia").
 *
 * `incluirFotos` ("Performance em fotos", 23/12): só o FÓRUM pede os tópicos de foto. O servidor
 * esconde essa categoria de quem não pede (empirePlayController), então o Catálogo e o player
 * seguem sem ela — eles não têm onde tocar uma galeria. Só vale para vídeos.
 */
export async function lerLista(aba: Aba, incluirFotos = false): Promise<Record<string, unknown>[]> {
  const comFotos = incluirFotos && aba === "videos";
  const r = await fetch(`/api/empire-play/${aba}${comFotos ? "?incluirFotos=1" : ""}`);
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (j && j.success && Array.isArray(j.data)) return j.data;
  if (Array.isArray(j)) return j;
  throw new Error(`Falha ao ler ${aba}`);
}

async function lerMeusComentarios(tgId: string): Promise<string[]> {
  const r = await fetch(`/api/forum/meus-comentarios?tgId=${encodeURIComponent(tgId)}`);
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (!j?.success || !Array.isArray(j.data)) throw new Error("Falha ao ler meus comentários");
  return j.data.map(String);
}

/**
 * Chave de cache de uma lista do Fórum. A lista COM os tópicos de foto tem chave própria: com a
 * mesma chave do Catálogo, uma tela serviria a outra a lista errada sem nenhum pedido novo.
 */
export function chaveDaLista(aba: Aba, incluirFotos = false): unknown[] {
  return incluirFotos && aba === "videos" ? ["forum", "lista", aba, { fotos: true }] : ["forum", "lista", aba];
}

/** Lista crua de uma aba (mesma chave e mesma leitura da lista do Fórum: nenhum pedido a mais se ela já veio). */
export function useListaForumCrua(aba: Aba, ativa = true) {
  const fotos = aba === "videos";
  return useQuery({ queryKey: chaveDaLista(aba, fotos), queryFn: () => lerLista(aba, fotos), enabled: ativa, ...CATALOGO });
}

/** Campanhas de pre-save ativas (a leitura do carrossel/Para você); falhou = sem 🚀, a lista não é afetada. */
async function lerPresaveAtivos(): Promise<unknown[]> {
  const r = await fetch("/api/presave/banners-ativos");
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (!Array.isArray(j?.data)) throw new Error("Campanhas de pre-save indisponíveis");
  return j.data;
}

export type ListasForum = {
  lista: TopicoLista[];
  /** Carregando pela primeira vez (nenhuma das três listas chegou ainda). */
  carregando: boolean;
  /** As três listas falharam. */
  erro: boolean;
  /** Listas que falharam quando as outras chegaram (a tela avisa e deixa tentar de novo). */
  faltando: Aba[];
  /** Ainda não sabemos o que o jogador comentou (carregando, falhou ou sem login): "Não comentei" fica desabilitado. */
  semMeusComentarios: boolean;
  /** Já desistimos de saber (falhou ou sem login): a tela avisa por quê. */
  avisoMeusComentarios: boolean;
  tentarDeNovo: () => void;
};

export function useListasForum(): ListasForum {
  const { jogador } = useJogador();
  const musicas = useQuery({ queryKey: ["forum", "lista", "musicas"], queryFn: () => lerLista("musicas"), ...CATALOGO });
  // O Fórum é a única tela que mostra "Performance em fotos" (tópico com galeria, sem vídeo).
  const videos = useQuery({ queryKey: chaveDaLista("videos", true), queryFn: () => lerLista("videos", true), ...CATALOGO });
  const albuns = useQuery({ queryKey: ["forum", "lista", "albuns"], queryFn: () => lerLista("albuns"), ...CATALOGO });
  const meus = useQuery({
    queryKey: ["forum", "meus-comentarios", jogador?.id ?? null],
    queryFn: () => lerMeusComentarios(jogador!.id),
    enabled: !!jogador?.id,
    ...CATALOGO,
  });
  const premios = useQuery<PremioCru[]>({ queryKey: ["forum", "premios"], queryFn: () => api.listarAwardsTodos(), ...CATALOGO });
  const resumo = useResumoForum();
  const presave = useQuery({ queryKey: ["presave", "ativos"], queryFn: lerPresaveAtivos, ...CATALOGO });

  const comentados = useMemo(() => (meus.data ? new Set(meus.data) : null), [meus.data]);
  const presaveIds = useMemo(() => presaveIdsAtivos(presave.data), [presave.data]);
  const lista = useMemo(
    () =>
      montarLista({
        musicas: musicas.data,
        videos: videos.data,
        albuns: albuns.data,
        resumo: resumo.data ?? null,
        comentados,
        premios: premios.data ?? [],
        presaveIds,
      }),
    [musicas.data, videos.data, albuns.data, resumo.data, comentados, premios.data, presaveIds],
  );
  const abas = [
    ["musicas", musicas],
    ["videos", videos],
    ["albuns", albuns],
  ] as const;
  const algumaChegou = abas.some(([, q]) => q.isSuccess);
  const faltando = algumaChegou ? abas.filter(([, q]) => q.isError).map(([a]) => a) : [];
  return {
    lista,
    carregando: !algumaChegou && abas.some(([, q]) => q.isPending),
    erro: !algumaChegou && abas.every(([, q]) => q.isError),
    faltando,
    semMeusComentarios: comentados === null,
    avisoMeusComentarios: comentados === null && !meus.isFetching,
    tentarDeNovo: () => {
      for (const [, q] of abas) if (q.isError) void q.refetch();
    },
  };
}
