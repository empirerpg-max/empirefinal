import { useState } from "react";
import { mostrarSelo } from "@/lib/beta/regras";
import { useBeta } from "@/hooks/useBeta";
import { FolhaBeta } from "./FolhaBeta";
import { CLASSE_TOQUE } from "@/lib/movimento";

/**
 * Pílula amarela "BETA" ao lado do logo; abre a FolhaBeta. Alvo de toque de 40 px.
 * Variante "neutro" (topo do Beta, protótipo `.betaTag`): caixinha de 28 px com
 * contorno fino e raio 6, "BETA" 10 px em caixa alta, cinza; alvo de 44 px.
 */
export function SeloBeta({ variante = "amarelo" }: { variante?: "amarelo" | "neutro" }) {
  const { estado } = useBeta();
  const [aberta, setAberta] = useState(false);
  const [origem, setOrigem] = useState<{ x: number; y: number } | null>(null);
  if (!mostrarSelo(estado)) return null;
  return (
    <>
      <button
        type="button"
        aria-label="Beta test: abrir opções"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOrigem({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
          setAberta(true);
        }}
        className={
          variante === "neutro"
            ? `relative shrink-0 min-h-[44px] min-w-[44px] px-[9px] grid place-items-center text-texto-secundario hover:text-foreground ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-x-0 before:inset-y-[8px] before:rounded-[6px] before:border before:border-linha hover:before:border-texto-secundario`
            : "shrink-0 min-h-10 min-w-10 px-2 grid place-items-center active:scale-95 transition-transform"
        }
      >
        {variante === "neutro" ? (
          // Protótipo `.betaTag` (caixa alta 10 px espaçada): decisão de marca, aceita no chart.
          // unslop-anything-ignore tracked-caps-label
          <span className="relative text-[10px] font-bold uppercase leading-none tracking-[0.08em]">
            beta
          </span>
        ) : (
          <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black leading-4 tracking-wider text-black">
            BETA
          </span>
        )}
      </button>
      <FolhaBeta aberto={aberta} aoFechar={() => setAberta(false)} origem={origem} />
    </>
  );
}
