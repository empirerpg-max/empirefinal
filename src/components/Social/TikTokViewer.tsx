// Player vertical do TikTok em tela cheia. Movido de src/routes/social.tsx (TikTokFeedViewer).
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Heart, MessageCircle, Play, Share2, Volume2, VolumeX, X } from "lucide-react";
import { resolveImg, driveVideo } from "@/lib/api";
import { comentariosExibidos, curtidasExibidas } from "@/lib/social/cartao";
import { formatarSeguidores } from "@/lib/social/seguidores";
import type { Post } from "@/lib/social/tipos";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ESTILO_TELA_FIXA } from "@/components/Lancamento/beta/telaFixa";

// Player vertical 9:16 em tela cheia dos vídeos do TikTok — scroll-snap
// vertical (um vídeo por "página", igual o app original), autoplay só do
// vídeo que está de fato visível (IntersectionObserver, nunca mais de um
// tocando ao mesmo tempo) e toque no vídeo pausa/retoma. `ids` é a lista
// congelada no momento da abertura; cada post é lido ao vivo de `posts`
// pra curtida/comentário feito aqui refletir na hora.
/**
 * Palco do vídeo. No Beta, a partir de 1000 px, é uma caixa 9:16 centrada que cabe na altura: o vídeo aparece
 * INTEIRO (o dono mandou o print do 9:16 esticado e cortado num monitor largo, 12/12). Abaixo disso, e na versão
 * anterior, ele é transparente — devolve exatamente a árvore de hoje, sem um `div` a mais, porque o
 * `social-pecas-antigas` compara essa peça pixel a pixel com a base.
 */
function PalcoVideo({ beta, children }: { beta: boolean; children: React.ReactNode }) {
  if (!beta) return <>{children}</>;
  return (
    <div
      data-palco-video=""
      className="relative h-full w-full min-[1000px]:h-[calc(100%-2rem)] min-[1000px]:w-auto min-[1000px]:aspect-[9/16] min-[1000px]:overflow-hidden min-[1000px]:rounded-2xl min-[1000px]:bg-veu-100 min-[1000px]:shadow-2xl"
    >
      {children}
    </div>
  );
}

export function TikTokViewer({
  posts,
  ids,
  startIndex,
  myTgId,
  onClose,
  onLike,
  onOpenComments,
  visual = "antigo",
  telaFixa = false,
  aoChegarNoFim,
}: {
  posts: Post[];
  ids: string[];
  startIndex: number;
  myTgId: string;
  onClose: () => void;
  onLike: (postId: string) => void;
  onOpenComments: (post: Post) => void;
  /** R14: "beta" = contraste medível (hex), texto que quebra, botões maiores. Alvo de toque e voltar valem nas duas. */
  visual?: "antigo" | "beta";
  /** Beta, como aba (fase 4, Task 12): fica ao lado da lateral da casca no computador (`ESTILO_TELA_FIXA`), não cobre tudo. */
  telaFixa?: boolean;
  /** Avisa quando o vídeo à vista está entre os 3 últimos da lista (a aba Vídeos pede a próxima página). */
  aoChegarNoFim?: () => void;
}) {
  const beta = visual === "beta";
  // Camada por cima: entrada própria no histórico (voltar fecha só o player).
  const { fechar } = useHistoryOverlay(true, onClose);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const [activeId, setActiveId] = useState<string | null>(ids[startIndex] || null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);

  // Começa já rolado no vídeo que foi tocado no feed, sem animação.
  useEffect(() => {
    const el = containerRef.current;
    const slide = el?.children[startIndex] as HTMLElement | undefined;
    if (el && slide) el.scrollTo({ top: slide.offsetTop, behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          const id = video.dataset.postId;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            if (id) setActiveId(id);
            setPaused(false);
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      },
      { root: el, threshold: [0, 0.6, 1] },
    );
    videoRefs.current.forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  }, [ids]);

  // Perto do fim da lista: a aba Vídeos busca a próxima página (a lista `ids` cresce sem reiniciar a rolagem).
  useEffect(() => {
    if (!aoChegarNoFim || !activeId) return;
    const i = ids.indexOf(activeId);
    if (i >= 0 && i >= ids.length - 3) aoChegarNoFim();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, ids.length]);

  const togglePlay = (video: HTMLVideoElement) => {
    if (video.paused) {
      video.play().catch(() => {});
      setPaused(false);
    } else {
      video.pause();
      setPaused(true);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-peca-social="tiktok" style={telaFixa ? ESTILO_TELA_FIXA : undefined}
      // No computador (Beta) a PÁGINA usa o fundo do app e o palco fica preto: é o que separa o player do resto,
      // como no TikTok do navegador. No celular, e na versão anterior, tudo continua preto de ponta a ponta.
      className={`toque-44 fixed inset-0 z-[130] bg-veu-100${beta ? " peca-visual-beta min-[1000px]:bg-background" : ""}`}
    >
      <div
        ref={containerRef}
        className="h-full w-full overflow-y-scroll snap-y snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {ids.map((id) => {
          const post = posts.find((p) => p.id === id);
          if (!post) return null;
          const liked = !!myTgId && !!post.analytics.likedBy?.includes(myTgId);
          return (
            <div key={id} className={`relative h-full w-full snap-start flex items-center justify-center${beta ? " min-[1000px]:gap-3" : ""}`}>
              {/* No computador (Beta) o conteúdo vai num PALCO 9:16 centrado — vídeo inteiro, como no TikTok do
                  navegador. No celular, e na versão anterior, o palco não existe: o desenho é o mesmo de sempre. */}
              <PalcoVideo beta={beta}>
              <video
                ref={(el) => {
                  if (el) videoRefs.current.set(id, el);
                  else videoRefs.current.delete(id);
                }}
                data-post-id={id}
                src={driveVideo(post.media_url)}
                loop
                playsInline
                muted={muted}
                preload="metadata"
                className={`absolute inset-0 w-full h-full object-cover${beta ? " min-[1000px]:object-contain" : ""}`}
                onClick={(e) => togglePlay(e.currentTarget)}
              />

              {activeId === id && paused && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="size-16 rounded-full bg-veu-50 backdrop-blur-sm flex items-center justify-center">
                    <Play className="size-7 text-texto-principal fill-white ml-1" />
                  </div>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-b from-veu-50 via-transparent to-veu-70 pointer-events-none" />

              <div className="absolute top-0 inset-x-0 pt-[max(1rem,env(safe-area-inset-top))] px-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => fechar()}
                  className={`${beta ? "size-11 bg-veu-55" : "size-9 bg-veu-40"} rounded-full text-texto-sobre-midia grid place-items-center`}
                  aria-label="Fechar"
                >
                  <X className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`${beta ? "size-11 bg-veu-55" : "size-9 bg-veu-40"} rounded-full text-texto-sobre-midia grid place-items-center`}
                  aria-label={muted ? "Ativar som" : "Mutar"}
                >
                  {muted ? <VolumeX className="size-4.5" /> : <Volume2 className="size-4.5" />}
                </button>
              </div>

              <div className="absolute bottom-0 inset-x-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-4 pr-20 flex flex-col gap-1.5 text-texto-sobre-midia">
                <div className="flex items-center gap-2">
                  <div className="size-9 rounded-full overflow-hidden bg-secondary border border-linha-4 flex items-center justify-center font-black shrink-0">
                    {post.avatar ? (
                      <img
                        src={resolveImg(post.avatar) || post.avatar}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-[11px]">{post.autor[0]}</span>
                    )}
                  </div>
                  <span className={`font-black text-sm ${beta ? "break-words min-w-0" : "truncate"}`}>{post.autor}</span>
                </div>
                {post.texto && <p className={`${beta ? "text-[15px] text-[color:var(--social-texto-midia)] [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]" : "text-sm"} leading-snug line-clamp-3 break-words`}>{post.texto}</p>}
              </div>

              </PalcoVideo>

              <div
                data-acoes-video=""
                className={`absolute bottom-24 right-3 flex flex-col items-center gap-5 text-texto-sobre-midia${beta ? " min-[1000px]:static min-[1000px]:self-end min-[1000px]:mb-10" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onLike(post.id)}
                  aria-label={liked ? "Descurtir" : "Curtir"}
                  className={`flex flex-col items-center gap-1 active:scale-90 transition-transform${beta ? " min-h-11 min-w-11 justify-center" : ""}`}
                >
                  <Heart className={`size-7 ${liked ? "fill-primary text-primary" : "text-texto-sobre-midia"}`} />
                  <span className={`${beta ? "text-xs" : "text-[11px]"} font-black`}>{beta ? formatarSeguidores(curtidasExibidas(post, Date.now())) : post.analytics.likes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenComments(post)}
                  aria-label="Comentários"
                  className={`flex flex-col items-center gap-1 active:scale-90 transition-transform${beta ? " min-h-11 min-w-11 justify-center" : ""}`}
                >
                  <MessageCircle className="size-7" />
                  {!post.trancado && (
                    <span className={`${beta ? "text-xs" : "text-[11px]"} font-black`}>{beta ? comentariosExibidos(post, Date.now()) : post.analytics.comments}</span>
                  )}
                </button>
                <button type="button" aria-label="Compartilhar" className={`flex flex-col items-center gap-1 active:scale-90 transition-transform${beta ? " min-h-11 min-w-11 justify-center" : ""}`}>
                  <Share2 className="size-7" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
