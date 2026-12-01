import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { aoSoltar, distanciaPuxada, fasePuxar, textoPuxar, type FasePuxar } from "@/lib/casca/puxar";

/**
 * Toque que começa aqui não puxa: campos, itens de fileira, camadas (folhas,
 * modais), qualquer coisa que rola de lado e, fora de Charts/TV, qualquer
 * coisa que rola sozinha. Em Charts/TV (`internos`) a tela rola num elemento
 * interno fixo: o puxar vale com ele no topo (scrollTop 0), e ele é devolvido
 * para o gesto conferir durante o arrasto. `null` = não puxa.
 */
function rolagensDoToque(alvoToque: EventTarget | null, raiz: HTMLElement, internos: boolean): HTMLElement[] | null {
  if (!(alvoToque instanceof Element)) return null;
  if (alvoToque.closest("[data-scroll-item], input, textarea, select, [contenteditable='true'], [role='dialog'], [aria-modal='true']"))
    return null;
  const verticais: HTMLElement[] = [];
  for (let el: Element | null = alvoToque; el && el !== raiz; el = el.parentElement) {
    const s = getComputedStyle(el);
    const rolaY = /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight;
    const rolaX = /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth;
    if (rolaX) return null;
    if (rolaY) {
      if (!internos || el.scrollTop > 0) return null;
      verticais.push(el as HTMLElement);
    }
  }
  return verticais;
}

/**
 * Puxar para atualizar (U12), no celular e no tablet (toque; no computador o
 * navegador já tem o recarregar): com o `alvo` no topo, arrastar para baixo
 * mostra "Solte para atualizar" a partir de 70 px; soltar recarrega a página
 * (o mesmo efeito do botão Recarregar que saiu do topo). `internos`: a tela
 * atual rola num elemento interno fixo (Charts, TV) — ver `rolagensDoToque`.
 */
export function PuxarParaAtualizar({ alvo, internos = false }: { alvo: RefObject<HTMLElement | null>; internos?: boolean }) {
  const [distancia, setDistancia] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const gesto = useRef<{ y0: number; x0: number; ativo: boolean; distancia: number; rolagens: HTMLElement[] } | null>(null);
  const internosRef = useRef(internos);
  internosRef.current = internos;

  useEffect(() => {
    const el = alvo.current;
    if (!el) return;
    const inicio = (e: TouchEvent) => {
      gesto.current = null;
      if (e.touches.length !== 1 || el.scrollTop > 0) return;
      const rolagens = rolagensDoToque(e.target, el, internosRef.current);
      if (!rolagens) return;
      const t = e.touches[0];
      gesto.current = { y0: t.clientY, x0: t.clientX, ativo: true, distancia: 0, rolagens };
    };
    const mover = (e: TouchEvent) => {
      const g = gesto.current;
      if (!g?.ativo) return;
      const t = e.touches[0];
      const dy = t.clientY - g.y0;
      // Rolou a tela, subiu o dedo ou o gesto é mais de lado que de cima a baixo: não é puxar.
      if (el.scrollTop > 0 || g.rolagens.some((r) => r.scrollTop > 0) || (g.distancia === 0 && Math.abs(t.clientX - g.x0) > Math.abs(dy))) {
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
      {/* Protótipo `.ptr`: pílula opaca na cor da superfície 2, 12 px 700, sem vidro, borda nem sombra. */}
      <span className="flex items-center gap-2 rounded-full bg-folha-2 px-3 py-1.5 text-xs font-bold text-foreground">
        {fase === "atualizando" ? (
          <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        ) : (
          <ArrowDown
            className={`size-4 shrink-0 transition-[rotate] duration-150 motion-reduce:transition-none ${fase === "solte" ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        )}
        {textoPuxar(fase)}
      </span>
    </div>
  );
}
