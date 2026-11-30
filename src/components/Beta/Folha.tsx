import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useBeta } from "@/hooks/useBeta";
import {
  CLASSE_FOLHA_PROTOTIPO,
  CLASSE_FUNDO_PROTOTIPO,
  ESTILO_FOLHA_PROTOTIPO,
  Alca,
  BotaoFecharPrototipo,
} from "@/components/Beta/folhaPrototipo";

/**
 * Folha de baixo das telas do Beta: fundo escurecido, ✕ no canto, tocar fora
 * e Esc fecham, voltar do celular fecha só esta folha (`useHistoryOverlay`).
 * z-[300] como o ActionSheet (acima do topo z-[60] e do toaster).
 * `children` recebe `fechar` para ações que fecham a folha.
 * `extraCabecalho`: botão a mais à esquerda do ✕ (ex.: "‹ Criar" da subfolha).
 *
 * Na versão Beta usa o visual do protótipo (folhaPrototipo.tsx: fundo
 * `--p-surface`, raio 24 em cima, alça, fundo escurecido 45 % sem blur);
 * fora dela (ex.: Reportar a partir da faixa da versão anterior) fica a de hoje.
 */
export function Folha({
  aberto,
  titulo,
  aoFechar,
  extraCabecalho,
  children,
}: {
  aberto: boolean;
  titulo: string;
  aoFechar: () => void;
  extraCabecalho?: ReactNode;
  children: (fechar: (depois?: () => void) => void) => ReactNode;
}) {
  const { fechar } = useHistoryOverlay(aberto, aoFechar);
  const prototipo = useBeta().estado.versao === "beta";
  const [montado, setMontado] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setMontado(true), []);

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

  if (!montado) return null;
  const aoTeclar = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      fechar();
    }
  };
  if (prototipo) {
    return createPortal(
      <AnimatePresence>
        {aberto && (
          <div key="folha" className="fixed inset-0 z-[300]">
            <motion.div
              className={CLASSE_FUNDO_PROTOTIPO}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => fechar()}
              aria-hidden="true"
            />
            <motion.div
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={titulo}
              tabIndex={-1}
              onKeyDown={aoTeclar}
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%" }}
              transition={{ type: "tween", duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              className={`${CLASSE_FOLHA_PROTOTIPO} max-h-[90dvh] overflow-y-auto`}
              style={ESTILO_FOLHA_PROTOTIPO}
            >
              <Alca />
              <div className="mb-3 flex items-center justify-between gap-2">
                <b className="min-w-0 truncate text-[18px] font-bold">{titulo}</b>
                <span className="flex shrink-0 items-center gap-2">
                  {extraCabecalho}
                  <BotaoFecharPrototipo aoTocar={() => fechar()} />
                </span>
              </div>
              {children(fechar)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body,
    );
  }
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div key="folha" className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center">
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => fechar()}
            aria-hidden="true"
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={titulo}
            tabIndex={-1}
            onKeyDown={aoTeclar}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
            className="relative w-full sm:max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-[1.75rem] sm:rounded-[1.75rem] border-t sm:border border-border bg-background text-foreground shadow-2xl px-4 pt-3 outline-none"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center gap-2 mb-3">
              <b className="min-w-0 flex-1 truncate px-1 text-base font-bold">{titulo}</b>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => fechar()}
                className="shrink-0 size-10 grid place-items-center rounded-full bg-muted text-foreground active:scale-95 transition-transform"
              >
                <X className="size-5 shrink-0" />
              </button>
            </div>
            {children(fechar)}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
