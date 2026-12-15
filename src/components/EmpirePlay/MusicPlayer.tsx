import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  X,
  Maximize2,
  Minimize2,
  FileText,
  FileWarning,
  Loader2,
  Disc,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { SmartImg } from "@/components/SmartImg";
import { haptic } from "@/lib/telegram";
import { parseLrc, findCurrentLrcLineIndex } from "@/lib/lrc";
import { useEmpirePlayer } from "./PlayerContext";
import { useBeta } from "@/hooks/useBeta";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { layoutPlayer, type ControlesPlayer } from "@/lib/player/layout";
import { MiniPlayerBeta } from "@/components/Player/MiniPlayerBeta";
import { zVideoDoPlayer } from "@/lib/player/sobreposicao";
import { PlayerExpandidoBeta, type RetanguloVideo } from "@/components/Player/PlayerExpandidoBeta";

export interface PlayableTrack {
  id?: string;
  titulo: string;
  artista: string;
  capa_url?: string;
  drive_url?: string;
  stream_url?: string;
  audio_url?: string;
  letra?: string;
  // LRC ("[mm:ss.cc]texto" por linha) — quando presente, a tela de letra
  // vira sincronizada (acompanha o áudio) em vez de texto estático.
  letraSincronizada?: string | null;
  // ID do tópico no Telegram — usado pra casar essa faixa com o tópico do
  // Fórum na hora de exibir karaoke sincronizado por lá.
  telegramTopicId?: string | null;
  duracao?: string;
  album?: string;
  url?: string;
  link?: string;
  metacriticAvg?: number | string | null;
  /** Aba do fórum onde este item aparece ("musicas", por padrão). */
  forumTab?: string;
  /** Foto de perfil do artista (aba ARTISTAS) — distinta de capa_url. */
  artista_foto_url?: string;
}

interface MusicPlayerProps {
  currentTrack: PlayableTrack | null;
  playlist?: PlayableTrack[];
  onClose: () => void;
  onTrackChange?: (track: PlayableTrack) => void;
  /** Tamanho da casca (só o Beta usa: barra de ponta a ponta no computador). */
  tamanho?: TamanhoCasca;
  /** Beta no celular: a barra de 5 abas está embaixo (tela empilhada não tem). */
  comBarraAbas?: boolean;
}

/**
 * Extrai o ID do vídeo do YouTube a partir de diversas variações de URL
 */
export function extractYouTubeId(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const ytRegex = /(?:youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*)/;
  const match = trimmed.match(ytRegex);
  if (match && match[1] && match[1].length === 11) {
    return match[1];
  }
  return null;
}

/**
 * Extrai o ID do arquivo do Google Drive
 */
export function extractDriveFileId(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (!trimmed.startsWith("http") && !trimmed.includes("/") && /^[-\w]{25,}$/.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

// Carrega a IFrame API do YouTube uma única vez (mesmo com vários
// componentes montando/desmontando) — resolve assim que window.YT.Player
// existir.
let youtubeApiPromise: Promise<void> | null = null;
export function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if ((window as any).YT?.Player) return Promise.resolve();
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve) => {
    const prevCallback = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
  });
  return youtubeApiPromise;
}

export function MusicPlayer({
  currentTrack,
  playlist = [],
  onClose,
  onTrackChange,
  tamanho = "celular",
  comBarraAbas = true,
}: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [audioErrorDetail, setAudioErrorDetail] = useState<string | null>(null);
  const [reportingWrong, setReportingWrong] = useState(false);
  const [wrongReported, setWrongReported] = useState(false);
  // Espelha posição/estado no contexto global pra outras telas (Fórum)
  // conseguirem renderizar karaoke sem precisar remontar o player.
  const { setPlaybackTime, setPlaybackPlaying, registrarAlternar, sobreTelaCheia } = useEmpirePlayer();
  // Beta: troca só o desenho do mini e do expandido. O <audio>, o contêiner do
  // YouTube e toda a lógica abaixo ficam no mesmo lugar (trocar de versão não
  // corta o som). `isExpanded` é o mesmo nas duas versões.
  const beta = useBeta().estado.versao === "beta";
  // Onde o vídeo do YouTube aparece no "Tocando agora" do Beta (null = escondido, como hoje).
  const [retVideo, setRetVideo] = useState<RetanguloVideo>(null);
  useEffect(() => {
    setPlaybackTime(currentTime);
  }, [currentTime, setPlaybackTime]);
  useEffect(() => {
    setPlaybackPlaying(isPlaying);
  }, [isPlaying, setPlaybackPlaying]);

  // O player é só pra ACOMPANHAR a letra sincronizada (igual Spotify) — quem
  // edita é o dono do artista, direto no Estúdio de Sincronização da
  // Gestão. Sem botão de editar aqui de propósito: informação demais nesse
  // player pra quem só quer ouvir.
  const syncedLines = useMemo(
    () => parseLrc(currentTrack?.letraSincronizada),
    [currentTrack?.letraSincronizada],
  );
  const currentSyncedLineIndex = useMemo(
    () => findCurrentLrcLineIndex(syncedLines, currentTime),
    [syncedLines, currentTime],
  );
  const syncedLineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  useEffect(() => {
    if (currentSyncedLineIndex < 0) return;
    syncedLineRefs.current[currentSyncedLineIndex]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [currentSyncedLineIndex]);

  async function handleReportWrongContent() {
    if (!currentTrack?.id || reportingWrong || wrongReported) return;
    haptic.selection();
    setReportingWrong(true);
    try {
      const res = await fetch("/api/empire-play/report-wrong-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: currentTrack.id,
          title: currentTrack.titulo,
          artist: currentTrack.artista,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setWrongReported(true);
        toast.success("Reportado!", {
          description: "Avisamos a equipe que esse conteúdo pode estar incorreto.",
        });
      } else {
        toast.error(json.error || "Não foi possível reportar.");
      }
    } catch {
      toast.error("Erro de conexão ao reportar.");
    } finally {
      setReportingWrong(false);
    }
  }

  // Estado de carregamento do áudio (Drive serve via proxy do backend,
  // que evita bloqueio de CORS do fetch direto ao drive.google.com)
  const [isBlobLoading, setIsBlobLoading] = useState(false);

  // Resolve candidato de link
  const rawCandidate = currentTrack
    ? currentTrack.audio_url ||
      currentTrack.stream_url ||
      currentTrack.drive_url ||
      currentTrack.url ||
      currentTrack.link ||
      (currentTrack as any).audioUrl ||
      (currentTrack as any).videoUrl ||
      (currentTrack as any).media_url
    : undefined;

  const audioSrc = rawCandidate ? rawCandidate.trim() : undefined;

  // Extração de IDs
  const ytAudioId = extractYouTubeId(audioSrc);
  const isYtAudio = Boolean(ytAudioId);

  const driveFileId = extractDriveFileId(audioSrc);
  const isDriveAudio = Boolean(
    audioSrc &&
    (audioSrc.includes("drive.google.com") ||
      audioSrc.includes("googleusercontent.com") ||
      audioSrc.includes("docs.google.com") ||
      driveFileId),
  );

  // Reseta erro ao trocar de faixa
  useEffect(() => {
    setAudioError(false);
    setAudioErrorDetail(null);
  }, [audioSrc]);

  // Fonte efetiva para a tag <audio>: áudio do Drive vai sempre pelo proxy
  // /api/media/audio do backend (suporta Range/206) — um fetch direto do
  // navegador para drive.google.com é bloqueado por CORS na maioria dos
  // casos, o que fazia a faixa nunca carregar.
  const effectiveAudioSrc =
    isDriveAudio && driveFileId ? `/api/media/audio?id=${driveFileId}` : audioSrc;

  // Atualiza e carrega a tag <audio>
  useEffect(() => {
    if (!audioRef.current || !effectiveAudioSrc || isYtAudio) return;

    audioRef.current.src = effectiveAudioSrc;
    audioRef.current.load();
    setIsPlaying(true);

    const playPromise = audioRef.current.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn("[MusicPlayer] Autoplay prevenido ou erro na reprodução:", err);
        setIsPlaying(false);
      });
    }
  }, [effectiveAudioSrc, isYtAudio]);

  // Adianta o script da IFrame API do YouTube, fora do caminho do toque.
  //
  // RELATO DO DONO (09/12): "ao clicar numa música no fórum, a música às vezes só roda quando
  // eu saio do tópico após apertar play". O "às vezes" é a metade do catálogo que toca pelo
  // YouTube (322 de 731 faixas com áudio; as outras são Drive, pela tag <audio>, e nunca
  // falham). Nessa metade o play acontece no `onReady` do player do YouTube, que só chega
  // DEPOIS de baixar e inicializar https://www.youtube.com/iframe_api. Esse download leva
  // mais do que a validade do "gesto do usuário" do toque, e navegador de celular recusa
  // tocar som sem mudo fora de um gesto. Quando a pessoa toca pra SAIR do tópico, esse toque
  // novo é um gesto válido e o player, que estava pronto esperando, enfim começa.
  //
  // Baixando o script quando o app está ocioso, o `onReady` da primeira faixa do YouTube
  // chega dentro da validade do toque. Só uma vez por carregamento da página, e não com
  // "economizar dados" ligado (aí o download no toque é melhor do que gastar dados de quem
  // talvez nunca toque uma faixa do YouTube).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const janela = window as typeof window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (janela.requestIdleCallback) {
      const id = janela.requestIdleCallback(() => void loadYouTubeIframeApi(), { timeout: 5000 });
      return () => janela.cancelIdleCallback?.(id);
    }
    const t = setTimeout(() => void loadYouTubeIframeApi(), 2000); // Safari não tem requestIdleCallback
    return () => clearTimeout(t);
  }, []);

  // Mantém a ref sempre com a versão mais recente de playNext, pra o
  // player do YouTube (criado uma vez por faixa) poder chamar "próxima"
  // no fim do vídeo sem precisar recriar o player a cada render.
  const playNextRef = useRef<() => void>(() => {});

  // Cria/reaproveita o player do YouTube via IFrame API — controlado
  // pelos mesmos botões/barra de progresso do resto do player, pra tocar
  // e mostrar o tempo exatamente igual às faixas do Drive.
  useEffect(() => {
    if (!isYtAudio || !ytAudioId) {
      if (ytPlayerRef.current) {
        ytPlayerRef.current.destroy?.();
        ytPlayerRef.current = null;
      }
      return;
    }
    let cancelled = false;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    loadYouTubeIframeApi().then(() => {
      if (cancelled || !ytContainerRef.current) return;
      const YT = (window as any).YT;
      if (ytPlayerRef.current?.loadVideoById) {
        ytPlayerRef.current.loadVideoById(ytAudioId);
        return;
      }
      // A IFrame API substitui o elemento que recebe pelo iframe dela
      // mesma — se fosse um nó que o React está de olho (via ref direta
      // num elemento do JSX), o React tentava remover esse nó depois
      // achando que ainda é dele, e quebrava com "removeChild... not a
      // child of this node". Criando o alvo manualmente (fora da árvore
      // que o React controla) e só anexando dentro do container, o
      // React nunca fica sabendo que ele foi trocado.
      ytContainerRef.current.innerHTML = "";
      const mountEl = document.createElement("div");
      ytContainerRef.current.appendChild(mountEl);
      ytPlayerRef.current = new YT.Player(mountEl, {
        videoId: ytAudioId,
        playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
        events: {
          onReady: (e: any) => {
            if (cancelled) return;
            e.target.playVideo();
            setDuration(e.target.getDuration() || 0);
          },
          onStateChange: (e: any) => {
            if (e.data === YT.PlayerState.PLAYING) setIsPlaying(true);
            else if (e.data === YT.PlayerState.PAUSED) setIsPlaying(false);
            else if (e.data === YT.PlayerState.ENDED) {
              setIsPlaying(false);
              playNextRef.current();
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isYtAudio, ytAudioId]);

  // Destrói o player do YouTube quando o componente desmonta de vez.
  useEffect(() => {
    return () => {
      ytPlayerRef.current?.destroy?.();
      ytPlayerRef.current = null;
    };
  }, []);

  // Enquanto uma faixa do YouTube está tocando, a IFrame API não dispara
  // eventos contínuos de tempo (como o "timeupdate" do <audio>) — precisa
  // perguntar o tempo atual de tempos em tempos pra barra de progresso
  // andar igual à das faixas do Drive.
  useEffect(() => {
    if (!isYtAudio || !isPlaying) return;
    const id = setInterval(() => {
      const p = ytPlayerRef.current;
      if (p?.getCurrentTime) {
        setCurrentTime(p.getCurrentTime());
        setDuration(p.getDuration() || 0);
      }
    }, 500);
    return () => clearInterval(id);
  }, [isYtAudio, isPlaying]);

  const togglePlay = () => {
    if (isYtAudio) {
      const p = ytPlayerRef.current;
      if (!p) return;
      if (isPlaying) p.pauseVideo?.();
      else p.playVideo?.();
      return;
    }
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  };

  // Deixa o alternar à mão de quem está POR CIMA do player (a página de lançamento, z-140,
  // cobre o mini player inteiro). `togglePlay` nasce de novo a cada render, então o que é
  // registrado é um embrulho fixo que sempre chama a versão mais recente — registrar a
  // função direto faria o efeito rodar a cada render.
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  useEffect(() => {
    registrarAlternar(() => togglePlayRef.current());
    return () => registrarAlternar(null);
  }, [registrarAlternar]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    setCurrentTime(audioRef.current.currentTime);
    setDuration(audioRef.current.duration || 0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (isYtAudio) {
      ytPlayerRef.current?.seekTo?.(time, true);
    } else if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  // Prefere casar pelo "id" (estável, único por faixa) quando disponível —
  // casar só por título+artista pode achar a ocorrência ERRADA (índice
  // "congelado" no primeiro match) sempre que duas faixas da mesma lista
  // têm título/artista iguais, o que trava avançar/voltar na mesma faixa.
  const findCurrentIndex = () => {
    if (!currentTrack || playlist.length === 0) return -1;
    if (currentTrack.id) {
      const byId = playlist.findIndex((t) => t.id === currentTrack.id);
      if (byId >= 0) return byId;
    }
    return playlist.findIndex(
      (t) => t.titulo === currentTrack.titulo && t.artista === currentTrack.artista,
    );
  };

  const playNext = () => {
    if (!currentTrack || playlist.length === 0) return;
    const idx = findCurrentIndex();
    if (idx >= 0 && idx < playlist.length - 1) {
      onTrackChange?.(playlist[idx + 1]);
    } else if (playlist.length > 0) {
      onTrackChange?.(playlist[0]);
    }
  };

  useEffect(() => {
    playNextRef.current = playNext;
  });

  const playPrev = () => {
    if (!currentTrack || playlist.length === 0) return;
    const idx = findCurrentIndex();
    if (idx > 0) {
      onTrackChange?.(playlist[idx - 1]);
    } else if (playlist.length > 0) {
      onTrackChange?.(playlist[playlist.length - 1]);
    }
  };

  // Media Session API — dá ao navegador/SO os controles de mídia (tela de
  // bloqueio, notificação, fones bluetooth) e é o que faz o áudio continuar
  // tocando em segundo plano de forma "oficial" fora do Telegram (dentro do
  // WebView do Telegram, a suspensão de JS ao minimizar é uma limitação da
  // própria plataforma, fora do nosso controle).
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!currentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.titulo || "Empire Hub",
      artist: currentTrack.artista || "",
      artwork: currentTrack.capa_url
        ? [{ src: currentTrack.capa_url, sizes: "512x512", type: "image/jpeg" }]
        : [],
    });
    navigator.mediaSession.setActionHandler("play", () => togglePlay());
    navigator.mediaSession.setActionHandler("pause", () => togglePlay());
    navigator.mediaSession.setActionHandler("previoustrack", () => playPrev());
    navigator.mediaSession.setActionHandler("nexttrack", () => playNext());
    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("previoustrack", null);
      navigator.mediaSession.setActionHandler("nexttrack", null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, currentTrack?.titulo]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
  }, [isPlaying]);

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  if (!currentTrack) return null;

  const cover = currentTrack.capa_url || undefined;
  const artistPhoto = currentTrack.artista_foto_url || undefined;

  // Peças do Beta: o mesmo estado e as mesmas ações do player de hoje.
  const controles: ControlesPlayer | null = beta
    ? {
        faixa: currentTrack,
        capa: cover ?? null,
        tocando: isPlaying,
        tempo: currentTime,
        duracao: duration,
        carregando: isBlobLoading,
        erroAudio: audioError ? (audioErrorDetail ?? "") : null,
        temProxima: playlist.length > 1,
        alternar: togglePlay,
        proxima: playNext,
        anterior: playPrev,
        buscar: (t: number) =>
          handleSeek({ target: { value: String(t) } } as React.ChangeEvent<HTMLInputElement>),
        // Fecha também o "Tocando agora": a próxima faixa começa no mini.
        fechar: () => {
          setIsExpanded(false);
          onClose();
        },
        reportarErrado: () => {
          if (!currentTrack.id) toast.error("Não foi possível reportar.");
          else if (wrongReported) toast.success("Já reportado, obrigado!");
          else void handleReportWrongContent();
        },
      }
    : null;
  const layout = layoutPlayer(tamanho);
  // Vídeo do YouTube no lugar da capa (Beta, "Tocando agora" aberto): o mesmo
  // contêiner, que não sai do lugar na árvore, só ganha posição e tamanho.
  const videoVisivel = beta && isExpanded && retVideo !== null;

  return (
    <>
      {isYtAudio && ytAudioId ? (
        // A IFrame API substitui essa div pelo iframe dela mesma — fica
        // fora de tela; o play/pause/progresso reais vêm da API (efeitos
        // acima), controlados pelos mesmos botões do resto do player.
        <div
          ref={ytContainerRef}
          className={
            beta
              ? "w-1 h-1 opacity-0 pointer-events-none fixed bottom-0 right-0 z-[-1] overflow-hidden rounded-[18px] [&_iframe]:size-full"
              : "w-1 h-1 opacity-0 pointer-events-none fixed bottom-0 right-0 z-[-1]"
          }
          style={
            videoVisivel && retVideo
              ? {
                  top: retVideo.top,
                  left: retVideo.left,
                  width: retVideo.width,
                  height: retVideo.height,
                  clipPath: retVideo.recorte,
                  bottom: "auto",
                  right: "auto",
                  opacity: 1,
                  // Acima do "Tocando agora", que sobe de camada quando há tela cheia aberta.
                  zIndex: zVideoDoPlayer(sobreTelaCheia),
                }
              : undefined
          }
        />
      ) : (
        <audio
          ref={audioRef}
          onTimeUpdate={handleTimeUpdate}
          onEnded={playNext}
          onError={() => {
            console.warn("[MusicPlayer] Erro na reprodução do áudio.");
            setAudioError(true);
            // A tag <audio> só sabe que falhou, não o PORQUÊ (o navegador
            // não expõe corpo/status de resposta pra ela) — refaz a mesma
            // requisição via fetch só pra ler o motivo real que o proxy
            // devolveu (403 do Drive, 404, timeout, etc) e mostrar pro
            // jogador em vez de só "tente novamente".
            if (effectiveAudioSrc) {
              fetch(effectiveAudioSrc)
                .then(async (res) => {
                  if (res.ok) return;
                  const body = await res.json().catch(() => null);
                  setAudioErrorDetail(
                    `HTTP ${res.status}${body?.message ? ` — ${body.message}` : ""}`,
                  );
                })
                .catch((err) => {
                  setAudioErrorDetail(`Falha de rede: ${err?.message || err}`);
                });
            }
          }}
        />
      )}

      {controles && (
        <>
          <MiniPlayerBeta
            c={controles}
            layout={layout}
            celular={tamanho === "celular"}
            sobreAbas={tamanho === "celular" && comBarraAbas}
            aoAbrir={() => setIsExpanded(true)}
          />
          <PlayerExpandidoBeta
            c={controles}
            aberto={isExpanded}
            aoFechar={() => setIsExpanded(false)}
            layout={layout}
            aoMedirVideo={isYtAudio ? setRetVideo : undefined}
          />
        </>
      )}

      {/* MODAL EXPANDIDO DE REPRODUÇÃO */}
      {!beta && isExpanded && (
        <div
          className="fixed inset-0 z-[120] bg-fundo-neutro-950 flex flex-col justify-between px-6 pb-6 animate-in fade-in duration-300 overflow-hidden"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}
        >
          {/* Fundo em tela cheia: foto do artista, escurecida — a capa do
              single some de "peça central" pra virar um detalhe sutil por
              cima dela (ver abaixo), com título/artista/controles ancorados
              num painel translúcido no rodapé, em vez de uma seção separada
              logo abaixo da arte. Sem foto do artista cadastrada, cai pro
              fundo escuro de sempre — não fica sem nada. */}
          <div className="absolute inset-0 -z-10">
            {artistPhoto ? (
              <SmartImg src={artistPhoto} alt="" className="size-full object-cover" size={900} />
            ) : (
              <div className="size-full bg-gradient-to-br from-fundo-neutro-900 to-fundo-neutro-950" />
            )}
            <div className="absolute inset-0 bg-veu-55" />
            <div className="absolute inset-0 bg-gradient-to-b from-veu-80 via-veu-30 to-veu-90" />
          </div>

          {/* Top Bar Modal — empurrado abaixo do notch/status bar (padding
              acima) pra nunca ficar sob a área do sistema, onde os botões
              renderizavam mas ficavam inclicáveis (relato: "cliquei e nada
              aconteceu"). */}
          <div className="flex items-start justify-between gap-2">
            <button
              onClick={() => setIsExpanded(false)}
              className="p-2.5 rounded-full bg-superficie-1 border border-linha text-texto-principal hover:bg-superficie-2 shrink-0"
            >
              <Minimize2 className="size-4" />
            </button>
            <div className="text-center min-w-0 pt-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-texto-esmeralda-400">
                Tocando Agora
              </p>
            </div>
            {/* Botões menores e empilhados na vertical — ocupam menos
                largura, sobrando espaço pro "Tocando Agora" não quebrar
                linha (ficava espremido/cortado com os 3 lado a lado). */}
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              {currentTrack.id && (
                <Link
                  to="/empire-play/forum"
                  search={{ tab: currentTrack.forumTab || "musicas", id: currentTrack.id }}
                  onClick={() => {
                    haptic.selection();
                    // Recolhe pro mini player (a música continua tocando)
                    // pra revelar o Fórum por baixo do modal em tela cheia.
                    setIsExpanded(false);
                  }}
                  title="Ver no Fórum"
                  className="p-2 rounded-full bg-superficie-1 border border-linha text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-2"
                >
                  <MessageSquare className="size-3.5" />
                </Link>
              )}
              {currentTrack.id && (
                <button
                  onClick={handleReportWrongContent}
                  disabled={reportingWrong || wrongReported}
                  title={
                    wrongReported
                      ? "Já reportado, obrigado!"
                      : "Essa não é a música correta (arquivo errado)"
                  }
                  className="p-2 rounded-full bg-superficie-1 border border-linha text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {reportingWrong ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <FileWarning className="size-3.5" />
                  )}
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-superficie-1 border border-linha text-texto-principal hover:bg-superficie-2"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Arte de Capa, Vídeo ou Letra */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center my-6 max-w-sm mx-auto w-full">
            {showLyrics ? (
              <div className="w-full h-full min-h-0 bg-superficie-1 border border-linha rounded-3xl p-6 overflow-y-auto text-texto-neutro-200 text-sm leading-relaxed text-center font-medium shadow-2xl">
                <h4 className="text-xs font-black uppercase tracking-widest text-texto-esmeralda-400 mb-4">
                  Letra de {currentTrack.titulo}
                </h4>
                {syncedLines.length > 0 ? (
                  <div className="space-y-3">
                    {syncedLines.map((line, i) => (
                      <p
                        key={i}
                        ref={(el) => {
                          syncedLineRefs.current[i] = el;
                        }}
                        className={
                          i === currentSyncedLineIndex
                            ? "text-texto-principal font-black text-base transition-colors"
                            : i < currentSyncedLineIndex
                              ? "text-texto-neutro-600 transition-colors"
                              : "text-texto-secundario-4 transition-colors"
                        }
                      >
                        {line.text}
                      </p>
                    ))}
                  </div>
                ) : currentTrack.letra ? (
                  <p className="whitespace-pre-line">{currentTrack.letra}</p>
                ) : (
                  <p className="text-texto-secundario-2 italic py-12">
                    Nenhuma letra cadastrada para esta faixa.
                  </p>
                )}
              </div>
            ) : (
              <div
                className={`relative aspect-square rounded-3xl bg-fundo-neutro-900 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] group transition-all ${
                  artistPhoto
                    ? "w-40 sm:w-48 border border-linha-3 opacity-90"
                    : "w-full border border-linha"
                }`}
              >
                {cover ? (
                  <SmartImg
                    src={cover}
                    size={300}
                    alt={currentTrack.titulo}
                    className="size-full object-cover"
                    fallback={
                      <div className="size-full grid place-items-center bg-gradient-to-br from-fundo-neutro-800 to-fundo-neutro-950">
                        <Disc className={artistPhoto ? "size-12 text-texto-esmeralda-500-30" : "size-24 text-texto-esmeralda-500-30 animate-spin-slow"} />
                      </div>
                    }
                  />
                ) : (
                  <div className="size-full grid place-items-center bg-gradient-to-br from-fundo-neutro-800 to-fundo-neutro-950">
                    <Disc className={artistPhoto ? "size-12 text-texto-esmeralda-500-30" : "size-24 text-texto-esmeralda-500-30 animate-spin-slow"} />
                  </div>
                )}
                {isBlobLoading && (
                  <div className="absolute inset-0 bg-veu-60 backdrop-blur-sm flex items-center justify-center">
                    <div className="text-center space-y-2">
                      <div className="w-8 h-8 border-2 border-linha-esmeralda-500 border-t-transparent rounded-full animate-spin mx-auto" />
                      <p className="text-xs font-semibold text-texto-esmeralda-400">Carregando áudio...</p>
                    </div>
                  </div>
                )}
                {audioError && (
                  <div className="absolute inset-0 bg-veu-80 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-1">
                    <p className="text-xs text-center font-semibold text-texto-vermelho-400">
                      Não foi possível carregar o áudio. Tente novamente em instantes.
                    </p>
                    {audioErrorDetail && (
                      <p className="text-[10px] text-center text-texto-vermelho-300-70 font-mono">
                        {audioErrorDetail}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Informações e Controles Expandidos — painel translúcido
              ancorado no rodapé, por cima do fundo (foto do artista) em vez
              de uma seção separada abaixo da arte. */}
          <div className="max-w-md mx-auto w-full space-y-4 bg-superficie-2 backdrop-blur-2xl border border-linha-3 rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-black text-texto-sobre-midia truncate tracking-tight">
                  {currentTrack.titulo}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-sm font-bold text-texto-esmeralda-400 truncate">
                    {currentTrack.artista}
                  </p>
                </div>
              </div>
              {currentTrack.letra && (
                <button
                  onClick={() => setShowLyrics(!showLyrics)}
                  className={`p-3 rounded-2xl border transition-all ${
                    showLyrics
                      ? "bg-fundo-esmeralda-500 text-black border-linha-esmeralda-400"
                      : "bg-superficie-1 border-linha text-texto-secundario-3 hover:text-texto-principal"
                  }`}
                  title="Ver Letra"
                >
                  <FileText className="size-5" />
                </button>
              )}
            </div>

            {/* Seek Bar */}
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-1.5 bg-superficie-2 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <div className="flex justify-between text-[11px] font-mono text-texto-secundario-4">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Controles Principais */}
            <div className="flex items-center justify-center gap-6 pt-2">
              <button
                onClick={playPrev}
                className="p-3 text-texto-secundario-3 hover:text-texto-sobre-midia active:scale-90 transition-transform"
              >
                <SkipBack className="size-7" />
              </button>
              <button
                onClick={togglePlay}
                className="size-16 rounded-full bg-fundo-esmeralda-500 text-black grid place-items-center shadow-lg shadow-fundo-esmeralda-500-30 active:scale-95 transition-transform"
              >
                {isPlaying ? <Pause className="size-8" /> : <Play className="size-8 ml-1" />}
              </button>
              <button
                onClick={playNext}
                className="p-3 text-texto-secundario-3 hover:text-texto-sobre-midia active:scale-90 transition-transform"
              >
                <SkipForward className="size-7" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MINI PLAYER FLUTUANTE (BOTTOM BAR) */}
      {!beta && !isExpanded && (
        // Altura e margem esquerda vêm da casca ativa (--casca-baixo/--casca-esquerda;
        // padrão 5rem/0px = o bottom-20/inset-x-3 de antes).
        <div
          style={{ bottom: "var(--casca-baixo)", left: "calc(var(--casca-esquerda) + 0.75rem)", right: "0.75rem" }}
          className="fixed inset-x-3 z-[100] max-w-xl mx-auto rounded-2xl bg-fundo-neutro-900-90 border border-linha-3 p-3 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex items-center justify-between gap-3 animate-in slide-in-from-bottom-5 duration-300">
          {/* Arte + Infos */}
          <button
            onClick={() => setIsExpanded(true)}
            className="flex items-center gap-3 min-w-0 flex-1 text-left group"
          >
            <div className="size-12 rounded-xl bg-fundo-neutro-800 overflow-hidden flex-shrink-0 border border-linha relative">
              {cover ? (
                <SmartImg
                  src={cover}
                  size={300}
                  alt={currentTrack.titulo}
                  className="size-full object-cover"
                  fallback={
                    <div className="size-full grid place-items-center bg-fundo-neutro-800">
                      <Disc className="size-6 text-texto-esmeralda-400" />
                    </div>
                  }
                />
              ) : (
                <div className="size-full grid place-items-center bg-fundo-neutro-800">
                  <Disc className="size-6 text-texto-esmeralda-400" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-black text-texto-sobre-midia truncate group-hover:text-texto-esmeralda-400 transition-colors">
                {currentTrack.titulo}
              </h4>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] font-medium text-texto-secundario-4 truncate">
                  {currentTrack.artista}
                </p>
              </div>
            </div>
          </button>

          {/* Controles do Mini Player */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={togglePlay}
              className="size-10 rounded-full bg-fundo-esmeralda-500 text-black grid place-items-center active:scale-90 transition-transform shadow-md"
            >
              {isPlaying ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
            </button>

            <button
              onClick={playNext}
              className="p-2 text-texto-secundario-4 hover:text-texto-sobre-midia active:scale-90 transition-transform"
            >
              <SkipForward className="size-5" />
            </button>

            <button
              onClick={() => setIsExpanded(true)}
              title="Expandir Player"
              className="p-2 text-texto-secundario-4 hover:text-texto-sobre-midia"
            >
              <Maximize2 className="size-4" />
            </button>

            <button
              onClick={onClose}
              title="Fechar Player"
              className="p-2 text-texto-secundario-4 hover:text-texto-vermelho-400"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

    </>
  );
}
