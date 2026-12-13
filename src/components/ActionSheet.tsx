import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ordenarAcoes, type AcaoMenu } from "@/lib/acoesMenu";
import { useMovimento } from "@/hooks/useMovimento";
import { origemNoGatilho } from "@/lib/movimento";

export type { AcaoMenu } from "@/lib/acoesMenu";

// useLayoutEffect avisa no servidor; no SSR usa useEffect (que nem roda lá).
const useEfeitoIsomorfico = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Põe overflow:hidden no body enquanto houver pelo menos uma folha aberta
// (contador: folha por cima de folha não destrava cedo demais). Atenção: hoje
// o app rola num container interno (src/routes/__root.tsx), não no body, então
// isto NÃO impede a página de baixo de rolar; só evita a rolagem do body em
// telas que rolem nele. A folha cobre a tela com o fundo escurecido, que
// recebe os toques. Travar o container interno fica para quando for preciso.
let travas = 0;
let overflowAntes = "";
function travarRolagem(): () => void {
  if (travas === 0) {
    overflowAntes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  travas++;
  return () => {
    travas--;
    if (travas === 0) document.body.style.overflow = overflowAntes;
  };
}

const FOCAVEIS =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Menu ⋯ como folha de baixo (spec 6.3), compartilhado pelas telas Beta.
 *
 * - Fundo escurecido clicável, X implícito pelo "Cancelar", Esc e o voltar
 *   do celular fecham (voltar = tela anterior, via `useHistoryOverlay`).
 * - Ações na ordem dada, destrutivas em vermelho e por último
 *   (`ordenarAcoes`).
 * - Foco vai para a folha ao abrir e volta para quem estava focado (o botão
 *   ⋯) ao fechar; Tab fica preso dentro da folha.
 *
 * Contrato do `aoEscolher`:
 * - Ação comum (abre outra folha, copia, alterna algo): `fechar()` e, no
 *   MESMO toque (síncrono, sem await/setTimeout no meio), `aoEscolher()`.
 *   aoEscolher roda no mesmo toque; se abrir outra folha, abra de forma
 *   síncrona: a nova reaproveita a entrada desta (sem entrada órfã). Abrir
 *   depois de um await não é coordenado com o go() do histórico em voo.
 * - Ação que muda de tela: marque `navega: true`. A folha fecha e
 *   `aoEscolher` só roda depois que a entrada dela saiu do histórico
 *   (marca fora do state, conferida no popstate e a cada 250 ms; teto de 3 s
 *   em que roda assim mesmo), para o voltar da tela nova levar à página
 *   de antes, sem entrada órfã no meio.
 *
 * SSR-safe: só renderiza (portal no document.body) depois de montar no cliente.
 *
 * `movimento="beta"` (opcional, só telas do Beta): entra com desfoque + escala
 * + mola e sai ~30% mais rápido (spec 6.23), nascendo de `origem` (centro do
 * botão ⋯ na tela) quando dada. Sem a prop anima como antes.
 *
 * `topo` (opcional): conteúdo entre o título e as ações (ex.: fileira de
 * emojis do menu da mensagem do chat da TV, texto de uma confirmação). Recebe
 * `fechar`, que fecha a folha no mesmo toque (como uma ação comum). Sem a prop
 * nada muda.
 */
export function ActionSheet({
  aberto,
  titulo,
  acoes,
  aoFechar,
  movimento,
  origem,
  topo,
}: {
  aberto: boolean;
  titulo?: string;
  acoes: AcaoMenu[];
  aoFechar: () => void;
  movimento?: "beta";
  origem?: { x: number; y: number } | null;
  topo?: (fechar: () => void) => ReactNode;
}) {
  const mov = useMovimento();
  const beta = movimento === "beta";
  const { fechar } = useHistoryOverlay(aberto, aoFechar);
  const [montado, setMontado] = useState(false);
  const folhaRef = useRef<HTMLDivElement>(null);
  // Durante a animação de saída o AnimatePresence mantém os filhos do último
  // render (com aberto=true); o ref segue a prop REAL (atualizado a cada
  // commit) e ignora toques nessa hora. Nunca é escrito à mão: se quem
  // hospeda não fechar, ou reabrir no mesmo lote, a folha segue usável.
  const abertoRef = useRef(aberto);
  useEfeitoIsomorfico(() => {
    abertoRef.current = aberto;
  });

  useEffect(() => setMontado(true), []);

  // Beta: nasce do botão que abriu (transform-origin no gatilho), antes de pintar.
  useEfeitoIsomorfico(() => {
    const el = folhaRef.current;
    if (!beta || !aberto || !montado || !el) return;
    el.style.transformOrigin = origem && !mov.reduzir ? origemNoGatilho(origem, el.getBoundingClientRect()) : "";
  }, [beta, aberto, montado, origem, mov.reduzir]);

  // Foco + trava de rolagem enquanto aberta. A limpeza (restaurar o foco)
  // roda antes dos efeitos de uma folha que abra no mesmo commit, então a
  // nova folha fica com o foco.
  useEffect(() => {
    if (!aberto || !montado) return;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const destravar = travarRolagem();
    folhaRef.current?.focus({ preventScroll: true });
    return () => {
      destravar();
      if (antes && antes.isConnected) antes.focus({ preventScroll: true });
    };
  }, [aberto, montado]);

  if (!montado) return null;

  const rotulo = titulo || "Opções";
  const lista = ordenarAcoes(acoes);

  const aoTeclar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      ev.preventDefault();
      if (abertoRef.current) fechar();
      return;
    }
    if (ev.key !== "Tab" || !folhaRef.current) return;
    const focaveis = Array.from(folhaRef.current.querySelectorAll<HTMLElement>(FOCAVEIS));
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    const atual = document.activeElement;
    if (ev.shiftKey && (atual === primeiro || atual === folhaRef.current)) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && atual === ultimo) {
      ev.preventDefault();
      primeiro.focus();
    }
  };

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div key="folha" className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center">
          <motion.div
            className="absolute inset-0 bg-veu-70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={beta ? { opacity: 1, transition: mov.fundo.entrada } : { opacity: 1 }}
            exit={beta ? { opacity: 0, transition: mov.fundo.saida } : { opacity: 0 }}
            onClick={() => abertoRef.current && fechar()}
            aria-hidden="true"
          />
          <motion.div
            ref={folhaRef}
            role="dialog"
            aria-modal="true"
            aria-label={rotulo}
            tabIndex={-1}
            onKeyDown={aoTeclar}
            {...(beta
              ? { initial: mov.entrada.initial as any, animate: mov.entrada.animate as any, exit: mov.saida as any }
              : {
                  initial: { y: "100%" },
                  animate: { y: 0 },
                  exit: { y: "100%" },
                  transition: { type: "tween", duration: 0.22, ease: "easeOut" },
                })}
            className="relative w-full sm:max-w-sm max-h-[85dvh] overflow-y-auto rounded-t-[1.75rem] sm:rounded-[1.75rem] border-t sm:border border-border bg-background text-foreground shadow-2xl px-4 pt-2 outline-none"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
            {titulo && <b className="block min-w-0 truncate px-1 mb-2 text-base font-bold">{titulo}</b>}
            {topo?.(() => {
              if (abertoRef.current) fechar();
            })}

            {lista.length > 0 && (
              <div className="rounded-2xl bg-muted/40 border border-border overflow-hidden divide-y divide-border">
                {lista.map((acao) => {
                  const Icone = acao.icone;
                  return (
                    // O filete entre os itens (`divide-y`) cai neste <div>, não no <button>: ele
                    // separa dois itens, não desenha o contorno do controle. Com o filete no próprio
                    // botão, a auditoria de não-texto o lia como "borda de controle" e cobrava 3:1
                    // de um divisor que a WCAG 1.4.11 isenta. O pixel não muda.
                    <div key={acao.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!abertoRef.current) return;
                          if (acao.navega) {
                            // muda de tela: só depois que a entrada da folha saiu
                            fechar(acao.aoEscolher);
                            return;
                          }
                          // Mesmo toque, nesta ordem: fecha e só então a ação.
                          // Nada assíncrono no meio.
                          fechar();
                          acao.aoEscolher();
                        }}
                        className={`w-full min-w-0 min-h-11 flex items-center gap-3 px-3 py-2 text-left active:bg-muted transition-colors ${
                          acao.destrutiva ? "text-destructive" : "text-foreground"
                        }`}
                      >
                        {Icone && (
                          <span className="size-9 shrink-0 rounded-xl bg-muted grid place-items-center">
                            <Icone className="size-[18px] shrink-0" />
                          </span>
                        )}
                        {acao.detalhe ? (
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold">{acao.rotulo}</span>
                            <small className="block line-clamp-2 break-words text-[12.5px] leading-snug font-normal text-texto-secundario">
                              {acao.detalhe}
                            </small>
                          </span>
                        ) : (
                          <span className="min-w-0 flex-1 truncate text-sm font-bold">{acao.rotulo}</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => abertoRef.current && fechar()}
              className="mt-3 w-full min-w-0 min-h-11 px-3 rounded-2xl bg-muted text-foreground text-sm font-bold active:scale-[0.98] transition-transform"
            >
              <span className="block truncate">Cancelar</span>
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
