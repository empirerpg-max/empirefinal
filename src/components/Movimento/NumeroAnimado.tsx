import { AnimatePresence, motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * Número que troca no lugar (spec 6.23, princípio 6): o antigo desfoca e some
 * enquanto o novo entra (~120 ms). Só no Beta.
 */
export function NumeroAnimado({ valor, className = "" }: { valor: number | string; className?: string }) {
  const { troca } = useMovimento();
  return (
    <span className={`relative inline-grid tabular-nums ${className}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={String(valor)}
          className="col-start-1 row-start-1"
          initial={troca.initial as any}
          animate={troca.animate as any}
          exit={troca.exit as any}
        >
          {valor}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
