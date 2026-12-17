import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { X, Maximize2, Radio } from "lucide-react";
import { useTvPlayer } from "./TvPlayerContext";
import { resolveStreamEmbed } from "@/lib/tvEmbed";
import { PlayerAppHls } from "./PlayerAppHls";
import { lerPlayerModo } from "@/lib/tvPlayerModo";
import { useBeta } from "@/hooks/useBeta";

/**
 * Miniatura flutuante da transmissão, montada na raiz do app (fora da rota
 * /tv) — só some quando `watching` é null. Aparece toda vez que a pessoa
 * está numa transmissão e sai da tela cheia da Empire TV (troca de aba do
 * app, ou minimiza manualmente), sem cortar o vídeo.
 */
export function TvMiniPlayer() {
  const { watching, floating, restore, close } = useTvPlayer();
  const { pathname } = useLocation();
  const beta = useBeta().estado.versao === "beta";
  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  // Mesmo player da sala: o do app quando houver o vídeo HLS e a pessoa não
  // escolheu a Kick; se falhar aqui, fica na Kick até trocar de transmissão.
  const [hlsFalhou, setHlsFalhou] = useState(false);
  const watchingId = watching?.id;
  useEffect(() => setHlsFalhou(false), [watchingId]);

  // Enquanto a própria rota /tv está mostrando a tela cheia, o player dela
  // já cobre o caso — não duplica aqui.
  const onTvRoute = pathname === "/tv";
  if (!watching || (onTvRoute && !floating)) return null;

  const embed = resolveStreamEmbed(watching.stream_url, !!watching.ao_vivo);

  const handleExpand = () => {
    restore();
    if (!onTvRoute) navigate({ to: "/tv" });
  };

  return (
    <div
      // 1rem acima da base da casca (padrão 5rem + 1rem = o bottom-24 de antes).
      // Beta: 1rem acima do player de música (--casca-acima-player; sem faixa = --casca-baixo).
      style={{ bottom: beta ? "calc(var(--casca-acima-player, var(--casca-baixo)) + 1rem)" : "calc(var(--casca-baixo) + 1rem)" }}
      className="fixed z-[110] right-3 w-40 sm:w-52 rounded-xl overflow-hidden bg-veu-100 shadow-[0_10px_30px_rgba(0,0,0,0.6)] border border-linha-3 animate-in slide-in-from-bottom-5 fade-in duration-300"
      role="dialog"
      aria-label={`Transmissão flutuante: ${watching.titulo}`}
    >
      <button
        type="button"
        onClick={handleExpand}
        className="block w-full aspect-video bg-fundo-neutro-900 relative"
        aria-label="Expandir transmissão"
      >
        {watching.kick_hls && watching.ao_vivo && !hlsFalhou && lerPlayerModo() === "app" ? (
          <PlayerAppHls src={watching.kick_hls} titulo={watching.titulo} compacto onFalha={() => setHlsFalhou(true)} />
        ) : embed ? (
          <iframe
            ref={iframeRef}
            src={embed}
            title={watching.titulo}
            className="w-full h-full border-0 pointer-events-none"
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        ) : (
          <div className="w-full h-full grid place-items-center text-[10px] text-texto-secundario-2">Sem vídeo</div>
        )}
        <div className="absolute inset-0 flex items-end justify-center pb-1 opacity-0 hover:opacity-100 transition bg-veu-30">
          <Maximize2 className="size-4 text-texto-principal" />
        </div>
      </button>

      <div className="flex items-center gap-1.5 px-2 h-8 bg-fundo-neutro-950">
        {watching.ao_vivo && (
          <span className="flex items-center gap-1 px-1 py-0.5 rounded bg-fundo-vermelho-500 text-texto-sobre-midia text-[9px] font-bold shrink-0">
            <Radio className="size-2 animate-pulse" /> LIVE
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-texto-principal">{watching.titulo}</span>
        <button
          type="button"
          onClick={close}
          className="size-6 shrink-0 rounded-full hover:bg-superficie-2 grid place-items-center text-texto-secundario-4 hover:text-texto-principal"
          aria-label="Fechar transmissão"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
