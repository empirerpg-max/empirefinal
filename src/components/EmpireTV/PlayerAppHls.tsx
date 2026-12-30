import { useEffect, useRef, useState } from "react";
import { Maximize, Play, Volume2, VolumeX } from "lucide-react";
import { jaLiberouSom, marcarSomLiberado } from "@/lib/tvEmbed";
import { ehCelular } from "@/lib/tvAparelho";
import { precisaDeConviteDeSom, podeSoltarEmSegundoPlano } from "./conviteDeSom";

/**
 * Player PRÓPRIO da Empire TV: toca o vídeo HLS que a Kick já transmite
 * (o `playback_url` que o app recebe na checagem de "ao vivo" a cada 12 s),
 * num <video> do próprio app. Assim o botão de som é nosso e um toque nele
 * basta para liberar o áudio — coisa que o player embutido da Kick não deixa
 * (o navegador só aceita o toque DENTRO do player de outro domínio).
 *
 * Não é recurso oficial da Kick: qualquer erro sem conserto chama `onFalha`
 * e a sala volta sozinha para o player da Kick. Antes de desistir tenta
 * consertar (rede: até 3 recomeços; mídia: recuperação do hls.js; vídeo
 * parado: recarrega uma vez com o link mais novo).
 *
 * `src` pode mudar a cada checagem (token novo): o player NÃO recarrega por
 * isso — só usa o link mais novo quando precisa recomeçar.
 */
export function PlayerAppHls({
  src,
  titulo,
  onFalha,
  compacto = false,
  acoes,
  controlesVisiveis = true,
}: {
  src: string;
  titulo: string;
  onFalha: (motivo: string) => void;
  /** Mini player: sem botões, sem interação. */
  compacto?: boolean;
  /** Botões extras ao lado do som (ex.: trocar para o player da Kick). */
  acoes?: React.ReactNode;
  /**
   * Controles à vista (a sala esconde depois de uns segundos sem toque, para
   * o vídeo ficar limpo). O "Ativar som" fica sempre à vista enquanto mudo.
   */
  controlesVisiveis?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  const srcRef = useRef(src);
  srcRef.current = src;
  const onFalhaRef = useRef(onFalha);
  onFalhaRef.current = onFalha;
  const [mudo, setMudo] = useState(true);
  const [tocando, setTocando] = useState(false);
  // Mudo porque o NAVEGADOR impôs (não porque a pessoa escolheu). Quem decide se
  // o convite do tamanho do vídeo aparece — ver conviteDeSom.ts para o caso do
  // iPhone na segunda visita, que a condição antiga deixava mudo e sem saída.
  const [mudoForcado, setMudoForcado] = useState(true);
  // Em vez do iconezinho do canto (que só cabe um dedo torto no celular), um
  // convite do tamanho do vídeo. É o toque que o navegador exige de qualquer
  // jeito — a diferença é que agora é UM, e dentro da sala.
  const precisaDeToque = precisaDeConviteDeSom({ compacto, tocando, mudo, mudoForcado });

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let vivo = true;
    let hls: import("hls.js").default | null = null;
    let recomecosRede = 0;
    let recuperouMidia = false;
    let recarregou = false;
    let vigia: ReturnType<typeof setInterval> | null = null;
    let ultimoTempo = -1;
    let paradoDesde = 0;

    const falhar = (motivo: string) => {
      if (!vivo) return;
      vivo = false;
      onFalhaRef.current(motivo);
    };

    // Toca com som se a pessoa já liberou o som neste aparelho; se o navegador
    // barrar, toca mudo (o convite sobre o vídeo resolve com um toque).
    const tocar = async () => {
      v.muted = !jaLiberouSom();
      try {
        await v.play();
      } catch {
        if (!vivo) return;
        v.muted = true;
        try {
          await v.play();
        } catch {
          falhar("o navegador não deixou o vídeo começar");
          return;
        }
      }
      if (!vivo) return;
      setMudo(v.muted);
      // Acabou mudo sem a pessoa ter escolhido: o convite tem que aparecer.
      if (v.muted) setMudoForcado(true);
      setTocando(true);
    };

    const carregar = async (link: string) => {
      const { default: Hls } = await import("hls.js");
      if (!vivo) return;
      if (Hls.isSupported()) {
        hls?.destroy();
        // Medição de 30/12/2026 (scripts/navegador/tv-estresse.mjs, perfil
        // celular): a sala estaciona perto de 500 MB de memória do processo,
        // e o vídeo sozinho responde por ~330 MB. Nessa faixa o sistema mata
        // a aba num aparelho com pouca memória livre — a "tela cinza" que o
        // dono relatou. No computador os mesmos 500 MB não incomodam, então
        // só o celular aperta o cinto.
        const noCelular = ehCelular();
        hls = new Hls({
          lowLatencyMode: true,
          // Qualidade até o tamanho do player na tela: no celular não baixa
          // 1080p à toa (menos internet e menos memória).
          capLevelToPlayerSize: true,
          maxBufferLength: noCelular ? 10 : 20,
          backBufferLength: 10,
          ...(noCelular ? { maxBufferSize: 12 * 1000 * 1000 } : {}),
        });
        hls.on(Hls.Events.ERROR, (_e, d) => {
          if (!d.fatal || !hls) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && recomecosRede < 3) {
            recomecosRede++;
            setTimeout(() => vivo && hls?.startLoad(), 1_500 * recomecosRede);
            return;
          }
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recuperouMidia) {
            recuperouMidia = true;
            hls.recoverMediaError();
            return;
          }
          falhar(`erro do vídeo (${d.details})`);
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          // Teto de 720p no celular: na sala em tela cheia o
          // `capLevelToPlayerSize` libera a tela inteira, e é a resolução que
          // manda na memória de vídeo. -1 = sem teto (nenhum nível cabe).
          if (noCelular && hls) {
            const cabem = hls.levels.map((n, i) => ({ i, h: n.height || 0 })).filter((n) => n.h > 0 && n.h <= 720);
            hls.autoLevelCapping = cabem.length ? cabem[cabem.length - 1].i : -1;
          }
          void tocar();
        });
        hls.loadSource(link);
        hls.attachMedia(v);
      } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = link;
        v.load();
        void tocar();
      } else {
        falhar("este navegador não toca o player do app");
      }
    };

    const onErroNativo = () => {
      if (!hls) falhar("erro do vídeo");
    };
    v.addEventListener("error", onErroNativo);

    // Sair da tela cheia não pode pausar. No iPhone a tela cheia é do próprio
    // <video> (`webkitEnterFullscreen`) e sair dela pausa — era o último passo
    // do ritual que o dono relatou: "voltar > apertar play de novo".
    const voltarATocar = () => {
      if (!vivo || !v.paused) return;
      void v.play().catch(() => {});
    };
    document.addEventListener("fullscreenchange", voltarATocar);
    v.addEventListener("webkitendfullscreen", voltarATocar);

    // Vídeo parado por 25 s (sem pausa da pessoa): recarrega uma vez com o
    // link mais novo; se parar de novo, volta para a Kick.
    vigia = setInterval(() => {
      if (!vivo || v.paused) {
        paradoDesde = 0;
        return;
      }
      if (v.currentTime !== ultimoTempo) {
        ultimoTempo = v.currentTime;
        paradoDesde = 0;
        return;
      }
      if (!paradoDesde) paradoDesde = Date.now();
      else if (Date.now() - paradoDesde > 25_000) {
        paradoDesde = 0;
        if (recarregou) {
          falhar("o vídeo parou");
        } else {
          recarregou = true;
          recomecosRede = 0;
          recuperouMidia = false;
          void carregar(srcRef.current);
        }
      }
    }, 5_000);

    // Aba escondida por muito tempo: solta o vídeo inteiro (o buffer é o que
    // mais pesa) e recarrega ao voltar. Quem troca de app no meio da
    // transmissão e volta meia hora depois voltava para uma aba que o sistema
    // já tinha matado; agora ela segura pouco enquanto está fora de vista.
    const ESPERA_SOLTAR_MS = 120_000;
    let soltarEm: ReturnType<typeof setTimeout> | null = null;
    let soltou = false;
    const aoTrocarVisibilidade = () => {
      if (!vivo) return;
      if (document.visibilityState === "hidden") {
        if (soltarEm) clearTimeout(soltarEm);
        soltarEm = setTimeout(() => {
          if (!vivo || document.visibilityState !== "hidden") return;
          // Quem está OUVINDO com a tela bloqueada ou em outro app não pode ter
          // o áudio cortado — a memória economizada não vale a transmissão
          // interrompida.
          if (!podeSoltarEmSegundoPlano({ pausado: v.paused, mudo: v.muted })) return;
          soltou = true;
          hls?.destroy();
          hls = null;
          v.removeAttribute("src");
          v.load();
          setTocando(false);
        }, ESPERA_SOLTAR_MS);
        return;
      }
      if (soltarEm) {
        clearTimeout(soltarEm);
        soltarEm = null;
      }
      if (!soltou) return;
      soltou = false;
      recomecosRede = 0;
      recuperouMidia = false;
      // `carregar` já chama `falhar` quando a transmissão acabou enquanto a
      // aba estava fora — a sala cai para a Kick em vez de ficar na tela preta.
      void carregar(srcRef.current);
    };
    document.addEventListener("visibilitychange", aoTrocarVisibilidade);

    // Fora do ar por muito tempo antes de começar: desiste e volta para a Kick.
    const prazoInicio = setTimeout(() => {
      if (vivo && v.readyState < 2) falhar("o vídeo não começou");
    }, 20_000);

    void carregar(srcRef.current);

    return () => {
      vivo = false;
      clearTimeout(prazoInicio);
      if (vigia) clearInterval(vigia);
      v.removeEventListener("error", onErroNativo);
      document.removeEventListener("visibilitychange", aoTrocarVisibilidade);
      if (soltarEm) clearTimeout(soltarEm);
      document.removeEventListener("fullscreenchange", voltarATocar);
      v.removeEventListener("webkitendfullscreen", voltarATocar);
      hls?.destroy();
      v.removeAttribute("src");
      v.load();
    };
    // Recria só ao trocar de modo (cheio/mini). Link novo não recarrega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compacto]);

  // Toque no NOSSO botão: é ele que o navegador aceita para liberar o som.
  const alternarSom = () => {
    const v = videoRef.current;
    if (!v) return;
    const ligar = v.muted;
    v.muted = !ligar;
    if (ligar) {
      v.volume = 1;
      marcarSomLiberado();
      void v.play().catch(() => {});
    }
    setMudo(v.muted);
    // Mexeu no som pelo botão: a escolha é dela agora, o convite não toma mais
    // o vídeo (nem quando ela escolhe o silêncio de propósito).
    setMudoForcado(false);
  };

  // Tela cheia (o player da Kick tinha; não pode faltar). iPhone só deixa o
  // próprio <video> ir para a tela cheia.
  const telaCheia = () => {
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    const caixa = caixaRef.current;
    if (!v || !caixa) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (caixa.requestFullscreen) {
      void caixa.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    } else {
      v.webkitEnterFullscreen?.();
    }
  };

  return (
    <div ref={caixaRef} className="relative w-full h-full bg-veu-100">
      <video
        ref={videoRef}
        className={`w-full h-full block ${compacto ? "pointer-events-none" : ""}`}
        playsInline
        muted
        aria-label={titulo}
      />
      {precisaDeToque && (
        <button
          type="button"
          onClick={alternarSom}
          aria-label="Assistir com som"
          className="absolute inset-0 z-[5] flex items-center justify-center bg-veu-45 active:scale-[0.99] transition"
        >
          <span className="min-w-0 max-w-[85%] flex items-center gap-2 px-4 h-11 rounded-full bg-veu-70 backdrop-blur-sm text-texto-sobre-midia text-sm font-semibold">
            <Play className="size-4 shrink-0" />
            <span className="truncate">Assistir com som</span>
          </span>
        </button>
      )}
      {!compacto && (
        // Canto de cima à direita, só ícones (sem círculo escuro): a sombra
        // em degradê do topo da sala dá o contraste. Tudo some junto com os
        // controles, menos o "Ativar som" enquanto o vídeo está mudo.
        <div className="absolute top-1 right-1 z-10 flex items-center min-w-0 max-w-[70%]">
          <div
            className={`flex items-center transition-opacity duration-300 ${
              controlesVisiveis ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            {acoes}
            <button
              type="button"
              onClick={telaCheia}
              aria-label="Tela cheia"
              title="Tela cheia"
              className="size-10 shrink-0 flex items-center justify-center text-texto-sobre-midia drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition"
            >
              <Maximize className="size-[18px] shrink-0" />
            </button>
          </div>
          <button
            type="button"
            onClick={alternarSom}
            disabled={!tocando}
            aria-label={mudo ? "Ativar som" : "Tirar o som"}
            title={mudo ? "Ativar som" : "Tirar o som"}
            className={
              mudo
                ? "min-w-0 h-10 px-1 flex items-center active:scale-95 transition disabled:opacity-60"
                : `size-10 shrink-0 flex items-center justify-center text-texto-sobre-midia drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition-opacity duration-300 ${
                    controlesVisiveis ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`
            }
          >
            {mudo ? (
              <span className="min-w-0 h-8 flex items-center gap-1.5 px-3 rounded-full bg-veu-45 backdrop-blur-sm text-texto-sobre-midia text-xs font-semibold">
                <VolumeX className="size-3.5 shrink-0" />
                <span className="truncate">Ativar som</span>
              </span>
            ) : (
              <Volume2 className="size-[18px] shrink-0" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
