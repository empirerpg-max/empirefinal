import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { driveRawImg } from "@/lib/api";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";

/**
 * Carrossel do look do Red Carpet, variante do Beta (aba Empire TV e sala do
 * Beta). Igual ao `RedCarpetCarousel` da versão anterior no desenho, com:
 * - setas com área de toque de 44×44 (o círculo visível continua 28 px / 40 px);
 * - tela cheia como camada própria: `useHistoryOverlay` (1 voltar fecha só a
 *   tela cheia, a folha de baixo continua) e `createPortal` no body, fora da
 *   `Folha` (o arrasto e o transform da folha não pegam nela). Esc fecha só ela.
 * A versão anterior continua com `RedCarpetCarousel`, sem mudança.
 */
export function RedCarpetCarouselBeta({ fotos }: { fotos: string[] }) {
  const [idx, setIdx] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { fechar } = useHistoryOverlay(expanded, () => setExpanded(false));
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (fotos.length === 0) return null;
  const go = (delta: number) => setIdx((i) => Math.max(0, Math.min(fotos.length - 1, i + delta)));
  // Seta: alvo de 44 px, círculo visível de `visivel` (as classes do círculo de antes).
  const seta = (lado: "esq" | "dir", grande: boolean) => {
    const Icone = lado === "esq" ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          go(lado === "esq" ? -1 : 1);
        }}
        className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center text-texto-principal ${
          grande ? (lado === "esq" ? "left-2" : "right-2") : lado === "esq" ? "left-0.5" : "right-0.5"
        }`}
        aria-label={lado === "esq" ? "Foto anterior" : "Próxima foto"}
      >
        <span
          className={`grid place-items-center rounded-full backdrop-blur ${grande ? "size-10 bg-veu-50" : "size-7 bg-veu-45"}`}
        >
          <Icone className={`${grande ? "size-5" : "size-4"} shrink-0`} />
        </span>
      </button>
    );
  };
  return (
    <div className="relative aspect-[4/5] bg-veu-100">
      {/* Foto como background-image (não <img>): sem o selo "Visual Look Up" do Safari. */}
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={`Ver foto do look ${idx + 1} de ${fotos.length} em tela cheia`}
        className="block h-full w-full bg-cover bg-center"
        style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
      />
      {fotos.length > 1 && (
        <>
          {idx > 0 && seta("esq", false)}
          {idx < fotos.length - 1 && seta("dir", false)}
          <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1">
            {fotos.map((_, i) => (
              <span key={i} className={`h-1 rounded-full transition-all ${i === idx ? "w-3.5 bg-white" : "w-1 bg-white/40"}`} />
            ))}
          </div>
        </>
      )}

      {montado &&
        expanded &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto do look ${idx + 1} de ${fotos.length}`}
            data-rc-tela-cheia=""
            className="fixed inset-0 z-[320] flex items-center justify-center bg-veu-95"
            onClick={() => fechar()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                // Não deixa o Esc subir (pela árvore do React) até a Folha de baixo.
                e.stopPropagation();
                fechar();
              }
            }}
            // O portal continua filho da Folha na árvore do React: o toque não sobe até ela.
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              autoFocus
              onClick={(e) => {
                e.stopPropagation();
                fechar();
              }}
              className="absolute right-3 z-20 grid size-11 place-items-center text-texto-sobre-midia"
              style={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
              aria-label="Fechar"
            >
              <span className="grid size-9 place-items-center rounded-full bg-veu-60 backdrop-blur">
                <X className="size-5 shrink-0" />
              </span>
            </button>
            <div
              role="img"
              aria-label={`Foto do look ${idx + 1} de ${fotos.length}`}
              className="h-full w-full bg-contain bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
              onClick={(e) => e.stopPropagation()}
            />
            {fotos.length > 1 && (
              <>
                {idx > 0 && seta("esq", true)}
                {idx < fotos.length - 1 && seta("dir", true)}
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-1.5">
                  {fotos.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-5 bg-white" : "w-1.5 bg-white/40"}`} />
                  ))}
                </div>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
