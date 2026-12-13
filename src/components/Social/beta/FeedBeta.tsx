// Feed do Social no Beta (fase 4, Task 10; a aba Vídeos é a `AbaVideos`, Task 12). Dados por página de 20 (`cursor` opaco do servidor), ordem por
// última atividade; a próxima página é pedida perto do fim da lista (nada do que a abertura pediu se repete).
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Rss } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fecharCamadasEDepois } from "@/hooks/useHistoryOverlay";
import { opcoesConsulta } from "@/lib/consultas";
import { TikTokViewer } from "@/components/Social/TikTokViewer";
import { paginasEmLista, ehStory } from "@/lib/social/feed";
import { redeParaServidor, type RedeFiltro } from "@/lib/social/abas";
import type { Post } from "@/lib/social/tipos";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { PostCard } from "./PostCard";
import { FileiraStories } from "./FileiraStories";
import { FolhaCurtidasReais } from "./FolhaCurtidasReais";
import { TelaPost } from "./TelaPost";
import { VisualizadorFoto } from "./VisualizadorFoto";
import { useRepostar } from "./useRepostar";
import { useSeguir } from "./useSeguir";
import { useAcoesPost } from "./useAcoesPost";
import type { ContextoSocial } from "./contexto";

const POR_PAGINA = 20;

/** Carregando com a forma do cartão `alta`: bloco alto de cantos de 24 px, autor e legenda por cima, trilho à direita. */
function EsqueletoCards() {
  return (
    <div aria-hidden="true" data-estado="carregando" className="flex flex-col gap-3 px-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="relative mx-auto h-[420px] w-full max-w-[36rem] animate-pulse overflow-hidden rounded-3xl bg-superficie-1 motion-reduce:animate-none md:h-[480px]">
          <div className="absolute right-0 top-1/2 grid w-14 -translate-y-1/2 justify-items-center gap-4 rounded-l-[28px] bg-superficie-2 py-4">
            <div className="size-6 rounded-full bg-superficie-2" />
            <div className="size-6 rounded-full bg-superficie-2" />
            <div className="size-6 rounded-full bg-superficie-2" />
          </div>
          <div className="absolute inset-x-0 bottom-0 space-y-2 pb-4 pl-4 pr-16">
            <div className="flex items-center gap-2">
              <div className="size-[34px] rounded-full bg-superficie-2" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-1/3 rounded bg-superficie-2" />
                <div className="h-2.5 w-1/4 rounded bg-superficie-2" />
              </div>
            </div>
            <div className="h-3 w-5/6 rounded bg-superficie-2" />
            <div className="h-3 w-2/3 rounded bg-superficie-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FeedBeta({
  rede,
  ctx,
  aoNovoStory,
  aoNovoPost,
}: {
  rede: RedeFiltro;
  ctx: ContextoSocial;
  aoNovoStory: () => void;
  aoNovoPost: () => void;
}) {
  const redePedida = redeParaServidor(rede);
  const consulta = useInfiniteQuery({
    queryKey: ["social", "feed", "feed", redePedida ?? "todas"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const data = await (api as any).listarPostsSocial({
        limite: POR_PAGINA,
        ordem: "atividade",
        rede: redePedida,
        cursor: pageParam ?? undefined,
      });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data as { itens: Post[]; proximoCursor: string | null };
    },
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    ...opcoesConsulta("social"),
  });
  const todos = useMemo(() => paginasEmLista(consulta.data?.pages ?? []), [consulta.data]);
  const posts = useMemo(() => todos.filter((p) => !ehStory(p)), [todos]);
  const idsVideo = useMemo(() => todos.filter((p) => p.tipo === "TikTok" && p.media_tipo === "video" && !!p.media_url).map((p) => p.id), [todos]);

  const acoes = useAcoesPost(ctx, (id) => todos.find((p) => p.id === id));
  const repost = useRepostar(ctx);
  const seguir = useSeguir(ctx);
  const [tiktok, setTiktok] = useState<{ ids: string[]; start: number } | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [curtidasReais, setCurtidasReais] = useState<Post | null>(null);
  // Tela do post: guarda o post que abriu e mostra a versão viva do cache (curtir/repostar daqui já chegam ao feed).
  const [telaPost, setTelaPost] = useState<Post | null>(null);
  const telaViva = telaPost ? (todos.find((p) => p.id === telaPost.id) ?? telaPost) : null;
  const ctxFeed: ContextoSocial = { ...ctx, abrirTikTok: (ids, start) => setTiktok({ ids, start }), abrirFoto: setFoto };

  // Próxima página ao chegar perto do fim (600 px antes): uma por vez, nunca repete post (junta por id).
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = consulta;
  useEffect(() => {
    if (!fim || !hasNextPage) return;
    const obs = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && !isFetchingNextPage && void fetchNextPage(), { rootMargin: "0px 0px 600px 0px" });
    obs.observe(fim);
    return () => obs.disconnect();
  }, [fim, hasNextPage, isFetchingNextPage, fetchNextPage, posts.length]);

  return (
    <div data-aba-social="feed">
      <FileiraStories ctx={ctxFeed} aoNovoStory={aoNovoStory} aoCurtir={(id) => void acoes.curtir(id)} likedPulse={acoes.likedPulse} />
      {consulta.isPending ? (
        <EsqueletoCards />
      ) : consulta.isError ? (
        <div role="alert" className="mx-4 rounded-[20px] bg-superficie-1 p-6 text-center">
          <p className="text-[15px] font-bold text-foreground">Não deu para carregar o feed.</p>
          <p className="mt-1 text-[13px] text-texto-secundario">Confira a conexão e tente de novo.</p>
          <button type="button" onClick={() => void consulta.refetch()} className={`mt-3 min-h-11 rounded-full bg-foreground px-5 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
            Tentar de novo
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="mx-4 flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-linha p-8 text-center">
          <Rss aria-hidden="true" className="size-8 text-texto-secundario" />
          <p className="text-[15px] font-bold text-foreground">{rede === "Todas" ? "Nenhum post ainda" : `Nenhum post no ${rede}`}</p>
          <p className="max-w-[18rem] text-[13px] leading-snug text-texto-secundario">
            {ctx.ativo ? "Toque no ＋ para lançar o primeiro hype de um dos seus artistas." : "Quando houver posts, eles aparecem aqui."}
          </p>
          {ctx.ativo && (
            <button type="button" onClick={aoNovoPost} className={`mt-1 min-h-11 rounded-full bg-foreground px-5 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
              Criar post
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4 pb-4">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              ctx={ctxFeed}
              likedPulse={acoes.likedPulse}
              aoCurtir={(id) => void acoes.curtir(id)}
              aoExcluir={(x) => void acoes.excluir(x)}
              aoCopiarLink={(x) => void acoes.copiarLink(x)}
              idsVideo={idsVideo}
              aoRepostar={ctx.ativo ? (x) => void repost.alternar(x) : undefined}
              repostou={repost.repostou(p)}
              repostando={repost.emAndamento === p.id}
              aoSeguir={seguir.oferece(p) ? (x) => void seguir.alternar(x) : undefined}
              seguindo={seguir.segue(p)}
              seguindoEmAndamento={seguir.emAndamento === p.id}
              aoAbrirCurtidasReais={setCurtidasReais}
              aoAbrirPost={setTelaPost}
            />
          ))}
        </div>
      )}
      {hasNextPage && (
        <div ref={setFim} className="py-3 text-center text-[12px] font-bold text-texto-secundario">
          {isFetchingNextPage ? "carregando…" : ""}
        </div>
      )}
      <AnimatePresence>
        {tiktok && (
          <TikTokViewer
            visual="beta"
            posts={todos}
            ids={tiktok.ids}
            startIndex={tiktok.start}
            myTgId={ctx.myTgId}
            onClose={() => setTiktok(null)}
            onLike={(id) => void acoes.curtir(id)}
            onOpenComments={ctx.abrirComentarios}
          />
        )}
      </AnimatePresence>
      <TelaPost
        post={telaViva}
        ctx={ctxFeed}
        aoFechar={() => setTelaPost(null)}
        aoCurtir={(id) => void acoes.curtir(id)}
        aoRepostar={ctx.ativo ? (x) => void repost.alternar(x) : undefined}
        repostou={telaViva ? repost.repostou(telaViva) : false}
        repostando={!!telaViva && repost.emAndamento === telaViva.id}
        pulso={!!telaViva && acoes.likedPulse === telaViva.id}
        aoAbrirCurtidasReais={setCurtidasReais}
        aoCopiarLink={(x) => void acoes.copiarLink(x)}
        idsVideo={idsVideo}
      />
      {/* A folha pode estar por cima da tela do post: tocar num jogador fecha as duas camadas e só então abre o perfil. */}
      <FolhaCurtidasReais
        post={curtidasReais}
        perfis={ctx.profiles}
        aoAbrirPerfil={(a, r) => fecharCamadasEDepois(() => ctx.abrirPerfil(a, r))}
        aoFechar={() => setCurtidasReais(null)}
      />
      {foto && <VisualizadorFoto url={foto} aoFechar={() => setFoto(null)} />}
    </div>
  );
}
