// Galeria de fotos de um lançamento "Performance em fotos" (Fórum › Vídeos): a fileira que ocupa o
// lugar do player de vídeo no topo do tópico.
//
// Por que uma peça nova em vez de reusar `PostCarousel` (src/components/Social/MidiaSocial.tsx):
// aquele arquivo é COMPARTILHADO com a versão anterior do app, que tem de ficar byte a byte igual
// (catraca `original-intocado`). A mecânica é a mesma — rolagem com `snap`, setas só quando há pra
// onde ir, contador "3/7", toque abre a foto inteira —, mas com alvo de toque de 44 px e os
// `data-*` que o roteiro do navegador confere.
//
// Peças e regras do Beta: docs/beta-fundacoes.md

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { VisualizadorFoto } from "@/components/Social/beta/VisualizadorFoto";
import { resolveImg } from "@/lib/api";
import { cn } from "@/lib/utils";

export function GaleriaFotos({
  fotos,
  rotulo = "Fotos da performance",
  className,
}: {
  fotos: string[];
  /** Vira o `aria-label` da fileira: o leitor de tela anuncia do que é a galeria. */
  rotulo?: string;
  className?: string;
}) {
  const [indice, setIndice] = useState(0);
  const [aberta, setAberta] = useState<string | null>(null);
  const trilho = useRef<HTMLDivElement | null>(null);

  if (fotos.length === 0) return null;

  const irPara = (i: number) => {
    const alvo = Math.max(0, Math.min(fotos.length - 1, i));
    setIndice(alvo);
    const el = trilho.current;
    if (el) el.scrollTo({ left: alvo * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div
      data-peca="galeria-fotos"
      data-fotos={fotos.length}
      className={cn("relative w-full min-w-0 overflow-hidden", className)}
    >
      <div
        ref={trilho}
        role="group"
        aria-label={rotulo}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientWidth > 0) setIndice(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {fotos.map((url, i) => (
          <button
            key={`${url}-${i}`}
            type="button"
            onClick={() => setAberta(resolveImg(url) || url)}
            aria-label={`Abrir foto ${i + 1} de ${fotos.length}`}
            className="aspect-square w-full shrink-0 snap-center overflow-hidden bg-superficie-2"
          >
            <img
              src={resolveImg(url) || url}
              alt=""
              referrerPolicy="no-referrer"
              loading={i === 0 ? "eager" : "lazy"}
              className="size-full object-cover"
            />
          </button>
        ))}
      </div>

      {indice > 0 && (
        <button
          type="button"
          data-galeria-seta="anterior"
          aria-label="Foto anterior"
          onClick={(e) => {
            e.stopPropagation();
            irPara(indice - 1);
          }}
          className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-veu-60 text-texto-sobre-midia active:scale-90"
        >
          <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
        </button>
      )}
      {indice < fotos.length - 1 && (
        <button
          type="button"
          data-galeria-seta="proxima"
          aria-label="Próxima foto"
          onClick={(e) => {
            e.stopPropagation();
            irPara(indice + 1);
          }}
          className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-veu-60 text-texto-sobre-midia active:scale-90"
        >
          <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
        </button>
      )}

      {fotos.length > 1 && (
        <span
          data-galeria-contador=""
          className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-veu-60 px-2 py-0.5 text-[10px] font-black text-texto-sobre-midia"
        >
          {indice + 1}/{fotos.length}
        </span>
      )}

      {aberta && <VisualizadorFoto url={aberta} aoFechar={() => setAberta(null)} />}
    </div>
  );
}
