// Mídia de post do Social (foto/vídeo, carrossel, trecho de áudio, story de música).
// Movido de src/routes/social.tsx sem mudança (Task 8 da fase 4); só ganhou `export`.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Disc, Music, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { resolveImg, driveVideo } from "@/lib/api";
import { extractDriveFileId, extractYouTubeId, loadYouTubeIframeApi } from "@/components/EmpirePlay/MusicPlayer";

// Renderiza a mídia de um post — imagem (comportamento de sempre) ou vídeo
// (com controles nativos, tocando via /api/media/video — mesmo proxy
// autenticado com suporte a Range request pra dar seek). `resolveUrl` é a
// função `driveImg`/`resolveImg` já em uso no componente chamador, pra não
// duplicar a lógica de resolução de link.
export function PostMedia({
  url,
  tipo,
  className,
  resolveUrl,
  muted,
  onImageClick,
}: {
  url?: string;
  tipo?: string;
  className?: string;
  resolveUrl: (u?: string) => string | undefined;
  muted?: boolean;
  /** Presente só pra foto (não vídeo) — abre ela inteira em vez do card abrir comentário. */
  onImageClick?: () => void;
}) {
  if (!url) return null;
  if (tipo === "video") {
    return (
      <video
        src={driveVideo(url)}
        controls
        playsInline
        preload="metadata"
        muted={muted}
        className={className}
      />
    );
  }
  return (
    <img
      loading="lazy"
      decoding="async"
      src={resolveUrl(url)}
      className={className}
      referrerPolicy="no-referrer"
      onClick={
        onImageClick
          ? (e) => {
              e.stopPropagation();
              onImageClick();
            }
          : undefined
      }
    />
  );
}

// Carrossel de fotos do Feed (até 10) — setinhas nas laterais pra avançar,
// além do swipe já suportado pelo scroll horizontal com snap. Sem as
// setinhas, quem usa mouse (desktop) não tinha nenhum jeito de trocar de
// foto, só quem usa touch.
export function PostCarousel({
  urls,
  resolveUrl,
  onImageClick,
  folgaDireita,
}: {
  urls: string[];
  resolveUrl: (u?: string) => string | undefined;
  onImageClick?: (url: string) => void;
  /** Recua a seta "próxima" para a esquerda do trilho de ações (post alto do Beta: o trilho fica na borda direita, no meio da foto, e cobria a seta). */
  folgaDireita?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  function goTo(i: number) {
    const clamped = Math.max(0, Math.min(urls.length - 1, i));
    setIndex(clamped);
    const el = scrollerRef.current;
    if (el) {
      el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    }
  }

  return (
    <div className="relative mb-3.5">
      <div
        ref={scrollerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientWidth > 0) setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex gap-0 overflow-x-auto snap-x snap-mandatory rounded-[1.25rem] border border-linha [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {urls.map((url, idx) => (
          <div key={idx} className="aspect-square w-full shrink-0 snap-center bg-secondary overflow-hidden">
            <PostMedia
              url={url}
              tipo="imagem"
              resolveUrl={resolveUrl}
              className="w-full h-full object-cover"
              onImageClick={onImageClick ? () => onImageClick(url) : undefined}
            />
          </div>
        ))}
      </div>

      {index > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goTo(index - 1);
          }}
          className="absolute left-2 top-1/2 -translate-y-1/2 size-8 rounded-full bg-veu-60 text-texto-sobre-midia grid place-items-center"
          aria-label="Foto anterior"
        >
          <ChevronLeft className="size-4" />
        </button>
      )}
      {index < urls.length - 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goTo(index + 1);
          }}
          data-seta-proxima=""
          className={`absolute ${folgaDireita ? "right-[66px]" : "right-2"} top-1/2 -translate-y-1/2 size-8 rounded-full bg-veu-60 text-texto-sobre-midia grid place-items-center`}
          aria-label="Próxima foto"
        >
          <ChevronRight className="size-4" />
        </button>
      )}

      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-veu-60 text-texto-sobre-midia text-[10px] font-black">
        {index + 1}/{urls.length}
      </span>
    </div>
  );
}

// Fonte tocável de verdade pra tag <audio>: link do Drive precisa passar
// pelo proxy /api/media/audio do backend (suporta Range, contorna CORS) —
// usar o link "cru" do Drive, ou pior, a URL de /preview (feita pra
// <iframe>, não pra <audio>), resultava em áudio que não tocava nada,
// mesmo sem erro nenhum aparecer.
export function resolvePlayableAudioSrc(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  const isDrive =
    trimmed.includes("drive.google.com") ||
    trimmed.includes("docs.google.com") ||
    trimmed.includes("googleusercontent.com");
  const driveId = extractDriveFileId(trimmed);
  if (isDrive && driveId) return `/api/media/audio?id=${driveId}`;
  return trimmed;
}

// Badge de "toca o trecho da música anexada" numa publicação do feed —
// clique reproduz só o pedaço escolhido (startSec..startSec+durationSec) e
// para sozinho no fim, sem precisar de player externo. Algumas faixas do
// catálogo ainda não têm arquivo de áudio no Drive cadastrado — só um link
// do YouTube (coluna "ID do arquivo" da aba Musicas) — nesse caso toca via
// IFrame API do YouTube (oculto, só o áudio importa aqui) em vez de um
// <audio src> que nunca ia funcionar com uma URL de página do YouTube.
let ytBadgeSeq = 0;
export function PostAudioBadge({ audio }: { audio: { titulo: string; url: string; startSec: number; durationSec: number } }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const ytPlayerRef = useRef<any>(null);
  const ytContainerId = useRef(`post-audio-yt-${++ytBadgeSeq}`);
  const ytIntervalRef = useRef<number | null>(null);
  const ytVideoId = useMemo(() => extractYouTubeId(audio.url), [audio.url]);

  function stopYtWatcher() {
    if (ytIntervalRef.current !== null) {
      window.clearInterval(ytIntervalRef.current);
      ytIntervalRef.current = null;
    }
  }

  useEffect(() => stopYtWatcher, []);

  async function toggleYoutube() {
    if (playing) {
      ytPlayerRef.current?.pauseVideo?.();
      stopYtWatcher();
      setPlaying(false);
      return;
    }
    try {
      await loadYouTubeIframeApi();
      if (!ytPlayerRef.current) {
        await new Promise<void>((resolve) => {
          ytPlayerRef.current = new (window as any).YT.Player(ytContainerId.current, {
            videoId: ytVideoId,
            events: { onReady: () => resolve() },
          });
        });
      }
      const player = ytPlayerRef.current;
      player.seekTo(audio.startSec, true);
      player.playVideo();
      setPlaying(true);
      stopYtWatcher();
      ytIntervalRef.current = window.setInterval(() => {
        const current = player.getCurrentTime?.() ?? 0;
        if (current >= audio.startSec + audio.durationSec) {
          player.pauseVideo();
          stopYtWatcher();
          setPlaying(false);
        }
      }, 300);
    } catch {
      toast.error("Não foi possível tocar esse áudio. Tente novamente em instantes.");
      setPlaying(false);
    }
  }

  function toggle() {
    if (ytVideoId) {
      toggleYoutube();
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
      return;
    }
    if (!el.src) {
      // Antes falhava calado (play() nem chegava a ser chamado de verdade
      // com src vazio) — clicar não fazia NADA visível, parecia botão
      // quebrado. Agora avisa o motivo real em vez de ficar em silêncio.
      toast.error("Não foi possível carregar esse áudio.");
      return;
    }
    el.currentTime = audio.startSec;
    el.play()
      .then(() => setPlaying(true))
      .catch(() => {
        toast.error("Não foi possível tocar esse áudio. Tente novamente em instantes.");
        setPlaying(false);
      });
  }

  return (
    <div
      onClick={(e) => {
        // O post inteiro tem um onClick por baixo pra abrir o modal de
        // comentário — sem isso, clicar em QUALQUER parte do badge (não só
        // no botão de play) abria o comentário em vez de tocar o áudio.
        e.stopPropagation();
        toggle();
      }}
      className="flex items-center gap-2 mb-3.5 px-3 py-2 rounded-full bg-superficie-1 border border-linha w-fit max-w-full cursor-pointer"
    >
      {ytVideoId ? (
        <div id={ytContainerId.current} className="w-px h-px opacity-0 pointer-events-none fixed bottom-0 right-0" />
      ) : (
        <audio
          ref={audioRef}
          src={resolvePlayableAudioSrc(audio.url)}
          preload="none"
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.currentTime >= audio.startSec + audio.durationSec) {
              el.pause();
              setPlaying(false);
            }
          }}
          onEnded={() => setPlaying(false)}
        />
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        className="size-6 rounded-full bg-primary text-primary-foreground shrink-0 grid place-items-center active:scale-90 transition-transform"
      >
        {playing ? <Pause className="size-3" /> : <Play className="size-3 ml-0.5" />}
      </button>
      <span className="text-[11px] font-bold truncate">{audio.titulo}</span>
    </div>
  );
}

// Story compartilhando música — capa borrada de fundo (efeito "disco
// tocando"), capa nítida centralizada e nome da faixa/artista, com o
// trecho de áudio escolhido tocando (ou não, se "sem som") por baixo.
export function StoryMusicCard({
  material,
  audio,
  autoplay,
}: {
  material: { titulo: string; artista: string; capaUrl?: string; topicId?: string; tipo?: string };
  audio?: { url: string; startSec: number; durationSec: number } | null;
  autoplay: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [muted, setMuted] = useState(!autoplay);
  const navigate = useNavigate();

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audio) return;
    if (autoplay && !muted) {
      el.currentTime = audio.startSec;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, muted, audio?.url]);

  const cover = material.capaUrl ? resolveImg(material.capaUrl) : undefined;

  return (
    <div className="relative w-full h-full overflow-hidden bg-veu-100">
      {cover && (
        <img
          src={cover}
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-50"
          referrerPolicy="no-referrer"
          aria-hidden="true"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-veu-40 via-veu-10 to-veu-70" />
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center gap-5 px-8">
        <div className="size-48 max-w-[70%] aspect-square rounded-2xl overflow-hidden shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] border border-linha bg-secondary">
          {cover ? (
            <img src={cover} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-full h-full grid place-items-center">
              <Music className="size-10 text-texto-sobre-midia-40" />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!material.topicId) return;
            navigate({
              to: "/empire-play/forum",
              search: { tab: material.tipo === "album" ? "albuns" : "musicas", id: material.topicId },
            });
          }}
          className="text-center"
        >
          {material.tipo === "album" && (
            <span className="inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full bg-superficie-3 backdrop-blur-md border border-linha-4 text-[9px] font-black uppercase text-texto-principal">
              <Disc className="size-2.5" /> Álbum
            </span>
          )}
          <p className="text-texto-sobre-midia font-black text-lg leading-tight truncate max-w-[16rem]">{material.titulo}</p>
          <p className="text-texto-sobre-midia-70 text-xs font-bold truncate max-w-[16rem]">{material.artista}</p>
        </button>
        {audio && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-superficie-3 backdrop-blur-md border border-linha-4"
          >
            {muted ? <VolumeX className="size-3.5 text-texto-principal" /> : <Volume2 className="size-3.5 text-texto-principal" />}
            <span className="text-[10px] font-black uppercase text-texto-sobre-midia">{muted ? "Sem som" : "Com som"}</span>
          </button>
        )}
      </div>
      {audio && (
        <audio
          ref={audioRef}
          src={resolvePlayableAudioSrc(audio.url)}
          preload="none"
          loop={false}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.currentTime >= audio.startSec + audio.durationSec) {
              el.currentTime = audio.startSec;
              el.play().catch(() => {});
            }
          }}
        />
      )}
    </div>
  );
}
