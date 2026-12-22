import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { entradaTela } from "@/lib/movimento";

/**
 * Troca de tela do Beta (spec 6.23): quando `chave` muda, o wrapper do
 * <Outlet/> entra com uma opacidade curta. `chave` deve ser o pathname
 * RESOLVIDO (`resolvedLocation`), para tocar na tela nova e não na de
 * carregamento. Só opacidade, pela Web Animations API sem `fill`: nunca
 * `filter`/`transform` no wrapper (virariam bloco de contenção do
 * `position: fixed` de Charts/TV), nada é remontado e nada fica no `style`.
 * `ativo` = false (versão anterior): nada anima.
 * Efeito de LAYOUT: a animação começa antes da pintura, então a tela nova
 * nunca aparece um quadro em opacidade cheia antes de entrar.
 */
// No servidor useLayoutEffect avisa; lá nada roda mesmo.
const useEfeitoAntesDePintar = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useTrocaDeTela(ref: RefObject<HTMLElement | null>, ativo: boolean, chave: string | undefined) {
  const reduzir = useReducedMotion() ?? false;
  const anterior = useRef(chave);

  useEfeitoAntesDePintar(() => {
    if (anterior.current === chave) return;
    const primeira = anterior.current === undefined;
    anterior.current = chave;
    const el = ref.current;
    if (primeira || !ativo || !el || typeof el.animate !== "function") return;
    const { keyframes, opcoes } = entradaTela(reduzir);
    const easing = opcoes.ease === "linear" ? "linear" : `cubic-bezier(${opcoes.ease.join(",")})`;
    const animacao = el.animate(
      keyframes.opacity.map((opacity) => ({ opacity })),
      { duration: opcoes.duration * 1000, easing },
    );
    return () => animacao.cancel();
  }, [chave, ativo, reduzir, ref]);
}
