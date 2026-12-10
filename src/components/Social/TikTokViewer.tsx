// Player vertical do TikTok em tela cheia. Movido de src/routes/social.tsx (TikTokFeedViewer).
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Heart, MessageCircle, Play, Share2, Volume2, VolumeX, X } from "lucide-react";
import { resolveImg, driveVideo } from "@/lib/api";
import type { Post } from "@/lib/social/tipos";

// Player vertical 9:16 em tela cheia dos vídeos do TikTok — scroll-snap
// vertical (um vídeo por "página", igual o app original), autoplay só do
// vídeo que está de fato visível (IntersectionObserver, nunca mais de um
// tocando ao mesmo tempo) e toque no vídeo pausa/retoma. `ids` é a lista
// congelada no momento da abertura; cada post é lido ao vivo de `posts`
// pra curtida/comentário feito aqui refletir na hora.
export function TikTokViewer({
  posts,
  ids,
  startIndex,
  myTgId,
  onClose,
  onLike,
  onOpenComments,
}: {
  posts: Post[];
  ids: string[];
  startIndex: number;
  myTgId: string;
  onClose: () => void;
  onLike: (postId: string) => void;
  onOpenComments: (post: Post) => void;
}) {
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[130] bg-black">
      <div
        ref={containerRef}
        className="h-full w-full overflow-y-scroll snap-y snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {ids.map((id) => {
          const post = posts.find((p) => p.id === id);
          if (!post) return null;
          const liked = !!myTgId && !!post.analytics.likedBy?.includes(myTgId);
          return (
            <div key={id} className="relative h-full w-full snap-start flex items-center justify-center">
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
                className="absolute inset-0 w-full h-full object-cover"
                onClick={(e) => togglePlay(e.currentTarget)}
              />

              {activeId === id && paused && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="size-16 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                    <Play className="size-7 text-white fill-white ml-1" />
                  </div>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70 pointer-events-none" />

              <div className="absolute top-0 inset-x-0 pt-[max(1rem,env(safe-area-inset-top))] px-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  className="size-9 rounded-full bg-black/40 text-white grid place-items-center"
                  aria-label="Fechar"
                >
                  <X className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="size-9 rounded-full bg-black/40 text-white grid place-items-center"
                  aria-label={muted ? "Ativar som" : "Mutar"}
                >
                  {muted ? <VolumeX className="size-4.5" /> : <Volume2 className="size-4.5" />}
                </button>
              </div>

              <div className="absolute bottom-0 inset-x-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-4 pr-20 flex flex-col gap-1.5 text-white">
                <div className="flex items-center gap-2">
                  <div className="size-9 rounded-full overflow-hidden bg-secondary border border-white/20 flex items-center justify-center font-black shrink-0">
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
                  <span className="font-black text-sm truncate">{post.autor}</span>
                </div>
                {post.texto && <p className="text-sm leading-snug line-clamp-3 break-words">{post.texto}</p>}
              </div>

              <div className="absolute bottom-24 right-3 flex flex-col items-center gap-5 text-white">
                <button
                  type="button"
                  onClick={() => onLike(post.id)}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                >
                  <Heart className={`size-7 ${liked ? "fill-primary text-primary" : "text-white"}`} />
                  <span className="text-[11px] font-black">{post.analytics.likes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenComments(post)}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                >
                  <MessageCircle className="size-7" />
                  <span className="text-[11px] font-black">{post.analytics.comments}</span>
                </button>
                <button type="button" className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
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
