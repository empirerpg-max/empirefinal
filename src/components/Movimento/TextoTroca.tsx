import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * Texto que muda no lugar (spec 6.23, princípio 5): cross-fade com desfoque
 * curto e a largura anima até a do texto novo (sem pulo). `chave` muda =
 * conteúdo novo. Respeita `max-w-full` do pai (texto longo demais é cortado
 * na borda, sem "…": serve para rótulos curtos, como título de folha).
 */
export function TextoTroca({
  chave,
  children,
  className = "",
}: {
  chave: string;
  children: ReactNode;
  className?: string;
}) {
  const { troca, layout } = useMovimento();
  const medidor = useRef<HTMLSpanElement>(null);
  const [largura, setLargura] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = medidor.current;
    if (!el) return;
    // offsetWidth ignora transform (a folha entra com escala 0,96).
    const medir = () => setLargura(el.offsetWidth + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chave]);

  return (
    <motion.span
      className={`relative inline-grid max-w-full overflow-hidden align-bottom ${className}`}
      initial={false}
      animate={{ width: largura }}
      transition={layout}
    >
      {/* Mede a largura natural do texto novo (fora do fluxo, invisível). */}
      <span ref={medidor} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-nowrap">
        {children}
      </span>
      <AnimatePresence initial={false}>
        <motion.span
          key={chave}
          // Sem "…" durante a troca: a largura cresce com a mola e revela o texto.
          className="col-start-1 row-start-1 min-w-0 overflow-hidden whitespace-nowrap"
          initial={troca.initial as any}
          animate={troca.animate as any}
          exit={troca.exit as any}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}
