import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { driveRawImg } from "@/lib/api";

// Carrossel das fotos de um look do Red Carpet (até 4, retrato 4:5), com
// tela cheia ao tocar. Saiu de src/routes/tv.tsx sem mudança (a aba Empire TV
// do Beta também usa, numa Folha).
export function RedCarpetCarousel({ fotos }: { fotos: string[] }) {
  const [idx, setIdx] = useState(0);
  const [expanded, setExpanded] = useState(false);
  if (fotos.length === 0) return null;
  const go = (delta: number) => setIdx((i) => Math.max(0, Math.min(fotos.length - 1, i + delta)));
  return (
    <div className="relative aspect-[4/5] bg-veu-100">
      {/* Foto como background-image (não <img>) — evita o selo nativo
          "Visual Look Up" que o Safari/iOS sobrepõe automaticamente em
          <img> com uma pessoa/objeto reconhecível na cena. */}
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={`Ver foto do look ${idx + 1} de ${fotos.length} em tela cheia`}
        className="block w-full h-full bg-center bg-cover"
        style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
      />
      {fotos.length > 1 && (
        <>
          {idx > 0 && (
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 size-7 rounded-full bg-veu-45 backdrop-blur grid place-items-center text-texto-principal"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
          {idx < fotos.length - 1 && (
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 size-7 rounded-full bg-veu-45 backdrop-blur grid place-items-center text-texto-principal"
              aria-label="Próxima foto"
            >
              <ChevronRight className="size-4" />
            </button>
          )}
          <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1">
            {fotos.map((_, i) => (
              <span key={i} className={`h-1 rounded-full transition-all ${i === idx ? "w-3.5 bg-white" : "w-1 bg-white/40"}`} />
            ))}
          </div>
        </>
      )}

      {expanded && (
        <div className="fixed inset-0 z-[60] bg-veu-95 flex items-center justify-center" onClick={() => setExpanded(false)}>
          {/* Botão de fechar afastado do topo por env(safe-area-inset-top) —
              mesma correção já aplicada no expandir de capa de álbum
              (Forum.tsx) e na Revista (acervo.tsx): sem isso, colide com o
              notch/status bar e só dá pra sair arrastando pra baixo. */}
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="absolute right-4 z-20 size-9 rounded-full bg-veu-60 backdrop-blur grid place-items-center text-texto-sobre-midia"
            style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
          <div
            role="img"
            aria-label={`Foto do look ${idx + 1} de ${fotos.length}`}
            className="w-full h-full bg-center bg-contain bg-no-repeat"
            style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
            onClick={(e) => e.stopPropagation()}
          />
          {fotos.length > 1 && (
            <>
              {idx > 0 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(-1); }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-veu-50 backdrop-blur grid place-items-center text-texto-principal"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="size-5" />
                </button>
              )}
              {idx < fotos.length - 1 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(1); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-veu-50 backdrop-blur grid place-items-center text-texto-principal"
                  aria-label="Próxima foto"
                >
                  <ChevronRight className="size-5" />
                </button>
              )}
              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-1.5">
                {fotos.map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-5 bg-white" : "w-1.5 bg-white/40"}`} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
