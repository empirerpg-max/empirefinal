// A tela do post (fase 4b, Task 10; R6): o post inteiro, por cima do feed ou do perfil. Foto COMO O JOGADOR ENVIOU
// (`object-contain`, até 70% da altura da tela, fundo de superfície; é aqui que o enquadramento escolhido no composer é
// respeitado por completo, porque no feed a janela é de altura fixa e apara), legenda INTEIRA em chão sólido (nunca por
// cima da foto), hashtags, trilho deitado com os mesmos três toques e a frase da curtida de jogador de verdade.
// É camada (`useHistoryOverlay`): abrir pelo ⋯ ou pelo tile da galeria é troca síncrona no mesmo toque, e um voltar fecha
// só ela. Estrutura do protótipo (`.tela`, `.molduraPost`, `.postCorpo`, `.legendaCheia`, `.acoesPost`, `.linhaReais`).
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Copy, Heart, ImageOff, MoreHorizontal, Play, Share2, User } from "lucide-react";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PostCarousel } from "@/components/Social/MidiaSocial";
import { CABECALHO_SEGURO, ESTILO_TELA_FIXA } from "@/components/Lancamento/beta/telaFixa";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { driveVideo, resolveImg } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { renderRichText } from "@/lib/richText";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { curtidasDeJogador, curtidasExibidas } from "@/lib/social/cartao";
import { linkDoPost, tempoRelativo } from "@/lib/social/feed";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { TrilhoAcoes } from "./TrilhoAcoes";
import type { ContextoSocial } from "./contexto";

export function TelaPost({
  post,
  ctx,
  aoFechar,
  aoCurtir,
  aoRepostar,
  repostou,
  repostando,
  pulso,
  aoAbrirCurtidasReais,
  aoCopiarLink,
  idsVideo,
}: {
  /** `null` = fechada. */
  post: Post | null;
  ctx: ContextoSocial;
  aoFechar: () => void;
  aoCurtir: (id: string) => void;
  aoRepostar?: (p: Post) => void;
  repostou?: boolean;
  repostando?: boolean;
  pulso?: boolean;
  /** Abre a folha "Quem curtiu de verdade" por cima desta tela (síncrono, no mesmo toque do menu/da linha). */
  aoAbrirCurtidasReais: (p: Post) => void;
  aoCopiarLink?: (p: Post) => void;
  /** Ids dos vídeos de TikTok da lista de onde o post veio (o player desliza entre eles); sem isso, só este. */
  idsVideo?: string[];
}) {
  const { fechar } = useHistoryOverlay(!!post, aoFechar);
  const [menu, setMenu] = useState(false);
  const [quebrou, setQuebrou] = useState(false);
  const raiz = useRef<HTMLElement | null>(null);
  const idDoPost = post?.id;
  useEffect(() => setQuebrou(false), [idDoPost]);
  // Foco na tela só ao abrir (efeito passivo: depois de o menu devolver o foco ao ⋯ que o abriu).
  useEffect(() => {
    if (idDoPost) raiz.current?.focus({ preventScroll: true });
  }, [idDoPost]);
  if (!post) return null;

  const reais = curtidasDeJogador(post);
  const euCurti = !!post.analytics.likedBy?.includes(ctx.myTgId);
  const texto = (post.texto || "").trim();
  const handle = post.handle ? post.handle.replace(/^@/, "") : "";
  const quando = tempoRelativo(new Date(post.data).getTime());
  const video = post.media_tipo === "video";
  const tiktokVideo = post.tipo === "TikTok" && video && !!post.media_url;
  const fotos = post.extra_media?.length ? [post.media_url!, ...post.extra_media] : null;

  const compartilhar = () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      void navigator.share({ url: linkDoPost(window.location.origin, post.id) }).catch(() => {});
    } else aoCopiarLink?.(post);
  };
  const acoesMenu: AcaoMenu[] = [
    // Troca de camada no mesmo toque: o menu fecha e a folha abre de forma SÍNCRONA (reaproveita a entrada do histórico).
    ...(reais > 0 ? [{ id: "curtidas", rotulo: `Quem curtiu de verdade · ${reais}`, icone: Heart, aoEscolher: () => aoAbrirCurtidasReais(post) }] : []),
    { id: "compartilhar", rotulo: "Compartilhar", icone: Share2, aoEscolher: compartilhar },
    ...(aoCopiarLink ? [{ id: "link", rotulo: "Copiar link", icone: Copy, aoEscolher: () => aoCopiarLink(post) }] : []),
    // Muda de tela: o menu sai primeiro (`navega`) e só então esta tela fecha e o perfil abre (nenhuma entrada órfã).
    { id: "perfil", rotulo: handle ? `Ver perfil de @${handle}` : `Ver perfil de ${post.autor}`, icone: User, navega: true, aoEscolher: () => fechar(() => ctx.abrirPerfil(post.autor, post.tipo)) },
  ];

  const midia = !post.media_url ? null : tiktokVideo ? (
    <div className="relative mx-auto aspect-[9/16] max-h-[70dvh] w-full">
      <video src={driveVideo(post.media_url)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-contain" />
      <button
        type="button"
        aria-label="Abrir o vídeo em tela cheia"
        onClick={() => {
          haptic.selection();
          const ids = idsVideo?.length ? idsVideo : [post.id];
          ctx.abrirTikTok(ids, Math.max(0, ids.indexOf(post.id)));
        }}
        className="absolute inset-0 z-[1] grid place-items-center"
      >
        <span className="grid size-14 place-items-center rounded-full border border-vidro-acoes-linha bg-vidro-acoes backdrop-blur-sm">
          <Play aria-hidden="true" className="ml-0.5 size-6 fill-texto-sobre-midia text-texto-sobre-midia" />
        </span>
      </button>
    </div>
  ) : fotos ? (
    <PostCarousel urls={fotos} resolveUrl={resolveImg} />
  ) : video ? (
    <video src={driveVideo(post.media_url)} controls playsInline preload="metadata" data-foto-post="" className="block h-auto max-h-[70dvh] w-full object-contain" />
  ) : quebrou ? (
    <div data-foto-quebrada="" className="grid aspect-[4/3] w-full place-items-center text-texto-secundario">
      <ImageOff aria-hidden="true" className="size-8" />
    </div>
  ) : (
    <img
      data-foto-post=""
      src={resolveImg(post.media_url)}
      alt=""
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setQuebrou(true)}
      className="block h-auto max-h-[70dvh] w-full object-contain"
    />
  );

  return (
    <section
      ref={raiz}
      role="dialog"
      aria-label={`Post de ${post.autor}`}
      tabIndex={-1}
      data-tela-post=""
      className="fixed inset-0 z-[125] min-w-0 bg-background text-foreground outline-none"
      style={ESTILO_TELA_FIXA}
    >
      <div data-conteudo-beta="" className="mx-auto flex h-full w-full min-w-0 max-w-[640px] flex-col">
        <header className="flex shrink-0 items-center gap-1 border-b border-linha px-2" style={CABECALHO_SEGURO}>
          <button type="button" aria-label="Voltar" onClick={() => fechar()} className={`grid size-11 shrink-0 place-items-center rounded-full text-foreground ${CLASSE_TOQUE}`}>
            <ArrowLeft aria-hidden="true" className="size-6" />
          </button>
          <h2 className="min-w-0 flex-1 break-words px-1 text-[15.5px] font-extrabold leading-tight">Post de {post.autor}</h2>
          <button type="button" data-mais-post="" aria-label="Opções do post" onClick={() => setMenu(true)} className={`grid size-11 shrink-0 place-items-center rounded-full text-foreground ${CLASSE_TOQUE}`}>
            <MoreHorizontal aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8">
          {midia && (
            <div data-moldura-post="" className="relative flex min-w-0 items-center justify-center overflow-hidden bg-superficie-2 [&>div:first-child]:mb-0">
              {midia}
            </div>
          )}
          <div className="min-w-0 px-4 pt-3">
            <button
              type="button"
              onClick={() => fechar(() => ctx.abrirPerfil(post.autor, post.tipo))}
              className={`flex min-h-11 w-full min-w-0 items-center gap-2 text-left ${CLASSE_TOQUE}`}
            >
              <AvatarSocial nome={post.autor} foto={post.avatar} className="size-[34px]" />
              <span className="min-w-0 flex-1 py-1">
                <span className="flex min-w-0 flex-wrap items-center gap-x-1 text-[14.5px] font-extrabold leading-tight text-foreground">
                  <span className="min-w-0 break-words">{post.autor}</span>
                  <VerifiedBadge className="size-3.5 shrink-0" />
                </span>
                <span className="block min-w-0 break-words text-[11.5px] leading-tight text-texto-secundario">
                  {handle ? `@${handle} · ` : ""}
                  {quando}
                </span>
              </span>
            </button>
            {texto && (
              <p data-legenda-post="" className="mt-2.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground">
                {renderRichText(texto, { hashtags: true })}
              </p>
            )}
            {reais > 0 && (
              <button
                type="button"
                data-linha-reais=""
                onClick={() => aoAbrirCurtidasReais(post)}
                className={`mt-3.5 flex min-h-11 w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-[14px] border border-linha-destaque-controle bg-destaque/10 px-3 py-2.5 text-left text-[12.5px] font-bold text-foreground ${CLASSE_TOQUE}`}
              >
                <Heart aria-hidden="true" className="size-4 shrink-0 fill-destaque text-destaque" />
                <span className="min-w-0 break-words">
                  <b className="font-black text-texto-destaque">{reais}</b> {reais === 1 ? "jogador curtiu de verdade" : "jogadores curtiram de verdade"}
                </span>
                <span className="ml-auto min-w-0 break-words font-bold text-texto-secundario">de {curtidasExibidas(post, Date.now()).toLocaleString("pt-BR")} no total</span>
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-texto-secundario" />
              </button>
            )}
            <TrilhoAcoes
              densidade="rente"
              post={post}
              euCurti={euCurti}
              pulso={!!pulso}
              nReposts={post.reposts?.length ?? 0}
              repostou={repostou}
              repostando={repostando}
              aoCurtir={() => aoCurtir(post.id)}
              aoComentar={() => ctx.abrirComentarios(post)}
              aoRepostar={aoRepostar ? () => aoRepostar(post) : undefined}
            />
          </div>
        </div>
      </div>
      <ActionSheet aberto={menu} titulo="Opções do post" acoes={acoesMenu} aoFechar={() => setMenu(false)} />
    </section>
  );
}
