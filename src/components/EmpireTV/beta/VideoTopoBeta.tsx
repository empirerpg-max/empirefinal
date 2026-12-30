import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronDown, Maximize, Repeat, Volume2, VolumeX } from "lucide-react";
import type { ProgramaTV } from "@/lib/api";
import { PlayerAppHls } from "@/components/EmpireTV/PlayerAppHls";
import { resolveStreamEmbed, forceUnmuteIframe, jaLiberouSomNestaSessao } from "@/lib/tvEmbed";
import { lerPlayerModo, gravarPlayerModo, type TvPlayerModo } from "@/lib/tvPlayerModo";
import { CLASSE_TOQUE, CURVA_SAIDA, DURACAO } from "@/lib/movimento";
import { textoProximo, type SalaAtual } from "@/lib/tv/salaFixa";
import { decidirToqueVideo } from "@/lib/tv/controlesVideo";

/** Controles do vídeo somem 3,5 s depois do último toque (protótipo `tvAcordar`). */
export const CONTROLES_SOMEM_MS = 3_500;

/** Ícone por cima do vídeo (protótipo `.tvIc` v40: 40×40, sem círculo, sombra no ícone). */
/** Aparecer/sumir dos botões por cima do vídeo (tokens de movimento: 0,3 s, curva sem quique). */
const FADE = {
  transitionDuration: `${DURACAO.tela}s`,
  transitionTimingFunction: `cubic-bezier(${CURVA_SAIDA.join(",")})`,
} as const;

const ICONE = `relative size-10 shrink-0 flex items-center justify-center text-texto-sobre-midia drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] before:absolute before:-inset-0.5 before:content-[''] ${CLASSE_TOQUE}`;

/**
 * Vídeo no topo da sala do Beta (protótipo `pages.tv()` › `.tvVideo`): só os
 * botões por cima — ⌄ minimizar e o selo Ao vivo à esquerda; ⇄ trocar player,
 * ⛶ tela cheia e som à direita. Os controles somem depois de 3,5 s sem toque
 * e voltam com um toque; outro toque no vídeo os esconde (só no player do app: o toque no player da Kick, de
 * outro site, não chega ao app, então lá ficam sempre à vista — igual à
 * versão anterior). Mesma lógica de player da versão anterior (player do app
 * com volta para a Kick, escolha guardada em `tvPlayerModo`, som da Kick por
 * `forceUnmuteIframe`).
 *
 * `extraTopo`: algo sempre à vista logo à direita de ⌄/Ao vivo (no deitado, o
 * "Atualizar" da recarga adiada — como a versão anterior o mostra sobre o vídeo).
 * Não some com os controles; o lugar de ⌄/Ao vivo fica reservado mesmo apagado.
 */
export function VideoTopoBeta({
  programa,
  proximo,
  onMinimizar,
  extraTopo,
}: {
  programa: ProgramaTV;
  proximo: SalaAtual["proximo"];
  onMinimizar: () => void;
  extraTopo?: ReactNode;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const caixaKickRef = useRef<HTMLDivElement | null>(null);
  const [unmutedOnce, setUnmutedOnce] = useState(false);
  useEffect(() => setUnmutedOnce(false), [programa.stream_url]);
  const ativarSomKick = () => {
    const el = iframeRef.current;
    if (!el) return;
    setUnmutedOnce(true);
    iframeRef.current = forceUnmuteIframe(el);
  };

  const [playerModo, setPlayerModo] = useState<TvPlayerModo>("app");
  useEffect(() => setPlayerModo(lerPlayerModo()), []);
  const [hlsUrl, setHlsUrl] = useState<string | null>(null);
  const [hlsFalhou, setHlsFalhou] = useState(false);
  useEffect(() => {
    setHlsUrl(programa.kick_hls || null);
    setHlsFalhou(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programa.stream_url]);
  useEffect(() => {
    if (programa.kick_hls) setHlsUrl(programa.kick_hls);
  }, [programa.kick_hls]);
  const usarPlayerApp = !proximo && !!hlsUrl && !!programa.ao_vivo && playerModo === "app" && !hlsFalhou;
  const trocarPlayer = (modo: TvPlayerModo) => {
    gravarPlayerModo(modo);
    setPlayerModo(modo);
    setHlsFalhou(false);
  };
  const botaoTrocar = (modo: TvPlayerModo) => (
    <button
      type="button"
      onClick={() => trocarPlayer(modo)}
      className={ICONE}
      aria-pressed={modo === "app"}
      aria-label={modo === "kick" ? "Trocar para o player da Kick" : "Voltar para o player do app"}
      title={modo === "kick" ? "Trocar para o player da Kick" : "Voltar para o player do app"}
    >
      <Repeat className="size-[18px] shrink-0" />
    </button>
  );

  const [tocados, setTocados] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acordar = useCallback(() => {
    setTocados(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTocados(false), CONTROLES_SOMEM_MS);
  }, []);
  useEffect(() => {
    acordar();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [programa.id, usarPlayerApp, acordar]);
  const visiveis = !usarPlayerApp || tocados;
  // Toque no vídeo mostra E esconde os botões (spec 6.19.10; vale em pé,
  // deitado e no tablet). Toque num botão/controle só mantém à vista; mouse
  // continua mostrando ao mexer (não esconde no clique).
  const tocadosRef = useRef(tocados);
  tocadosRef.current = tocados;
  const aoTocar = (e: React.PointerEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement | null;
    const emControle = !!alvo?.closest("button, a, input, select, textarea, [role=slider], [role=button]");
    if (decidirToqueVideo({ visiveis: tocadosRef.current, ponteiro: e.pointerType, emControle }) === "esconder") {
      if (timer.current) clearTimeout(timer.current);
      setTocados(false);
      return;
    }
    acordar();
  };

  const telaCheiaKick = () => {
    const caixa = caixaKickRef.current;
    if (!caixa) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void caixa.requestFullscreen?.().catch(() => {});
  };

  const embed = !proximo && !usarPlayerApp ? resolveStreamEmbed(programa.stream_url, !!programa.ao_vivo) : null;
  // Caminho da KICK: o iframe sempre começa mudo (outro domínio), então o rótulo
  // "Ativar som" só some quando a pessoa liberou o som NESTA sessão — nunca por
  // causa do que ela fez no player do app dias atrás (ela veria só um ícone mudo).
  const somLiberado = unmutedOnce || jaLiberouSomNestaSessao();

  let player: React.ReactNode;
  if (proximo) {
    player = (
      <div className="w-full h-full flex items-center justify-center px-6 text-center">
        <span className="text-sm font-semibold text-texto-sobre-midia">{textoProximo(proximo)}</span>
      </div>
    );
  } else if (usarPlayerApp && hlsUrl) {
    player = (
      <PlayerAppHls
        src={hlsUrl}
        titulo={programa.titulo}
        onFalha={(motivo) => {
          console.warn("[tv] player do app falhou:", motivo);
          setHlsFalhou(true);
          toast("O player do app falhou — voltando para o player da Kick.", {
            description: "No player da Kick o som é manual: toque no alto-falante dentro do vídeo.",
          });
        }}
        acoes={botaoTrocar("kick")}
        controlesVisiveis={visiveis}
      />
    );
  } else if (embed) {
    player = (
      <div ref={caixaKickRef} className="relative w-full h-full bg-veu-100">
        <iframe
          ref={iframeRef}
          src={embed}
          title={programa.titulo}
          className="w-full h-full border-0 block"
          allow="autoplay; camera; microphone; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
        />
        {/* Canto de cima à direita (os ~56 px de baixo são a barra do player da Kick). */}
        <div className="absolute top-1 right-1 z-10 flex items-center min-w-0 max-w-[70%]">
          {hlsUrl && programa.ao_vivo && botaoTrocar("app")}
          <button type="button" onClick={telaCheiaKick} className={ICONE} aria-label="Tela cheia" title="Tela cheia">
            <Maximize className="size-[18px] shrink-0" />
          </button>
          <button
            type="button"
            onClick={ativarSomKick}
            aria-label="Ativar som"
            className={somLiberado ? ICONE : `relative min-w-0 h-10 px-1 flex items-center before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] ${CLASSE_TOQUE}`}
          >
            {unmutedOnce ? (
              <Volume2 className="size-[18px] shrink-0" />
            ) : somLiberado ? (
              <VolumeX className="size-[18px] shrink-0" />
            ) : (
              <span className="min-w-0 h-8 flex items-center gap-1.5 px-3 rounded-full bg-veu-45 text-texto-sobre-midia text-xs font-bold">
                <VolumeX className="size-3.5 shrink-0" />
                <span className="truncate">Ativar som</span>
              </span>
            )}
          </button>
        </div>
      </div>
    );
  } else {
    const esperandoKick = !!programa.stream_url && /kick\.com/.test(programa.stream_url) && !programa.ao_vivo;
    player = (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center">
        {esperandoKick ? (
          <>
            <div className="size-8 rounded-full border-2 border-destaque/30 border-t-destaque animate-spin" />
            <span className="text-sm font-semibold text-texto-sobre-midia">Aguardando início da transmissão</span>
            <span className="text-xs text-texto-sobre-midia-70">O player será ativado quando o canal estiver ao vivo.</span>
          </>
        ) : (
          <span className="text-xs text-texto-sobre-midia-70">Sem vídeo.</span>
        )}
      </div>
    );
  }

  return (
    <div
      data-video-sala=""
      data-controles={visiveis ? "visiveis" : "limpo"}
      className="absolute inset-0 bg-veu-100"
      onPointerDown={aoTocar}
      onFocusCapture={acordar}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") acordar();
      }}
    >
      {player}
      {/* Degradê do topo (protótipo `.tvVideo::before`: 64 px, preto 50% → transparente). */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-16 z-[5] bg-gradient-to-b from-veu-50 to-transparent transition-opacity ${
          visiveis ? "opacity-100" : "opacity-0"
        }`}
        style={FADE}
      />
      <div className="pointer-events-none absolute top-1 left-1 z-10 flex max-w-[calc(100%-0.5rem)] items-center min-w-0">
        <div
          className={`flex items-center min-w-0 shrink-0 transition-opacity ${
            visiveis ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
          style={FADE}
        >
          <button type="button" onClick={onMinimizar} className={ICONE} aria-label="Minimizar (continua tocando)" title="Minimizar — continua tocando">
            <ChevronDown className="size-[18px] shrink-0" strokeWidth={2.25} />
          </button>
          {programa.ao_vivo && !proximo && (
            <span className="ml-1 flex items-center gap-[5px] whitespace-nowrap text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-texto-sobre-midia drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              <span className="size-1.5 shrink-0 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />
              Ao vivo
            </span>
          )}
        </div>
        {extraTopo && (
          // Toque de 44 px no Beta (o botão compartilhado tem 40 de altura na versão anterior).
          <div data-video-extra-topo="" className="pointer-events-auto ml-2 min-w-0 [&>button]:min-h-11 [&>button]:max-w-none">
            {extraTopo}
          </div>
        )}
      </div>
    </div>
  );
}
