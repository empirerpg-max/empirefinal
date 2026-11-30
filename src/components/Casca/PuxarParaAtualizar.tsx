import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { aoSoltar, distanciaPuxada, fasePuxar, textoPuxar, type FasePuxar } from "@/lib/casca/puxar";

/** Toque que começa aqui não puxa: campos, itens de fileira e qualquer coisa que rola sozinha. */
function toqueIgnorado(alvoToque: EventTarget | null, raiz: HTMLElement): boolean {
  if (!(alvoToque instanceof Element)) return true;
  if (alvoToque.closest("[data-scroll-item], input, textarea, select, [contenteditable='true']")) return true;
  for (let el: Element | null = alvoToque; el && el !== raiz; el = el.parentElement) {
    const s = getComputedStyle(el);
    const rolaY = /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight;
    const rolaX = /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth;
    if (rolaY || rolaX) return true;
  }
  return false;
}

/**
 * Puxar para atualizar (U12), só no celular: com o `alvo` no topo, arrastar
 * para baixo mostra "Solte para atualizar" a partir de 70 px; soltar recarrega
 * a página (o mesmo efeito do botão Recarregar que saiu do topo).
 */
export function PuxarParaAtualizar({ alvo }: { alvo: RefObject<HTMLElement | null> }) {
  const [distancia, setDistancia] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const gesto = useRef<{ y0: number; x0: number; ativo: boolean; distancia: number } | null>(null);

  useEffect(() => {
    const el = alvo.current;
    if (!el) return;
    const inicio = (e: TouchEvent) => {
      gesto.current = null;
      if (e.touches.length !== 1 || el.scrollTop > 0 || toqueIgnorado(e.target, el)) return;
      const t = e.touches[0];
      gesto.current = { y0: t.clientY, x0: t.clientX, ativo: true, distancia: 0 };
    };
    const mover = (e: TouchEvent) => {
      const g = gesto.current;
      if (!g?.ativo) return;
      const t = e.touches[0];
      const dy = t.clientY - g.y0;
      // Rolou a tela, subiu o dedo ou o gesto é mais de lado que de cima a baixo: não é puxar.
      if (el.scrollTop > 0 || (g.distancia === 0 && Math.abs(t.clientX - g.x0) > Math.abs(dy))) {
        g.ativo = false;
        g.distancia = 0;
        setDistancia(0);
        return;
      }
      g.distancia = distanciaPuxada(dy);
      setDistancia(g.distancia);
    };
    const fim = () => {
      const g = gesto.current;
      gesto.current = null;
      if (!g?.ativo) return;
      if (aoSoltar(g.distancia) === "atualizar") {
        setAtualizando(true);
        window.location.reload();
      } else setDistancia(0);
    };
    el.addEventListener("touchstart", inicio, { passive: true });
    el.addEventListener("touchmove", mover, { passive: true });
    el.addEventListener("touchend", fim, { passive: true });
    el.addEventListener("touchcancel", fim, { passive: true });
    return () => {
      el.removeEventListener("touchstart", inicio);
      el.removeEventListener("touchmove", mover);
      el.removeEventListener("touchend", fim);
      el.removeEventListener("touchcancel", fim);
    };
  }, [alvo]);

  const fase: FasePuxar = atualizando ? "atualizando" : fasePuxar(distancia);
  if (fase === "parado") return null;
  const desce = atualizando ? 56 : distancia;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
      style={{ top: "var(--casca-topo)", transform: `translateY(${desce - 40}px)` }}
    >
      <span className="flex items-center gap-2 rounded-full border border-linha bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur">
        {fase === "atualizando" ? (
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowDown
            className={`size-4 shrink-0 transition-transform ${fase === "solte" ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        )}
        {textoPuxar(fase)}
      </span>
    </div>
  );
}
