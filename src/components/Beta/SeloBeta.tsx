import { useState } from "react";
import { mostrarSelo } from "@/lib/beta/regras";
import { useBeta } from "@/hooks/useBeta";
import { FolhaBeta } from "./FolhaBeta";

/**
 * Pílula neutra (contorno cinza) "BETA" ao lado do logo; abre a FolhaBeta. Alvo de toque de 40 px.
 * `aparencia="prototipo"` (casca do Beta): etiqueta do protótipo (28 px de altura, raio 6,
 * borda `--p-line`, 10 px / 800, +0.08em) dentro do mesmo alvo de 40 px.
 */
export function SeloBeta({ aparencia = "padrao" }: { aparencia?: "padrao" | "prototipo" }) {
  const { estado } = useBeta();
  const [aberta, setAberta] = useState(false);
  if (!mostrarSelo(estado)) return null;
  return (
    <>
      {aparencia === "prototipo" ? (
        <button
          type="button"
          aria-label="Beta test: abrir opções"
          onClick={() => setAberta(true)}
          className="group shrink-0 min-h-10 min-w-10 -mx-1 px-1 grid place-items-center"
        >
          <span className="flex h-7 items-center rounded-[6px] border border-[var(--p-line)] px-[9px] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[var(--p-muted)] transition-colors group-hover:border-[var(--p-muted)] group-hover:text-[var(--p-fg)]">
            Beta
          </span>
        </button>
      ) : (
        <button
          type="button"
          aria-label="Beta test: abrir opções"
          onClick={() => setAberta(true)}
          className="shrink-0 min-h-10 min-w-10 px-2 grid place-items-center active:scale-95 transition-transform"
        >
          <span className="rounded-full border border-white/15 bg-transparent px-2.5 py-0.5 text-[11px] font-semibold leading-4 tracking-wider text-muted-foreground">
            BETA
          </span>
        </button>
      )}
      <FolhaBeta aberto={aberta} aoFechar={() => setAberta(false)} />
    </>
  );
}
