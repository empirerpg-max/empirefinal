import { useEffect, useState, type RefObject } from "react";
import { tamanhoCasca, type TamanhoCasca } from "@/lib/casca/abas";

/**
 * Tamanho da casca pela largura do elemento (não da janela). O primeiro
 * render é sempre "celular"; depois segue o ResizeObserver.
 */
export function useTamanhoCasca(ref: RefObject<HTMLElement | null>): TamanhoCasca {
  const [tamanho, setTamanho] = useState<TamanhoCasca>("celular");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = (largura: number) => setTamanho(tamanhoCasca(largura));
    medir(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver((entradas) => {
      const e = entradas[0];
      if (e) medir(e.contentRect.width);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [ref]);
  return tamanho;
}
