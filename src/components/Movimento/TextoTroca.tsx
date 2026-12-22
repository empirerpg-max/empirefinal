import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * Texto que muda no lugar (spec 6.23, princípio 5): cross-fade com desfoque
 * curto e a largura anima até a do texto novo (sem pulo). `chave` muda =
 * conteúdo novo. Respeita `max-w-full` do pai. O texto que sai fica
 * `aria-hidden`. Por padrão o texto fica numa linha só e corta com "…" —
 * use `quebra` onde cortar não é aceitável (título de folha, ver abaixo).
 */
export function TextoTroca({
  chave,
  children,
  className = "",
  quebra = false,
}: {
  chave: string;
  children: ReactNode;
  className?: string;
  /**
   * Deixa o texto ocupar mais de uma linha em vez de cortar com "…" — num
   * celular de 320 px um título como "Você está no Beta test" não cabe numa
   * linha só. Com `quebra` a largura deixa de animar (animar largura exige
   * uma linha só) e some o medidor; o cross-fade continua igual.
   */
  quebra?: boolean;
}) {
  const { troca, layout } = useMovimento();
  const medidor = useRef<HTMLSpanElement>(null);
  const [largura, setLargura] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = medidor.current;
    if (!el || quebra) return;
    // offsetWidth ignora transform (a folha entra com escala 0,96).
    const medir = () => setLargura(el.offsetWidth + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chave, quebra]);

  return (
    <motion.span
      className={`relative inline-grid max-w-full overflow-hidden align-bottom ${className}`}
      initial={false}
      animate={quebra ? undefined : { width: largura }}
      transition={layout}
    >
      {/* Mede a largura natural do texto novo (fora do fluxo, invisível). Com `quebra` não há largura para animar. */}
      {!quebra && (
        <span ref={medidor} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-nowrap">
          {children}
        </span>
      )}
      <AnimatePresence initial={false}>
        <Pedaco key={chave} troca={troca} quebra={quebra}>
          {children}
        </Pedaco>
      </AnimatePresence>
    </motion.span>
  );
}

/** Um dos textos da troca: o que está saindo some para leitores de tela. */
function Pedaco({
  troca,
  children,
  quebra,
}: {
  troca: ReturnType<typeof useMovimento>["troca"];
  children: ReactNode;
  quebra: boolean;
}) {
  const presente = useIsPresent();
  return (
    <motion.span
      aria-hidden={presente ? undefined : true}
      className={`col-start-1 row-start-1 min-w-0 overflow-hidden ${quebra ? "break-words" : "text-ellipsis whitespace-nowrap"}`}
      initial={troca.initial as any}
      animate={troca.animate as any}
      exit={troca.exit as any}
    >
      {children}
    </motion.span>
  );
}
