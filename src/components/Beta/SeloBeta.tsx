import { useState } from "react";
import { mostrarSelo } from "@/lib/beta/regras";
import { useBeta } from "@/hooks/useBeta";
import { FolhaBeta } from "./FolhaBeta";
import { CLASSE_TOQUE } from "@/lib/movimento";

/** Pílula amarela "BETA" ao lado do logo; abre a FolhaBeta. Alvo de toque de 40 px (44 px na variante "neutro": contorno cinza, "beta" minúsculo). */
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
            ? `shrink-0 min-h-11 min-w-11 px-1 grid place-items-center ${CLASSE_TOQUE}`
            : "shrink-0 min-h-10 min-w-10 px-2 grid place-items-center active:scale-95 transition-transform"
        }
      >
        {variante === "neutro" ? (
          <span className="rounded-full border border-linha px-2 py-0.5 text-[11px] font-medium leading-4 text-texto-secundario">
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
