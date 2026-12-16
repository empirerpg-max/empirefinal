import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { IconeProto } from "@/components/Casca/IconeProto";
import { TextoTroca } from "@/components/Movimento/TextoTroca";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useMovimento } from "@/hooks/useMovimento";
import { haptic } from "@/lib/telegram";
import { parseLrc, findCurrentLrcLineIndex } from "@/lib/lrc";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { formatarTempo, fracaoTocada, type ControlesPlayer, type LayoutPlayer } from "@/lib/player/layout";
import { ALTURA_BARRA_PLAYER_PX, rotuloVoltar } from "@/lib/casca/abas";
import { zExpandido } from "@/lib/player/sobreposicao";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { CapaFaixa } from "./MiniPlayerBeta";
import { MenuFaixa } from "./MenuFaixa";

/**
 * Retângulo (na tela) onde o vídeo do YouTube aparece no lugar da capa; null =
 * escondido. `recorte`: `clip-path` que corta o que passou para fora da área
 * que rola (o vídeo nunca pinta por cima do cabeçalho nem da barra do player).
 */
export type RetanguloVideo = { top: number; left: number; width: number; height: number; recorte: string } | null;

// Botão "pílula" secundário do protótipo (`.btn.sec`, 34 px): o alvo cresce para 44 px
// sem mudar o desenho (margem negativa compensa).
const ALVO_PILULA = `-mx-1 -my-[5px] flex h-11 min-w-0 items-center px-1 ${CLASSE_TOQUE}`;
const PILULA = "flex h-[34px] min-w-0 items-center gap-1.5 rounded-full bg-folha-2 px-4 text-[12.5px] font-extrabold";

/**
 * "Tocando agora" do Beta (protótipo `pages.player()`): camada por cima da
 * tela, com o próprio cabeçalho "‹ Voltar | Tocando agora"; no tablet à
 * direita do trilho e no computador à direita da barra lateral e acima da
 * barra do player. 1 voltar fecha só ela (`useHistoryOverlay`).
 *
 * No lugar da capa: a letra (botão "Letra", com a mesma sincronia de hoje), o
 * vídeo do YouTube (quando a faixa é do YouTube: `aoMedirVideo` diz ao
 * `MusicPlayer` onde pôr o contêiner dele, que não sai do lugar na árvore) ou
 * os avisos de carregando/erro do áudio, com os textos de hoje.
 */
export function PlayerExpandidoBeta({
  c,
  aberto,
  aoFechar,
  layout = "flutuante",
  aoMedirVideo,
}: {
  c: ControlesPlayer;
  aberto: boolean;
  aoFechar(): void;
  layout?: LayoutPlayer;
  /** Só para faixa do YouTube: onde o vídeo deve aparecer (null = esconder). */
  aoMedirVideo?: (r: RetanguloVideo) => void;
}) {
  const mov = useMovimento();
  const navigate = useNavigate();
  // Tela cheia aberta por cima (página de lançamento etc.): o "Tocando agora" sobe junto com
  // o mini, senão abriria ATRÁS dela — invisível, com o áudio trocando sem nada na tela.
  const { sobreTelaCheia } = useEmpirePlayer();
  const { fechar } = useHistoryOverlay(aberto, aoFechar);
  const [letra, setLetra] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [assentou, setAssentou] = useState(false);
  const barra = layout === "barra";
  const faixa = c.faixa;
  const temLetra = !!faixa.letra;
  const fracao = fracaoTocada(c.tempo, c.duracao);

  // Trocou de faixa sem letra: volta para a capa.
  useEffect(() => {
    if (!temLetra) setLetra(false);
  }, [temLetra]);
  useEffect(() => {
    if (!aberto) setAssentou(false);
  }, [aberto]);
  // A camada não pode depender da animação para ficar VISÍVEL. O framer-motion
  // às vezes não inicia a animação de entrada (medido: o estilo fica nos
  // valores de `initial` por mais de um segundo, ver docs/superpowers/
  // proximos-passos.md, "a camada do Beta às vezes não fecha"); com
  // `opacity: 0` no `initial`, a camada ficava invisível PARA SEMPRE — o
  // jogador tocava no mini player e nada aparecia. Nasce visível; a escala e o
  // desfoque continuam como enfeite, e somem sozinhos se a animação não rodar.
  const entradaInicial = useMemo(() => {
    const { opacity: _opacidade, ...resto } = mov.entrada.initial as Record<string, unknown>;
    return resto;
  }, [mov]);
  // Rede de segurança do FECHAMENTO: quando a entrada não roda, a saída também
  // não termina, e o `AnimatePresence` segura o nó na tela indefinidamente
  // (medido: mais de 12,5 s). Se a camada deveria estar fechada e continua
  // montada, desmonta a camada inteira, o que leva o nó junto.
  //
  // O prazo depende de haver animação a preservar. Se a entrada nem chegou a
  // assentar, a saída também não vai rodar: nada se perde cortando logo. Se
  // assentou, a saída roda de verdade e precisa de tempo — sob carga ela chega
  // a passar de 1 s, e cortá-la no meio faria a camada sumir de repente.
  // A ref (e não o estado `assentou`) porque o efeito abaixo zera o estado no
  // mesmo tick em que `aberto` vira false, antes deste efeito poder lê-lo.
  const assentouRef = useRef(false);
  const [montarCamada, setMontarCamada] = useState(aberto);
  useEffect(() => {
    if (aberto) {
      assentouRef.current = false;
      setMontarCamada(true);
      return;
    }
    const t = window.setTimeout(() => setMontarCamada(false), assentouRef.current ? 1600 : 250);
    return () => window.clearTimeout(t);
  }, [aberto]);
  // Mudou de tela com a camada aberta (ex.: tocou na barra lateral do
  // computador, que fica visível ao lado): a camada sai junto.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Protótipo (openPage): por cima de uma tela de aba, o "‹" leva o nome da aba ("‹ Início"); senão "Voltar".
  const rotulo = rotuloVoltar(pathname);
  const rotaRef = useRef(pathname);
  useEffect(() => {
    if (rotaRef.current === pathname) return;
    rotaRef.current = pathname;
    if (aberto) aoFechar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      {montarCamada && (
      <AnimatePresence>
        {aberto && (
          <motion.section
            key="tocando-agora"
            role="dialog"
            aria-modal="true"
            aria-label="Tocando agora"
            data-tocando-agora=""
            initial={entradaInicial as any}
            animate={mov.entrada.animate as any}
            exit={mov.saida as any}
            onAnimationComplete={() => {
              assentouRef.current = true;
              setAssentou(true);
            }}
            // Nasce do mini player (embaixo).
            style={{ top: 0, left: sobreTelaCheia ? 0 : "var(--casca-esquerda)", right: 0, bottom: barra ? ALTURA_BARRA_PLAYER_PX : 0, transformOrigin: "50% 100%", zIndex: zExpandido(sobreTelaCheia) }}
            data-player-expandido=""
            className="fixed flex flex-col bg-background text-foreground"
          >
            <header
              className="flex shrink-0 items-center gap-1.5 border-b border-linha bg-background/[0.82] px-2.5 backdrop-blur-[20px] backdrop-saturate-[1.7]"
              style={{ height: "calc(58px + env(safe-area-inset-top))", paddingTop: "calc(8px + env(safe-area-inset-top))" }}
            >
              <button
                type="button"
                aria-label={rotulo === "Voltar" ? "Voltar" : `Voltar para ${rotulo}`}
                onClick={() => {
                  haptic.light();
                  fechar();
                }}
                className={`flex h-11 min-w-0 max-w-[50%] shrink-0 items-center gap-0.5 rounded-[10px] px-1.5 text-sm font-bold text-destaque ${CLASSE_TOQUE}`}
              >
                <IconeProto nome="back" className="size-[22px] shrink-0" />
                <span className="min-w-0 truncate">{rotulo}</span>
              </button>
              <h1 className="min-w-0 flex-1 truncate text-[15px] font-extrabold">Tocando agora</h1>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10">
              <div
                className="grid justify-items-center px-6 py-5 text-center leading-[1.45]"
                style={{ backgroundImage: "linear-gradient(180deg, color-mix(in srgb, var(--destaque) 40%, transparent), transparent 70%)" }}
              >
                {letra && temLetra ? (
                  <Letra c={c} />
                ) : (
                  <div className="relative size-[min(260px,70vw)] overflow-hidden rounded-[18px] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)]">
                    {aoMedirVideo ? (
                      <LugarDoVideo ativo={assentou} aoMedir={aoMedirVideo} />
                    ) : (
                      <CapaFaixa capa={c.capa} titulo={faixa.titulo} tamanho={600} className="size-full" />
                    )}
                    {c.carregando && (
                      <Aviso>
                        <div className="mx-auto size-8 animate-spin rounded-full border-2 border-linha-esmeralda-500 border-t-transparent motion-reduce:animate-none" />
                        <p className="text-xs font-semibold text-texto-esmeralda-400">Carregando áudio...</p>
                      </Aviso>
                    )}
                    {c.erroAudio !== null && (
                      <Aviso>
                        <p className="text-xs font-semibold text-texto-vermelho-400">Não foi possível carregar o áudio. Tente novamente em instantes.</p>
                        {c.erroAudio && <p className="font-mono text-[10px] text-texto-vermelho-300-70">{c.erroAudio}</p>}
                      </Aviso>
                    )}
                  </div>
                )}
                <h2 className="mb-0.5 mt-[18px] max-w-full break-words text-[22px] font-extrabold">{faixa.titulo}</h2>
                <span className="max-w-full break-words text-sm text-texto-secundario">{faixa.artista}</span>

                <div className="relative mb-1.5 mt-[18px] h-1 w-full rounded-sm bg-folha-2">
                  <i className="block h-full rounded-sm bg-foreground" style={{ width: `${fracao * 100}%` }} />
                  <input
                    type="range"
                    aria-label="Posição na faixa"
                    min={0}
                    max={c.duracao || 100}
                    step="any"
                    value={c.tempo}
                    onChange={(e) => c.buscar(parseFloat(e.target.value))}
                    className="absolute inset-x-0 top-1/2 m-0 h-11 w-full -translate-y-1/2 cursor-pointer opacity-0"
                  />
                </div>
                <div className="flex w-full justify-between text-[12.5px] text-texto-secundario">
                  <span>{formatarTempo(c.tempo)}</span>
                  <span>{formatarTempo(c.duracao)}</span>
                </div>

                <div className="my-2.5 flex items-center gap-[26px]">
                  <button type="button" aria-label="Anterior" onClick={c.anterior} className={`-m-1 grid size-11 shrink-0 place-items-center rounded-full ${CLASSE_TOQUE}`}>
                    <IconeProto nome="back" className="size-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={c.tocando ? "Pausar" : "Tocar"}
                    onClick={() => {
                      haptic.light();
                      c.alternar();
                    }}
                    className={`grid size-16 shrink-0 place-items-center rounded-full bg-[#10b981] text-[#03140d] ${CLASSE_TOQUE}`}
                  >
                    <TextoTroca chave={c.tocando ? "pausar" : "tocar"}>
                      <IconeProto nome={c.tocando ? "pause" : "play"} className="size-4" />
                    </TextoTroca>
                  </button>
                  <button type="button" aria-label="Próxima" onClick={c.proxima} className={`-m-1 grid size-11 shrink-0 place-items-center rounded-full ${CLASSE_TOQUE}`}>
                    <IconeProto nome="chev" className="size-5" />
                  </button>
                </div>

                <div className="flex max-w-full flex-wrap justify-center gap-2">
                  {temLetra && (
                    <button type="button" aria-pressed={letra} onClick={() => setLetra((v) => !v)} className={ALVO_PILULA}>
                      <span className={`${PILULA} ${letra ? "bg-foreground text-background" : ""}`}>
                        <IconeProto nome="lyric" className="size-4 shrink-0" />
                        <span className="truncate">Letra</span>
                      </span>
                    </button>
                  )}
                  {faixa.id && (
                    <button
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        // Muda de tela: só depois que a entrada desta camada saiu do histórico.
                        fechar(() => void navigate({ to: "/empire-play/forum", search: { tab: faixa.forumTab || "musicas", id: faixa.id } }));
                      }}
                      className={ALVO_PILULA}
                    >
                      <span className={PILULA}>
                        <IconeProto nome="forum" className="size-4 shrink-0" />
                        <span className="truncate">Ver no Fórum</span>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Opções da faixa"
                    aria-haspopup="dialog"
                    onClick={(e) => {
                      haptic.selection();
                      const r = e.currentTarget.getBoundingClientRect();
                      setMenu({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
                    }}
                    className={ALVO_PILULA}
                  >
                    <span className={PILULA}>
                      <IconeProto nome="more" className="size-4 shrink-0" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      )}
      {/* O ⋯ daqui fecha também o "Tocando agora" antes de ir ao Fórum. */}
      <MenuFaixa c={c} aberto={aberto && menu !== null} aoFechar={() => setMenu(null)} origem={menu} navegar={(depois) => fechar(depois)} />
    </>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-veu-80 p-4 text-center backdrop-blur-sm">{children}</div>;
}

/**
 * Lugar do vídeo do YouTube: um quadrado preto que mede a si mesmo (ao
 * assentar a entrada, ao rolar e ao mudar de tamanho) e diz ao MusicPlayer
 * onde mostrar o contêiner do player, que fica fixo na tela.
 */
function LugarDoVideo({ ativo, aoMedir }: { ativo: boolean; aoMedir: (r: RetanguloVideo) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const aoMedirRef = useRef(aoMedir);
  aoMedirRef.current = aoMedir;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!ativo || !el) return;
    const rolador = el.closest(".overflow-y-auto");
    const medir = () => {
      const r = el.getBoundingClientRect();
      const area = rolador?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
      const cimaFora = Math.max(0, area.top - r.top);
      const baixoFora = Math.max(0, r.bottom - area.bottom);
      if (cimaFora + baixoFora >= r.height) return aoMedirRef.current(null);
      aoMedirRef.current({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        recorte: `inset(${Math.round(cimaFora)}px 0 ${Math.round(baixoFora)}px 0 round 18px)`,
      });
    };
    medir();
    rolador?.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => {
      rolador?.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
      ro?.disconnect();
      aoMedirRef.current(null);
    };
  }, [ativo]);
  return <div ref={ref} className="size-full bg-veu-100" />;
}

/** Letra no lugar da capa: sincronizada (LRC) quando houver, com a mesma lógica do player de hoje. */
function Letra({ c }: { c: ControlesPlayer }) {
  const faixa = c.faixa;
  const linhas = useMemo(() => parseLrc(faixa.letraSincronizada), [faixa.letraSincronizada]);
  const atual = useMemo(() => findCurrentLrcLineIndex(linhas, c.tempo), [linhas, c.tempo]);
  const refs = useRef<(HTMLParagraphElement | null)[]>([]);
  useEffect(() => {
    if (atual < 0) return;
    refs.current[atual]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [atual]);
  return (
    <div
      data-letra-beta=""
      className="h-[min(260px,70vw)] w-full max-w-[420px] overflow-y-auto rounded-[18px] border border-linha bg-superficie-1 p-5 text-sm font-medium leading-relaxed"
    >
      <h3 className="mb-3 text-xs font-bold text-texto-secundario">Letra de {faixa.titulo}</h3>
      {linhas.length > 0 ? (
        <div className="space-y-3">
          {linhas.map((l, i) => (
            <p
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              className={
                i === atual
                  ? "text-base font-bold text-foreground transition-colors"
                  : i < atual
                    ? "text-texto-secundario/60 transition-colors"
                    : "text-texto-secundario transition-colors"
              }
            >
              {l.text}
            </p>
          ))}
        </div>
      ) : faixa.letra ? (
        <p className="whitespace-pre-line text-foreground/90">{faixa.letra}</p>
      ) : (
        <p className="py-12 italic text-texto-secundario">Nenhuma letra cadastrada para esta faixa.</p>
      )}
    </div>
  );
}
