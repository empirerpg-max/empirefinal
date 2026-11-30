import { useEffect, useRef, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { entradaTela } from "@/lib/movimento";

/**
 * Troca de tela do Beta (spec 6.23): quando `chave` (o pathname) muda, o
 * wrapper do <Outlet/> entra desfocado e curto (≤ 0,3 s). Anima só o estilo do
 * elemento que já existe, pela Web Animations API sem `fill` — nada é
 * remontado (texto digitado sobrevive) e nada fica no `style` depois (um
 * `filter` que sobrasse viraria bloco de contenção de `position: fixed`).
 * Se a tela nova tem algo fixo, anima só a opacidade pelo mesmo motivo.
 * `ativo` = false (versão anterior): nada anima.
 */
export function useTrocaDeTela(ref: RefObject<HTMLElement | null>, ativo: boolean, chave: string) {
  const reduzir = useReducedMotion() ?? false;
  const anterior = useRef(chave);

  useEffect(() => {
    if (anterior.current === chave) return;
    anterior.current = chave;
    const el = ref.current;
    if (!ativo || !el || typeof el.animate !== "function") return;
    const { keyframes, opcoes } = entradaTela(reduzir);
    const temFixo = !!el.querySelector('.fixed, [style*="position: fixed"]');
    const quadros: Keyframe[] = keyframes.opacity.map((o, i) =>
      temFixo || !keyframes.filter ? { opacity: o } : { opacity: o, filter: keyframes.filter[i] },
    );
    const easing = opcoes.ease === "linear" ? "linear" : `cubic-bezier(${opcoes.ease.join(",")})`;
    const animacao = el.animate(quadros, { duration: opcoes.duration * 1000, easing });
    return () => animacao.cancel();
  }, [chave, ativo, reduzir, ref]);
}
