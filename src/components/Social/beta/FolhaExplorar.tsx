// Folha "Explorar": os posts mais recentes com imagem, numa grade de células de tamanhos variados (Feed do Beta).
// Camada com entrada própria no histórico (`Folha` → `useHistoryOverlay`); tocar num tile abre a `TelaPost` por cima,
// outra camada: voltar fecha o post, depois a grade. Leitura mínima: o pedido é `PEDIDO_EXPLORAR` (75 linhas por
// página, sem perfis); `handle` e `avatar` vêm dos perfis que o cliente já tem (`comPerfilDoAutor`).
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Compass } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Folha } from "@/components/Beta/Folha";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { paginasEmLista } from "@/lib/social/feed";
import { ehPostDoExplorar, PEDIDO_EXPLORAR } from "@/lib/social/explorar";
import { comPerfilDoAutor, type PerfilSocialApi } from "@/lib/social/perfil";
import type { Post } from "@/lib/social/tipos";
import { TikTokViewer } from "@/components/Social/TikTokViewer";
import { GradeExplorar } from "./GradeExplorar";
import { TelaPost } from "./TelaPost";
import { VisualizadorFoto } from "./VisualizadorFoto";
import { FolhaCurtidasReais } from "./FolhaCurtidasReais";
import { useRepostar } from "./useRepostar";
import { useAcoesPost } from "./useAcoesPost";
import { fecharCamadasEDepois } from "@/hooks/useHistoryOverlay";
import type { ContextoSocial } from "./contexto";

/** Carregando com a forma da grade: 6 quadrados cinza (uma 2x2 + cinco 1x1), sem texto. */
function EsqueletoGrade() {
  return (
    <div aria-hidden="true" data-estado="carregando" className="grid grid-cols-3 gap-[3px] [grid-auto-flow:row_dense]">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={`aspect-square animate-pulse rounded-[4px] bg-superficie-1 motion-reduce:animate-none ${i === 0 ? "col-span-2 row-span-2" : ""}`} />
      ))}
    </div>
  );
}

/** Quem rola de verdade: o ancestral com `overflow-y` (a folha), que o observador usa como raiz para a margem de 600 px valer. */
function ancestralRolavel(el: HTMLElement | null): HTMLElement | null {
  for (let e = el?.parentElement ?? null; e; e = e.parentElement) {
    const oy = getComputedStyle(e).overflowY;
    if (oy === "auto" || oy === "scroll") return e;
  }
  return null;
}

function ConteudoExplorar({ ctx, aberto }: { ctx: ContextoSocial; aberto: boolean }) {
  const consulta = useInfiniteQuery({
    queryKey: ["social", "feed", "explorar"], // sob "feed": curtir, apagar e publicar já atualizam esta lista (atualizarPostNoCache)
    initialPageParam: null as string | null,
    enabled: aberto,
    queryFn: async ({ pageParam }) => {
      const data = await (api as any).listarPostsSocial({ ...PEDIDO_EXPLORAR, cursor: pageParam ?? undefined });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data as { itens: Post[]; proximoCursor: string | null };
    },
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    ...opcoesConsulta("social"),
  });
  // O servidor já filtrou; filtrar de novo aqui é cinto e suspensório (Story nunca aparece, nem se a regra do servidor falhar).
  const posts = useMemo(
    () => paginasEmLista(consulta.data?.pages ?? []).filter(ehPostDoExplorar).map((p) => comPerfilDoAutor(p, ctx.profiles as PerfilSocialApi[])),
    [consulta.data, ctx.profiles],
  );

  const acoes = useAcoesPost(ctx, (id) => posts.find((p) => p.id === id));
  const repost = useRepostar(ctx);
  const [telaPost, setTelaPost] = useState<Post | null>(null);
  const [curtidasReais, setCurtidasReais] = useState<Post | null>(null);
  const [tiktok, setTiktok] = useState<{ ids: string[]; start: number } | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const telaViva = telaPost ? (posts.find((p) => p.id === telaPost.id) ?? telaPost) : null;
  // O ctx cru da SocialBeta tem abrirTikTok/abrirFoto vazios (o FeedBeta e a PaginaPerfil também
  // embrulham). Sem isto, "Abrir o vídeo em tela cheia" da TelaPost não faz nada quando o post veio
  // da grade — justo o caminho do TikTok. Travado em `social-explorar.mjs`, bloco `tela-cheia`.
  const ctxGrade: ContextoSocial = { ...ctx, abrirTikTok: (ids, start) => setTiktok({ ids, start }), abrirFoto: setFoto };

  // Próxima página ao chegar perto do fim (600 px antes): uma por vez.
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = consulta;
  useEffect(() => {
    if (!fim || !hasNextPage) return;
    const obs = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && !isFetchingNextPage && void fetchNextPage(), {
      root: ancestralRolavel(fim),
      rootMargin: "0px 0px 600px 0px",
    });
    obs.observe(fim);
    return () => obs.disconnect();
  }, [fim, hasNextPage, isFetchingNextPage, fetchNextPage, posts.length]);

  return (
    <div data-aba-social="explorar" className="pb-4">
      {consulta.isPending ? (
        <EsqueletoGrade />
      ) : consulta.isError ? (
        <div role="alert" className="rounded-[20px] bg-superficie-1 p-6 text-center">
          <p className="text-[15px] font-bold text-foreground">Não deu para carregar o Explorar.</p>
          <p className="mt-1 text-[13px] text-texto-secundario">Confira a conexão e tente de novo.</p>
          <button type="button" onClick={() => void consulta.refetch()} className={`mt-3 min-h-11 rounded-full bg-foreground px-5 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
            Tentar de novo
          </button>
        </div>
      ) : posts.length === 0 && !hasNextPage ? (
        // O vazio só vale quando NÃO há próxima página: página que veio sem nenhum post da grade ainda pode ter posts adiante.
        <div className="flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-linha p-8 text-center">
          <Compass aria-hidden="true" className="size-8 shrink-0 text-texto-secundario" />
          <p className="text-[15px] font-bold text-foreground">Nada para explorar ainda</p>
          <p className="max-w-[18rem] text-[13px] leading-snug text-texto-secundario">Quando houver posts com imagem, eles aparecem aqui.</p>
        </div>
      ) : (
        <GradeExplorar posts={posts} aoAbrir={setTelaPost} />
      )}
      {hasNextPage && (
        <div ref={setFim} className="py-3 text-center text-[12px] font-bold text-texto-secundario">
          {isFetchingNextPage ? "carregando…" : ""}
        </div>
      )}
      <TelaPost
        post={telaViva}
        ctx={ctxGrade}
        aoFechar={() => setTelaPost(null)}
        aoCurtir={(id) => void acoes.curtir(id)}
        aoRepostar={ctx.ativo ? (x) => void repost.alternar(x) : undefined}
        repostou={telaViva ? repost.repostou(telaViva) : false}
        repostando={!!telaViva && repost.emAndamento === telaViva.id}
        pulso={!!telaViva && acoes.likedPulse === telaViva.id}
        aoAbrirCurtidasReais={setCurtidasReais}
        aoCopiarLink={(x) => void acoes.copiarLink(x)}
        idsVideo={[]}
      />
      <AnimatePresence>
        {tiktok && (
          <TikTokViewer
            visual="beta"
            posts={posts}
            ids={tiktok.ids}
            startIndex={tiktok.start}
            myTgId={ctx.myTgId}
            onClose={() => setTiktok(null)}
            onLike={(id) => void acoes.curtir(id)}
            onOpenComments={ctx.abrirComentarios}
          />
        )}
      </AnimatePresence>
      {foto && <VisualizadorFoto url={foto} aoFechar={() => setFoto(null)} />}
      <FolhaCurtidasReais
        post={curtidasReais}
        perfis={ctx.profiles}
        aoAbrirPerfil={(a, r) => fecharCamadasEDepois(() => ctx.abrirPerfil(a, r))}
        aoFechar={() => setCurtidasReais(null)}
      />
    </div>
  );
}

export function FolhaExplorar({
  aberto,
  ctx,
  origem,
  aoFechar,
}: {
  aberto: boolean;
  ctx: ContextoSocial;
  origem: { x: number; y: number } | null;
  aoFechar: () => void;
}) {
  return (
    <Folha aberto={aberto} titulo="Explorar" aoFechar={aoFechar} movimento="beta" origem={origem}>
      {() => <ConteudoExplorar ctx={ctx} aberto={aberto} />}
    </Folha>
  );
}
