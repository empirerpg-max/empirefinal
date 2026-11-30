import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * A altura acompanha o conteúdo com a mola (sem pulo) quando ele troca ou
 * cresce no lugar (subfolhas do Criar, "Mais opções"). Na primeira medida não
 * anima. Com "reduzir movimento" a altura muda na hora.
 */
export function AlturaAnimada({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { layout } = useMovimento();
  const dentro = useRef<HTMLDivElement>(null);
  const [altura, setAltura] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = dentro.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setAltura(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      className="overflow-hidden"
      initial={false}
      animate={{ height: altura }}
      transition={layout}
    >
      <div ref={dentro} className={`relative ${className}`}>
        {children}
      </div>
    </motion.div>
  );
}
