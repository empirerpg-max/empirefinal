import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { type PlayableTrack } from "./MusicPlayer";
import { type PlayableVideo } from "./VideoPlayer";
import { haptic } from "@/lib/telegram";
import { usoGlobal } from "@/lib/uso/envio";

interface EmpirePlayerContextValue {
  currentTrack: PlayableTrack | null;
  activePlaylist: PlayableTrack[];
  currentVideo: PlayableVideo | null;
  // Lista de onde esse vídeo veio (ex.: catálogo inteiro da tela de Vídeos) —
  // usada pro VideoPlayer montar "Mais de {artista}" na lateral, sem cada
  // tela precisar saber disso. Sem lista explícita, cai pra [video] (sem
  // relacionados pra mostrar, mas sem quebrar os chamadores existentes).
  activeVideoList: PlayableVideo[];
  playSong: (track: PlayableTrack, list: PlayableTrack[]) => void;
  playVideo: (video: PlayableVideo, list?: PlayableVideo[]) => void;
  closeTrack: () => void;
  closeVideo: () => void;
  setCurrentTrack: (track: PlayableTrack) => void;
  // Posição/estado de reprodução, espelhados pelo MusicPlayer a cada tick —
  // permite que outras telas (ex.: Fórum) renderizem karaoke sincronizado
  // com o áudio tocando em segundo plano, sem precisar do player montado ali.
  currentTime: number;
  isPlaying: boolean;
  setPlaybackTime: (time: number) => void;
  setPlaybackPlaying: (playing: boolean) => void;
  // Pausar/continuar de FORA do player. O botão de pause mora no mini player, que fica em
  // z-100; telas abertas por cima (a página de lançamento é z-140, fundo opaco) cobrem ele
  // inteiro, e dentro delas não havia como pausar (relato do dono, 09/12). Quem desenha o
  // player registra aqui como alternar; quem está por cima chama `alternarReproducao`.
  // Fica num ref, não em estado: registrar não pode redesenhar a árvore toda.
  registrarAlternar: (fn: (() => void) | null) => void;
  /** Pausa se estiver tocando, continua se estiver pausado. Sem player montado, não faz nada. */
  alternarReproducao: () => void;
  // Tela cheia aberta por cima do app (página de lançamento, playlist, vitrine de clipes): o
  // player precisa saber pra subir de camada e descer pro rodapé (ver lib/player/sobreposicao).
  // É uma CONTAGEM, não um booleano: dá pra abrir tópico por cima de tópico (a pilha do Fórum),
  // e a de baixo fechando não pode desligar o modo enquanto a de cima continua aberta.
  sobreTelaCheia: boolean;
  /** Avisa que uma tela cheia abriu; a função devolvida avisa que ela fechou. */
  registrarTelaCheia: () => () => void;
}

const EmpirePlayerContext = createContext<EmpirePlayerContextValue | null>(null);

/**
 * Mantém o estado de reprodução (áudio/vídeo) fora das rotas-filha da aba
 * ativa. As rotas de cada aba (Início, Músicas, etc.) desmontam ao navegar
 * entre elas; este provider vive na rota-layout `/empire-play`, então o
 * player nunca é desmontado ao trocar de aba.
 */
export function EmpirePlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<PlayableTrack | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<PlayableTrack[]>([]);
  const [currentVideo, setCurrentVideo] = useState<PlayableVideo | null>(null);
  const [activeVideoList, setActiveVideoList] = useState<PlayableVideo[]>([]);
  const [currentTime, setPlaybackTime] = useState(0);
  const [isPlaying, setPlaybackPlaying] = useState(false);
  const alternarRef = useRef<(() => void) | null>(null);
  // Estáveis: o MusicPlayer registra num efeito, e uma identidade nova a cada
  // render faria esse efeito rodar sem parar.
  const registrarAlternar = useCallback((fn: (() => void) | null) => {
    alternarRef.current = fn;
  }, []);
  const alternarReproducao = useCallback(() => {
    alternarRef.current?.();
  }, []);
  const [telasCheias, setTelasCheias] = useState(0);
  const registrarTelaCheia = useCallback(() => {
    setTelasCheias((n) => n + 1);
    let saiu = false; // o efeito que registra pode limpar duas vezes (StrictMode); não conta negativo
    return () => {
      if (saiu) return;
      saiu = true;
      setTelasCheias((n) => Math.max(0, n - 1));
    };
  }, []);

  const playSong = (track: PlayableTrack, list: PlayableTrack[]) => {
    haptic.selection();
    usoGlobal()?.acao("tocar_musica");
    setCurrentTrack(track);
    setActivePlaylist(list);
  };

  const playVideo = (video: PlayableVideo, list: PlayableVideo[] = [video]) => {
    haptic.selection();
    setCurrentVideo(video);
    setActiveVideoList(list);
  };

  return (
    <EmpirePlayerContext.Provider
      value={{
        currentTrack,
        activePlaylist,
        currentVideo,
        activeVideoList,
        playSong,
        playVideo,
        closeTrack: () => setCurrentTrack(null),
        closeVideo: () => setCurrentVideo(null),
        setCurrentTrack,
        currentTime,
        isPlaying,
        setPlaybackTime,
        setPlaybackPlaying,
        registrarAlternar,
        alternarReproducao,
        sobreTelaCheia: telasCheias > 0,
        registrarTelaCheia,
      }}
    >
      {children}
    </EmpirePlayerContext.Provider>
  );
}

export function useEmpirePlayer(): EmpirePlayerContextValue {
  const ctx = useContext(EmpirePlayerContext);
  if (!ctx) {
    throw new Error("useEmpirePlayer deve ser usado dentro de <EmpirePlayerProvider>");
  }
  return ctx;
}
