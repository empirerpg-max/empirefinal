import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { api, type ProgramaTV } from "@/lib/api";
import { canaisKickAoVivo, enderecosKick, mesclarKick, precisaAtualizar, programaDaSala } from "@/lib/tv/salaFixa";
import { PresencaTVTracker } from "./PresencaTVTracker";

/** Mesmo ritmo da grade dentro da sala (TvPage, 60 s). */
const SALA_FORA_DA_TV_MS = 60_000;

interface TvPlayerContextValue {
  watching: ProgramaTV | null;
  /** true = tela cheia da própria rota /tv está mostrando o player; false = só o mini player flutuante (ou nada) está ativo. */
  floating: boolean;
  open: (programa: ProgramaTV) => void;
  /** Encolhe pra miniatura flutuante sem parar a transmissão — usado ao trocar de tela dentro da própria Empire TV. */
  minimize: () => void;
  /** Volta a tela cheia — usado ao tocar na miniatura flutuante. */
  restore: () => void;
  close: () => void;
  /** Refresca os dados do programa em exibição (ex.: contagem de espectadores) sem reiniciar o vídeo. */
  updateWatching: (programa: ProgramaTV) => void;
  /**
   * Sala fixa (fase 1d): o servidor diz se há programa NO AR (`sala.aoVivo`).
   * Sem nada no ar a sala mostra o próximo e a presença não conta.
   */
  salaAoVivo: boolean;
  setSalaAoVivo: (v: boolean) => void;
}

const TvPlayerContext = createContext<TvPlayerContextValue | null>(null);

/**
 * Mantém a transmissão tocando fora da rota /tv — sair da Empire TV pra
 * qualquer outra aba do app (Fórum, Empire Play etc.) não derruba o vídeo:
 * ele encolhe pra uma miniatura flutuante (ver TvMiniPlayer, montado na
 * raiz do app) em vez de ser desmontado.
 */
export function TvPlayerProvider({ children }: { children: ReactNode }) {
  const [watching, setWatching] = useState<ProgramaTV | null>(null);
  const [floating, setFloating] = useState(false);
  const [salaAoVivo, setSalaAoVivo] = useState(false);

  // Mini player em outra tela: a rota /tv (que pede a grade e diz qual é o
  // programa atual) não está montada. Aqui o provider pergunta a sala ao
  // servidor a cada 60 s (parado com a página escondida; nada sem transmissão
  // aberta) e aplica o mesmo que o TvPage: troca para o programa atual e
  // liga/desliga a presença. Na /tv quem pergunta é o próprio TvPage — um
  // só de cada vez.
  const { pathname } = useLocation();
  const foraDaTv = pathname.replace(/\/+$/, "") !== "/tv";
  const assistindo = !!watching;
  const watchingRef = useRef(watching);
  watchingRef.current = watching;
  useEffect(() => {
    if (!assistindo || !foraDaTv) return;
    let vivo = true;
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void api.listarProgramasTVComKick().then((r) => {
        if (!vivo || !r.ok || !r.sala) return;
        const atual = watchingRef.current;
        if (!atual) return;
        setSalaAoVivo(r.sala.aoVivo);
        const novo = programaDaSala(mesclarKick(r.programas, canaisKickAoVivo(r.kick), enderecosKick(r.kick)), r.sala);
        if (novo && precisaAtualizar(atual, novo)) setWatching(novo);
      });
    }, SALA_FORA_DA_TV_MS);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [assistindo, foraDaTv]);

  return (
    <TvPlayerContext.Provider
      value={{
        watching,
        floating,
        open: (programa) => {
          setWatching(programa);
          setFloating(false);
        },
        minimize: () => setFloating(true),
        restore: () => setFloating(false),
        close: () => {
          setWatching(null);
          setFloating(false);
        },
        updateWatching: (programa) => setWatching(programa),
        salaAoVivo,
        setSalaAoVivo,
      }}
    >
      {/* Conta a presença na sala E no mini player (os dois vivem neste
          provider) — só com programa no ar (sala fixa, fase 1d). Sem nada
          no ar não marca minuto nenhum (programaId null); o reenvio do que
          ficou pendente de antes continua. */}
      <PresencaTVTracker programaId={salaAoVivo && watching?.id ? String(watching.id) : null} />
      {children}
    </TvPlayerContext.Provider>
  );
}

export function useTvPlayer(): TvPlayerContextValue {
  const ctx = useContext(TvPlayerContext);
  if (!ctx) {
    throw new Error("useTvPlayer deve ser usado dentro de <TvPlayerProvider>");
  }
  return ctx;
}
