import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, X } from "lucide-react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { decidirArrasto, deslocamentoArrasto, inclinacaoPorVelocidade } from "@/lib/casca/arrasto";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE, origemNoGatilho } from "@/lib/movimento";
import { TextoTroca } from "@/components/Movimento/TextoTroca";

// useLayoutEffect avisa no servidor; no SSR usa useEffect (que nem roda lá).
const useEfeitoIsomorfico = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Folha de baixo das telas do Beta: fundo escurecido, ✕ no canto, tocar fora
 * e Esc fecham, voltar do celular fecha só esta folha (`useHistoryOverlay`).
 * z-[300] como o ActionSheet (acima do topo z-[60] e do toaster).
 * `children` recebe `fechar` para ações que fecham a folha.
 * Opcionais (sem eles a folha sai igual a antes): `larga` (máx. 560 px no
 * tablet/computador), `alturaMax` (classe max-h-*, rolagem interna) e
 * `voltar` (botão "‹ rótulo" antes do título, para subfolha na mesma camada),
 * `arrastavel` (alça + arrastar o cabeçalho para baixo fecha pelo mesmo
 * `fechar()` do ✕; arrasto curto volta ao lugar; regra em `lib/casca/arrasto`),
 * `movimento="beta"` (spec 6.23: entra com desfoque + escala + mola a partir de
 * `origem` — centro do botão que abriu, na tela —, sai ~30% mais rápido, o
 * título troca no lugar e, com `arrastavel`, inclina conforme a velocidade
 * lateral do dedo (até ±8°, girando em volta de onde o dedo pegou, com a mola)
 * e volta a 0° ao parar ou soltar; sem inclinar com "reduzir movimento"; sem a
 * prop a folha anima como antes). Com
 * `movimento="beta"` a folha também tem o visual do protótipo (`.sheet`):
 * fundo opaco `bg-folha`, raio 24 só em cima, sempre presa embaixo (no
 * tablet/computador centralizada sobre o conteúdo — desconta o trilho/barra
 * lateral, `--casca-folha-esquerda` no <html> — até 560 px; `larga` não muda
 * nada aqui, toda folha do Beta vai até 560 px), alça de 38×5, título 18 px,
 * ✕ de 40 px em `bg-folha-2`, "‹ rótulo" do `voltar` como botão à direita,
 * fundo escurecido sem desfoque; `antesDoTitulo` (ex.: selo BETA);
 * `classeTitulo` troca o tamanho do título (padrão 18 px; boas-vindas 19 px).
 */
export function Folha({
  aberto,
  titulo,
  aoFechar,
  children,
  larga = false,
  alturaMax = "max-h-[90dvh]",
  voltar,
  arrastavel = false,
  movimento,
  origem,
  antesDoTitulo,
  classeTitulo = "text-lg",
}: {
  aberto: boolean;
  titulo: string;
  aoFechar: () => void;
  larga?: boolean;
  alturaMax?: string;
  voltar?: { rotulo: string; aoVoltar: () => void };
  arrastavel?: boolean;
  movimento?: "beta";
  origem?: { x: number; y: number } | null;
  antesDoTitulo?: ReactNode;
  classeTitulo?: string;
  children: (fechar: (depois?: () => void) => void) => ReactNode;
}) {
  const { fechar } = useHistoryOverlay(aberto, aoFechar);
  const [montado, setMontado] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setMontado(true), []);
  const mov = useMovimento();
  const beta = movimento === "beta";

  // Beta: nasce do botão que abriu (transform-origin no gatilho), antes de pintar.
  // O arrasto troca a origem pelo ponto do dedo (inclinação); ao fechar (✕, Esc,
  // fundo, voltar) ela volta à da abertura, para a folha recolher no botão de
  // origem. Não no meio do arrasto nem ao soltar: com a inclinação ainda
  // voltando a 0°, trocar a origem faria a folha pular. Fechada pelo próprio
  // arrasto, sai de onde o dedo soltou (fica a origem do dedo).
  const origemAbertura = useRef<string | null>(null);
  const fechouArrastando = useRef(false);
  useEfeitoIsomorfico(() => {
    const el = ref.current;
    if (!beta || !montado || !el) return;
    if (!aberto) {
      if (origemAbertura.current !== null && !fechouArrastando.current) el.style.transformOrigin = origemAbertura.current;
      origemAbertura.current = null;
      fechouArrastando.current = false;
      return;
    }
    el.style.transformOrigin = origem && !mov.reduzir ? origemNoGatilho(origem, el.getBoundingClientRect()) : "";
    origemAbertura.current = el.style.transformOrigin;
  }, [beta, aberto, montado, origem, mov.reduzir]);

  // Foco na folha só ao abrir (efeito passivo, não ref callback); ao fechar
  // devolve o foco a quem tinha (assim o Esc segue valendo na folha de baixo).
  useEffect(() => {
    if (!aberto || !montado) return;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (antes && antes.isConnected) antes.focus({ preventScroll: true });
    };
  }, [aberto, montado]);

  // Arrastar para fechar (só com `arrastavel`): começa no cabeçalho/alça,
  // fora dos botões e com a folha no topo da rolagem interna.
  const [arrasto, setArrasto] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  // Inclinação (graus) só no Beta e sem "reduzir movimento": segue a velocidade lateral.
  const inclina = beta && !mov.reduzir;
  const [inclinacao, setInclinacao] = useState(0);
  const parado = useRef(0);
  const gesto = useRef<{ id: number; y0: number; y: number; x: number; t: number; v: number } | null>(null);
  useEffect(() => {
    if (!aberto) {
      gesto.current = null;
      setArrasto(0);
      setArrastando(false);
      setInclinacao(0);
    }
  }, [aberto]);
  useEffect(() => () => window.clearTimeout(parado.current), []);
  const endireitar = () => {
    window.clearTimeout(parado.current);
    setInclinacao(0);
  };
  const eventosArrasto = arrastavel
    ? {
        onPointerDown: (ev: PointerEvent<HTMLDivElement>) => {
          if (ev.pointerType === "mouse" && ev.button !== 0) return;
          if ((ev.target as Element).closest("button")) return;
          if ((ref.current?.scrollTop ?? 0) > 0) return;
          gesto.current = { id: ev.pointerId, y0: ev.clientY, y: ev.clientY, x: ev.clientX, t: ev.timeStamp, v: 0 };
          ev.currentTarget.setPointerCapture(ev.pointerId);
          // Gira em volta de onde o dedo pegou (a inclinação é 0 agora: trocar a origem não pula).
          const el = ref.current;
          if (inclina && el) {
            const r = el.getBoundingClientRect();
            el.style.transformOrigin = origemNoGatilho({ x: ev.clientX, y: ev.clientY }, r);
          }
          setArrastando(true);
        },
        onPointerMove: (ev: PointerEvent<HTMLDivElement>) => {
          const g = gesto.current;
          if (!g || g.id !== ev.pointerId) return;
          const dt = ev.timeStamp - g.t;
          if (dt > 0) {
            g.v = (ev.clientY - g.y) / dt;
            if (inclina) {
              setInclinacao(inclinacaoPorVelocidade(((ev.clientX - g.x) / dt) * 1000));
              // Dedo parado (sem novo movimento) = velocidade 0: desinclina.
              window.clearTimeout(parado.current);
              parado.current = window.setTimeout(() => setInclinacao(0), 80);
            }
          }
          g.y = ev.clientY;
          g.x = ev.clientX;
          g.t = ev.timeStamp;
          setArrasto(deslocamentoArrasto(ev.clientY - g.y0));
        },
        onPointerUp: (ev: PointerEvent<HTMLDivElement>) => {
          const g = gesto.current;
          if (!g || g.id !== ev.pointerId) return;
          gesto.current = null;
          setArrastando(false);
          endireitar();
          if (decidirArrasto(ev.clientY - g.y0, g.v) === "fechar") {
            fechouArrastando.current = true;
            fechar();
          }
          else setArrasto(0);
        },
        onPointerCancel: () => {
          gesto.current = null;
          setArrastando(false);
          setArrasto(0);
          endireitar();
        },
      }
    : {};

  if (!montado) return null;
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div
          key="folha"
          className={beta ? "fixed inset-0 z-[300] flex items-end justify-center" : "fixed inset-0 z-[300] flex items-end sm:items-center justify-center"}
          // Beta: centralizada sobre o conteúdo (desconta o trilho/barra lateral; 0 no celular).
          style={beta ? { paddingLeft: "var(--casca-folha-esquerda, 0px)" } : undefined}
        >
          <motion.div
            className={`absolute inset-0 ${beta ? "bg-veu-45" : "bg-veu-70 backdrop-blur-sm"}`}
            initial={{ opacity: 0 }}
            animate={beta ? { opacity: 1, transition: mov.fundo.entrada } : { opacity: 1 }}
            exit={beta ? { opacity: 0, transition: mov.fundo.saida } : { opacity: 0 }}
            onClick={() => fechar()}
            aria-hidden="true"
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={titulo}
            tabIndex={-1}
            onKeyDown={(ev) => {
              if (ev.key === "Escape") {
                ev.stopPropagation();
                fechar();
              }
            }}
            {...(beta
              ? {
                  initial: mov.entrada.initial as any,
                  animate: {
                    ...(mov.entrada.animate as any),
                    y: arrasto,
                    rotate: inclinacao,
                    // A inclinação sempre na mola (segue o dedo com um pequeno atraso e volta a 0° sem quique).
                    transition: arrastando
                      ? { duration: 0, rotate: mov.layout }
                      : { ...(mov.entrada.animate.transition as any), y: mov.layout, rotate: mov.layout },
                  },
                  // Saída: o inverso, ~30% mais rápida; arrastada, continua de onde o dedo soltou.
                  exit: { ...(mov.saida as any), y: arrasto },
                }
              : {
                  initial: { y: "100%" },
                  animate: { y: arrasto },
                  exit: { y: "100%" },
                  transition: arrastando ? { duration: 0 } : { type: "tween", duration: 0.22, ease: "easeOut" },
                })}
            className={
              beta
                ? `relative w-full sm:max-w-[560px] ${alturaMax} overflow-y-auto rounded-t-[24px] bg-folha text-foreground shadow-2xl px-4 pt-2.5 outline-none`
                : `relative w-full ${larga ? "sm:max-w-[560px]" : "sm:max-w-sm"} ${alturaMax} overflow-y-auto rounded-t-[1.75rem] sm:rounded-[1.75rem] border-t sm:border border-border bg-background text-foreground shadow-2xl px-4 pt-3 outline-none`
            }
            style={{ paddingBottom: beta ? "calc(1.75rem + env(safe-area-inset-bottom))" : "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            {beta ? (
              // Alça do protótipo (38×5, 12 px até o título); arrasta só com `arrastavel`.
              <div
                {...eventosArrasto}
                data-folha-alca={arrastavel ? "" : undefined}
                aria-hidden="true"
                className={`-mx-4 -mt-2.5 flex h-[27px] justify-center pt-2.5${arrastavel ? " cursor-grab touch-none active:cursor-grabbing" : ""}`}
              >
                <span className="h-[5px] w-[38px] rounded-[3px] bg-linha" />
              </div>
            ) : (
              arrastavel && (
                <div
                  {...eventosArrasto}
                  data-folha-alca=""
                  aria-hidden="true"
                  className="-mx-4 -mt-3 flex h-6 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
                >
                  <span className="h-1 w-10 rounded-full bg-linha" />
                </div>
              )
            )}
            {beta ? (
              <div {...eventosArrasto} className={`mb-3 flex items-center gap-2${arrastavel ? " touch-none" : ""}`}>
                {antesDoTitulo}
                {/* Quebra em vez de cortar com "…": um título como "Você está no Beta test" não cabe numa linha só em
                    320 px, e o cabeçalho pode crescer de altura — texto cortado, não. */}
                <b className={`min-w-0 flex-1 break-words ${classeTitulo} font-bold leading-tight`}>
                  <TextoTroca chave={titulo} quebra>
                    {titulo}
                  </TextoTroca>
                </b>
                {voltar && (
                  <button
                    type="button"
                    onClick={voltar.aoVoltar}
                    className={`relative shrink-0 min-h-11 flex items-center px-4 text-[12.5px] font-bold ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-x-0 before:inset-y-0.5 before:rounded-full before:bg-folha-2 [&>*]:relative`}
                  >
                    <span className="whitespace-nowrap">‹ {voltar.rotulo}</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={() => fechar()}
                  className={`relative shrink-0 size-11 grid place-items-center text-foreground ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-0.5 before:rounded-full before:bg-folha-2 [&>svg]:relative`}
                >
                  <X className="size-4 shrink-0" strokeWidth={2.5} />
                </button>
              </div>
            ) : (
            <div
              {...eventosArrasto}
              className={`flex items-center gap-2 mb-3${arrastavel ? " touch-none" : ""}`}
            >
              {voltar && (
                <button
                  type="button"
                  onClick={voltar.aoVoltar}
                  className="shrink-0 min-h-11 flex items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-semibold text-destaque active:scale-95 transition-transform"
                >
                  <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{voltar.rotulo}</span>
                </button>
              )}
              <b className="min-w-0 flex-1 truncate px-1 text-base font-bold">
                {titulo}
              </b>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => fechar()}
                className="shrink-0 size-10 grid place-items-center rounded-full bg-muted text-foreground active:scale-95 transition-transform"
              >
                <X className="size-5 shrink-0" />
              </button>
            </div>
            )}
            {children(fechar)}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
