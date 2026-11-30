import type { ReactNode } from "react";
import { useDragScroll } from "@/hooks/useDragScroll";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";

/**
 * Prateleira horizontal do protótipo (`.shelf`): itens lado a lado com 12 px
 * de espaço, 16 px nas pontas, rolando de ponta a ponta da tela. Arrastar com
 * o mouse (useDragScroll) e, só em quem tem mouse, setas que aparecem ao
 * passar o ponteiro (o desenho parado fica igual ao do protótipo).
 */
export function Prateleira({
  children,
  rotulo,
  className,
}: {
  children: ReactNode;
  rotulo: string;
  className?: string;
}) {
  const drag = useDragScroll<HTMLDivElement>();
  return (
    <div className={`group/prat relative ${className ?? ""}`}>
      <div
        ref={drag.ref}
        role="group"
        aria-label={rotulo}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 scrollbar-hide cursor-grab select-none active:cursor-grabbing [&>*]:shrink-0 [&>*]:snap-start [&>*]:scroll-ml-4"
      >
        {children}
      </div>
      {drag.canScrollLeft && <SetaPrateleira lado="esquerda" onClick={() => drag.scrollByAmount(-1)} />}
      {drag.canScrollRight && <SetaPrateleira lado="direita" onClick={() => drag.scrollByAmount(1)} />}
    </div>
  );
}

function SetaPrateleira({ lado, onClick }: { lado: "esquerda" | "direita"; onClick: () => void }) {
  const esquerda = lado === "esquerda";
  return (
    <button
      type="button"
      aria-label={esquerda ? "Rolar para a esquerda" : "Rolar para a direita"}
      onClick={onClick}
      // Só com mouse (.hscroll-arrow) e só ao passar o ponteiro na prateleira.
      className={`hscroll-arrow absolute top-1/2 z-10 size-10 -translate-y-1/2 place-items-center opacity-0 transition-opacity group-hover/prat:opacity-100 focus-visible:opacity-100 ${
        esquerda ? "left-1" : "right-1"
      }`}
    >
      <span className="grid size-8 place-items-center rounded-full bg-[var(--p-surface2)] text-[var(--p-fg)] shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
        <IconeP nome={esquerda ? "back" : "chev"} className="size-4 shrink-0" />
      </span>
    </button>
  );
}
