// Aba Vídeos do Social no Beta (fase 4, Task 12; spec 5.6.4): os TikToks em tela cheia, um por tela, deslizando para
// cima. É o `TikTokViewer` da Task 8 aberto como aba (não há visualizador novo): fica ao lado da lateral da casca no
// computador (`telaFixa`), o voltar fecha só ele e devolve a aba Feed. Dados de 20 em 20 (`cursor` opaco do servidor);
// a próxima página é pedida quando o vídeo à vista é um dos 3 últimos.
import { useEffect, useMemo } from "react";
import { Video } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { TikTokViewer } from "@/components/Social/TikTokViewer";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { paginasEmLista, ehStory, estadoDaAbaVideos } from "@/lib/social/feed";
import type { Post } from "@/lib/social/tipos";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { useAcoesPost } from "./useAcoesPost";
import type { ContextoSocial } from "./contexto";

const POR_PAGINA = 20;

export function AbaVideos({ ctx, aoFechar }: { ctx: ContextoSocial; aoFechar: () => void }) {
  const consulta = useInfiniteQuery({
    queryKey: ["social", "feed", "videos", "TikTok"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const data = await (api as any).listarPostsSocial({ rede: "TikTok", limite: POR_PAGINA, ordem: "data", cursor: pageParam ?? undefined });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data as { itens: Post[]; proximoCursor: string | null };
    },
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    ...opcoesConsulta("social"),
  });
  const todos = useMemo(() => paginasEmLista(consulta.data?.pages ?? []), [consulta.data]);
  const videos = useMemo(() => todos.filter((p) => !ehStory(p) && p.tipo === "TikTok" && p.media_tipo === "video" && !!p.media_url), [todos]);
  const ids = useMemo(() => videos.map((p) => p.id), [videos]);
  const acoes = useAcoesPost(ctx, (id) => todos.find((p) => p.id === id));
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = consulta;
  const estado = estadoDaAbaVideos({ qtdVideos: ids.length, hasNextPage: !!hasNextPage, isFetchingNextPage });
  // Páginas sem nenhum vídeo no meio: segue pedindo até achar um (ou acabar). Em erro para, a tela de erro tem "Tentar de novo".
  useEffect(() => {
    if (estado === "carregando" && hasNextPage && !isFetchingNextPage && !consulta.isError) void fetchNextPage();
  }, [estado, hasNextPage, isFetchingNextPage, consulta.isError, fetchNextPage]);

  if (consulta.isPending || (estado === "carregando" && !consulta.isError)) return <EsqueletoTela forma="lista" abas={false} raiz="div" n={3} />;
  if (consulta.isError) {
    return (
      <div role="alert" data-aba-social="videos" className="mx-4 rounded-[20px] bg-superficie-1 p-6 text-center">
        <p className="text-[15px] font-bold text-foreground">Não deu para carregar os vídeos.</p>
        <p className="mt-1 text-[13px] text-texto-secundario">Confira a conexão e tente de novo.</p>
        <button type="button" onClick={() => void consulta.refetch()} className={`mt-3 min-h-11 rounded-full bg-foreground px-5 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
          Tentar de novo
        </button>
      </div>
    );
  }
  if (estado === "vazio") {
    return (
      <div data-aba-social="videos" className="mx-4 flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-linha p-8 text-center">
        <Video aria-hidden="true" className="size-8 text-texto-secundario" />
        <p className="text-[15px] font-bold text-foreground">Nenhum vídeo ainda</p>
        <p className="max-w-[18rem] text-[13px] leading-snug text-texto-secundario">Quando houver vídeos do TikTok, eles aparecem aqui, um por tela.</p>
      </div>
    );
  }
  return (
    <TikTokViewer
      visual="beta"
      telaFixa
      posts={todos}
      ids={ids}
      startIndex={0}
      myTgId={ctx.myTgId}
      onClose={aoFechar}
      onLike={(id) => void acoes.curtir(id)}
      onOpenComments={ctx.abrirComentarios}
      aoChegarNoFim={() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      }}
    />
  );
}
